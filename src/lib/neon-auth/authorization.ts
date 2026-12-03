import "server-only";

import { db } from "@/lib/neon-auth/database";
import { requireNeonUser } from "@/lib/neon-auth/server";

export async function getLegacyUserId() {
  const user = await requireNeonUser();
  const rows = await db`
    SELECT private.df_legacy_user_id(${user.id}::uuid) AS legacy_user_id
  `;
  const legacyUserId = rows[0]?.legacy_user_id as string | null | undefined;

  if (!legacyUserId) {
    throw new Error("Akun belum ditautkan ke identitas Delifora. Hubungi administrator platform.");
  }

  return { user, legacyUserId };
}

export async function requireOrganizationMembership(organizationId: string) {
  if (!organizationId) throw new Error("Lembaga tidak valid.");

  const { user, legacyUserId } = await getLegacyUserId();
  const rows = await db`
    SELECT private.df_is_org_member(
      ${user.id}::uuid,
      ${organizationId}::uuid
    ) AS allowed
  `;

  if (rows[0]?.allowed !== true) {
    throw new Error("Anda tidak memiliki keanggotaan aktif pada lembaga ini.");
  }

  return { user, legacyUserId, organizationId };
}

export async function requireOrganizationPermission(
  organizationId: string,
  permissionCode: string
) {
  if (!organizationId || !permissionCode) {
    throw new Error("Permintaan akses tidak valid.");
  }

  const { user, legacyUserId } = await getLegacyUserId();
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

  return { user, legacyUserId, organizationId, permissionCode };
}

export async function requirePlatformSuperAdmin() {
  const { user, legacyUserId } = await getLegacyUserId();
  const rows = await db`
    SELECT private.df_is_platform_super_admin(${user.id}::uuid) AS allowed
  `;

  if (rows[0]?.allowed !== true) {
    throw new Error("Akses khusus administrator platform diperlukan.");
  }

  return { user, legacyUserId };
}
