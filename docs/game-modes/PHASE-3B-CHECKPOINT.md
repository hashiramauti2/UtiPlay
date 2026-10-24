# Fase 3B — Arcade Race

Status: implementasi dan verifikasi fungsional lokal selesai. Gate kapasitas/pilot/produksi tetap terbuka. Belum commit/push/deploy atau migrasi database utama.

## Alur yang tersedia

Guru memilih **Arcade Race** di Live Arena, memilih versi paket yang boleh dimainkan, menentukan batas peserta dan batas sesi 60–3600 detik (default 900), lalu membagikan PIN `L`/link/QR. Setelah guru memulai, countdown tiga detik berlaku bersama. Setiap siswa kemudian maju sendiri melalui sepuluh tipe Arcade; soal selesai berganti otomatis setelah 700 ms. Guru memantau skor, progres, dan status selesai, serta dapat mengakhiri sesi. Tidak ada jeda individual atau kontrol soal satu per satu dalam Race.

Siswa yang sudah selesai melihat ranking sementara dan menunggu hasil akhir. Room selesai ketika seluruh peserta selesai, tenggat sesi tercapai, atau guru mengakhiri sesi. Identitas/progres pulih saat refresh/rejoin. Peserta yang pergi mengikuti timeout; tidak menahan room tanpa batas.

## Kontrak beku `arcade-race.v1`

- Versi materi dan source ruleset disimpan. Susunan semua grid, deck Memory, urutan pilihan, bank isian, token Susun Kata, pasangan, serta item pengelompokan dipersiapkan sekali dan identik untuk semua peserta. Template dan state peserta dienkripsi; tidak dikirim ke klien.
- Race memakai timer per soal dan satu batas akhir sesi, termasuk untuk paket yang punya flow Arcade solo. Kontrol flow Sprint/Babak solo tidak dibawa ke sesi Race. Aturan Race yang sama ditampilkan sebelum mulai.
- Tuntas: `100 + 10 × floor(sisa_ms/1000)`. Bonus waktu puzzle: Cari Kata +10 detik/kata, Memory +5 detik/pasangan, Matching +3 detik/pasangan. Batas sesi tetap membatasi semua bonus.
- Timeout Cari Kata/Memory/Matching/Grouping: `floor(100 × bagian_tuntas / total)`. Timeout tipe lain/salah: 0. Petunjuk lama mengurangi 50 poin.
- Streak, charge, dan bantuan mengikuti dukungan source ruleset yang dibekukan: tiga soal tuntas memberi satu charge, maksimal tiga. Retry tidak menambah charge atau memakai bantuan dua kali. Tidak ada XP/rating global baru.
- Skor identik berbagi peringkat; tidak ada tie-breaker tersembunyi. Skor serta rekap Race tidak membuat `arcade_runs` atau mengubah leaderboard solo.
- Kunci/solusi bank, isi kartu tertutup, pasangan, dan kategori yang belum terungkap tidak masuk snapshot. Host menerima progres/ranking, bukan seluruh bank lewat endpoint room. Rekap jawaban host mencakup kelas; siswa hanya miliknya.
- Gambar/audio private hanya untuk anggota pada soal aktifnya. Endpoint media ditutup setelah peserta selesai atau room berakhir. Audio mengambil blob dengan cookie dari API yang dikonfigurasi, `no-store`, batas ukuran, dan allowlist path; URL arbitrer tidak diberi authenticated fetch.

## Data/API

Migrasi `2026_10_24_000522_add_race_state_to_live_rooms.php` menambah template/konfigurasi Race pada room dan state/sequence per peserta. Migrasi lama F2/3A tetap diperlukan.

