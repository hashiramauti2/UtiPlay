# Fase 6 — Boss Raid kelas

Status: mode opsional yang dipilih pengguna; implementasi dan verifikasi fungsional lokal selesai. Pilot/kapasitas produksi tetap terbuka.

## Kontrak `boss-raid.v1`

Guru membuka Boss Raid dari paket kuis singkat yang diizinkan, peserta bergabung lewat PIN `L`. Minimal satu peserta. Tiga tipe awal sama dengan Live Quiz; guru memandu tiap ronde dan dapat menjeda bersama. Tidak ada power-up atau ranking versus.

- Target boss dibekukan pada start: `max(1, ceil(jumlah_peserta × jumlah_soal × 0.6))`. UI menjelaskan target sebelum mulai. Edit paket, refresh, dan peserta terputus tidak menurunkan target.
- Satu jawaban benar memberi satu damage, diselesaikan saat pembahasan dibuka. Salah/timeout memberi nol. Satu peserta hanya dapat mengirim satu jawaban per ronde. UUID retry dan `settled_round` mencegah kontribusi ganda.
- Semua jawaban pada ronde diterima sampai lock/deadline; damage tidak mengakhiri ronde sebelum peserta lain mendapat waktu. Setelah pembahasan, jika damage >= target, kelas menang bersama. HP ditampilkan `max(0,target-damage)`; kontribusi tiap peserta tetap dicatat penuh meski damage akhir melewati target.
- Bila soal habis atau guru mengakhiri sebelum target tercapai, boss bertahan dan kelas mendapat hasil bersama. Pengakhiran saat ronde berjalan menilai jawaban sah yang sudah diterima tepat sekali.
- Skor versus selalu nol, tidak ada field rank pada baris peserta Raid. UI menampilkan HP/damage dan daftar kontribusi kelas, bukan podium kompetitif. Tidak ada XP/rating atau catatan leaderboard solo baru.
- Private pack tetap private. Snapshot hanya menampilkan soal saat ini; jawaban kunci, ketepatan, dan kontribusi ronde disembunyikan sampai reveal. Rekap sesuai peran.

## Data/API dan bukti

Create/packs memakai `mode=boss-raid`; endpoint fondasi room dipakai ulang. Snapshot menambah `class_state.target/damage/settled_round`, `participants[].contribution`, dan outcome `team_won` serta reason `boss-defeated|boss-survived`. Rekap host seluruh kelas; siswa hanya miliknya. Kolom `contribution` dan `class_state` ditambahkan migrasi bersama F4/F5.

PHPUnit membuktikan target beku, damage dan retry tepat sekali, hasil menang/kalah, timeout, early end, akses/peran, serta tidak adanya rank versus. Playwright menjalankan kelas nyata dua peserta sampai kemenangan dan pengakhiran kalah; memeriksa rekap, HP, dan viewport 320×568, 390×844, 568×320. Uji 30 jawaban HTTP serentak dan angka suite dicatat pada hasil akhir batch.

Suite backend final **318 tes / 4099 assertion**, termasuk delapan tes mode kelas; frontend **201 unit tes**, build, typecheck aplikasi/E2E, lint, dan Pint lulus. Migrasi bersama lolos up/rollback/up di SQLite testing baru. Soal panjang enam pilihan untuk host/peserta diuji pada portrait dan landscape. Halaman, HP, hasil bersama, dan rekap memakai [identitas visual Arcade](VISUAL-CHECKPOINT.md).

Dua simulasi 30 peserta HTTP: target beku **108**, damage akhir ronde **15** untuk 15 jawaban benar, kontribusi tepat sekali, tanpa error. P95 jawaban **8219 ms** dan **9009 ms** pada PHP development server tunggal/SQLite. Sebagian melebihi timeout frontend delapan detik; belum mengualifikasi 30 browser aktif, worker hosting/InnoDB, beberapa room, atau sesi berkepanjangan.

Reproduksi: setup fixture pada [Fase 2](PHASE-2-CHECKPOINT.md), lalu `npm run test:e2e -- e2e/multiplayer-modes.spec.ts e2e/live-arena.spec.ts` dan backend `php artisan test --compact tests/Feature/ClassroomModesTest.php`.

Kompilasi frontend, tests, migrasi pada database testing, dan browser lokal terpisah dari deployment. Database utama, source push, live login/media, kapasitas hosting, serta pilot perangkat fisik belum dilakukan.
