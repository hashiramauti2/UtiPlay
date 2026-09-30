# Phase 3 Checkpoint — Library dan Studio Pick A Side

Tanggal: 29 September 2026  
Status: **vertical slice Studio selesai; selector runtime baru memakai paket published UtiPlay; browser automation dan production masih terbuka**

## Hasil implementasi

### UtiPlay API — schema dan domain

- Migrasi additive `pick_a_side_packs` dan `pick_a_side_questions` dengan `public_id` ULID di kedua tabel.
- Enum `App\Enums\PackStatus` (`draft | published | archived`) dan `App\Enums\PackVisibility` (`private | unlisted | organization | public`).
- Model `PickASidePack` dan `PickASideQuestion`; kunci jawaban `correct_option` dan `explanation` masuk `$hidden`.
- Factory `PickASidePackFactory` (state `published`, `public`, `system`) dan `PickASideQuestionFactory`.
- Seeder `PickASideStarterPackSeeder` mengimpor konten legacy `english-ix-quick-review` (20 soal, 10 A / 10 B) dan terdaftar di `DatabaseSeeder`.

### UtiPlay API — authorization dan endpoint

- `App\Policies\PickASidePackPolicy` untuk `viewAny`, `view`, `create`, `update`, `publish`, `archive`, `restore`; author = membership `teacher`/`admin` aktif, admin bypass, visibilitas organisasi lewat keanggotaan.
- Resource `PickASidePackResource` dan `PickASideQuestionResource`; kunci jawaban hanya diserialkan untuk penonton yang lolos policy `update`.
- Request validasi `Store/UpdatePickASidePackRequest`, `Store/UpdatePickASideQuestionRequest`, `ReorderPickASideQuestionsRequest`.
- Controller Studio: `LibraryController`, `MyPackController`, `PickASidePackController`, `PickASideQuestionController`.
- 12 route baru di `routes/api.php` di bawah prefix versi `/api/v1/utiplay/...` (lihat Deviasi).
- Rate limiter `studio-write` (120/menit) untuk mutasi; `auth-session` untuk baca.
- `bootstrap/app.php` menambah envelope 403 `forbidden` dan 404 `not_found` untuk exception Symfony `AccessDeniedHttpException` dan `NotFoundHttpException`.

### UtiPlay frontend — Studio

- `src/services/play-api.ts`: `PlayApiClient` dengan bootstrap session (`GET /api/v1/auth/session`), CSRF `GET /sanctum/csrf-cookie` + header `X-XSRF-TOKEN`, library, my-packs, CRUD pack, publish/archive/restore, CRUD soal, dan reorder.
- `src/studio/StudioPage.tsx`: tab Paket Saya / Publik / Organisasi, panel login tamu, buat paket, daftar paket, aksi lifecycle, sinkron `?view=studio&pack=<id>` lewat `popstate`.
- `src/studio/PackEditor.tsx`: form metadata, tambah/edit/hapus/naik-turun soal, pratinjau, tombol terbit/arsip/pulihkan, indikator gate 5 soal dan mode arsip read-only.
- `src/studio/studio.css` baru; `src/styles/app.css` tidak disentuh.
- `src/auth/AuthCallback.tsx` menangani `/auth/callback` hasil redirect backend lalu memindahkan browser ke `/?view=studio`.
- `src/App.tsx`: route `?view=studio` (lazy) dan `/auth/callback`, plus tautan Studio di nav dan di bagian Untuk guru.
- `.env.example` menambah `VITE_PLAY_API_BASE_URL` (default `http://127.0.0.1:8010`).

## Deviasi dan keputusan yang dikunci

1. Path API memakai prefix versi `/api/v1/utiplay/...`, bukan `/api/utiplay/*` pada PRD; PRD mengizinkan penyesuaian karena kontrak consumers/frontend belum ada.
2. Route pack memakai binding `{pack:public_id}`; URL berbasis slug tidak didukung.
3. Publish readiness: minimal 5 soal aktif (diturunkan dari `question_limit` legacy), jika tidak `422 validation_failed`.
4. Penolakan `view` untuk pack yang tidak boleh dilihat mengembalikan `404` (menyembunyikan keberadaan); penolakan `update`/lifecycle mengembalikan `403`.
5. Pack system/import dibuat `created_by = null`, `organization_id = null`, `published` + `public`, tidak dapat diedit guru biasa.
6. Stateful session lintas origin membutuhkan `SANCTUM_STATEFUL_DOMAINS` yang menyertakan origin frontend lengkap dengan port. Sanctum mencocokkan `Referer`/`Origin` dengan pola `<domain>/*`, sehingga daftar default tidak cocok untuk `http://127.0.0.1:5174`. Nilai kini ada di `.env.example` (dan `.env` lokal) beserta default bawaan agar perilaku lama tidak berubah.
7. Routing frontend berbasis query parameter (`?view=studio`); halaman `/auth/callback` dilayani fallback SPA (dev Vite dan rewrite `vercel.json`).