- `GET /rooms/packs?mode=arcade-race`: host Studio, metadata kompatibilitas seluruh tipe.
- `POST /rooms`: `mode=arcade-race`, pack/version, capacity, `race_seconds`, command UUID.
- Snapshot tetap melalui `/rooms/{id}/snapshot`; field `race` hanya memuat permainan peserta tersebut. Sequence room mengatur monitoring/kontrol host. Sequence di `race` mengatur tindakan peserta sehingga aktivitas siswa lain tidak membuat setiap tindakan stale.
- `POST /rooms/{id}/race`: command UUID, sequence peserta, round, `action=challenge`, command Arcade tervalidasi. Tidak menerima skor/waktu dari klien. Retry payload sama mengembalikan keadaan terbaru; ID sama/payload beda atau sequence lama menghasilkan 409.
- `GET /rooms/{id}/media/{question}`: hanya media soal peserta tersebut saat ini, `private, no-store`.
- `utiplay:live-expire`, terjadwal tiap lima menit, juga mematerialisasikan deadline Race dan Battle yang tidak dipolling. Penilaian memakai deadline asli; interval cleanup tidak menambah waktu bermain.

## Verifikasi

- Backend penuh: **302 tes / 3615 assertion** lolos. Race mencakup sepuluh tipe, kesetaraan challenge, progres berbeda, media private, rejoin/snapshot, timeout parsial, deadline/cleanup, kontrol peran, input palsu, idempotensi, charge/bantuan, semua selesai dini, dan seri.
- Frontend: **201 unit tes**, lint, typecheck aplikasi/E2E dan production build lolos. Peringatan chunk Phaser besar masih merupakan warning build existing.
- Browser API nyata: paket private sepuluh tipe dijalankan lewat UI, dua peserta dengan kecepatan berbeda, refresh, hasil/rekap, serta respons tindakan hilang yang dikirim ulang. Seluruh sepuluh tipe diperiksa pada 320×568, 390×844 dan 568×320. Batch regresi 40 skenario meloloskan 39 pada run gabungan; tes Race yang gagal karena sinkronisasi Memory kemudian diperbaiki, dan uji ulang paket sepuluh tipe sampai rekap lolos. Pemeriksaan landscape juga menemukan header Pilihan Ganda dua digit membungkus kontrol; lebar sidebar diperbaiki dari 140 ke 150 px. Uji tambahan empat skenario Benar/Salah pendek/panjang pada landscape 568×320 dan 844×390 juga lolos setelah perubahan shared layout. Total 44 skenario browser tercakup melalui run gabungan dan uji ulang terarah.
- Uji HTTP 30 peserta pada SQLite terisolasi: skor/podium konsisten, tanpa error API. Dua run lokal mencatat p95 jawaban **9889 ms** dan **6441 ms** pada satu PHP development server. Run awal melewati timeout frontend 8 detik; run akhir berada di bawahnya. **Kapasitas 30 perangkat browser belum terkualifikasi**. Protokol retry sudah diuji, tetapi bukan pengganti uji kapasitas hosting, polling lama, beberapa room, atau pilot perangkat fisik.

Reproduksi: fixture `tests/Fixtures/live-browser.php` memakai database testing SQLite terpisah dan akun sintetis; lihat setup env di checkpoint Fase 2. Set `LIVE_API_FIXTURE` ke file JSON hasil fixture lalu jalankan `npm run test:e2e -- e2e/race.spec.ts`. Untuk backend: `php artisan test --compact tests/Feature/RaceRoomTest.php`.

## Kelanjutan

Fase 4A tantangan publik dan Fase 5 Royale belum dimulai dalam batch F3. Fase 4B antrean otomatis tetap menunggu evaluasi aktivitas/pilot sesuai PRD. Fase 6 Boss Raid tetap opsional. Jangan menganggap status source lokal sebagai kesiapan rilis publik: migrasi lingkungan tujuan, scheduler, login/media, kapasitas, dan pilot kelas masih harus diverifikasi.

Pembaruan batch berikutnya, 24 Oktober 2026: Fase [4A/4B](PHASE-4-CHECKPOINT.md), [5](PHASE-5-CHECKPOINT.md), dan opsi [6](PHASE-6-CHECKPOINT.md) telah diimplementasikan atas instruksi pengguna “kerjakan semuanya”. Paragraf sebelumnya merekam akhir batch F3; gate kapasitas/evaluasi aktivitas/pilot tetap berlaku untuk rollout produksi.
