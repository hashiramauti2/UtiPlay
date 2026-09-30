# Phase 2 Checkpoint — Login dengan UtiClass

Tanggal: 28 September 2026

Status: **source gate lokal selesai; acceptance browser otomatis dan production belum selesai**

## Hasil implementasi

### UtiClass sebagai identity provider

- `GET /utiplay/oauth/authorize` hanya untuk user UtiClass terautentikasi.
- `POST /api/utiplay/oauth/token` adalah confidential backchannel dengan client ID/secret.
- Authorization code acak disimpan hanya sebagai SHA-256 hash, berumur 60 detik, dan hanya dapat dipakai sekali.
- PKCE `S256`, redirect URI allowlist, state round-trip, client authentication, expiry, dan rate limit diterapkan.
- Setiap user mendapat `utiplay_subject` stabil berbentuk opaque public subject; NIP/NISN tidak masuk claims.
- Claims minimum: issuer, audience, subject, name, email, mapped role, status, issued-at, dan expiry.
- User memiliki `disabled_at`; authorize dan token exchange sama-sama menolak akun yang sudah dinonaktifkan, termasuk bila akun dinonaktifkan setelah code diterbitkan.
- Flow handoff/session lama tetap hidup untuk rollback; tidak dihapus atau dialihkan.

### UtiPlay sebagai pemilik session

- `GET /auth/uticlass/redirect` membuat state dan PKCE verifier di session UtiPlay.
- `GET /auth/uticlass/callback` memvalidasi state/expiry, menukar code server-to-server, memvalidasi issuer/audience/role, lalu menghapus transaksi login.
- JIT provisioning membuat `users`, `user_identities`, organization sekolah, dan membership lokal.
- Account dengan email sama tidak ditautkan otomatis; identity subject adalah boundary utama untuk mencegah account takeover.
- Callback membuat session `web` UtiPlay lalu kembali ke frontend.
- Session UtiPlay aktif dapat terus dipakai tanpa request baru ke UtiClass.
- Timeout koneksi dan respons/claims tidak tepercaya gagal tertutup tanpa membuat user lokal.

## Verifikasi

- UtiClass identity-provider test: **8 test, 48 assertion, lulus** setelah gate disabled-account dan claim freshness ditambahkan.
- UtiClass UtiPlay regression terarah: 72 test, 636 assertion, lulus.
- UtiClass full suite: 239 dari 240 test lulus, 2525 assertion; satu failure adalah baseline lama `ListeningLessonWorksheetTest` (ekspektasi `/materials`, aktual `/materials/{id}`) dan tidak menyentuh UtiPlay.
- UtiPlay API full suite: 17 test, 61 assertion, lulus.
- Pint kedua backend: lulus.
- Composer audit UtiPlay API: tidak ada advisory.
- Migration development lokal UtiClass berhasil: nullable `utiplay_subject` dan tabel `utiplay_authorization_codes`.

Kasus yang teruji mencakup guest login, open redirect, public subject, PKCE, code reuse, expired code, wrong verifier, invalid client secret, state mismatch, issuer/audience/status/freshness validation, akun dinonaktifkan sebelum authorize, akun dinonaktifkan setelah code diterbitkan, JIT profile, email collision, active-session independence, dan identity-provider connection failure.

HTTP smoke lokal juga mengonfirmasi health `200`, session guest `401`, preflight CORS `204`, redirect login `302` ke `uticlass.test`, state hadir, PKCE hadir, metode `S256`, dan callback URI tepat ke backend UtiPlay.

Smoke browser manual terautentikasi juga lulus pada 28 September 2026. Dari session guru UtiClass yang aktif, alur `UtiPlay API -> UtiClass authorize -> callback UtiPlay` menghasilkan tepat satu user lokal, satu identity provider `uticlass` dengan issuer `http://uticlass.test`, dan satu membership `teacher` berstatus `active`. Authorization code callback tercatat terpakai; code yang sempat ditinggalkan sudah kedaluwarsa dan tidak ada code hidup yang belum dikonsumsi. Tidak ada password credential UtiPlay yang dibuat untuk user UtiClass.

Update 29 September 2026: smoke HTTP terautentikasi ulang menutup satu temuan integrasi lintas origin. Session cookie UtiPlay hanya diproses untuk request stateful Sanctum, dan Sanctum mencocokkan `Referer`/`Origin` terhadap pola `<domain>/*` dari `SANCTUM_STATEFUL_DOMAINS`. Daftar default tidak memuat origin frontend berport (`http://127.0.0.1:5174`), sehingga request API dari frontend mendapat `401` meski cookie terkirim. Nilai `SANCTUM_STATEFUL_DOMAINS` kini disertakan di `.env.example` (default framework + origin frontend) dan `.env` lokal; satu test lama sempat gagal karena default `localhost` ikut hilang, lalu lulus kembali setelah default dipertahankan. Dengan perbaikan itu, alur penuh `login UtiClass -> authorize -> callback -> session 200 (membership teacher active) -> CSRF -> mutasi Studio` lulus dalam satu skrip.


## Yang belum boleh dicentang final

- Smoke lintas browser sudah diselesaikan secara manual dan diverifikasi dari state kedua backend. Automation bridge browser internal masih menolak koneksi tepercaya, sehingga belum ada rekaman/assertion UI otomatis.
- Client secret yang ada hanya placeholder development dan file `.env` di-ignore. Secret production belum dibuat atau dikirim.
- Organization subject/name masih default satu sekolah; mapping tenant/madrasah multi-organisasi belum menjadi kontrak final.
- Belum ada deployment, DNS `api-play.utiverse.app`, HTTPS cookie verification, atau production migration.
- Frontend kini menampilkan tombol login Studio (`/?view=studio` -> `GET /auth/uticlass/redirect`) di samping legacy launcher yang tetap aktif; tombol tersebut belum diuji otomatis di browser.

## Rollback

- Hapus/disable route baru melalui deployment rollback tanpa menyentuh launcher legacy.
- Tabel/kolom additive tidak mengubah foreign key atau write path game lama.
- Jangan drop `utiplay_authorization_codes` atau `utiplay_subject` setelah pernah dipakai tanpa audit identity mapping.

## Gate berikutnya

1. Ulangi sebagai browser regression otomatis ketika bridge tersedia.
2. Verifikasi cookie `Secure`, `HttpOnly`, `SameSite=Lax`, CORS, HTTPS, dan domain production.
3. Buat dan pasang client secret production melalui secret manager saat deployment diotorisasi.
4. Tutup acceptance production Phase 2 setelah bukti deployment tersedia. Source gate lokal tidak lagi menghalangi Phase 3/4.
