import {NextRequest,NextResponse} from "next/server";
import {neonAuth} from "@/lib/neon-auth/server";
import {db} from "@/lib/neon-auth/database";
export const runtime="nodejs";export const dynamic="force-dynamic";
const clean=(v:unknown)=>typeof v==="string"?v.trim():"";
async function getUser(){const {data,error}=await neonAuth.getSession();return error||!data?.user?.id?null:data.user.id;}
export async function GET(req:NextRequest){
 try{
 const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
 const org=clean(req.nextUrl.searchParams.get("organizationId"));const q=clean(req.nextUrl.searchParams.get("q"));
 if(!org)return NextResponse.json({error:"Lembaga belum dipilih."},{status:400});
 const [,access,rows]=await db.transaction([
 db`SELECT set_config('app.neon_user_id',${user},true)`,
 db`SELECT private.df_is_org_member(${user}::uuid,${org}::uuid) AS ok`,
 db`SELECT id,employee_number AS "employeeNumber",full_name AS "fullName",gender,phone,email,employment_status AS "employmentStatus" FROM public.df_teachers WHERE organization_id=${org}::uuid AND (${q}='' OR full_name ILIKE '%'||${q}||'%' OR COALESCE(employee_number,'') ILIKE '%'||${q}||'%') ORDER BY full_name LIMIT 500`
 ]);
 if(!access[0]?.ok)return NextResponse.json({error:"Akses lembaga ditolak."},{status:403});
 return NextResponse.json({teachers:rows},{headers:{"Cache-Control":"no-store"}});
 }catch(e){console.error("[teachers.get]",e);return NextResponse.json({error:"Data guru gagal dimuat."},{status:500});}
}
export async function POST(req:NextRequest){
 try{
 const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
 const b=await req.json(),org=clean(b.organizationId),name=clean(b.fullName);
 if(!org||!name)return NextResponse.json({error:"Nama guru wajib diisi."},{status:400});
 const result=await db.transaction([
 db`SELECT set_config('app.neon_user_id',${user},true)`,
 db`SELECT private.df_has_org_permission(${user}::uuid,${org}::uuid,'teachers.manage') AS ok`,
 db`INSERT INTO public.df_teachers(organization_id,employee_number,full_name,gender,phone,email,employment_status) SELECT ${org}::uuid,NULLIF(${clean(b.employeeNumber)},''),${name},NULLIF(${clean(b.gender)},''),NULLIF(${clean(b.phone)},''),NULLIF(${clean(b.email)},''),COALESCE(NULLIF(${clean(b.employmentStatus)},''),'active') WHERE private.df_has_org_permission(${user}::uuid,${org}::uuid,'teachers.manage') AND (SELECT count(*) FROM public.df_teachers WHERE organization_id=${org}::uuid) < COALESCE((SELECT NULLIF(limit_value->>'value','')::integer FROM private.df_get_org_entitlements(${org}::uuid) WHERE feature_code='limit.teachers' AND is_enabled),0) RETURNING id`
 ]);
 if(!result[1]?.[0]?.ok)return NextResponse.json({error:"Anda tidak memiliki izin mengelola data guru."},{status:403});
 if(!result[2]?.length)return NextResponse.json({error:"Batas guru pada paket lembaga telah tercapai atau fitur belum tersedia."},{status:403});
 return NextResponse.json({id:result[2][0].id,message:"Data guru berhasil ditambahkan."},{status:201});
 }catch(e){const code=(e as {code?:string}).code;if(code==="23505")return NextResponse.json({error:"Nomor pegawai sudah digunakan."},{status:409});console.error("[teachers.post]",e);return NextResponse.json({error:"Data guru belum dapat disimpan."},{status:500});}
}
export async function PATCH(req:NextRequest){
 try{
 const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
 const b=await req.json(),org=clean(b.organizationId),id=clean(b.id),name=clean(b.fullName);
 if(!org||!id||!name)return NextResponse.json({error:"Data perubahan belum lengkap."},{status:400});
 const result=await db.transaction([
 db`SELECT set_config('app.neon_user_id',${user},true)`,
 db`SELECT private.df_has_org_permission(${user}::uuid,${org}::uuid,'teachers.manage') AS ok`,
 db`UPDATE public.df_teachers SET employee_number=NULLIF(${clean(b.employeeNumber)},''),full_name=${name},gender=NULLIF(${clean(b.gender)},''),phone=NULLIF(${clean(b.phone)},''),email=NULLIF(${clean(b.email)},''),employment_status=COALESCE(NULLIF(${clean(b.employmentStatus)},''),'active'),updated_at=now() WHERE id=${id}::uuid AND organization_id=${org}::uuid AND private.df_has_org_permission(${user}::uuid,${org}::uuid,'teachers.manage') RETURNING id`
 ]);
 if(!result[1]?.[0]?.ok)return NextResponse.json({error:"Anda tidak memiliki izin mengelola data guru."},{status:403});
 if(!result[2]?.length)return NextResponse.json({error:"Data guru tidak ditemukan."},{status:404});
 return NextResponse.json({message:"Data guru berhasil diperbarui."});
 }catch(e){console.error("[teachers.patch]",e);return NextResponse.json({error:"Perubahan data guru gagal."},{status:500});}
}
export async function DELETE(req:NextRequest){
 try{
 const user=await getUser();if(!user)return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
 const org=clean(req.nextUrl.searchParams.get("organizationId")),id=clean(req.nextUrl.searchParams.get("id"));
 if(!org||!id)return NextResponse.json({error:"Data belum lengkap."},{status:400});
 const result=await db.transaction([
 db`SELECT set_config('app.neon_user_id',${user},true)`,
 db`SELECT private.df_has_org_permission(${user}::uuid,${org}::uuid,'teachers.manage') AS ok`,
 db`UPDATE public.df_teachers SET employment_status='inactive',updated_at=now() WHERE id=${id}::uuid AND organization_id=${org}::uuid RETURNING id`
 ]);
 if(!result[1]?.[0]?.ok)return NextResponse.json({error:"Anda tidak memiliki izin."},{status:403});
 if(!result[2]?.length)return NextResponse.json({error:"Data guru tidak ditemukan."},{status:404});
 return NextResponse.json({message:"Guru dinonaktifkan. Riwayat datanya tetap tersimpan."});
 }catch(e){console.error("[teachers.delete]",e);return NextResponse.json({error:"Data guru belum dapat dinonaktifkan."},{status:500});}
}