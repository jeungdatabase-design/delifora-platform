import { NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";

export async function GET() {
  const requestId = crypto.randomUUID();
  try {
    const { data, error } = await neonAuth.getSession();
    if (error || !data?.user?.id) {
      return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 401 });
    }

    const userId = data.user.id;
    const results = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT role FROM public.df_platform_admins
         WHERE user_id = ${userId}::uuid AND role = 'super_admin' LIMIT 1`,
      db`SELECT
        (SELECT count(*)::int FROM public.df_organizations) AS organizations,
        (SELECT count(*)::int FROM public.df_subscriptions WHERE status='trial' AND trial_ends_at > now()) AS trials,
        (SELECT count(*)::int FROM public.df_subscriptions WHERE status='active') AS active_subscriptions,
        (SELECT count(*)::int FROM public.df_plans) AS plans`,
      db`SELECT o.id,o.name,o.slug,o.institution_type,o.status,o.created_at,
          sub.subscription_status,sub.plan_name,sub.trial_ends_at,sub.ends_at
        FROM public.df_organizations o
        LEFT JOIN LATERAL (
          SELECT s.status AS subscription_status,p.name AS plan_name,s.trial_ends_at,s.ends_at
          FROM public.df_subscriptions s
          JOIN public.df_plans p ON p.id=s.plan_id
          WHERE s.organization_id=o.id
          ORDER BY s.created_at DESC LIMIT 1
        ) sub ON true
        ORDER BY o.created_at DESC LIMIT 100`,
      db`SELECT s.id,s.status,s.starts_at,s.trial_ends_at,s.ends_at,s.created_at,
          o.name AS organization_name,p.name AS plan_name,p.code AS plan_code,p.price_amount
        FROM public.df_subscriptions s
        JOIN public.df_organizations o ON o.id=s.organization_id
        JOIN public.df_plans p ON p.id=s.plan_id
        ORDER BY s.created_at DESC LIMIT 100`,
      db`SELECT p.id,p.code,p.name,p.description,p.price_amount,p.currency,p.billing_interval,p.trial_days,p.is_active,
          COALESCE(json_agg(json_build_object(
            'feature_code',pf.feature_code,'name',fc.name,'feature_type',fc.feature_type,
            'is_enabled',pf.is_enabled,'limit_value',pf.limit_value
          ) ORDER BY fc.sort_order) FILTER (WHERE pf.feature_code IS NOT NULL),'[]'::json) AS features
        FROM public.df_plans p
        LEFT JOIN public.df_plan_features pf ON pf.plan_id=p.id
        LEFT JOIN public.df_feature_catalog fc ON fc.feature_code=pf.feature_code
        GROUP BY p.id
        ORDER BY p.price_amount`
    ]);

    const admins = results[1] as Array<{ role: string }>;
    if (!admins.length) {
      return NextResponse.json({ error: "Akses Super Admin diperlukan." }, { status: 403 });
    }

    return NextResponse.json({
      user: { email: data.user.email, name: data.user.name },
      summary: (results[2] as Array<Record<string, number>>)[0] ?? {},
      organizations: results[3],
      subscriptions: results[4],
      plans: results[5]
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const safeError = error as { code?: unknown; name?: unknown };
    console.error("[platform.admin.overview] failed", {
      requestId,
      errorName: typeof safeError?.name === "string" ? safeError.name : "UnknownError",
      errorCode: typeof safeError?.code === "string" ? safeError.code : undefined
    });
    return NextResponse.json({ error: "Data administrasi belum dapat dimuat.", requestId }, { status: 500 });
  }
}
