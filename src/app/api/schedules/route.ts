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
  const result=await db.transaction([
   db`SELECT set_config('app.neon_user_id',${user},true)`,
   db`SELECT private.df_is_org_member(${user}::uuid,${org}::uuid) AS ok`,
   db`SELECT id,name,start_date AS "startDate",end_date AS "endDate",is_active AS "isActive" FROM public.df_academic_years WHERE organization_id=${org}::uuid ORDER BY start_date DESC`,
   db`SELECT c.id,c.name,c.academic_year_id AS "academicYearId",g.name AS "gradeName" FROM public.df_classrooms c JOIN public.df_grade_levels g ON g.id=c.grade_level_id WHERE c.organization_id=${org}::uuid AND c.is_active ORDER BY g.sort_order,c.name`,
   db`SELECT id,name,code FROM public.df_subjects WHERE organization_id=${org}::uuid AND is_active ORDER BY name`,
   db`SELECT id,full_name AS "fullName" FROM public.df_teachers WHERE organization_id=${org}::uuid AND employment_status='active' ORDER BY full_name`,
   db`SELECT s.id,s.day_of_week AS "dayOfWeek",s.start_time::text AS "startTime",s.end_time::text AS "endTime",s.room_label AS "roomLabel",s.notes,s.classroom_id AS "classroomId",c.name AS "className",g.name AS "gradeName",s.subject_id AS "subjectId",sub.name AS "subjectName",s.teacher_id AS "teacherId",t.full_name AS "teacherName",s.academic_year_id AS "academicYearId" FROM public.df_class_schedules s JOIN public.df_classrooms c ON c.id=s.classroom_id JOIN public.df_grade_levels g ON g.id=c.grade_level_id JOIN public.df_subjects sub ON sub.id=s.subject_id JOIN public.df_teachers t ON t.id=s.teacher_id WHERE s.organization_id=${org}::uuid AND s.is_active ORDER BY s.day_of_week,s.start_time,c.name`
  ]);
  if(!result[1]?.[0]?.ok)return NextResponse.json({error:"Akses lembaga ditolak."},{status:403});
  return NextResponse.json({years:result[2],classrooms:result[3],subjects:result[4],teachers:result[5],schedules:result[6]},{headers:{"Cache-Control":"no-store"}});
 }catch(e){console.error("[schedules.get]",e);return NextResponse.json({error:"Jadwal gagal dimuat."},{status:500});}
}
export async function POST(req:NextRequest){
 try{
  const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
  const b=await req.json(),org=clean(b.organizationId),id=clean(b.id),year=clean(b.academicYearId),classroom=clean(b.classroomId),subject=clean(b.subjectId),teacher=clean(b.teacherId),day=Number(b.dayOfWeek),start=clean(b.startTime),end=clean(b.endTime);
  if(!org||!year||!classroom||!subject||!teacher||!start||!end||!Number.isInteger(day)||day<1||day>6||end<=start)return NextResponse.json({error:"Lengkapi semua data jadwal dengan benar."},{status:400});
  const result=await db.transaction([
   db`SELECT set_config('app.neon_user_id',${user},true)`,
   db`SELECT private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') AS ok`,
   db`SELECT EXISTS(SELECT 1 FROM public.df_classrooms c JOIN public.df_subjects s ON s.organization_id=c.organization_id JOIN public.df_teachers t ON t.organization_id=c.organization_id WHERE c.id=${classroom}::uuid AND c.organization_id=${org}::uuid AND c.academic_year_id=${year}::uuid AND s.id=${subject}::uuid AND t.id=${teacher}::uuid) AS valid`,
   db`SELECT EXISTS(SELECT 1 FROM public.df_class_schedules x WHERE x.organization_id=${org}::uuid AND x.academic_year_id=${year}::uuid AND x.day_of_week=${day} AND x.is_active AND (${id}='' OR x.id<>${id}::uuid) AND (x.classroom_id=${classroom}::uuid OR x.teacher_id=${teacher}::uuid) AND ${start}::time < x.end_time AND ${end}::time > x.start_time) AS conflict`,
   id ? db`UPDATE public.df_class_schedules SET academic_year_id=${year}::uuid,classroom_id=${classroom}::uuid,subject_id=${subject}::uuid,teacher_id=${teacher}::uuid,day_of_week=${day},start_time=${start}::time,end_time=${end}::time,room_label=NULLIF(${clean(b.roomLabel)},''),notes=NULLIF(${clean(b.notes)},''),updated_at=now() WHERE id=${id}::uuid AND organization_id=${org}::uuid AND is_active AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') AND NOT EXISTS(SELECT 1 FROM public.df_class_schedules x WHERE x.organization_id=${org}::uuid AND x.academic_year_id=${year}::uuid AND x.day_of_week=${day} AND x.is_active AND x.id<>${id}::uuid AND (x.classroom_id=${classroom}::uuid OR x.teacher_id=${teacher}::uuid) AND ${start}::time < x.end_time AND ${end}::time > x.start_time) AND EXISTS(SELECT 1 FROM public.df_classrooms c WHERE c.id=${classroom}::uuid AND c.organization_id=${org}::uuid AND c.academic_year_id=${year}::uuid) AND EXISTS(SELECT 1 FROM public.df_subjects s WHERE s.id=${subject}::uuid AND s.organization_id=${org}::uuid AND s.is_active) AND EXISTS(SELECT 1 FROM public.df_teachers t WHERE t.id=${teacher}::uuid AND t.organization_id=${org}::uuid AND t.employment_status='active') RETURNING id`
   : db`INSERT INTO public.df_class_schedules(organization_id,academic_year_id,classroom_id,subject_id,teacher_id,day_of_week,start_time,end_time,room_label,notes) SELECT ${org}::uuid,${year}::uuid,${classroom}::uuid,${subject}::uuid,${teacher}::uuid,${day},${start}::time,${end}::time,NULLIF(${clean(b.roomLabel)},''),NULLIF(${clean(b.notes)},'') WHERE private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') AND NOT EXISTS(SELECT 1 FROM public.df_class_schedules x WHERE x.organization_id=${org}::uuid AND x.academic_year_id=${year}::uuid AND x.day_of_week=${day} AND x.is_active AND (x.classroom_id=${classroom}::uuid OR x.teacher_id=${teacher}::uuid) AND ${start}::time < x.end_time AND ${end}::time > x.start_time) AND EXISTS(SELECT 1 FROM public.df_classrooms c WHERE c.id=${classroom}::uuid AND c.organization_id=${org}::uuid AND c.academic_year_id=${year}::uuid) AND EXISTS(SELECT 1 FROM public.df_subjects s WHERE s.id=${subject}::uuid AND s.organization_id=${org}::uuid AND s.is_active) AND EXISTS(SELECT 1 FROM public.df_teachers t WHERE t.id=${teacher}::uuid AND t.organization_id=${org}::uuid AND t.employment_status='active') RETURNING id`
  ]);
  if(!result[1]?.[0]?.ok)return NextResponse.json({error:"Anda tidak memiliki izin mengelola jadwal."},{status:403});
  if(!result[2]?.[0]?.valid)return NextResponse.json({error:"Kelas, mata pelajaran, atau guru tidak sesuai dengan lembaga/tahun ajaran."},{status:400});
  if(result[3]?.[0]?.conflict)return NextResponse.json({error:"Bentrok jadwal: kelas atau guru sudah memiliki jadwal pada jam tersebut."},{status:409});
  if(!result[4]?.length)return NextResponse.json({error:"Jadwal belum dapat disimpan."},{status:400});
  return NextResponse.json({id:result[4][0].id,message:id?"Perubahan jadwal berhasil disimpan.":"Jadwal berhasil disimpan."},{status:id?200:201});
 }catch(e){console.error("[schedules.post]",e);return NextResponse.json({error:"Jadwal belum dapat disimpan."},{status:500});}
}
export async function DELETE(req:NextRequest){
 try{
  const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
  const b=await req.json(),org=clean(b.organizationId),id=clean(b.id);
  const result=await db.transaction([
   db`SELECT set_config('app.neon_user_id',${user},true)`,
   db`SELECT private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') AS ok`,
   db`UPDATE public.df_class_schedules SET is_active=false,updated_at=now() WHERE id=${id}::uuid AND organization_id=${org}::uuid AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'academics.manage') RETURNING id`
  ]);
  if(!result[1]?.[0]?.ok)return NextResponse.json({error:"Anda tidak memiliki izin mengelola jadwal."},{status:403});
  if(!result[2]?.length)return NextResponse.json({error:"Jadwal tidak ditemukan."},{status:404});
  return NextResponse.json({message:"Jadwal dihapus dari tampilan aktif."});
 }catch(e){console.error("[schedules.delete]",e);return NextResponse.json({error:"Jadwal belum dapat dihapus."},{status:500});}
}
