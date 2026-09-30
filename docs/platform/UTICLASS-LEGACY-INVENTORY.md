# UtiClass Legacy UtiPlay Inventory

Tanggal audit lokal: 28 September 2026  
Sumber: checkout `C:\laragon\www\UtiClass`, branch `main`  
Tujuan: migration map read-only; bukan instruksi untuk menghapus kode atau data.

## Ringkasan dependency

| Area | Bukti lokal | Arah migrasi |
|---|---:|---|
| Route UtiPlay | 43 total: 29 API, 14 web/editor | pindahkan per game/subsystem, pertahankan legacy sampai cutover |
| Migration | 6 file khusus UtiPlay | buat schema baru di UtiPlay API, jangan memindahkan FK numerik UtiClass |
| Model | 13 model `Utiplay*` | import ke model/domain UtiPlay baru dengan mapping ID eksplisit |
| Service | 7 service `Utiplay*` | port aturan yang masih berlaku beserta contract test |
| Form request | 11 request | port validasi, ownership, idempotency, dan secrecy |
| Feature test | 5 file | jadikan sumber parity test, bukan bukti migrasi otomatis |
| Scheduler | `utiplay:side-prune` tiap hari | scheduler UtiPlay baru, lalu matikan legacy setelah cutover |
| Editor Word Pull | `resources/js/pages/UtiplayPacks/*` | ganti dengan Studio di repo UtiPlay setelah feature parity |
| Media upload | `storage/public/utiplay/prompts/{user}` | inventaris objek, checksum, copy, reconcile, lalu switch URL |
| Session | one-time handoff yang membuat session UtiClass | ganti authorization code + PKCE dan session milik UtiPlay |

## File utama

- Routes: `routes/web.php`, `routes/api.php`.
- Session/launch: `app/Http/Controllers/Api/UtiplaySessionController.php`.
- Runtime Word Pull: `UtiplayMatchController`, `UtiplayMatchService`, presenter, normalizer, policies, dan request terkait.
- Runtime Pick A Side: `UtiplaySideMatchController`, `UtiplaySideMatchService`, presenter, policy, request, serta prune command.
- Studio Word Pull: `UtiplayPackController`, `UtiplayPackService`, `UtiplayPromptMediaService`, dan tiga halaman `UtiplayPacks`.
- Security/config: `config/utiplay.php`, `config/cors.php`, `UtiplaySecurityHeaders`, rate limiter di `AppServiceProvider`, dan middleware exception di `bootstrap/app.php`.
- Test parity: `UtiplayApiTest`, `UtiplayPackManagementTest`, `UtiplaySideApiTest`, `UtiplaySideContractTest`, dan `UtiplaySideLifecycleTest`.

## Schema legacy

Migration khusus UtiPlay:

1. `2026_08_28_200000_create_utiplay_tables.php`
2. `2026_08_28_200100_create_utiplay_auth_handoffs_table.php`
3. `2026_08_28_200200_add_lifecycle_fields_to_utiplay_matches.php`
4. `2026_09_22_000001_create_utiplay_side_tables.php`
5. `2026_09_23_000001_add_pause_state_to_utiplay_side_rounds.php`
6. `2026_09_25_000001_add_authoring_fields_to_utiplay_tables.php`

Semua relasi pengguna yang berasal dari legacy harus diubah menjadi mapping melalui `(provider=uticlass, subject)` dan `legacy_id` pada staging import. ID numerik `users.id` UtiClass tidak boleh menjadi foreign key permanen di backend baru.

## Snapshot data development

Snapshot ini berasal dari database development lokal dan tidak membuktikan jumlah produksi.

| Tabel | Row |
|---|---:|
| `utiplay_packs` | 1 |
| `utiplay_prompts` | 20 |
| `utiplay_matches` | 16 |
| `utiplay_match_teams` | 32 |
| `utiplay_match_rounds` | 77 |
| `utiplay_attempts` | 41 |
| `utiplay_auth_handoffs` | 57 |
| `utiplay_side_packs` | 1 |
| `utiplay_side_questions` | 20 |
| `utiplay_side_matches` | 6 |
| `utiplay_side_rounds` | 30 |
| `utiplay_side_commands` | 20 |
| `utiplay_side_observations` | 0 |

## Migration order

1. Users/identity mapping dan organizations.
2. Pack/question content dan media object.
3. Studio write path.
4. Word Pull runtime dan history.
5. Pick A Side runtime dan history.
6. Frontend API switch per subsystem.
7. Short observation window; rollback ke legacy bila reconciliation gagal.
8. Bekukan write legacy, simpan read-only selama retention window yang disetujui.

## Reconciliation minimum

- row count per table dan owner;
- orphan count semua relation;
- checksum field konten penting dan media;
- published/draft/archive state;
- jumlah round/attempt/command per match;
- sampling report lama versus report hasil import;
- delta import setelah write freeze;
- bukti rollback tanpa menghapus source legacy.
