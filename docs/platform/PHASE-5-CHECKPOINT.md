# Phase 5 Checkpoint — Word Pull Runtime di Backend UtiPlay

Tanggal: 30 September 2026
Status: **runtime, Studio/editor Word Pull, dan rekonsiliasi match legacy hijau secara lokal**; acceptance browser/device dan production tetap terbuka.

## Cakupan pekerjaan

- Migrasi runtime Word Pull ke `UtiPlay-API`: migration 6 tabel (`utiplay_*`), model, `UtiplayMatchPolicy`, `UtiplayMatchService`, `UtiplayMatchPresenter`, 4 FormRequest, `WordPullMatchController`, 5 rate limiter `word-pull-*`, dan `UtiplayStarterPackSeeder` (pack `starter-picture-words`, 20 prompt).
- Switch API frontend Word Pull ke `/api/v1/utiplay/*` dengan sesi dan user UtiPlay.
- Tertutupnya jalur login legacy frontend Word Pull (sebelumnya masih menunjuk `uticlass.test/utiplay/launch` yang handoff-nya tidak lagi dibaca).

## Bukti (dijalankan 29 September 2026)

- Backend: `php artisan test --compact` → **54 test, 571 assertion, lulus** (termasuk `tests/Feature/Api/Runtime/WordPullRuntimeTest.php` — 8 test, 187 assertion).
- `vendor/bin/pint --test` pada seluruh jalur Word Pull (controller, policy, service, presenter, seeder, test) → **lulus**.
- Frontend: `npm run lint` **lulus**; `npm run typecheck` **lulus**; `npm test -- --run` → **15 file / 82 test lulus**; `npm run build` sukses.
- Smoke HTTP lokal `127.0.0.1:8010` (Bearer): alur penuh create → join PIN → ready → start (countdown→playing) → attempt (wrong / accepted / late / replay idempoten) → pause/resume → end → report anonim.
- Status sesuai harapan: guest 401, non-guru create 403, PIN salah 409, non-controller attempt **403**, sequence basi 409, snapshot `after_sequence` cocok → **204** + `X-UtiPlay-Sequence`, `word-pull-create` 10/menit → **429** dengan header `X-RateLimit-*`.
- Tidak ada kunci jawaban (`answer`/`aliases`/`canonical`) pada payload snapshot maupun report; PIN hanya terlihat host.

## Perubahan pada sesi perbaikan ini

1. `WordPullMatchController::attempt` kini memanggil `Gate::authorize('attempt', $match)` dan policy mendapat ability `attempt` (slot controller) → non-controller menerima 403, bukan 409.
2. Frontend Word Pull: `loginUrl` memakai `utiClassLoginUrl()` (identitas UtiClass, sesi UtiPlay); tombol bank soal menunjuk Studio di origin sendiri; `VITE_UTICLASS_URL` dan referensi `uticlass.test` dihapus dari `src/` serta `.env.example`.
3. `bootstrapSession()` tidak lagi menerima handoff; `UtiClassSessionStatus` hanya membersihkan query `?handoff=` lama.
4. `src/test/utiplay-api.test.ts` ditulis ulang ke kontrak baru (12 test: session/role mapping, CSRF bootstrap, path `/api/v1`, attempt, 204, error bertypepe, timeout, network).
5. Pint dijalankan pada file Word Pull yang sebelumnya gagal format.

## Studio Word Pull parity (29 September 2026)

Backend `UtiPlay-API`:

