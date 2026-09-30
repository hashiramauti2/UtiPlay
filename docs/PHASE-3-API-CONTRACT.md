# Phase 3 — UtiClass Session and API Contract

> **Status arsitektur:** kontrak ini mendokumentasikan backend legacy yang masih berjalan. Sejak 28 September 2026, target permanen adalah backend/session UtiPlay mandiri pada `api-play.utiverse.app`, dengan UtiClass sebagai identity provider. Jangan memperluas kontrak legacy untuk fitur platform baru; pertahankan sampai migrasi dan cutover subsystem diterima.

Tanggal: 28 Agustus 2026  
Protocol: `1.0`

## Keputusan autentikasi

UtiPlay tidak memiliki akun atau tabel credential sendiri. Laravel UtiClass tetap menjadi identity provider dan match authority.

Pemeriksaan DNS lokal menunjukkan `uticlass.test` dan `utiplay.test` sama-sama resolve ke `127.0.0.1`, tetapi keduanya bukan sibling subdomain dengan parent cookie yang aman. Karena itu UtiPlay memakai **one-time handoff session**, bukan shared-domain cookie.

Kontrak lokal:

- UtiClass lokal: `http://uticlass.test`
- UtiPlay lokal: `http://utiplay.test:5174`
- session cookie tetap host-only (`SESSION_DOMAIN=null`)
- pengguna membuka `/utiplay/launch` pada UtiClass dengan session login yang sudah ada
- UtiClass membuat kode acak 64 karakter, hanya menyimpan SHA-256 hash, dan mengakhirkannya setelah 60 detik
- UtiPlay menukar kode sekali pakai melalui proxy `/api/utiplay/session/exchange`
- exchange menandai kode `used_at`, membuat session UtiClass host-only pada origin UtiPlay, lalu menghapus kode dari URL
- request berikutnya memakai `credentials: "include"` dan `X-CSRF-TOKEN`
- CORS hanya mengizinkan origin dalam `UTIPLAY_FRONTEND_ORIGINS`

Produksi wajib HTTPS dan `SESSION_SECURE_COOKIE=true`. Flow handoff tetap aman digunakan pada domain berbeda; return origin harus selalu berupa allowlist eksplisit dan tidak boleh wildcard.

## Authorization matrix

| Aksi | Guru host | Admin | Siswa controller | Guru non-host |
|---|---:|---:|---:|---:|
| Bootstrap session | Ya | Ya | Ya | Ya |
| Create match | Ya | Ya | Tidak | Ya, menjadi host match baru |
| View snapshot | Ya | Ya | Ya, jika menempati slot | Tidak |
| Join Aurora/Solar | Ya | Ya | Ya | Ya |
| Submit attempt | Ya, jika controller | Ya, jika controller | Ya, jika controller | Ya, jika controller |
| Manage/start/pause/end | Ya | Ya | Tidak | Tidak |

Fase 3 mengimplementasikan create, join, snapshot, dan attempt. Lifecycle endpoint Fase 4 kini tersedia di kontrak yang sama; realtime transport dan E2E tiga context masih menjadi pekerjaan checkpoint berikutnya.

## Endpoints aktual

Semua endpoint berada di UtiClass dan memakai session auth + CSRF.

```text
GET    /utiplay/launch?return_to={allowed_url}
POST   /api/utiplay/session/exchange
GET    /api/utiplay/session
POST   /api/utiplay/matches
GET    /api/utiplay/matches/{public_id}/snapshot[?after_sequence={n}]
POST   /api/utiplay/matches/{public_id}/join
POST   /api/utiplay/matches/{public_id}/ready
POST   /api/utiplay/matches/{public_id}/start
POST   /api/utiplay/matches/{public_id}/pause
POST   /api/utiplay/matches/{public_id}/resume
POST   /api/utiplay/matches/{public_id}/end
POST   /api/utiplay/matches/{public_id}/rematch
POST   /api/utiplay/matches/{public_id}/rounds/{round_id}/attempts
```

Create body:

```json
{
  "pack_slug": "starter-picture-words",
  "target_pulls": 5
}
```

Join body:

```json
{
  "team": "aurora",
  "pin": "123456"
}
```

Attempt body:

```json
{
  "submission_id": "client-generated-uuid",
  "round_sequence": 1,
  "answer": "apple"
}
```

## Data boundary

- Semua tabel runtime memakai prefix `utiplay_`.
- `utiplay_auth_handoffs` hanya menyimpan hash kode, user UtiClass, return URL, expiry, dan used timestamp.
- Foreign key user langsung menunjuk `users.id` UtiClass.
- `canonical_answer`, aliases snapshot, dan normalized attempt memakai encrypted Eloquent cast.
- Snapshot ronde `queued` tidak membawa prompt.
- Snapshot ronde `active` membawa asset ID, URL, dan alt text, tetapi tidak membawa canonical answer atau aliases.
- Answer baru hadir di `resolution` setelah ronde berstatus `resolved_*`.
- `submission_id` unik per match dan retry mengembalikan attempt yang sama.
- Snapshot membawa `match.sequence` dan header `X-UtiPlay-Sequence`. Jika client mengirim `after_sequence` yang masih sama setelah lifecycle sync, server mengembalikan `204 No Content`; client mempertahankan snapshot terakhir dan polling berikutnya tetap berjalan.
- Claim ronde memakai transaction, row lock, conditional update `status=active`, dan hanya satu accepted attempt.

## Seed pilot

`UtiplayStarterPackSeeder` menyediakan 20 prompt kosakata beserta metadata. URL gambar masih berupa placeholder opaque (`wp-001.webp`, dan seterusnya); status lisensinya sengaja tercatat `placeholder_pending_original_art`. Aset gambar final harus diproduksi atau direview sebelum Fase 6, sehingga seed tidak boleh dianggap paket visual siap pilot.
