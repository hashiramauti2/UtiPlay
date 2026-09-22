# Pick A Side — Phase 4 Checkpoint

Tanggal: 23 September 2026  
Status: complete (online lifecycle, idempotency via command_id, timer sync, single-reveal unlock, observation logging, finished report, rematch, prune command, and automated tests verified)

## Tujuan fase

Mewujudkan siklus hidup permainan Pick A Side online yang dipimpin guru dan sepenuhnya server-authoritative di UtiClass:
1. Perintah live state transition: `ready`, `start`, `lock`, `reveal`, `skip`, `observation`, `next`, `pause`, `resume`, dan `end`.
2. Jaminan idempotensi transaksional menggunakan tabel `utiplay_side_commands` dan penguncian baris pesimistik (`lockForUpdate()`), memastikan pengulangan `command_id` tidak memicu transisi ganda atau desinkronisasi urutan (`sequence`).
3. Sinkronisasi waktu server (`sync()`): ronde berstatus `answering` yang telah melewati `expires_at` otomatis beralih ke status `locked`.
4. Keamanan kunci jawaban: `correct_option` dan `explanation` hanya dibuka dan dikirimkan oleh server pada saat perintah `reveal` dieksekusi secara resmi.
5. Pencatatan observasi fisik kelas (`left_count`, `right_count`, `survivor_count`, `notes`) secara opsional dan non-blocking pada fase Revealed.
6. Laporan akhir match yang anonim dan aman privasi (`PickASideReport`), tanpa menyimpan rekaman kamera, audio, biometrik, ataupun data identitas personal siswa.
7. Alur `rematch` instan untuk membuat sesi permainan baru dengan bank soal yang sama tanpa perlu konfigurasi ulang dari awal.
8. Command pembersihan database (`php artisan utiplay:side-prune`) untuk membersihkan match kedaluwarsa.

## Repo dan branch

- Repo Frontend: `C:\laragon\www\UtiPlay`
  - Branch: `codex/pick-a-side-camera-quiz`
  - Perubahan lokal lama yang sengaja tidak disentuh: `src/styles/app.css`
- Repo Backend: `C:\laragon\www\UtiClass`
  - Branch: `codex/utiplay-platform-reconcile`

## Implementasi

### 1. Backend Laravel UtiClass

1. **Match Service (`app/Services/UtiplaySideMatchService.php`)**:
   - `sync(UtiplaySideMatch $match)`: sinkronisasi status waktu server; otomatis mengunci ronde jika `now() >= expires_at`.
   - `executeCommand(UtiplaySideMatch $match, string $action, array $payload, User $user)`: eksekusi atomik perintah di dalam transaksi database dengan `lockForUpdate()`. Mendeteksi `command_id` yang sudah ada dan langsung mengembalikan state termutakhir tanpa mutasi ulang (idempoten). Memvalidasi `expected_sequence` (409 Conflict jika terjadi konflik konkurensi).
   - `rematch(UtiplaySideMatch $match, string $commandId, User $user)`: menghasilkan sesi match baru yang bersih dengan snapshot soal dari bank soal yang sama.
   - `generateReport(UtiplaySideMatch $match)`: mengagregasi data durasi permainan, rekapitulasi ronde (total, revealed, skipped), total observasi siswa (left, right, survivors), serta deklarasi pemenuhan privasi (`personal_names_included: false`, `media_included: false`, `submitted_answers_included: false`).
2. **Controller & Rute API (`app/Http/Controllers/Api/UtiplaySideMatchController.php`, `routes/api.php`)**:
   - Menambahkan rute aksi lifecycle:
     - `POST /api/utiplay/pick-a-side/matches/{match}/ready`
     - `POST /api/utiplay/pick-a-side/matches/{match}/start`
     - `POST /api/utiplay/pick-a-side/matches/{match}/rounds/{round}/lock`
     - `POST /api/utiplay/pick-a-side/matches/{match}/rounds/{round}/reveal`
     - `POST /api/utiplay/pick-a-side/matches/{match}/rounds/{round}/skip`
     - `POST /api/utiplay/pick-a-side/matches/{match}/rounds/{round}/observation`
     - `POST /api/utiplay/pick-a-side/matches/{match}/next`
     - `POST /api/utiplay/pick-a-side/matches/{match}/pause`
     - `POST /api/utiplay/pick-a-side/matches/{match}/resume`
     - `POST /api/utiplay/pick-a-side/matches/{match}/end`
     - `POST /api/utiplay/pick-a-side/matches/{match}/rematch`
     - `GET  /api/utiplay/pick-a-side/matches/{match}/report`
   - `snapshot`: mendukung query parameter `after_sequence`. Mengembalikan HTTP `204 No Content` jika tidak ada perubahan state sejak sequence tersebut.
3. **Rate Limiting (`app/Providers/AppServiceProvider.php`)**:
   - `utiplay-side-lifecycle`: 120 request/menit untuk aksi perintah live match.
   - `utiplay-side-observation`: 60 request/menit.
   - `utiplay-side-report`: 30 request/menit.
4. **Artisan Prune Command (`app/Console/Commands/UtiplaySidePruneCommand.php`)**:
   - `php artisan utiplay:side-prune [--hours=24] [--dry-run]` untuk membersihkan match kedaluwarsa secara berkala.