1. `app/Policies/UtiplayPackPolicy.php` — port dari `UtiClass/app/Policies/UtiplayPackPolicy.php` dengan membership UtiPlay (`MembershipRole`/`MembershipStatus`): `viewAny/create` = guru/admin aktif, `view` = admin/pemilik/sistem-terbit, `update/publish/archive/restore` = admin atau pemilik, `delete` = draft milik sendiri tanpa match (sama ketatnya dengan legacy → non-pemilik menerima **403** di Gate, bukan 422).
2. `app/Services/UtiplayPackService.php` — port `UtiplayPackService` legacy (createDraft slug unik, updateMetadata, addPrompt/updatePrompt dengan rollback file, reorder dua-pass, removePrompt + kompaksi posisi, readiness, publish/archive/restore, `ensurePublishedPackRemainsReady`, deleteDraft) **tanpa** `SystemAuditLog` (kelas itu tidak ada di backend baru).
3. `app/Services/UtiplayPromptMediaService.php` — port media: `builtinKeys()` `wp-001..wp-020`, `storeUpload` (jpg/png/webp, maks 3072 KB, sisi 320–4096 px, disimpan ke disk `public` `utiplay/prompts/{owner}`), `exists()`, `url()`, `presets()`. Gambar builtin diarahkan ke origin frontend, hasil upload memakai URL absolut API.
4. `app/Services/UtiplayAnswerNormalizer.php` — menambah `aliases()` (normalisasi + buang duplikat/kosong/canonical).
5. `app/Http/Requests/Studio/` — `StoreUtiplayPackRequest`, `UpdateUtiplayPackRequest`, `StoreUtiplayPromptRequest`, `UpdateUtiplayPromptRequest`, `ReorderUtiplayPromptsRequest`.
6. `app/Http/Controllers/Api/V1/Studio/UtiplayPackController.php` — 11 endpoint di bawah `/api/v1/utiplay/word-pull/*` (list+summary+filter, presets, show, store, update, delete, publish/archive/restore, prompt store/update/destroy/reorder), semua lewat `Gate` + `studio-write`/`auth-session` throttle. Payload Studio menampilkan `canonical_answer` (runtime tetap menyembunyikannya).
7. `tests/Feature/Api/Studio/UtiplayPackStudioTest.php` — 12 test: gerbang guest/siswa, alur guru lengkap (draft → 9 prompt gagal terbit → ke-10 terbit → list/detail), readiness media placeholder/hilang, auto-downgrade published→draft, upload validasi ukuran/multipart, reorder isi persis, validasi ketat, penolakan guru lain, delete terbatas draft segar, paket sistem hanya admin, presets 20.

Frontend `UtiPlay`:

1. `src/services/play-api.ts` — tipe + client `wordPullPacks/wordPullPresets/wordPullPack/create|update|deleteWordPullPack/wordPullLifecycle/create|update|deleteWordPullPrompt/reorderWordPullPrompts`, termasuk kanal multipart (`mutateForm`) untuk upload gambar.
2. `src/studio/WordPullStudioList.tsx` — daftar paket + ringkasan + filter status/pencarian + buat/hapus paket + aksi terbit/arsip/pulihkan.
3. `src/studio/WordPullPackEditor.tsx` — editor metadata, banner readiness + daftar isu, grid preset, upload gambar, form soal (alt text, jawaban utama, alias, kategori, kesulitan, aktif), daftar soal dengan naik/turun/edit/nonaktif/hapus, lifecycle + hapus paket, mode baca-saja untuk paket sistem.
4. `src/studio/StudioPage.tsx` — pengalih permainan (Pick A Side / Word Pull) dengan parameter URL `?game=word-pull`.
5. `src/studio/studio.css` — gaya toolbar, kartu soal, grid preset, dan daftar isu.
6. `src/test/word-pull-studio-api.test.ts` — 9 test kontrak client (filter, CSRF, lifecycle, multipart tanpa `Content-Type` JSON, alias JSON, reorder, 204, detail error).

### Bukti (dijalankan 29 September 2026)

- Backend: `php artisan test --compact` → **66 test, 751 assertion, lulus** (naik dari 54/571).
- `vendor/bin/pint --test app tests database routes` → **lulus**.
- Frontend: `npm run lint` **lulus**; `npm run typecheck` **lulus**; `npm test -- --run` → **16 file / 91 test lulus**; `npm run build` sukses.
- Smoke HTTP lokal `127.0.0.1:8010` (Bearer) via `C:\Users\Admin\AppData\Local\Temp\opencode\wp_studio_smoke.py` → **32/32 langkah lulus**: 401 tanpa token, list+summary, 20 preset, buat draft, 9 prompt → publish 422 "minimal 10", prompt ke-10, upload gambar tersimpan di `/storage/utiplay/prompts/` dan bisa diunduh publik, publish → `published` + readiness siap, detail memuat kunci jawaban, reorder terbalik cocok / parsial 422, patch nonaktif (11→10 aktif tetap terbit; 10→9 aktif otomatis turun ke draft; publish 422; diaktifkan lagi → publish 200), hapus prompt 204, arsip/pulihkan/ubah metadata/hapus 204, paket terhapus 404.
- Setelah smoke: token dihapus (`PersonalAccessToken` = 0), pack uji dihapus (DB kembali 1 pack starter + 20 prompt), tidak ada file upload tersisa di `storage/app/public`.

