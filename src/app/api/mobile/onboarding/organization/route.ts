import { NextRequest, NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const authBaseUrl = process.env.NEON_AUTH_BASE_URL;
if (!authBaseUrl) throw new Error("NEON_AUTH_BASE_URL belum dikonfigurasi.");
const authUrl = new URL(authBaseUrl);
const issuer = authUrl.toString().replace(/\/$/, "");
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
const allowedTypes = new Set(["madrasah", "school", "course", "other"]);

function makeSlug(value: string) {
  const base = value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    .slice(0, 48) || "lembaga";
  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  try {
    const authorization = request.headers.get("authorization") ?? "";
    if (!authorization.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Sesi tidak ditemukan. Silakan masuk kembali." }, { status: 401 });
    }
    const { payload } = await jwtVerify(authorization.slice(7).trim(), jwks, { issuer });
    if (typeof payload.sub !== "string" || !payload.sub) {
      return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
    }

    const body = await request.json() as { name?: unknown; institutionType?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const institutionType = typeof body.institutionType === "string" ? body.institutionType : "madrasah";
    if (name.length < 3 || name.length > 150) {
      return NextResponse.json({ error: "Nama lembaga harus terdiri dari 3–150 karakter." }, { status: 400 });
    }
    if (!allowedTypes.has(institutionType)) {
      return NextResponse.json({ error: "Jenis lembaga tidak valid." }, { status: 400 });
    }

    const userId = payload.sub;
    const existing = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT id FROM public.df_memberships WHERE user_id = ${userId}::uuid AND status = 'active' LIMIT 1`
    ]);
    if ((existing[1] as Array<{id:string}>).length) {
      return NextResponse.json({ alreadyRegistered: true }, { status: 200 });
    }

    const created = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT organization_id, organization_slug FROM private.df_provision_organization(
        ${userId}::uuid, ${name}, ${makeSlug(name)}, ${institutionType}
      )`
    ]);
    const rows = created[1] as Array<{organization_id:string;organization_slug:string}>;
    if (!rows.length) {
      return NextResponse.json({ error: "Akun belum memiliki izin membuat lembaga." }, { status: 403 });
    }
    return NextResponse.json({ success: true, organizationId: rows[0].organization_id,
      organizationSlug: rows[0].organization_slug }, { status: 201,
      headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const e = error as { code?: unknown; name?: unknown };
    console.error("[mobile.onboarding] failed", { requestId,
      errorName: typeof e?.name === "string" ? e.name : "UnknownError",
      errorCode: typeof e?.code === "string" ? e.code : undefined });
    return NextResponse.json({ error: "Pendaftaran lembaga belum berhasil. Silakan coba lagi.", requestId },
      { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
