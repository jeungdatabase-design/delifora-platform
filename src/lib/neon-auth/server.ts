import "server-only";

import { createNeonAuth } from "@neon/auth/next/server";

const baseUrl = process.env.NEON_AUTH_BASE_URL;
const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET;

if (!baseUrl || !cookieSecret) {
  throw new Error("Neon Auth belum dikonfigurasi. Periksa NEON_AUTH_BASE_URL dan NEON_AUTH_COOKIE_SECRET.");
}

export const neonAuth = createNeonAuth({
  baseUrl,
  cookies: { secret: cookieSecret }
});

export async function getNeonSession() {
  const { data, error } = await neonAuth.getSession();
  if (error) throw new Error("Sesi akun tidak dapat diverifikasi.");
  return data?.session ? data : null;
}

export async function requireNeonUser() {
  const result = await getNeonSession();
  if (!result?.session?.user?.id) {
    throw new Error("Akses ditolak. Silakan masuk kembali.");
  }
  return result.session.user;
}