### Perilaku editor yang sengaja disamakan dengan legacy

- Publish butuh ≥10 prompt aktif (maks 100), tiap prompt punya media yang bisa diakses, bukan placeholder, punya alt text + jawaban utama, dan pemilik sama dengan paket.
- Menambah/mengubah/menghapus prompt pada paket terbit yang menjadi tidak siap → paket otomatis turun ke draft (`ensurePublishedPackRemainsReady`).
- Menghapus paket hanya untuk draft tanpa match; karena policy lebih ketat daripada service, pelanggarannya muncul sebagai **403** (legacy juga begitu).
- `is_system` saat membuat paket hanya untuk admin; paket sistem hanya admin yang bisa mengelola, guru lain mendapat 403 dan draft sistem tidak terlihat.

## Rekonsiliasi match legacy (30 September 2026)

Backend `UtiPlay-API` (import **Word Pull** saja; data historis Pick A Side tetap di luar cakupan ini):

1. Migration `2026_09_30_001627_add_legacy_match_import_ledger_to_utiplay_matches` — kolom `legacy_id` (nullable + unique) di `utiplay_matches` + tabel ledger audit `utiplay_legacy_match_imports` (sumber, id legacy, mapping host subject→user, jumlah child yang diimpor/dilepas per match, notes alasan, satu baris per match per sumber → idempoten).
2. `config/database.php` — koneksi **read-only** `legacy` (`LEGACY_DB_*`); `config/utiplay.php` — `legacy.app_key` (`LEGACY_APP_KEY`, kunci enkripsi UtiClass untuk dekripsi→re-enkripsi dengan kunci UtiPlay); keduanya ditambahkan ke `.env.example`. Tidak ada jalur runtime yang bergantung pada koneksi legacy.
3. `app/Console/Commands/ImportLegacyMatchesCommand.php` (`utiplay:import-legacy-matches [--dry-run]`): mapping pengguna legacy → `users.utiplay_subject` → identity `uticlass + issuer + subject` → user UtiPlay (FK numerik legacy tidak pernah dipakai); pack dipetakan by `slug`, prompt by `asset_key`; snapshot round diisi dari nilai legacy lalu fallback prompt legacy → prompt target; `pin`/`answer_snapshot`/`aliases_snapshot`/`normalized_answer` didekripsi dengan `LEGACY_APP_KEY` lalu ditulis ulang terenkripsi dengan kunci UtiPlay; alasan child yang dilepas (mis. `attempt_subject_missing`) dicatat di notes ledger; lalu reconciliasi count dicetak — command **gagal (exit 1)** bila count tidak balance.
4. `tests/Feature/Console/ImportLegacyMatchesCommandTest.php` — 4 test: dry-run tanpa tulis + reconciliasi, import (mapping identity, `public_id`/timestamps dipertahankan, snapshot terisi, rahasia ter-re-enkripsi, ledger), idempoten run kedua, gagal bila koneksi legacy tidak tersedia.

### Bukti (dijalankan 30 September 2026)

- Backend: `php artisan test --compact` → **70 test, 808 assertion, lulus** (naik dari 66/751); `vendor/bin/pint --dirty --format agent` → **lulus**.
- Backup sumber sebelum import: `mysqldump` 8 tabel `utiplay_*` dari DB legacy `utiverse` → `storage/app/backups/legacy-utiplay-20260930.sql` (101.853 byte, 322 baris).
- Dry-run nyata ke DB legacy: sumber `matches=16, teams=32, rounds=77, attempts=41` → **RECONCILED** semua baris (`matches 5+0+11=16`, `teams 10+0=10`, `rounds 40+0=40`, `attempts 3+13=16`), skip `host_subject_missing=11`.
- Import nyata: **5 match masuk + 5 baris ledger**; run kedua → `imported=0, already=5, skipped=11 RECONCILED` (idempoten).
- Sanity DB: `pin=604253`, `answer_snapshot=apple`, `normalized_answer=apple` terbaca lewat model target (artinya ter-re-enkripsi dengan kunci UtiPlay); pack snapshot `starter-picture-words`, host terpetakan ke user UtiPlay lewat subject `usr_01M3M79…`.
- Keterbacaan via HTTP (token Sanctum, lalu dihapus → 0 token): `GET /api/v1/utiplay/matches/ac3180bb-…/report` → **200** (rounds 23/9/14, attempts 3/2/1, privacy flags utuh); `GET …/snapshot` → **200** dengan `join.pin` dan `resolution.answer` terdekripsi.
- 11 match sisanya **tidak diimpor** karena host legacy belum punya `utiplay_subject` (baru 2/441 user legacy punya subject); mereka tetap tercatat sebagai skip `host_subject_missing` dan akan masuk pada run berikutnya setelah host tersebut login sekali ke UtiPlay (subject dibuat oleh UtiClass saat login pertama).

