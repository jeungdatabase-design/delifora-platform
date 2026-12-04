import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const clean = (v: unknown) => typeof v === "string" ? v.trim() : "";
export async function POST(req: NextRequest) {
  try {
    const { data, error } = await neonAuth.getSession();
    const uid = data?.user?.id;
    if (error || !uid) return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });
    const body = await req.json();
    const org = clean(body.organizationId), teacherId = clean(body.teacherId);
    if (!org || !teacherId) return NextResponse.json({ error: "Data guru belum lengkap." }, { status: 400 });
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const [, permission, teacher, , inserted] = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${uid}, true)`,
      db`SELECT private.df_has_org_permission(${uid}::uuid, ${org}::uuid, 'teachers.manage') AS ok`,
      db`SELECT id FROM public.df_teachers WHERE id=${teacherId}::uuid AND organization_id=${org}::uuid AND employment_status='active' AND NULLIF(btrim(employee_number), '') IS NOT NULL`,
      db`UPDATE public.df_teacher_qr_tokens SET revoked_at=now()
         WHERE organization_id=${org}::uuid AND teacher_id=${teacherId}::uuid AND revoked_at IS NULL
           AND private.df_has_org_permission(${uid}::uuid, ${org}::uuid, 'teachers.manage') AND EXISTS(SELECT 1 FROM public.df_teachers WHERE id=${teacherId}::uuid AND organization_id=${org}::uuid AND employment_status='active' AND NULLIF(btrim(employee_number), '') IS NOT NULL)`,
      db`INSERT INTO public.df_teacher_qr_tokens(organization_id,teacher_id,token_hash,created_by)
         SELECT ${org}::uuid,${teacherId}::uuid,${tokenHash},${uid}::uuid
         WHERE private.df_has_org_permission(${uid}::uuid,${org}::uuid,'teachers.manage')
           AND EXISTS(SELECT 1 FROM public.df_teachers WHERE id=${teacherId}::uuid AND organization_id=${org}::uuid AND employment_status='active' AND NULLIF(btrim(employee_number), '') IS NOT NULL)
         RETURNING id`
    ]);
    if (!permission[0]?.ok) return NextResponse.json({ error: "Tidak memiliki izin mengelola data guru." }, { status: 403 });
    if (!teacher.length || !inserted.length) return NextResponse.json({ error: "Guru tidak ditemukan, tidak aktif, atau nomor pegawai belum diisi." }, { status: 400 });
    return NextResponse.json({ token: rawToken, message: "QR guru berhasil dibuat." }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    console.error("[teachers.qr.post]", error);
    return NextResponse.json({ error: "QR guru belum dapat dibuat." }, { status: 500 });
  }
}
