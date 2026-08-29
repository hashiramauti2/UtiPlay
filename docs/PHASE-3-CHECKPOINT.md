# Phase 3 Checkpoint — UtiClass Auth, Data, and API

Tanggal: 28 Agustus 2026  
Status: implementasi selesai; catatan historis sebelum lifecycle Fase 4

## Keputusan autentikasi

Pemeriksaan DNS lokal membuktikan:

- `uticlass.test → 127.0.0.1`
- `utiplay.test → 127.0.0.1`
- nama lama `utiverse.test` dan rancangan `play.utiverse.test` tidak resolve

Karena dua domain aktif bukan sibling subdomain, cookie parent bersama tidak digunakan. Implementasi memakai **one-time handoff session**:

1. UtiPlay mengarahkan pengguna ke `/utiplay/launch` pada UtiClass.
2. Session login UtiClass yang sudah ada menjadi sumber identitas.
3. UtiClass membuat kode acak 64 karakter berumur 60 detik dan hanya menyimpan hash SHA-256.
4. Return origin harus cocok dengan allowlist.
5. UtiPlay menukar kode satu kali melalui endpoint yang rate-limited.
6. Kode langsung ditandai `used_at`, session di-regenerate, dan kode dihapus dari URL frontend.
7. Mutasi berikutnya memakai session host-only, `credentials: include`, serta CSRF.

Tidak ada password, credential, atau account table kedua.

## Backend yang ditambahkan

- Migration terpisah dengan namespace tabel `utiplay_` untuk pack, prompt, pivot, match, team, round, attempt, dan auth handoff.
- Model dan relationship UtiPlay tanpa mengubah model Quiz/Arena/Live/Team Quest.
- Policy serta Form Request untuk role dan validasi create/join/attempt.
- Atomic round claim menggunakan transaction, row lock, dan conditional update dari `active`.
- Unique `(match_id, submission_id)` sebagai perlindungan idempotency.
- Presenter snapshot eksplisit yang tidak menserialisasi answer key pada ronde queued/active.
- Encrypted cast untuk canonical answer, aliases, round answer snapshot, dan normalized attempt.
- CORS allowlist ber-credentials hanya untuk path UtiPlay.
- Curated starter seeder berisi 20 prompt.

## API aktual

```text
GET    /utiplay/launch
POST   /api/utiplay/session/exchange
GET    /api/utiplay/session
POST   /api/utiplay/matches
GET    /api/utiplay/matches/{public_id}/snapshot
POST   /api/utiplay/matches/{public_id}/join
POST   /api/utiplay/matches/{public_id}/rounds/{round_id}/attempts
```

Frontend client, tipe protocol, CSRF bootstrap, typed API error, dan identity status tersedia di repo UtiPlay. Host/Controller mock tetap dipertahankan sebagai mode lokal; mode online Fase 4 kini ditambahkan terpisah.

## Evidence

### Backend feature/security

`php artisan test --filter=UtiplayApiTest`

- 14 test lulus
- 115 assertion lulus
- mencakup login requirement, handoff hash/expiry/allowlist/single-use, CORS, role matrix, seed 20 prompt, request validation, encrypted storage, no answer leak, cooldown, idempotency, dan competing correct submissions

### Existing UtiClass regression

`CoreFlowsTest + QuizFlowTest + LiveArenaCompatibilityTest + TeamQuestDomainTest`

- 31 test lulus
- 299 assertion lulus

### Frontend

- ESLint lulus
- TypeScript lulus
- Vitest 12/12 lulus
- production build lulus
- Phaser tetap dynamic chunk; warning ukuran sekitar 1.21 MB / gzip 332 KB masih dicatat

### Browser

- `http://utiplay.test:5174/` terbuka dan menampilkan state “Masuk dengan UtiClass”.
- Link yang dihasilkan menunjuk ke allowlisted `http://uticlass.test/utiplay/launch`.
- Tanpa session, launch benar-benar berakhir di halaman login UtiClass, bukan membuat akun baru.

### Migration review

`php artisan migrate --pretend` menghasilkan SQL tabel baru dan foreign key ke `users`, tanpa perubahan migration atau tabel akademik lama.

## Batas checkpoint

- Migration hanya dijalankan pada database test; database aplikasi utama belum dimutasi.
- `.env` aktual tidak diubah. Sebelum aktivasi lokal, sesuaikan `APP_URL`, origin UtiPlay, dan URL frontend mengikuti `.env.example`, kemudian jalankan migration dan seeder secara sadar.
- Dua puluh URL gambar starter masih placeholder opaque dengan status lisensi `placeholder_pending_original_art`; gambar final menjadi pekerjaan konten sebelum pilot Fase 6.
- PIN, QR, ready state, start/pause/end, round rotation, realtime broadcast, dan reconnect dilanjutkan pada Fase 4. Implementasi lifecycle sudah tersedia, tetapi checkpoint Fase 4 belum ditutup sebelum E2E tiga browser context dan reconnect aktual lulus.
- Belum ada commit atau push.