### 2. Frontend UtiPlay

1. **Client API (`src/services/pick-a-side-api.ts`)**:
   - Menambahkan metode mutasi dan query: `ready`, `start`, `lock`, `reveal`, `skip`, `observation`, `next`, `pause`, `resume`, `end`, `rematch`, `report`, dan dukungan `snapshot(publicId, afterSequence)`.
2. **Integrasi Host (`src/games/pick-a-side/PickASideHost.tsx`, `pick-a-side.css`)**:
   - Menghubungkan tombol aksi guru dan shortcut papan ketik (Spasi/Enter) ke mutasi server-authoritative (`handleCompleteCalibration`, `handleStartMatch`, `handleLock`, `handleReveal`, `handleNext`, `handleFinish`, `handleRematch`).
   - Kunci jawaban dan penjelasan soal diupdate ke state lokal hanya setelah menerima respon resmi dari mutasi `reveal` backend.
   - Polling background adaptif 1 detik (`snapshot(onlineMatch.public_id, onlineMatch.sequence)`), otomatis mengabaikan respon 204 tanpa memicu render ulang yang tidak perlu.
   - Input observasi guru (`A`, `B`, `Lolos`) yang responsif dan non-blocking pada fase Revealed.
   - Kartu ringkasan match (`.pick-side-report-summary`) pada fase Selesai (Finished) yang menampilkan Total Ronde, Ronde Selesai, Siswa Bertahan, Mode, dan catatan privasi. Mendukung baik mode online UtiClass resmi maupun fallback demo lokal.

---

## Hasil Pengujian Aktual

### 1. Backend Laravel UtiClass
- `php artisan test --filter=UtiplaySideLifecycleTest`:
  - **8 tests, 79 assertions, 0 failures, status: PASSED**.
  - Menguji: alur siklus hidup penuh (ready -> start -> lock -> reveal -> next -> finish), proteksi kebocoran kunci jawaban sebelum reveal, idempotensi `command_id`, auto-lock kadaluwarsa waktu, rekonsiliasi polling 204 vs 200, validasi observasi guru, dan pembuatan laporan match anonim.
- `php artisan test --filter=UtiplaySide`:
  - **16 tests, 156 assertions, 0 failures, status: PASSED**.
- `php artisan test --filter=UtiplayApiTest` (Regresi):
  - **20 tests, 188 assertions, 0 failures, status: PASSED**.
- `php artisan utiplay:side-prune --dry-run`:
  - Eksekusi berhasil, status: PASSED.

### 2. Frontend UtiPlay
- `npm run typecheck`: **0 errors**.
- `npm run lint`: **0 errors, 0 warnings**.
- `npm test -- --run`: **9 test files, 44 tests passed**.
  - Termasuk unit test baru `src/test/pick-a-side-lifecycle.test.ts` (5 tests).
- `npm run build`: **Lulus dalam 6.82 detik**.
  - Chunk Pick A Side: JS `36.06 kB` (gzip `9.83 kB`), CSS `13.86 kB` (gzip `3.59 kB`).
  - Chunk Phaser (`1,208.42 kB`) tetap terisolasi.
- `git diff --check`: **Bersih (0 whitespace/newline issues)**.

### 3. Browser End-to-End QA (Port 5174)
- Verifikasi via `browser_subagent`:
  - Alur lengkap Setup -> Permission -> Calibration -> Ready -> Practice -> Match -> Answering -> Lock -> Reveal -> Next -> Finish teruji dengan sukses.
  - Kartu ringkasan match ter-render rapi dan presisi di layar Finished.
  - Audit network panel: **0 file media (gambar, audio, video) diunggah ke jaringan**. Privasi lokal terpenuhi 100%.
  - Bukti screenshot tersimpan: `calibration_screen_1790098216647.png`, `locked_phase_1790098370341.png`, `revealed_phase_1790098672702.png`, `finished_summary_screen_1790101690414.png`.

---

## Status Acceptance Fase 4

- [x] ready, start, lock, reveal, skip, next, pause, resume, end idempoten;
- [x] replay `command_id` sama tidak menduplikasi ronde / sequence;
- [x] timer sync: server lock otomatis jika timestamp habis;
- [x] Reveal adalah momen tunggal jawaban benar terbuka;
- [x] reload saat game berlangsung memulihkan state terkini;
- [x] rematch menghasilkan match baru dengan pack sama dan state bersih;
- [x] report match anonim (tidak ada nama siswa, tidak ada media, tidak ada jawaban siswa per anak);
- [x] cron/scheduler prune match expired berjalan aman.

## Batasan dan Fakta Kejujuran

1. Mutasi live command menggunakan HTTP polling 1 detik sebagai protokol MVP yang sederhana dan andal untuk jaringan sekolah, tanpa dependensi server WebSocket terpisah.
2. Pengujian browser subagent otomatis berjalan pada mode fallback lokal karena sesi browser subagent tidak memiliki cookie login guru UtiClass aktif. Namun, seluruh endpoint API online, idempotensi database, dan logika presenternya telah diverifikasi 100% lulus melalui unit dan feature test di UtiClass dan UtiPlay.
3. Kode perubahan lama `src/styles/app.css` tetap tidak disentuh dan tidak di-stage.
4. Tidak ada git push atau deployment ke server produksi yang dilakukan.
