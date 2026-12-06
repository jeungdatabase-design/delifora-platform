import { NextRequest, NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const authBaseUrl = process.env.NEON_AUTH_BASE_URL;
if (!authBaseUrl) {
  throw new Error("NEON_AUTH_BASE_URL belum dikonfigurasi pada server.");
}

const authUrl = new URL(authBaseUrl);
const jwks = createRemoteJWKSet(
  new URL(`${authUrl.toString().replace(/\/$/, "")}/.well-known/jwks.json`)
);

// Better Auth signs the session JWT with its configured base URL as issuer.
// Keep the path component: Neon Auth's base URL is not just its hostname.
const issuer = authUrl.toString().replace(/\/$/, "");

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  try {
    const token = authorization.slice("Bearer ".length).trim();
    if (!token) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, jwks, { issuer });
    if (typeof payload.sub !== "string" || !payload.sub) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const userId = payload.sub;
    const results = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT role FROM public.df_platform_admins
         WHERE user_id = ${userId}::uuid AND role = 'super_admin' LIMIT 1`,
      db`SELECT m.id, m.organization_id, o.name AS organization_name, m.status,
           COALESCE(
             json_agg(DISTINCT jsonb_build_object('code', r.code, 'name', r.name))
               FILTER (WHERE r.id IS NOT NULL),
             '[]'::json
           ) AS roles,
           CASE WHEN sub.plan_code IS NULL THEN NULL ELSE json_build_object(
             'planCode', sub.plan_code,
             'planName', sub.plan_name,
             'status', sub.effective_status,
             'trialEndsAt', sub.trial_ends_at,
             'endsAt', sub.ends_at,
             'daysRemaining', sub.days_remaining
           ) END AS subscription,
           COALESCE(ent.items::text, '[]')::json AS entitlements
         FROM public.df_memberships m
         JOIN public.df_organizations o ON o.id = m.organization_id
         LEFT JOIN public.df_membership_roles mr ON mr.membership_id = m.id
         LEFT JOIN public.df_roles r ON r.id = mr.role_id
         LEFT JOIN LATERAL (
           SELECT p.code AS plan_code, p.name AS plan_name, s.status,
             s.trial_ends_at, s.ends_at,
             CASE
               WHEN s.status = 'trial' AND s.trial_ends_at <= now() THEN 'expired'
               WHEN s.status = 'active' AND s.ends_at IS NOT NULL AND s.ends_at <= now() THEN 'expired'
               ELSE s.status
             END AS effective_status,
             CASE
               WHEN s.status = 'trial' AND s.trial_ends_at IS NOT NULL
                 THEN GREATEST(CEIL(EXTRACT(EPOCH FROM (s.trial_ends_at - now())) / 86400), 0)::integer
               WHEN s.status = 'active' AND s.ends_at IS NOT NULL
                 THEN GREATEST(CEIL(EXTRACT(EPOCH FROM (s.ends_at - now())) / 86400), 0)::integer
               ELSE NULL
             END AS days_remaining
           FROM public.df_subscriptions s
           JOIN public.df_plans p ON p.id = s.plan_id
           WHERE s.organization_id = m.organization_id
           ORDER BY s.created_at DESC
           LIMIT 1
         ) sub ON true
         LEFT JOIN LATERAL (
           SELECT json_agg(json_build_object(
             'code', e.feature_code,
             'enabled', e.is_enabled,
             'type', e.feature_type,
             'limit', e.limit_value
           ) ORDER BY e.feature_code) AS items
           FROM private.df_get_org_entitlements(m.organization_id) e
         ) ent ON true
         WHERE m.user_id = ${userId}::uuid AND m.status = 'active'
         GROUP BY m.id, m.organization_id, o.name, m.status,
           sub.plan_code, sub.plan_name, sub.effective_status,
           sub.trial_ends_at, sub.ends_at, sub.days_remaining, ent.items::text
         ORDER BY o.name`
    ]);

    const adminRows = results[1] as Array<{ role: string }>;
    const memberships = results[2];

    return NextResponse.json({
      authenticated: true,
      user: {
        id: userId,
        email: typeof payload.email === "string" ? payload.email : null,
        name: typeof payload.name === "string" ? payload.name : null
      },
      isPlatformSuperAdmin: adminRows.length > 0,
      memberships
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { authenticated: false, error: "Token tidak valid atau sudah kedaluwarsa." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
}
