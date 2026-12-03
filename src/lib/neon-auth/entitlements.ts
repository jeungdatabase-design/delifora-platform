import "server-only";

import { db } from "@/lib/neon-auth/database";

export type OrganizationEntitlement = {
  feature_code: string;
  is_enabled: boolean;
  limit_value: Record<string, unknown>;
  feature_type: "module" | "capability" | "limit";
};

export async function getOrganizationEntitlements(userId: string, organizationId: string) {
  const results = await db.transaction([
    db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
    db`SELECT feature_code, is_enabled, limit_value, feature_type
       FROM private.df_get_org_entitlements(${organizationId}::uuid)
       ORDER BY feature_type, feature_code`
  ]);

  return results[1] as OrganizationEntitlement[];
}

export async function organizationHasFeature(
  userId: string,
  organizationId: string,
  featureCode: string
) {
  const results = await db.transaction([
    db`SELECT set_config('app.neon_user_id', ${userId}, true)`,
    db`SELECT private.df_org_has_feature(${organizationId}::uuid, ${featureCode}) AS allowed`
  ]);

  const rows = results[1] as Array<{ allowed: boolean }>;
  return rows[0]?.allowed === true;
}

export async function getOrganizationLimit(
  userId: string,
  organizationId: string,
  limitCode: string
): Promise<number | null> {
  const entitlements = await getOrganizationEntitlements(userId, organizationId);
  const item = entitlements.find(
    entitlement => entitlement.feature_type === "limit" &&
      entitlement.feature_code === limitCode &&
      entitlement.is_enabled
  );
  const value = item?.limit_value?.value;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Call after reading the current usage from the relevant tenant-scoped table.
 * The caller must perform the count and the write in a transaction/atomic
 * database operation to prevent concurrent requests exceeding the quota.
 */
export function assertWithinLimit(limit: number | null, currentUsage: number) {
  if (limit === null) {
    throw new Error("Batas penggunaan untuk paket ini tidak tersedia.");
  }
  if (!Number.isFinite(currentUsage) || currentUsage < 0) {
    throw new Error("Data penggunaan tidak valid.");
  }
  if (currentUsage >= limit) {
    throw new Error("Batas paket telah tercapai. Silakan tingkatkan paket atau hapus data yang tidak diperlukan.");
  }
}