## Verifikasi

- UtiPlay API setelah Phase 4: `php artisan test --compact` → **46 test, 384 assertion, lulus**, termasuk policy Studio dan integrasi published-pack ke selector runtime.
- Pint: `vendor/bin/pint app database routes tests bootstrap --format agent` → lulus.
- UtiPlay frontend: `npm run lint` lulus, `npm run typecheck` lulus, `npm test` → **15 file, 79 test lulus**, dan `npm run build` sukses.
- Exit criteria selector ditutup oleh route runtime `GET /api/v1/utiplay/pick-a-side/packs`: hanya pack `published` yang lolos visibility policy ditampilkan; pack private milik guru tampil untuk owner, sedangkan draft dan pack private orang lain tidak tampil.
- Vite dev (`http://127.0.0.1:5174`): `/`, `/?view=studio`, `/auth/callback` semuanya `200`.
- HTTP smoke lokal terautentikasi (skrip `docs/platform/studio-smoke.sh`, 17 langkah, exit 0):
  1. session guest `401`;
  2. login UtiClass → `GET /auth/uticlass/redirect` `302` → authorize `302` → callback UtiPlay `302` ke `http://127.0.0.1:5174/auth/callback`;
  3. `GET /api/v1/auth/session` `200` dengan membership `teacher`/`active`;
  4. `GET /sanctum/csrf-cookie` `204`;
  5. buat pack `201`; publish sebelum soal `422` dengan gate 5 soal;
  6. 5 soal `201` masing-masing; publish `200` (`status=published`, `active=5`);
  7. detail owner `200` dengan kunci jawaban terlihat;
  8. library publik tidak menampilkan pack private, lalu menampilkan setelah visibility `public`;
  9. detail tamu `200` dengan `correct_option` dan `explanation` tersembunyi dan `can_edit=false`;
  10. mutasi tamu ditolak (`419 CSRF token mismatch` sebelum autentikasi);
  11. archive `200` → `archived`, restore `200` → `draft`;
  12. `GET /my-packs` `200` berisi pack milik sendiri.
- Seeder: `php artisan db:seed --class=PickASideStarterPackSeeder` menghasilkan 1 pack / 20 soal dan idempoten (run kedua tetap 1 pack / 20 soal); library publik menampilkan pack tersebut dengan 20 soal tersembunyi kunci jawabannya.
- Data smoke dibersihkan; database lokal hanya menyisakan pack starter.

## Yang belum boleh dicentang final

- Belum ada rekaman/assertion UI di browser. Bridge otomasi browser sebelumnya menolak koneksi, jadi smoke di atas membuktikan API, bukan render React Studio.
- CSP source di `vercel.json` sudah mengizinkan koneksi/form ke `https://api-play.utiverse.app`; efektivitasnya tetap menunggu deployment dan pemeriksaan header production.
- Belum ada deployment, DNS `api-play.utiverse.app`, migrasi MySQL produksi, atau verifikasi cookie HTTPS `Secure`/`SameSite`.
- Akun smoke lokal `smoke.teacher@utiverse.app` dibuat di database UtiClass development untuk kebutuhan smoke tanpa password akun nyata; akun ini bukan bagian dari produk.

## Rollback

- Seluruh perubahan backend additive (tabel baru, route baru, rate limiter baru, envelope error tambahan); tidak ada write path game lama yang berubah.
- Studio berada di chunk lazy di balik `?view=studio`; menghapus route tersebut mengembalikan perilaku landing page tanpa menyentuh launcher legacy.
- `SANCTUM_STATEFUL_DOMAINS` dan `VITE_PLAY_API_BASE_URL` hanya konfigurasi; menghapusnya mengembalikan perilaku default Sanctum/env.
- Jangan drop tabel `pick_a_side_*` setelah dipakai tanpa audit konten.

## Gate berikutnya

1. Smoke browser Studio (login → buat paket → edit → preview → terbit) ketika bridge otomasi tersedia, atau smoke manual terdokumentasi.
2. Lanjutkan acceptance Phase 4: browser/device smoke, rollback rehearsal, dan keputusan migrasi histori.
3. Verifikasi header CSP source dan cookie lintas domain setelah deployment.
