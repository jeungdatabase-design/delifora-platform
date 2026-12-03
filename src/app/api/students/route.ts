import { NextRequest, NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function userContext() {
  const { data, error } = await neonAuth.getSession();
  if (error || !data?.user?.id) return null;
  return data.user.id;
}
async function permitted(userId: string, orgId: string) {
  const rows = await db`WITH ctx AS (SELECT set_config('app.neon_user_id', ${userId}, true)) SELECT private.df_has_org_permission(${userId}::uuid, ${orgId}::uuid, 'students.manage') AS ok FROM ctx`;
  return Boolean(rows[0]?.ok);
}
const s = (v: unknown) => typeof v === "string" ? v.trim() : "";

export async function GET(req: NextRequest) {
  try {
    const uid = await userContext();
    if (!uid) return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });
    const org = req.nextUrl.searchParams.get("organizationId") || "";
    const q = req.nextUrl.searchParams.get("q") || "";
    if (!org) return NextResponse.json({ error: "Lembaga belum dipilih." }, { status: 400 });
    const member = await db`WITH ctx AS (SELECT set_config('app.neon_user_id', ${uid}, true)) SELECT private.df_is_org_member(${uid}::uuid, ${org}::uuid) AS ok FROM ctx`;
    if (!member[0]?.ok) return NextResponse.json({ error: "Akses lembaga ditolak." }, { status: 403 });
    const students = await db`WITH ctx AS (SELECT set_config('app.neon_user_id', ${uid}, true)) SELECT s.id, s.student_number AS "studentNumber", national_student_number AS "nationalStudentNumber", s.full_name AS "fullName", s.gender, s.birth_place AS "birthPlace", s.birth_date AS "birthDate", s.address, s.phone, s.student_status AS "studentStatus" FROM public.df_students s CROSS JOIN ctx WHERE s.organization_id=${org}::uuid AND (${q}='' OR s.full_name ILIKE '%'||${q}||'%' OR COALESCE(s.student_number,'') ILIKE '%'||${q}||'%') ORDER BY s.full_name LIMIT 200`;
    return NextResponse.json({ students }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { console.error("[students.get]", e); return NextResponse.json({ error: "Data siswa gagal dimuat." }, { status: 500 }); }
}
export async function POST(req: NextRequest) {
  try {
    const uid = await userContext();
    if (!uid) return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });
    const b = await req.json();
    const org=s(b.organizationId), name=s(b.fullName);
    if (!org || !name) return NextResponse.json({ error: "Nama peserta didik wajib diisi." }, { status: 400 });
    if (!await permitted(uid,org)) return NextResponse.json({ error: "Tidak memiliki izin mengelola peserta didik." }, { status: 403 });
    const rows=await db`WITH ctx AS (SELECT set_config('app.neon_user_id', ${uid}, true)) INSERT INTO public.df_students (organization_id,student_number,national_student_number,full_name,gender,birth_place,birth_date,address,phone,student_status) SELECT ${org}::uuid,NULLIF(${s(b.studentNumber)},''),NULLIF(${s(b.nationalStudentNumber)},''),${name},NULLIF(${s(b.gender)},''),NULLIF(${s(b.birthPlace)},''),NULLIF(${s(b.birthDate)},'')::date,NULLIF(${s(b.address)},''),NULLIF(${s(b.phone)},''),COALESCE(NULLIF(${s(b.studentStatus)},''),'active') FROM ctx RETURNING id`;
    return NextResponse.json({ id: rows[0].id, message: "Peserta didik berhasil ditambahkan." }, { status: 201 });
  } catch(e) { const code=(e as {code?:string})?.code; if(code==="23505") return NextResponse.json({error:"NIS atau NISN sudah digunakan."},{status:409}); console.error("[students.post]",e); return NextResponse.json({error:"Data belum dapat disimpan."},{status:500}); }
}
export async function PATCH(req: NextRequest) {
  try {
    const uid=await userContext(); if(!uid) return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
    const b=await req.json(), org=s(b.organizationId), id=s(b.id), name=s(b.fullName);
    if(!org||!id||!name) return NextResponse.json({error:"Data perubahan belum lengkap."},{status:400});
    if(!await permitted(uid,org)) return NextResponse.json({error:"Tidak memiliki izin mengelola peserta didik."},{status:403});
    const rows=await db`WITH ctx AS (SELECT set_config('app.neon_user_id', ${uid}, true)) UPDATE public.df_students SET student_number=NULLIF(${s(b.studentNumber)},''),national_student_number=NULLIF(${s(b.nationalStudentNumber)},''),full_name=${name},gender=NULLIF(${s(b.gender)},''),birth_place=NULLIF(${s(b.birthPlace)},''),birth_date=NULLIF(${s(b.birthDate)},'')::date,address=NULLIF(${s(b.address)},''),phone=NULLIF(${s(b.phone)},''),student_status=COALESCE(NULLIF(${s(b.studentStatus)},''),'active'),updated_at=now() WHERE id=${id}::uuid AND organization_id=${org}::uuid AND EXISTS (SELECT 1 FROM ctx) RETURNING id`;
    if(!rows.length) return NextResponse.json({error:"Data tidak ditemukan."},{status:404});
    return NextResponse.json({message:"Data berhasil diperbarui."});
  } catch(e) { const code=(e as {code?:string})?.code; if(code==="23505") return NextResponse.json({error:"NIS atau NISN sudah digunakan."},{status:409}); console.error("[students.patch]",e); return NextResponse.json({error:"Perubahan gagal disimpan."},{status:500}); }
}
export async function DELETE(req: NextRequest) {
  try {
    const uid=await userContext(); if(!uid) return NextResponse.json({error:"Silakan masuk kembali."},{status:401});
    const org=req.nextUrl.searchParams.get("organizationId")||"", id=req.nextUrl.searchParams.get("id")||"";
    if(!org||!id) return NextResponse.json({error:"Data belum lengkap."},{status:400});
    if(!await permitted(uid,org)) return NextResponse.json({error:"Tidak memiliki izin mengelola peserta didik."},{status:403});
    const rows=await db`WITH ctx AS (SELECT set_config('app.neon_user_id', ${uid}, true)) DELETE FROM public.df_students WHERE id=${id}::uuid AND organization_id=${org}::uuid AND EXISTS (SELECT 1 FROM ctx) RETURNING id`;
    if(!rows.length) return NextResponse.json({error:"Data tidak ditemukan."},{status:404});
    return NextResponse.json({message:"Peserta didik berhasil dihapus."});
  } catch(e) { console.error("[students.delete]",e); return NextResponse.json({error:"Data tidak dapat dihapus karena masih digunakan atau terjadi kendala."},{status:409}); }
}