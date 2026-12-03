import "server-only";

import { db } from "@/lib/neon-auth/database";
import { requireNeonUser } from "@/lib/neon-auth/server";

type NeonQueryFunction = typeof db;
type NeonQuery = ReturnType<NeonQueryFunction>;

/**
 * Run RLS-protected queries in one Neon HTTP transaction.
 * The transaction-local identity is set before the requested queries execute.
 * Never accept the Neon user ID from client input.
 */
export async function withNeonUserTransaction<T extends NeonQuery[]>(
  buildQueries: (sql: NeonQueryFunction) => T
) {
  const user = await requireNeonUser();
  const queries = buildQueries(db);

  const results = await db.transaction([
    db`SELECT set_config('app.neon_user_id', ${user.id}, true)`,
    ...queries
  ]);

  return results.slice(1) as { [K in keyof T]: Awaited<T[K]> };
}
