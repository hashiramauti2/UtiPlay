# Pick A Side — Repair R2 Checkpoint

**Tanggal:** 24 September 2026

**Status:** complete — seluruh acceptance R2 lulus; R3 aktif

**Fase:** R2 — API Contract, Mode, Report, dan Security

## Kesimpulan

PAS-R006 sampai PAS-R009 sudah ditutup pada source, automated tests, local database, browser candidate, dan response document production. Commit repair UtiPlay `bc4e754` dan UtiClass `f641ef4` sudah berada di `origin/main`; R2 ditutup dan R3 menjadi fase aktif.

## Implementasi Backend UtiClass

- Route round harus numerik dan harus cocok dengan active round; mismatch menghasilkan `ROUND_MISMATCH` tanpa mutasi.
- Semua lifecycle mutation memakai request contract eksplisit: UUID `command_id` dan integer `expected_sequence` minimal 1.
- Create juga wajib membawa UUID `command_id`; retry berurutan mengembalikan match yang sama dan reuse lintas intent/user ditolak.
- Authorization dan JSON error envelope diseragamkan untuk guest, non-host, match tidak ditemukan, validation, conflict, expired, dan rate limit.
- Bucket rate limit create, snapshot, lifecycle, observation, dan report dipisahkan; 429 membawa `RATE_LIMITED`, `retry_after`, dan `Retry-After`.
- Mode Practice memaksa observation nonaktif. Observation hanya berlaku pada Survival, tanpa free-text notes, dengan count 0–200 dan constraint survivor.
- Rematch hanya dari match finished, memakai expected sequence, mengunci source match, dan menyalin konfigurasi mode/setup.
- Report menampilkan agregat minimal serta flag privasi eksplisit tanpa nama/ID siswa, media, biometric, jawaban individual, device ID, atau free-text.

## Implementasi Frontend UtiPlay

- Setup menyediakan pilihan Survival dan Practice sebelum create.
- Mode dikirim ke API, dipulihkan dari snapshot, dan dipertahankan saat rematch.
- Practice tidak menampilkan observation/elimination input.
- No-camera dipertahankan melalui refresh/rematch dan dapat kembali langsung ke Kalibrasi.
- Create memakai command UUID; rematch memakai expected sequence.
- Header document didefinisikan pada `vercel.json` dan `public/.htaccess`, disertai regression test konfigurasi.

## Contract dan Data Minimal

- `PHASE-3-API-CONTRACT.md` diperbarui untuk role matrix, validation, lifecycle/error envelope, rate limits, Practice/Survival, report, dan skema tanpa notes.
- Empty/partial observation tetap aman dan bukan submission siswa.
- Migration R1 hanya menambah kolom nullable `paused_remaining_seconds`; tidak ada migration destructive pada R2.

## Automated Validation

- `npm run lint`: lulus.
- `npm run typecheck`: lulus.
- `npm test -- --run`: **13 file, 63 test lulus**.
- `npm run build`: lulus; Pick A Side chunk **42.37 kB / 11.77 kB gzip**.
- Backend targeted suite: **45 test, 485 assertion lulus**.
- Pint pada seluruh scoped backend files: lulus setelah normalisasi format.
- Security config tests memeriksa Vercel dan Apache header source.

Backend targeted suite mencakup lifecycle, API, contract R2, role matrix, round mismatch, validation, idempotency, rate limit nyata, separate snapshot bucket, report privacy, Practice, Survival, rematch, dan observation constraints.

## Browser Acceptance Lokal

Browser in-app terautentikasi menjalankan frontend Vite `http://localhost:5174` melalui same-origin proxy ke Apache UtiClass lokal.

- Survival sebelumnya lulus Setup, Ready, Answering, Locked, Revealed, Paused, Finished, multi-refresh, Skip, disconnect/reconnect, dan laporan.
- Practice lulus latihan lokal lalu ronde online sampai Reveal; tidak ada input Observation pada hasil ronde.
- Report menampilkan `Mode Practice`, 5 total ronde, 1 ronde selesai, dan pesan privasi tanpa data siswa/kamera.
- Refresh pada Finished memulihkan report yang sama.
- Rematch menghasilkan public ID baru dan kembali langsung ke Kalibrasi `Tanpa kamera`.
- Database lokal mengonfirmasi rematch tetap `mode=practice`, `question_limit=5`, `round_seconds=5`, `observation_enabled=false`, `status=setup`.
- Race timer/manual lock direkonsiliasi ke snapshot server tanpa state lokal maju sendiri.

## Security Header Evidence

Response aktual Apache lokal `http://utiplay.test/dist/` mengembalikan HTTP 200 dengan:

- `Permissions-Policy: camera=(self), microphone=(), geolocation=()`;
- CSP `default-src 'self'`, `connect-src 'self' https://class.utiverse.app`, `media-src 'self' blob:`, dan `frame-ancestors 'none'`;
- `Referrer-Policy: strict-origin-when-cross-origin`;
- `X-Content-Type-Options: nosniff`;
- `X-Frame-Options: DENY`.

Pada 24 September 2026, response aktual `https://play.utiverse.app/` dan route Host mengembalikan HTTP 200 dari Vercel dengan header yang sama. Bundle production `PickASideHost-CGjLys02.js` memuat kontrak Practice, No-Camera, observation, dan expected sequence dari repair release. CORS preflight dari `https://play.utiverse.app` ke `https://class.utiverse.app/api/utiplay/pick-a-side/packs` mengembalikan 204 dengan credentialed origin yang tepat. API production juga mengembalikan JSON 401 `UNAUTHENTICATED` baru, membuktikan backend repair source sudah live.

## Git, Database, dan Deployment

- UtiPlay `bc4e754` dan UtiClass `f641ef4` sudah di-commit dan push ke `origin/main`; kedua working tree bersih dan memiliki parity 0/0 dengan remote.
- Migration pause sudah `Ran` pada database development lokal.
- Frontend dan backend source production terdeteksi live setelah deployment otomatis.
- Workflow FTP UtiClass tidak menjalankan `php artisan migrate --force`; status migration production belum dapat dibuktikan dari environment ini dan tetap menjadi gate R4 sebelum authenticated smoke penuh.

## Penutupan R2 dan Handoff R3

- Header document production, bundle repair, CORS candidate origin, dan backend error envelope sudah diverifikasi.
- Browser production terautentikasi belum diklaim karena koneksi browser tepercaya tidak tersedia pada pass production ini; evidence tersebut tetap berada pada R3/R4.
- R3 aktif untuk repo-native E2E, full regression, browser/device/privacy/accessibility matrix, dan checkpoint release candidate.
