import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";

export async function POST(req: NextRequest) {
  try {
    const { data, error } = await neonAuth.getSession();
    const uid = data?.user?.id;
    if (error || !uid) return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });

    const body = await req.json();
    const org = clean(body.organizationId);
    const studentId = clean(body.studentId);
    if (!org || !studentId) return NextResponse.json({ error: "Data siswa belum lengkap." }, { status: 400 });

    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");

    const [, permissionRows, studentRows, revokeRows, insertRows] = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${uid}, true)`,
      db`SELECT private.df_has_org_permission(${uid}::uuid, ${org}::uuid, 'students.manage') AS ok`,
      db`SELECT id FROM public.df_students WHERE id = ${studentId}::uuid AND organization_id = ${org}::uuid AND student_status = 'active' AND NULLIF(btrim(national_student_number), '') IS NOT NULL`,
      db`UPDATE public.df_student_qr_tokens SET revoked_at = now() WHERE organization_id = ${org}::uuid AND student_id = ${studentId}::uuid AND revoked_at IS NULL AND private.df_has_org_permission(${uid}::uuid, ${org}::uuid, 'students.manage') AND EXISTS (SELECT 1 FROM public.df_students WHERE id = ${studentId}::uuid AND organization_id = ${org}::uuid AND student_status = 'active' AND NULLIF(btrim(national_student_number), '') IS NOT NULL)`,
      db`INSERT INTO public.df_student_qr_tokens (organization_id, student_id, token_hash, created_by)
         SELECT ${org}::uuid, ${studentId}::uuid, ${tokenHash}, ${uid}::uuid
         WHERE private.df_has_org_permission(${uid}::uuid, ${org}::uuid, 'students.manage')
           AND EXISTS (SELECT 1 FROM public.df_students WHERE id = ${studentId}::uuid AND organization_id = ${org}::uuid AND student_status = 'active' AND NULLIF(btrim(national_student_number), '') IS NOT NULL)
         RETURNING id`
    ]);

    if (!permissionRows[0]?.ok) return NextResponse.json({ error: "Tidak memiliki izin mengelola kartu siswa." }, { status: 403 });
    if (!studentRows.length || !insertRows.length) return NextResponse.json({ error: "Siswa tidak ditemukan, tidak aktif, atau NISN belum diisi." }, { status: 400 });

    return NextResponse.json({ token: rawToken, message: "QR berhasil dibuat." }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    console.error("[students.qr.post]", error);
    return NextResponse.json({ error: "QR belum dapat dibuat. Silakan coba kembali." }, { status: 500 });
  }
}
