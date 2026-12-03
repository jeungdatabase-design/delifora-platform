import "server-only";

import { db } from "@/lib/neon-auth/database";
import { requireNeonUser } from "@/lib/neon-auth/server";
import { organizationHasFeature } from "@/lib/neon-auth/entitlements";

/**
 * Delifora uses the Neon Auth UUID as the canonical platform user ID.
 * No legacy identity mapping or Supabase user ID is involved.
 */
export async function getPlatformUser() {
  const user = await requireNeonUser();
  return { user, platformUserId: user.id };
}

export async function requireOrganizationMembership(organizationId: string) {
  if (!organizationId) throw new Error("Lembaga tidak valid.");

  const { user, platformUserId } = await getPlatformUser();
  const rows = await db`
    SELECT private.df_is_org_member(
      ${user.id}::uuid,
      ${organizationId}::uuid
    ) AS allowed
  `;

  if (rows[0]?.allowed !== true) {
    throw new Error("Anda tidak memiliki keanggotaan aktif pada lembaga ini.");
  }

  return { user, platformUserId, organizationId };
}

export async function requireOrganizationPermission(
  organizationId: string,
  permissionCode: string
) {
  if (!organizationId || !permissionCode) {
    throw new Error("Permintaan akses tidak valid.");
  }

  const { user, platformUserId } = await getPlatformUser();
  const rows = await db`
    SELECT private.df_has_org_permission(
      ${user.id}::uuid,
      ${organizationId}::uuid,
      ${permissionCode}
    ) AS allowed
  `;

  if (rows[0]?.allowed !== true) {
    throw new Error("Anda tidak memiliki izin untuk melakukan tindakan ini.");
  }

  return { user, platformUserId, organizationId, permissionCode };
}

/**
 * Package entitlement and member permission are independent checks.
 * A request must pass both checks before a module API performs its work.
 */
export async function requireOrganizationAccess(
  organizationId: string,
  featureCode: string,
  permissionCode: string
) {
  if (!organizationId || !featureCode || !permissionCode) {
    throw new Error("Permintaan akses tidak valid.");
  }

  const { user, platformUserId } = await requireOrganizationPermission(
    organizationId,
    permissionCode
  );

  const featureAllowed = await organizationHasFeature(
    user.id,
    organizationId,
    featureCode
  );

  if (!featureAllowed) {
    throw new Error("Fitur ini tidak termasuk dalam paket aktif lembaga atau masa akses telah berakhir.");
  }

  return { user, platformUserId, organizationId, featureCode, permissionCode };
}

export async function requirePlatformSuperAdmin() {
  const { user, platformUserId } = await getPlatformUser();
  const rows = await db`
    SELECT private.df_is_platform_super_admin(${user.id}::uuid) AS allowed
  `;

  if (rows[0]?.allowed !== true) {
    throw new Error("Akses khusus administrator platform diperlukan.");
  }

  return { user, platformUserId };
}
