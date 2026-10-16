# Perbaikan kontras modal dan scrollbar Studio

16 Oktober 2026 (WITA).

Modal yang dibuka dari navigasi sebelumnya berada di dalam elemen navigasi. Gaya tautan menu menimpa warna tulisan dan radius tombol masuk. Modal kini dirender melalui portal ke `document.body`, dengan warna hover yang tetap berkontras dan pemulihan fokus saat ditutup.

Tema scrollbar landing dipindahkan ke stylesheet bersama dan dipakai pada elemen yang benar-benar bergulir: landing, konten Studio, sidebar, drawer HP, dan modal. Track gelap, thumb cyan 6 px, tanpa tombol panah bawaan. Sidebar tetap dapat digulir saat accordion Game membuat isinya melebihi tinggi layar.

Validasi:

- Sebelum perbaikan, reproduksi gagal pada kontras tombol menu atas (sekitar 1:1) dan scrollbar sidebar yang belum bertema.
- 25 tes browser lokal lulus: 10 pemeriksaan tampilan dan 15 regresi ruang kerja.
- 10 pemeriksaan tampilan juga lulus pada hasil build produksi yang disajikan dengan Vite Preview. API disimulasikan; ini bukan verifikasi layanan produksi.
- Kontras tombol minimal 4.5:1, keadaan biasa dan hover, dari keempat tautan Studio pada lebar 390 dan 1440 px. Sidebar pendek dan drawer HP tetap dapat menggulir ke navigasi bawah.
- Lint, typecheck aplikasi/E2E, build produksi, dan diff check lulus. Peringatan ukuran chunk Phaser yang sudah ada tetap muncul.

Screenshot dari build produksi (API simulasi, scrollbar browser diaktifkan):

- [Modal desktop dari menu atas](studio-overhaul/studio-login-header-1440.png)
- [Modal HP dari menu atas](studio-overhaul/studio-login-header-390.png)
- [Sidebar saat accordion terbuka](studio-overhaul/studio-sidebar-scroll-expanded.png)

Validasi ini tidak membuktikan deployment atau penerimaan di layanan produksi. Browser bawaan Codex tidak terhubung; pemeriksaan memakai runner Playwright lokal.
