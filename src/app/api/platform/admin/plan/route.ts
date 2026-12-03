import { NextRequest, NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { data, error } = await neonAuth.getSession();
    if (error || !data?.user?.id) return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 401 });

    const body = await request.json() as {
      planId?: unknown; priceAmount?: unknown; trialDays?: unknown; isActive?: unknown;
    };
    const planId = typeof body.planId === "string" ? body.planId : "";
    const priceAmount = Number(body.priceAmount);
    const trialDays = Number(body.trialDays);
    const isActive = body.isActive;

    if (!/^[0-9a-f-]{36}$/i.test(planId) || !Number.isSafeInteger(priceAmount) || priceAmount < 0 ||
        !Number.isInteger(trialDays) || trialDays < 0 || trialDays > 90 || typeof isActive !== "boolean") {
      return NextResponse.json({ error: "Data paket tidak valid." }, { status: 400 });
    }

    const userId = data.user.id;
    const result = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT public.df_admin_update_plan(
        ${planId}::uuid,${priceAmount}::bigint,${trialDays}::integer,${isActive}::boolean
      )`
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    const dbError = error as { message?: unknown; code?: unknown };
    if (typeof dbError?.message === "string" && dbError.message.includes("Akses Super Admin")) {
      return NextResponse.json({ error: "Akses Super Admin diperlukan." }, { status: 403 });
    }
    console.error("[platform.admin.plan] failed", { code: dbError?.code });
    return NextResponse.json({ error: "Paket belum berhasil diperbarui." }, { status: 500 });
  }
}
