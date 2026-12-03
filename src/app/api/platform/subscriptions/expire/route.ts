import { NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Administrative maintenance endpoint.
 * It is intentionally unavailable to ordinary organization members.
 * A scheduler can call a dedicated service endpoint after the production
 * secret and deployment policy have been configured.
 */
export async function POST() {
  try {
    const { data, error } = await neonAuth.getSession();
    const userId = data?.user?.id;

    if (error || !userId) {
      return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
    }

    const results = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT EXISTS (
        SELECT 1 FROM public.df_platform_admins
        WHERE user_id = ${userId}::uuid AND role = 'super_admin'
      ) AS allowed`,
      db`SELECT expired_trials, expired_active
        FROM private.df_expire_subscriptions()`
    ]);

    const authorization = results[1] as Array<{ allowed: boolean }>;
    if (authorization[0]?.allowed !== true) {
      return NextResponse.json({ error: "Akses administrator platform diperlukan." }, { status: 403 });
    }

    const outcome = results[2] as Array<{
      expired_trials: number | string;
      expired_active: number | string;
    }>;

    return NextResponse.json({
      success: true,
      expiredTrials: Number(outcome[0]?.expired_trials ?? 0),
      expiredActive: Number(outcome[0]?.expired_active ?? 0)
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: "Proses pembaruan langganan belum dapat dijalankan." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
