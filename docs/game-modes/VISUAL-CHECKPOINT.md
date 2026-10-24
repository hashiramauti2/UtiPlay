# Penyelarasan visual mode multiplayer

Arahan pengguna, 24 Oktober 2026: seluruh game baru senada dengan warna dan suasana game UtiPlay existing. Contoh hasil Boss Raid yang polos menjadi titik perbaikan. Perubahan berlaku pada Battle private/publik/antrean, Live Quiz, Arcade Race, Royale, dan Boss Raid.

## Acuan dan implementasi

- Acuan aktual: `ArcadeLobby`, `ArcadeStage`, `ArcadePlayLayout`, ikon bersama `Icon`, font Nunito Sans, dan ilustrasi existing `/assets/arcade/lobby-hero.webp`. Tidak ada aset generatif atau dependency baru untuk perubahan ini.
- `LiveVisuals.tsx` menyediakan hero, hasil permainan, dan disclosure aturan yang dipakai bersama. Hero menggunakan ilustrasi Arcade dan `HeroAtmosphere` existing, termasuk pause, reduced motion, serta penghentian animasi ketika tersembunyi/di luar layar.
- Warna navy kosmik, bintang halus, cyan/ungu, tombol utama kuning, dan kedalaman tombol mengikuti Arcade. CSS hanya menyasar halaman/arena Live agar tidak mengubah game lama secara global.
- Setup dan lobby mempunyai ilustrasi serta PIN yang jelas. Panel peserta mengikuti tinggi isinya. Aturan panjang dapat dibuka melalui “Cara main dan aturan”; pesan kesiapan/koneksi tetap terlihat langsung.
- Hasil menonjolkan kemenangan/pencapaian dengan emblem dan nama pemenang, lalu membagi kontribusi/podium dan rekap menjadi dua kolom di desktop serta satu kolom di HP. Boss Raid tetap tanpa ranking versus.
- Arena aktif mempertahankan satu viewport. Pilihan jawaban memakai warna Arcade, Nyawa memakai indikator bolt, dan HP boss memakai progress bar yang distilisasi. Konten panjang dan rincian tetap dapat dibuka lengkap di dialog.

## Verifikasi

Verifikasi lokal selesai: 37 skenario multiplayer tercakup lulus melalui run gabungan 36/37 dan uji ulang terarah tiga skenario sesudah koreksi sinkronisasi tes Battle. Pemeriksaan mencakup alur API nyata, viewport 320×568/390×844/568×320/1440×900, 12 kasus soal panjang enam pilihan untuk host/siswa pada Live Quiz/Royale/Raid, hasil desktop dan 320/390 px, serta regresi paket Race sepuluh tipe. Build, typecheck aplikasi/E2E, lint, dan 201 unit tes frontend lulus. Angka backend/latensi dan batas kapasitas dicatat pada PRD serta checkpoint fase.

Screenshot browser yang diperiksa dan disimpan: [Battle publik desktop](evidence/battle-public-desktop.png), [hasil Boss Raid desktop](evidence/boss-raid-desktop.png), dan [hasil Boss Raid HP](evidence/boss-raid-mobile.png). Identitas pada screenshot adalah akun sintetis fixture lokal.

Pengujian browser lokal dan peninjauan screenshot tidak menggantikan perangkat fisik atau penerimaan produksi. Database utama, push, dan deployment belum dilakukan.
