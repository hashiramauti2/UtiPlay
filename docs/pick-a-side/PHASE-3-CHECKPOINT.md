# Pick A Side — Phase 3 Checkpoint

Tanggal: 23 September 2026  
Status: complete (backend foundation, models, policies, rate limiting, starter pack seeder, frontend API client, match creation & recovery, and tests verified)

## Tujuan fase

Membangun fondasi data resmi dan terotorisasi di Laravel UtiClass untuk Pick A Side: skema database game-specific (`utiplay_side_*`), model Eloquent, otorisasi guru/admin, rate limiting, bank soal starter pack `english-ix-quick-review` (20 soal dengan distribusi seimbang 10 A / 10 B), pembuatan match dengan snapshot pertanyaan, perlindungan mutlak terhadap kebocoran kunci jawaban sebelum fase Reveal, serta integrasi API client pada frontend UtiPlay dengan dukungan pemulihan match via URL parameter `?match={public_id}`.

## Repo dan branch

- Repo Frontend: `C:\laragon\www\UtiPlay`
  - Branch: `codex/pick-a-side-camera-quiz`
  - Perubahan lokal lama yang sengaja tidak disentuh: `src/styles/app.css`
- Repo Backend: `C:\laragon\www\UtiClass`
  - Branch: `codex/utiplay-platform-reconcile`

## Implementasi

### 1. Backend Laravel UtiClass

1. **Migrasi Database (`database/migrations/2026_09_22_000001_create_utiplay_side_tables.php`)**:
   - `utiplay_side_packs`: pack metadata (slug, name, description, subject, grade_level, language, pilot_ready, is_active).
   - `utiplay_side_questions`: bank soal master dengan kolom `correct_option` terenkripsi, media URL/alt opsional.
   - `utiplay_side_matches`: status match, public UUID, FK guru host, konfigurasi waktu/mode, sequence counter, expires_at (4 jam).
   - `utiplay_side_rounds`: snapshot pertanyaan independen per ronde, status lifecycle, `correct_option_snapshot` terenkripsi, explanation snapshot.
   - `utiplay_side_commands`: tabel proteksi idempotensi mutasi live command.
   - `utiplay_side_observations`: pencatatan agregat fisik siswa (left_count, right_count, survivor_count) secara anonim.
2. **Model Eloquent (`app/Models/`)**:
   - `UtiplaySidePack`, `UtiplaySideQuestion`, `UtiplaySideMatch`, `UtiplaySideRound`, `UtiplaySideCommand`, `UtiplaySideObservation`.
   - Penerapan `casts => ['correct_option' => 'encrypted']` dan `['correct_option_snapshot' => 'encrypted']`.
3. **Otorisasi & Keamanan (`app/Policies/UtiplaySideMatchPolicy.php`)**:
   - Hanya akun dengan role `guru` atau `admin` yang dapat membuat match.
   - Siswa dilarang membuat atau mengakses match Pick A Side (403 Forbidden).
   - Snapshot hanya dapat dibaca oleh Host pembuat match atau Admin.
4. **Rate Limiting & Routing (`app/Providers/AppServiceProvider.php`, `routes/api.php`)**:
   - `utiplay-side-create`: 10 request/menit.
   - `utiplay-side-snapshot`: 300 request/menit.
   - Rute di bawah middleware `['web', 'auth']`:
     - `GET /api/utiplay/pick-a-side/packs`
     - `POST /api/utiplay/pick-a-side/matches`
     - `GET /api/utiplay/pick-a-side/matches/{match:public_id}/snapshot`
5. **Presenter & Pencegahan Kebocoran Jawaban (`app/Services/UtiplaySidePresenter.php`)**:
   - Field `correct_option` dan `explanation` dihapus total dari payload jika status ronde belum mencapai `revealed`.
6. **Starter Pack Seeder (`database/seeders/UtiplaySideStarterPackSeeder.php`)**:
   - Pack `english-ix-quick-review` (20 soal Kelas IX, distribusi seimbang 10 A dan 10 B, `pilot_ready = true`).
   - Eksekusi teruji idempoten (tidak menduplikasi pack atau soal saat dijalankan berulang).

### 2. Frontend UtiPlay

