# UtiPlay Studio — UI/UX overhaul

Tanggal: 16 Oktober 2026 (WITA).

## Hasil

- Studio dibuka pada Dashboard. Sidebar desktop selalu tersedia, dengan Dashboard, menu Game (Word Pull / Pick A Side), dan Pengaturan. Di HP, tombol Menu Studio membuka drawer dengan fokus keyboard yang terkurung di dalamnya.
- Memilih game membuka daftar/pembuatan paket game tersebut. URL lama yang membawa `game` dan/atau `pack` tetap membuka game/editor yang sesuai. Navigasi sidebar dan Back/Forward menjaga konfirmasi perubahan editor yang belum disimpan.
- Dashboard memakai data API untuk ringkasan paket. Pengaturan menampilkan akun, metode masuk, organisasi aktif, dan pilihan tampilan Nyaman/Ringkas yang disimpan per akun pada browser tersebut.
- Font Nunito Sans, navy/cyan, aset game, logo, header, dan ikon mengikuti landing yang sudah ada. Header, Brand, Icon, dan mekanisme konfirmasi tetap memakai komponen bersama.
- Semua tautan Studio pada landing memeriksa sesi sebelum navigasi. Tamu tetap berada di landing dengan modal masuk. URL langsung juga diperiksa sebelum memuat Studio/editor atau meminta data paket. Layanan akun yang gagal menampilkan pemulihan, dan tujuan Studio dipertahankan saat melanjutkan login.
- Akses membuat/mengedit paket tetap mengikuti peran dan izin API yang sudah ada. Akun member tetap mendapat aksi bermain tanpa kontrol pembuatan paket Word Pull.

## Validasi lokal

- `npm test`: 103 tes, 18 berkas lulus.
- `npm run test:e2e`: 55 tes lulus; termasuk 15 tes ruang kerja baru.
- `npm run lint`, `npm run typecheck`, `npm run test:e2e:typecheck`, `npm run build`, dan `git diff --check` lulus.
- Visual diperiksa pada screenshot browser 1440 px, 768 px, 390 px, dan 320 px. Pemeriksaan overflow, sidebar saat menggulir, menu HP, persistensi pengaturan, modal tamu, kegagalan/pemeriksaan sesi lambat, login return URL, serta navigasi editor berjalan dengan API simulasi.
- Peringatan build ukuran chunk Phaser yang sudah ada masih muncul.

## Bukti visual (data simulasi)

- [Dashboard desktop](studio-overhaul/studio-dashboard-desktop.png)
- [Dashboard 320 px](studio-overhaul/studio-dashboard-320.png)
- [Sidebar HP](studio-overhaul/studio-sidebar-320.png)
- [Paket Word Pull desktop](studio-overhaul/studio-word-pull-desktop.png)
- [Paket Word Pull 320 px](studio-overhaul/studio-word-pull-320.png)
- [Pengaturan HP](studio-overhaul/studio-settings-390.png)
- [Modal masuk](studio-overhaul/studio-guest-modal-390.png)

## Batas bukti

Validasi ini mencakup source UtiPlay dan tidak membuktikan deployment. API lokal tidak berjalan saat pemeriksaan ini; screenshot dan tes browser memakai data simulasi. Login OAuth sungguhan, backend produksi, serta pengujian pada perangkat fisik belum diverifikasi. Browser bawaan Codex tidak terhubung; pemeriksaan memakai runner Playwright lokal.
