# Delifora Platform

Platform administrasi sekolah, madrasah, dan lembaga pendidikan. Frontend Next.js App Router, Neon PostgreSQL, dan Neon Auth.

## Stack

- Next.js 16
- React 19
- TypeScript
- Neon PostgreSQL
- Neon Auth (Managed Better Auth)
- Vercel

## Konfigurasi lokal

1. Salin `.env.example` menjadi `.env.local`.
2. Isi `DATABASE_URL` dengan connection string branch pengembangan menggunakan role `delifora_app` (bukan owner).
3. Isi `NEON_AUTH_BASE_URL` dan `NEXT_PUBLIC_NEON_AUTH_URL` dengan Auth URL dari branch yang sama.
4. Buat `NEON_AUTH_COOKIE_SECRET` acak minimal 32 karakter.
5. Jalankan `npm install`, lalu `npm run dev`.

## Arsitektur keamanan

- Neon Auth menjadi satu-satunya penyedia identitas dan sesi.
- Semua query PostgreSQL berjalan di server melalui `@neondatabase/serverless`.
- `DATABASE_URL` memakai role least-privilege `delifora_app`; jangan gunakan role owner untuk aplikasi.
- Setiap request yang memerlukan data lembaga memverifikasi sesi Neon Auth terlebih dahulu.
- Konteks pengguna diikat ke transaksi melalui `app.neon_user_id`, kemudian dibatasi oleh Row-Level Security.
- Pembuatan lembaga menggunakan fungsi database `private.df_provision_organization` yang memvalidasi identitas pengguna, membuat subscription trial, membership, role owner, dan permission secara atomik.
- Jangan menaruh connection string, cookie secret, atau kredensial database di frontend maupun repository.

## Pendaftaran mandiri

Pengguna dapat membuat akun sendiri melalui `/daftar`, mengisi data pemilik dan lembaga, lalu langsung membuat lembaga. Pemilik otomatis memperoleh role `owner` pada lembaganya sendiri dan paket Pro trial selama 14 hari.

## Paket

- Pro: Rp97.000 per tahun
- Enterprise: Rp297.000 per tahun
- Masa trial awal: 14 hari

## Lingkungan

Gunakan branch Neon pengembangan untuk Preview/Development. Jangan mengarahkan Preview ke database atau Auth production. Perubahan skema diuji di branch pengembangan sebelum dipindahkan ke branch utama.
