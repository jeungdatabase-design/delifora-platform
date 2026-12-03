import { createClient, SupabaseAuthAdapter } from "@neondatabase/neon-js";

const authUrl = process.env.NEXT_PUBLIC_NEON_AUTH_URL;
const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;

export const isNeonConfigured = Boolean(authUrl && dataApiUrl);

export const neon = isNeonConfigured
  ? createClient({
      auth: {
        url: authUrl!,
        adapter: SupabaseAuthAdapter(),
      },
      dataApi: {
        url: dataApiUrl!,
      },
    })
  : null;