import "server-only";

import { db } from "@/lib/neon-auth/database";
import { requireNeonUser } from "@/lib/neon-auth/server";

type NeonQueryFunction = typeof db;
type NeonQuery = ReturnType<NeonQueryFunction>;

/**
 * Run every row-level-security query in one Neon HTTP transaction.
 * The transaction-local identity is set before the requested queries execute.
 * Never accept the Neon user ID from client input.
 */
export async function withNeonUserTransaction<T extends NeonQuery[]>(
  buildQueries: (sql: NeonQueryFunction) => T
) {
  const user = await requireNeonUser();

  const results = await db.transaction((tx) => [
    tx`SELECT set_config('app.neon_user_id', ${user.id}, true)`,
    ...buildQueries(tx)
  ]);

  return results.slice(1) as { [K in keyof T]: Awaited<T[K]> };
}
