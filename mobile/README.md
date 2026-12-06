# Delifora Android

Fondasi aplikasi Android Delifora. Aplikasi membuka website resmi Delifora melalui layar pembuka native Capacitor.

## Arsitektur aman

- Website Next.js/Vercel tetap menjadi sumber utama tampilan, aturan bisnis, API, dan akses Neon.
- Android menggunakan Capacitor sebagai wadah aplikasi; tidak ada koneksi langsung ke Neon dari perangkat.
- Tidak menyimpan `DATABASE_URL`, kunci rahasia, atau kredensial admin di aplikasi.
- `www/index.html` mengarahkan pengguna ke `https://delifora-platform.vercel.app/`.
- Autentikasi tetap menggunakan alur Neon Auth di website. Jangan membuat sistem login kedua sebelum alur OAuth, cookie, dan pemulihan sesi diuji di perangkat.
- Navigasi dan fitur yang tampil mengikuti website. Fitur kamera/QR memerlukan izin Android dan pengujian perangkat.

## Menyiapkan proyek Android

Jalankan dari folder `mobile/`:

```bash
npm install
npx cap add android
npm run cap:sync
npm run cap:open
```

Android Studio akan membuka proyek untuk dijalankan pada emulator/perangkat atau dibuat APK/AAB. Perintah `npx cap add android` hanya dilakukan sekali.

## Pengujian wajib sebelum rilis

1. Pastikan aplikasi membuka domain produksi HTTPS.
2. Uji login email/kata sandi, keluar, pemulihan sesi, dan Google OAuth jika diaktifkan pada akun.
3. Uji pemilihan lembaga dan akses API.
4. Uji pemindai QR, izin kamera, dan unggah berkas.
5. Uji tombol kembali Android, keyboard, safe area, jaringan terputus, serta pembukaan tautan eksternal.
6. Konfigurasikan ikon, splash screen, penandatanganan rilis, dan deklarasi privasi Play Store.

## Status

Ini adalah shell Android awal yang sudah memiliki halaman pembuka dan alamat website produksi. Belum ada APK/AAB yang dikompilasi atau ditandatangani. Jangan publikasikan sebelum seluruh pengujian di atas lulus.
