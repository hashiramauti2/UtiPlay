# Fase 5 — Battle Royale

Status: implementasi dan verifikasi fungsional lokal selesai. Pilot kelas/perangkat fisik dan kapasitas produksi tetap terbuka.

## Kontrak `battle-royale.v1`

Host Studio memilih paket terbit yang dapat dimainkan, termasuk private miliknya, lalu membuka room PIN `L`. Minimal dua peserta, maksimal kapasitas room. Countdown, soal bersama, pause/resume, lock/reveal/next, autentikasi, dan media scoped mengikuti Live Quiz. Tipe awal: Pilihan Ganda, Benar/Salah, Tebak Gambar.

- Tiga nyawa per peserta. Saat host membuka pembahasan, salah/tidak menjawab mengurangi satu nyawa. State `settled_round` mencegah penalti dua kali pada retry, refresh, atau pengakhiran sesi.
- Jawaban mendapat poin kompetitif hanya jika peserta masih punya nyawa pada ronde itu: benar 1000 + floor(500 × sisa/durasi), salah/timeout nol. Tidak ada power-up.
- Peserta nol nyawa gugur, tetap dapat menjawab ronde berikutnya sebagai latihan. Poin latihan disimpan terpisah dan tidak menambah skor kompetitif, nyawa, atau podium. UI menampilkan “Mode latihan” serta poin latihan; refresh/rejoin mempertahankan status ini.
- Satu survivor langsung mengakhiri kompetisi sebagai pemenang. Jika seluruh peserta nol nyawa, skor kompetitif tertinggi menang; identik berarti seri/pemenang bersama. Jika paket berakhir dengan beberapa survivor, nyawa tertinggi lalu skor kompetitif; identik menjadi pemenang bersama. Urutan join/nama tidak menjadi tie-breaker tersembunyi.
- Jeda guru berlaku bersama. Ronde timeout dikunci server, lalu host membuka pembahasan untuk settlement. Jika guru mengakhiri saat ronde berlangsung/paused, jawaban yang sudah diterima tetap dinilai dan ronde itu ditutup sekali. Sesi cancelled/expired tidak dipresentasikan sebagai hasil kompetisi selesai.
- Snapshot menutup jawaban/poin ronde sampai pembahasan, termasuk poin latihan. Host menerima rekap seluruh kelas; siswa hanya miliknya. Bank soal private dan soal yang belum dimainkan tetap tidak dibuka lewat hasil.

## API/data/UI

`mode=battle-royale` pada create/packs; endpoint join/snapshot/commands/answers/results/media tetap memakai fondasi room. Tambahan snapshot: `participants[].lives/eliminated`, `practice_score`, `class_state`, outcome reason/winner IDs. Rekap menambah nyawa akhir dan poin latihan.

Migrasi bersama F4/F6 `2026_10_24_004546_add_public_and_class_modes_to_live_rooms.php` menambah lives=3, eliminated_round, practice_score, contribution, dan class_state. Tidak mengubah identitas akun atau leaderboard Arcade solo.

Guru memilih Royale dari Live Arena, melihat jumlah survivor, dan memandu ronde. Siswa melihat nyawa, status latihan saat gugur, jawaban, dan hasil akhir. Area aktif memakai satu viewport; detail/rekap dapat scroll.

## Bukti lokal

PHPUnit mencakup tiga tipe, penurunan nyawa, timeout, pause/resume, retry reveal, rejoin, latihan setelah gugur, satu survivor, beberapa survivor, semua gugur dengan skor sama/berbeda, role/auth dan input skor palsu. Playwright menyelesaikan enam ronde nyata dengan tiga peserta, eliminasi/refresh/practice, kontrol guru, rekap terpisah, serta viewport 320×568, 390×844, dan 568×320. Uji 30 jawaban HTTP serentak dicatat pada hasil akhir batch.

Suite backend final **318 tes / 4099 assertion**, termasuk delapan tes mode kelas. Frontend **201 unit tes**, build, typecheck aplikasi/E2E, lint, dan Pint lulus. Migrasi bersama lolos up/rollback/up pada SQLite testing baru. Soal panjang enam pilihan juga diperiksa untuk host dan peserta pada 320×568 serta 568×320. Hero, arena, indikator nyawa, dan hasil memakai [identitas visual Arcade](VISUAL-CHECKPOINT.md).

Dua simulasi 30 peserta HTTP mencatat p95 jawaban **8040 ms** dan **13972 ms**, tanpa error; 15 jawaban benar mempertahankan tiga nyawa dan 15 salah menjadi dua nyawa sesudah satu reveal. Server PHP development tunggal/SQLite serta mesin validasi lokal bukan benchmark hosting. Angka tersebut melewati timeout frontend delapan detik pada sebagian run; kualifikasi 30 perangkat browser, multi-room, dan polling lama tetap terbuka.

Reproduksi memakai fixture dan shell terisolasi pada [Fase 2](PHASE-2-CHECKPOINT.md), kemudian `npm run test:e2e -- e2e/multiplayer-modes.spec.ts e2e/live-arena.spec.ts`; backend `php artisan test --compact tests/Feature/ClassroomModesTest.php`.

Tidak ada migrasi database utama/deployment. Bukti akun sintetis/API lokal bukan penerimaan hosting, jaringan kelas, perangkat fisik, atau sesi berkepanjangan.
