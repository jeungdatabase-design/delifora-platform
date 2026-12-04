import { NextRequest, NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";
export const runtime="nodejs"; export const dynamic="force-dynamic";
const clean=(v:unknown)=>typeof v==="string"?v.trim():"";
async function getUser(){const {data,error}=await neonAuth.getSession();return error||!data?.user?.id?null:data.user.id;}
export async function GET(req:NextRequest){
 try{
 const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
 const org=clean(req.nextUrl.searchParams.get("organizationId"));if(!org)return NextResponse.json({error:"Lembaga belum dipilih."},{status:400});
 const [,access,years,grades,classes,students,teachers,enrollments,subjects]=await db.transaction([
 db`SELECT set_config('app.neon_user_id',${user},true)`,
 db`SELECT private.df_is_org_member(${user}::uuid,${org}::uuid) AS ok`,
 db`SELECT id,name,start_date AS "startDate",end_date AS "endDate",is_active AS "isActive" FROM public.df_academic_years WHERE organization_id=${org}::uuid ORDER BY start_date DESC`,
 db`SELECT id,code,name,sort_order AS "sortOrder" FROM public.df_grade_levels WHERE organization_id=${org}::uuid AND is_active ORDER BY sort_order,name`,
 db`SELECT c.id,c.name,c.academic_year_id AS "academicYearId",c.grade_level_id AS "gradeLevelId",g.name AS "gradeName",c.capacity,c.room_label AS "roomLabel",t.full_name AS "teacherName",(SELECT count(*)::int FROM public.df_enrollments e WHERE e.classroom_id=c.id AND e.academic_year_id=c.academic_year_id AND e.enrollment_status='active') AS "studentCount" FROM public.df_classrooms c JOIN public.df_grade_levels g ON g.id=c.grade_level_id LEFT JOIN public.df_teachers t ON t.id=c.homeroom_teacher_id WHERE c.organization_id=${org}::uuid ORDER BY c.academic_year_id,g.sort_order,c.name`,
 db`SELECT id,full_name AS "fullName",student_number AS "studentNumber" FROM public.df_students WHERE organization_id=${org}::uuid AND student_status='active' ORDER BY full_name LIMIT 1000`,
 db`SELECT id,full_name AS "fullName" FROM public.df_teachers WHERE organization_id=${org}::uuid AND employment_status='active' ORDER BY full_name`,
 db`SELECT student_id AS "studentId",classroom_id AS "classroomId",academic_year_id AS "academicYearId" FROM public.df_enrollments WHERE organization_id=${org}::uuid AND enrollment_status='active'`,
 db`SELECT id,name,category,is_active AS "isActive" FROM public.df_subjects WHERE organization_id=${org}::uuid ORDER BY is_active DESC,name`
 ]);
 if(!access[0]?.ok)return NextResponse.json({error:"Akses lembaga ditolak."},{status:403});
 return NextResponse.json({years,grades,classrooms:classes,students,teachers,enrollments,subjects},{headers:{"Cache-Control":"no-store"}});
 }catch(e){console.error("[academics.get]",e);return NextResponse.json({error:"Data akademik gagal dimuat."},{status:500});}
}
export async function POST(req:NextRequest){
 try{
 const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
 const b=await req.json(),org=clean(b.organizationId),action=clean(b.action);if(!org||!action)return NextResponse.json({error:"Permintaan belum lengkap."},{status:400});
 const permission=["enrollment","enrollment-bulk"].includes(action)?"enrollments.manage":["year","grade","classroom","classroom-update","classroom-delete","activate-year","subject","subject-update","subject-toggle"].includes(action)?"academics.manage":"";
 if(!permission)return NextResponse.json({error:"Tindakan tidak dikenal."},{status:400});
 const commands:any[]=[
 db`SELECT set_config('app.neon_user_id',${user},true)`,
 db`SELECT private.df_has_org_permission(${user}::uuid,${org}::uuid,${permission}) AS ok`
 ];
 if(action==="year")commands.push(db`INSERT INTO public.df_academic_years(organization_id,name,start_date,end_date) SELECT ${org}::uuid,${clean(b.name)},${clean(b.startDate)}::date,${clean(b.endDate)}::date WHERE private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 else if(action==="grade")commands.push(db`INSERT INTO public.df_grade_levels(organization_id,code,name,sort_order) SELECT ${org}::uuid,${clean(b.code)},${clean(b.name)},${Number(b.sortOrder)||0} WHERE private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 else if(action==="classroom")commands.push(db`INSERT INTO public.df_classrooms(organization_id,academic_year_id,grade_level_id,name,capacity,room_label,homeroom_teacher_id) SELECT ${org}::uuid,${clean(b.academicYearId)}::uuid,${clean(b.gradeLevelId)}::uuid,${clean(b.name)},NULLIF(${clean(b.capacity)},'')::integer,NULLIF(${clean(b.roomLabel)},''),NULLIF(${clean(b.homeroomTeacherId)},'')::uuid WHERE EXISTS(SELECT 1 FROM public.df_academic_years WHERE id=${clean(b.academicYearId)}::uuid AND organization_id=${org}::uuid) AND EXISTS(SELECT 1 FROM public.df_grade_levels WHERE id=${clean(b.gradeLevelId)}::uuid AND organization_id=${org}::uuid) AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 else if(action==="classroom-update")commands.push(db`UPDATE public.df_classrooms SET academic_year_id=${clean(b.academicYearId)}::uuid,grade_level_id=${clean(b.gradeLevelId)}::uuid,name=${clean(b.name)},capacity=NULLIF(${clean(b.capacity)},'')::integer,homeroom_teacher_id=NULLIF(${clean(b.homeroomTeacherId)},'')::uuid WHERE id=${clean(b.id)}::uuid AND organization_id=${org}::uuid AND EXISTS(SELECT 1 FROM public.df_academic_years WHERE id=${clean(b.academicYearId)}::uuid AND organization_id=${org}::uuid) AND EXISTS(SELECT 1 FROM public.df_grade_levels WHERE id=${clean(b.gradeLevelId)}::uuid AND organization_id=${org}::uuid) AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 else if(action==="classroom-delete")commands.push(db`DELETE FROM public.df_classrooms WHERE id=${clean(b.id)}::uuid AND organization_id=${org}::uuid AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 else if(action==="subject")commands.push(db`INSERT INTO public.df_subjects(organization_id,code,name,category) SELECT ${org}::uuid,'MAPEL-' || upper(substr(gen_random_uuid()::text,1,8)),${clean(b.name)},NULLIF(${clean(b.category)},'') WHERE private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 else if(action==="subject-update")commands.push(db`UPDATE public.df_subjects SET name=${clean(b.name)},category=NULLIF(${clean(b.category)},'') WHERE id=${clean(b.id)}::uuid AND organization_id=${org}::uuid AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 else if(action==="subject-toggle")commands.push(db`UPDATE public.df_subjects SET is_active=NOT is_active WHERE id=${clean(b.id)}::uuid AND organization_id=${org}::uuid AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 else if(action==="enrollment-bulk")commands.push(db`INSERT INTO public.df_enrollments(organization_id,academic_year_id,student_id,classroom_id) SELECT ${org}::uuid,${clean(b.academicYearId)}::uuid,sid.value::uuid,${clean(b.classroomId)}::uuid FROM jsonb_array_elements_text(${JSON.stringify(Array.isArray(b.studentIds)?b.studentIds:[])}::jsonb) AS sid(value) WHERE EXISTS(SELECT 1 FROM public.df_classrooms WHERE id=${clean(b.classroomId)}::uuid AND organization_id=${org}::uuid AND academic_year_id=${clean(b.academicYearId)}::uuid) AND EXISTS(SELECT 1 FROM public.df_students WHERE id=sid.value::uuid AND organization_id=${org}::uuid) AND NOT EXISTS(SELECT 1 FROM public.df_enrollments e WHERE e.student_id=sid.value::uuid AND e.organization_id=${org}::uuid AND e.academic_year_id=${clean(b.academicYearId)}::uuid AND e.enrollment_status=${"active"}) AND private.df_has_org_permission(${user}::uuid,${org}::uuid,${"enrollments.manage"}) RETURNING id`);
 else if(action==="enrollment")commands.push(db`INSERT INTO public.df_enrollments(organization_id,academic_year_id,student_id,classroom_id) SELECT ${org}::uuid,${clean(b.academicYearId)}::uuid,${clean(b.studentId)}::uuid,${clean(b.classroomId)}::uuid WHERE EXISTS(SELECT 1 FROM public.df_students WHERE id=${clean(b.studentId)}::uuid AND organization_id=${org}::uuid) AND EXISTS(SELECT 1 FROM public.df_classrooms WHERE id=${clean(b.classroomId)}::uuid AND organization_id=${org}::uuid AND academic_year_id=${clean(b.academicYearId)}::uuid) AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'enrollments.manage') RETURNING id`);
 else commands.push(db`UPDATE public.df_academic_years SET is_active=(id=${clean(b.id)}::uuid),updated_at=now() WHERE organization_id=${org}::uuid AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`);
 const result=await db.transaction(commands);if(!result[1]?.[0]?.ok)return NextResponse.json({error:"Anda tidak memiliki izin untuk tindakan ini."},{status:403});
 if(!result[2]?.length)return NextResponse.json({error:"Data tidak dapat disimpan. Periksa pilihan dan isian."},{status:400});
 return NextResponse.json({id:result[2][0].id,message:action==="enrollment-bulk"?result[2].length+" siswa berhasil ditempatkan ke kelas.":action==="enrollment"?"Siswa berhasil dimasukkan ke rombel.":action==="classroom-delete"?"Kelas berhasil dihapus.":action==="classroom-update"?"Perubahan kelas berhasil disimpan.":"Data berhasil disimpan."},{status:201});
 }catch(e){const code=(e as {code?:string}).code;if(code==="23505")return NextResponse.json({error:"Data sudah terdaftar."},{status:409});if(code==="23503")return NextResponse.json({error:"Kelas tidak dapat dihapus karena masih memiliki siswa terdaftar."},{status:409});if(code==="22P02"||code==="22007")return NextResponse.json({error:"Periksa format tanggal atau pilihan data."},{status:400});console.error("[academics.post]",e);return NextResponse.json({error:"Data belum dapat disimpan."},{status:500});}
}