1. **API Client (`src/services/pick-a-side-api.ts`)**:
   - Tipe data TypeScript lengkap: `PickASidePack`, `PickASideRoundSnapshot`, `PickASideMatchSnapshot`, `CreatePickASideMatchPayload`.
   - Metode `packs()`, `createMatch()`, dan `snapshot()` dengan penanganan token CSRF dan pembungkusan error `UtiPlayApiError`.
2. **Integrasi Host (`src/games/pick-a-side/PickASideHost.tsx`, `pick-a-side.css`)**:
   - Layar Setup memuat bank soal resmi dari backend (`fetchPacks`).
   - Pilihan konfigurasi mode, bank soal, jumlah soal (5/10/15/20), dan durasi ronde.
   - Tombol "Lanjut ke Kamera" memicu `createMatch()` online dan menyematkan parameter `?game=pick-a-side-camera-quiz&view=host&match={public_id}` ke URL browser tanpa reload.
   - Pemulihan match otomatis saat halaman di-refresh pada Setup atau Ready berdasarkan query `match`.
   - Banner autentikasi jika sesi UtiClass belum aktif dengan tombol tautan masuk dan opsi fallback "Mode Demo Lokal".
   - Badge status match pada toolbar (`● Match #abcd1234` atau `○ Demo Lokal`).

---

## Hasil Pengujian Aktual

### 1. Backend Laravel UtiClass
- `php artisan test --filter=UtiplaySideApiTest`:
  - **8 tests, 77 assertions, 0 failures, status: PASSED**.
  - Menguji: penolakan unauthenticated (401), list active packs (200), penolakan siswa (403), pembuatan match guru dengan snapshot soal (201), validasi input ketat (422), otorisasi snapshot host/admin vs guru lain (403), pencegahan kebocoran kunci jawaban sebelum reveal, dan idempotensi seeder.
- `php artisan test --filter=UtiplayApiTest` (Regresi):
  - **20 tests, 188 assertions, 0 failures, status: PASSED**.
  - Menjamin platform session dan Duel Rasi Word Pull tetap berfungsi 100% tanpa regresi.
- `php artisan db:seed --class=UtiplaySideStarterPackSeeder`:
  - Seeder dieksekusi sukses pada database lokal MySQL.

### 2. Frontend UtiPlay
- `npm run typecheck`: **0 errors**.
- `npm run lint`: **0 errors, 0 warnings**.
- `npm test -- --run`: **8 test files, 39 tests passed**.
  - Termasuk unit test baru `src/test/pick-a-side-api.test.ts` (4 tests).
- `npm run build`: **Lulus dalam 6.93 detik**.
  - Chunk Pick A Side: JS `26.61 kB` (gzip `8.08 kB`), CSS `12.58 kB` (gzip `3.34 kB`).
  - Chunk Phaser (`1,208.42 kB`) tetap terisolasi.
- `git diff --check`: **Bersih (0 whitespace/newline issues)**.

### 3. Browser QA (Port 5174)
- Layar Setup Fase 3 terverifikasi via `browser_subagent`:
  - Judul, kicker, tagline, dan konfigurasi (Mode, Bank Soal, Jumlah Soal, Waktu Berpikir) tertata presisi.
  - Opsi Bank Soal resmi UtiClass atau fallback demo lokal tampil jelas.
  - Alur klik "Lanjut ke Kamera" berjalan mulus menuju panggung kamera/kalibrasi.
  - Screenshot tersimpan pada brain session.

---

## Status Acceptance Fase 3

- [x] create match hanya untuk guru/admin;
- [x] snapshot hanya dapat dibuka host/admin;
- [x] answer key tidak muncul sebelum Reveal;
- [x] refresh Setup/Ready memulihkan match;
- [x] seed tidak menduplikasi data;
- [x] frontend dan backend targeted tests lulus;
- [x] UtiClass regression suite dan Word Pull tests tetap lulus;
- [x] API contract aktual dicatat di `docs/pick-a-side/PHASE-3-API-CONTRACT.md`;
- [x] checkpoint Fase 3 selesai.

---

## Langkah Berikutnya

Melangkah ke **Fase 4: Lifecycle Online, Idempotensi, Recovery, dan Laporan** (implementasi live command mutations: Ready, Start, Lock, Reveal, Skip, Observation, Next, Pause, Resume, End, Rematch, polling/sync state, dan laporan match anonim).
