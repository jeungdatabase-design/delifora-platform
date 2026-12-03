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
      db`SELECT m.id, m.organization_id, o.name AS organization_name, m.status
         FROM public.df_memberships m
         JOIN public.df_organizations o ON o.id = m.organization_id
         WHERE m.user_id = ${userId}::uuid AND m.status = 'active'
         ORDER BY o.name`
    ]);

    const adminRows = results[1] as Array<{ role: string }>;
    const memberships = results[2] as Array<{
      id: string; organization_id: string; organization_name: string; status: string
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
