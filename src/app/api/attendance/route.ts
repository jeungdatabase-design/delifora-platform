import {NextRequest,NextResponse} from "next/server";
import {neonAuth} from "@/lib/neon-auth/server";
import {db} from "@/lib/neon-auth/database";
export const runtime="nodejs";export const dynamic="force-dynamic";
const clean=(v:unknown)=>typeof v==="string"?v.trim():"";
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v);
const statuses=["present","sick","permission","absent","late","bolos"];
async function getUser(){const {data,error}=await neonAuth.getSession();return error||!data?.user?.id?null:data.user.id;}
export async function GET(req:NextRequest){
 try{
 const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
 const org=clean(req.nextUrl.searchParams.get("organizationId")),date=clean(req.nextUrl.searchParams.get("date")),classId=clean(req.nextUrl.searchParams.get("classroomId")),kind=clean(req.nextUrl.searchParams.get("kind"));
 if(kind&&!["students","teachers"].includes(kind))return NextResponse.json({error:"Jenis presensi tidak dikenal."},{status:400});
 if(classId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(classId))return NextResponse.json({error:"Pilihan kelas tidak valid."},{status:400});
 if(!org)return NextResponse.json({error:"Lembaga belum dipilih."},{status:400});
 const [,access,years,classes,teachers,students,studentRecords,teacherRecords,monthly]=await db.transaction([
 db`SELECT set_config('app.neon_user_id',${user},true)`,
 db`SELECT private.df_is_org_member(${user}::uuid,${org}::uuid) AS ok, private.df_org_has_feature(${org}::uuid,'module.attendance') AS feature`,
 db`SELECT id,name,is_active AS "isActive" FROM public.df_academic_years WHERE organization_id=${org}::uuid ORDER BY start_date DESC`,
 db`SELECT c.id,c.name,g.name AS "gradeName",c.academic_year_id AS "academicYearId" FROM public.df_classrooms c JOIN public.df_grade_levels g ON g.id=c.grade_level_id WHERE c.organization_id=${org}::uuid AND c.is_active ORDER BY g.sort_order,c.name`,
 db`SELECT id,full_name AS "fullName",employee_number AS "employeeNumber" FROM public.df_teachers WHERE organization_id=${org}::uuid AND employment_status='active' AND (${kind} <> 'students') ORDER BY full_name`,
 db`SELECT s.id,s.full_name AS "fullName",s.national_student_number AS "studentNumber",e.classroom_id AS "classroomId" FROM public.df_enrollments e JOIN public.df_students s ON s.id=e.student_id WHERE e.organization_id=${org}::uuid AND e.enrollment_status='active' AND s.student_status='active' AND (${kind} <> 'teachers') AND NULLIF(${classId},'') IS NOT NULL AND e.classroom_id=NULLIF(${classId},'')::uuid ORDER BY s.full_name`,
 db`SELECT student_id AS "studentId",status,check_in AS "checkIn",notes FROM public.df_student_attendance WHERE organization_id=${org}::uuid AND attendance_date=COALESCE(NULLIF(${date},'')::date,CURRENT_DATE) AND (${kind} <> 'teachers') AND NULLIF(${classId},'') IS NOT NULL AND classroom_id=NULLIF(${classId},'')::uuid`,
 db`SELECT teacher_id AS "teacherId",status,check_in AS "checkIn",check_out AS "checkOut",notes FROM public.df_teacher_attendance WHERE organization_id=${org}::uuid AND attendance_date=COALESCE(NULLIF(${date},'')::date,CURRENT_DATE) AND (${kind} <> 'students')`,
 db`SELECT status,count(*)::int AS total FROM public.df_student_attendance WHERE organization_id=${org}::uuid AND attendance_date>=date_trunc('month',CURRENT_DATE)::date GROUP BY status`
 ]);
 if(!access[0]?.ok)return NextResponse.json({error:"Akses lembaga ditolak."},{status:403});
 if(!access[0]?.feature)return NextResponse.json({error:"Modul presensi tidak termasuk paket lembaga ini."},{status:403});
 return NextResponse.json({years,classes,teachers,students,studentRecords,teacherRecords,monthly},{headers:{"Cache-Control":"no-store"}});
 }catch(e){console.error("[attendance.get]",e);return NextResponse.json({error:"Data presensi gagal dimuat."},{status:500});}
}
export async function POST(req:NextRequest){
 try{
 const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
 const b=await req.json(),org=clean(b.organizationId),kind=clean(b.kind),date=clean(b.date);
 if(!org||!validDate(date)||!["students","teachers"].includes(kind)||!Array.isArray(b.entries)||!b.entries.length||b.entries.length>500)return NextResponse.json({error:"Periksa tanggal dan daftar presensi."},{status:400});
 for(const x of b.entries){if(!clean(x.id)||!statuses.includes(clean(x.status)))return NextResponse.json({error:"Ada status presensi yang belum benar."},{status:400});}
 const payload=JSON.stringify(b.entries.map((x:any)=>({id:clean(x.id),status:clean(x.status),checkIn:clean(x.checkIn),checkOut:clean(x.checkOut),notes:clean(x.notes)})));
 const result=await db.transaction([
 db`SELECT set_config('app.neon_user_id',${user},true)`,
 db`SELECT private.df_has_org_permission(${user}::uuid,${org}::uuid,'attendance.manage') AS ok, private.df_org_has_feature(${org}::uuid,'module.attendance') AS feature`,
 ...(kind==="students"?[
 db`INSERT INTO public.df_student_attendance(organization_id,academic_year_id,classroom_id,student_id,attendance_date,status,check_in,notes,marked_by)
 SELECT ${org}::uuid,${clean(b.academicYearId)}::uuid,${clean(b.classroomId)}::uuid,x.id,${date}::date,x.status,NULLIF(x."checkIn", '')::time,NULLIF(x.notes,''),${user}::uuid
 FROM jsonb_to_recordset(${payload}::jsonb) AS x(id uuid,status text,"checkIn" text,"checkOut" text,notes text)
 WHERE EXISTS(SELECT 1 FROM public.df_enrollments e WHERE e.organization_id=${org}::uuid AND e.academic_year_id=${clean(b.academicYearId)}::uuid AND e.classroom_id=${clean(b.classroomId)}::uuid AND e.student_id=x.id AND e.enrollment_status='active') AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'attendance.manage')
 ON CONFLICT(organization_id,student_id,attendance_date) DO UPDATE SET classroom_id=EXCLUDED.classroom_id,academic_year_id=EXCLUDED.academic_year_id,status=EXCLUDED.status,check_in=EXCLUDED.check_in,notes=EXCLUDED.notes,marked_by=EXCLUDED.marked_by,updated_at=now()
 RETURNING id`
 ]:[
 db`INSERT INTO public.df_teacher_attendance(organization_id,teacher_id,attendance_date,status,check_in,check_out,notes,marked_by)
 SELECT ${org}::uuid,x.id,${date}::date,x.status,NULLIF(x."checkIn",'')::time,NULLIF(x."checkOut",'')::time,NULLIF(x.notes,''),${user}::uuid
 FROM jsonb_to_recordset(${payload}::jsonb) AS x(id uuid,status text,"checkIn" text,"checkOut" text,notes text)
 WHERE EXISTS(SELECT 1 FROM public.df_teachers t WHERE t.organization_id=${org}::uuid AND t.id=x.id AND t.employment_status='active') AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'attendance.manage')
 ON CONFLICT(organization_id,teacher_id,attendance_date) DO UPDATE SET status=EXCLUDED.status,check_in=EXCLUDED.check_in,check_out=EXCLUDED.check_out,notes=EXCLUDED.notes,marked_by=EXCLUDED.marked_by,updated_at=now()
 RETURNING id`
 ])
 ]);
 if(!result[1]?.[0]?.ok)return NextResponse.json({error:"Anda tidak memiliki izin mengelola presensi."},{status:403});
 if(!result[1]?.[0]?.feature)return NextResponse.json({error:"Modul presensi tidak termasuk paket lembaga ini."},{status:403});
 const saved=result[2]||[];if(!saved.length)return NextResponse.json({error:"Tidak ada presensi yang tersimpan. Pastikan siswa sudah masuk rombel atau guru masih aktif."},{status:400});
 return NextResponse.json({saved:saved.length,message:saved.length+" data presensi berhasil disimpan."},{status:200});
 }catch(e){console.error("[attendance.post]",e);return NextResponse.json({error:"Presensi belum dapat disimpan. Periksa data dan coba kembali."},{status:500});}
}