## Yang belum boleh dicentang final

- ~~Studio/editor Word Pull (pack, prompt, media upload)~~ → **selesai lokal** (lihat bagian "Studio Word Pull parity"), tetapi **belum pernah dirender di browser nyata** karena repo frontend tidak punya Playwright/E2E dan bridge internal menolak koneksi; parity UI masih berupa bukti test client + smoke API, bukan assertion render.
- ~~Rekonsiliasi/import match legacy UtiClass~~ → **selesai lokal untuk Word Pull** (lihat bagian "Rekonsiliasi match legacy"): 5 match terimpor + 11 tercatat sebagai skip `host_subject_missing`; sisa cakupan penuh menunggu subject host legacy yang belum login dan impor histori Pick A Side.
- Smoke browser/device: bridge internal menolak koneksi (percobaan 29 September 2026) → tidak ada assertion render UI; tombol login dan alur host belum diverifikasi di browser nyata.
- Cookie lintas origin (`127.0.0.1:5174` → `8010`) belum diuji di browser; `SANCTUM_STATEFUL_DOMAINS` harus memuat origin frontend beserta port.
- Rollback rehearsal, DNS/API domain, cookie HTTPS, MySQL production, scheduler, observability, dan deployment belum diverifikasi.
- Commit dan push sudah dilakukan 30 September 2026 sesuai instruksi: frontend `UtiPlay` → `origin/main` (`8e0f79a..9c2c59c`), backend `UtiPlay-API` → repo baru `api-utiplay.git` (`8830787`); **tidak ada** deploy, DNS, HTTPS, atau mutasi production; backend legacy UtiClass masih aktif sebagai jalur rollback.

## Perilaku legacy yang sengaja dipertahankan

- `end()` menghasilkan status `cancelled` (sama dengan legacy).
- Attempt yang masuk setelah match selesai masih tercatat `late`.
- Kesalahan state (PIN salah, urutan basi, deck tidak siap) → 409 `UTIPLAY_STATE_CONFLICT`.
- PIN join dikirim sebagai query string `?pin=`.

## Catatan housekeeping

- Migration `2026_09_29_030000_create_word_pull_tables` semula **Pending** di database dev; sudah dijalankan bersama seeder lokal.
- Data smoke/audit (user dan match uji) sudah dibersihkan dari database dev; pack starter dan 20 prompt tetap tersedia. Token Sanctum bekas verifikasi rekonsiliasi juga dihapus (`PersonalAccessToken` = 0).
- Variabel `LEGACY_DB_*` + `LEGACY_APP_KEY` ditambahkan ke `.env` lokal UtiPlay-API (gitignored) dan ke `.env.example` sebagai template kosong.
- Server lokal `php artisan serve --host=127.0.0.1 --port=8010` ditinggalkan berjalan untuk smoke berikutnya.

## Rollback

- Tidak ada tabel atau route legacy yang dihapus; 6 tabel `utiplay_*` bersifat additive.
- Frontend dapat dikembalikan ke client legacy selama data yang dibuat di backend baru direkonsiliasi lebih dahulu.

## Gate berikutnya

1. Smoke browser/device: login → host membuat sesi → join via QR/PIN → main → report → refresh/reconnect; termasuk render Studio Word Pull (daftar, editor, upload gambar) di browser.
2. Rehearsal switch ke endpoint legacy dan dokumentasi reconciliation.
3. ~~Import/rekonsiliasi match historis setelah mapping identity UtiPlay tervalidasi~~ → **Word Pull selesai lokal** (5 masuk, 11 skip menanti subject host legacy); delta import dijalankan ulang dengan perintah yang sama setelah host login, lalu histori Pick A Side di Phase 4/cutover.
