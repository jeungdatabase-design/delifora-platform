import "server-only";

import { neon } from "@neondatabase/serverless";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL belum dikonfigurasi pada server.");
}

// Never import this module into a Client Component or expose DATABASE_URL.
export const db = neon(databaseUrl);
