import { NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";

export async function GET() {
  try {
    const { data, error } = await neonAuth.getSession();
    if (error || !data?.user?.id) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const userId = data.user.id;
    const results = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
      db`SELECT role FROM public.df_platform_admins
         WHERE user_id = ${userId}::uuid AND role = 'super_admin' LIMIT 1`,
      db`SELECT m.id, m.organization_id, o.name AS organization_name, m.status,
           COALESCE(
             json_agg(json_build_object('code', r.code, 'name', r.name))
               FILTER (WHERE r.id IS NOT NULL),
             '[]'::json
           ) AS roles
         FROM public.df_memberships m
         JOIN public.df_organizations o ON o.id = m.organization_id
         LEFT JOIN public.df_membership_roles mr ON mr.membership_id = m.id
         LEFT JOIN public.df_roles r ON r.id = mr.role_id
         WHERE m.user_id = ${userId}::uuid AND m.status = 'active'
         GROUP BY m.id, m.organization_id, o.name, m.status
         ORDER BY o.name`
    ]);

    const adminRows = results[1] as Array<{ role: string }>;
    const memberships = results[2] as Array<{
      id: string; organization_id: string; organization_name: string; status: string; roles: Array<{ code: string; name: string }>
    }>;

    return NextResponse.json({
      authenticated: true,
      user: { id: userId, email: data.user.email, name: data.user.name },
      isPlatformSuperAdmin: adminRows.length > 0,
      memberships
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { authenticated: false, error: "Sesi atau hak akses belum dapat diverifikasi." },
      { status: 500 }
    );
  }
}
