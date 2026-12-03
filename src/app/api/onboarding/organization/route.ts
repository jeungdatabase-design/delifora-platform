import { NextRequest, NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";

const allowedTypes = new Set(["madrasah", "school", "course", "other"]);

function makeSlug(value: string) {
  const base = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "lembaga";
  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

export async function POST(request: NextRequest) {
  try {
    const { data, error } = await neonAuth.getSession();
    if (error || !data?.user?.id) {
      return NextResponse.json({ error: "Sesi pendaftaran tidak ditemukan. Silakan masuk kembali." }, { status: 401 });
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

    const userId = data.user.id;
    const existing = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT id FROM public.df_memberships WHERE user_id = ${userId}::uuid AND status = 'active' LIMIT 1`
    ]);
    const memberships = existing[1] as Array<{ id: string }>;
    if (memberships.length) {
      return NextResponse.json({ alreadyRegistered: true }, { status: 200 });
    }

    const slug = makeSlug(name);
    const provisioned = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT organization_id, organization_slug FROM private.df_provision_organization(
        ${userId}::uuid, ${name}, ${slug}, ${institutionType}
      )`
    ]);
    const created = provisioned[1] as Array<{ organization_id: string; organization_slug: string }>;

    if (!created.length) {
      return NextResponse.json({ error: "Akun belum dapat diverifikasi untuk membuat lembaga. Silakan masuk kembali." }, { status: 403 });
    }

    return NextResponse.json({
      success: true,
      organizationId: created[0].organization_id,
      organizationSlug: created[0].organization_slug
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: "Lembaga belum berhasil dibuat. Silakan masuk dan coba lagi." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
