# Delifora Platform

Baseline awal frontend Next.js untuk Delifora Platform, terhubung ke proyek Supabase yang sudah disiapkan.

## Stack
- Next.js 15
- React 19
- TypeScript
- Supabase JS
- Vercel

## Menjalankan lokal
1. Salin `.env.example` menjadi `.env.local`.
2. Isi URL Supabase dan publishable/anon key.
3. Jalankan `npm install`.
4. Jalankan `npm run dev`.

## Catatan integrasi
- Login memakai Supabase Auth email/password.
- Setelah login, aplikasi memeriksa tabel `df_platform_admins` untuk memastikan peran `super_admin`.
- Ringkasan membaca `df_organizations` dan `df_subscriptions`.
- Jangan pernah menaruh Supabase service-role key di frontend.
- Fitur pengelolaan sekolah melalui Edge Function `df-provision-school` dan modul lain belum diintegrasikan pada baseline ini.

## Status
Ini adalah baseline awal untuk memulai sinkronisasi GitHub dan pengembangan lanjutan. Ini bukan klaim bahwa seluruh modul platform telah selesai atau siap produksi.