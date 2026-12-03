import { NextRequest, NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { data, error } = await neonAuth.getSession();
    if (error || !data?.user?.id) return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 401 });

    const body = await request.json() as { planId?: unknown; featureCode?: unknown; enabled?: unknown };
    const planId = typeof body.planId === "string" ? body.planId : "";
    const featureCode = typeof body.featureCode === "string" ? body.featureCode : "";
    if (!/^[0-9a-f-]{36}$/i.test(planId) || featureCode.length < 3 || featureCode.length > 120 ||
        typeof body.enabled !== "boolean") {
      return NextResponse.json({ error: "Pengaturan fitur tidak valid." }, { status: 400 });
    }

    const userId = data.user.id;
    await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT public.df_admin_set_plan_feature(
        ${planId}::uuid,${featureCode},${body.enabled}::boolean
      )`
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    const dbError = error as { message?: unknown; code?: unknown };
    if (typeof dbError?.message === "string" && dbError.message.includes("Akses Super Admin")) {
      return NextResponse.json({ error: "Akses Super Admin diperlukan." }, { status: 403 });
    }
    console.error("[platform.admin.feature] failed", { code: dbError?.code });
    return NextResponse.json({ error: "Fitur paket belum berhasil diperbarui." }, { status: 500 });
  }
}
