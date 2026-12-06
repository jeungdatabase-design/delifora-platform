# Delifora Native Android

Aplikasi Android native berbasis Flutter. Ini adalah aplikasi terpisah dari website Next.js, bukan WebView.

## Status tahap awal

- [x] Kerangka Flutter dan tema Material 3.
- [x] Navigasi bawah native: Beranda, Scan, Jadwal, Notifikasi.
- [x] Rancangan dashboard dan pintasan modul.
- [ ] Login native menggunakan Neon Auth.
- [ ] Penyimpanan sesi aman dan pemilihan lembaga.
- [ ] Integrasi API Delifora dengan otorisasi per lembaga.
- [ ] Kamera QR dan presensi.
- [ ] Jadwal, notifikasi, dan pengujian perangkat.
- [ ] Build APK release.

**Penting:** UI tahap awal memakai konten pengembangan. Belum ada autentikasi atau data lembaga yang terhubung. Jangan gunakan sebagai aplikasi produksi.

## Menjalankan

Pastikan Flutter SDK dan Android SDK tersedia.

```sh
cd android-native
flutter pub get
flutter analyze
flutter run
```

## Arsitektur target

- Flutter untuk antarmuka dan kemampuan perangkat Android.
- Neon Auth tetap menjadi penyedia identitas.
- Backend Next.js Delifora tetap menjadi lapisan API tepercaya.
- Neon PostgreSQL tetap menjadi sumber data tunggal.
- Kredensial database tidak pernah disimpan di aplikasi.
- Setiap API harus memverifikasi sesi dan keanggotaan/izin lembaga di server.

Integrasi login native harus memakai mekanisme sesi/token yang didukung Neon Auth dan diverifikasi server. Jangan menyimpan password, connection string, atau secret server di perangkat.
