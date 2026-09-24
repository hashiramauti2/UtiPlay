# Pick A Side — API Contract & Data Model (Repair R2)

Tanggal: 23–24 September 2026
Versi Protokol: `pick-a-side.v1`  
Base API: `/api/utiplay/pick-a-side/`

Dokumen ini mendefinisikan kontrak API resmi backend Laravel UtiClass untuk Pick A Side setelah hardening Repair R2.

---

## 1. Keamanan, Autentikasi, dan Otorisasi

* **Middleware**: `['web', 'auth']`
* **Session Strategy**: Memanfaatkan sesi UtiClass terautentikasi (melalui login langsung atau `one_time_handoff_session`).
* **Proteksi CSRF**: Wajib menyertakan header `X-CSRF-TOKEN` dan `X-Requested-With: XMLHttpRequest` pada seluruh mutasi `POST`.
* **Hak Akses Role (`UtiplaySideMatchPolicy`)**:
  * `packs` dan `create`: hanya `guru` atau `admin`. Siswa mendapat **403 `NOT_MATCH_HOST`**.
  * `snapshot`, seluruh mutasi, `rematch`, dan `report`: hanya Host pembuat match (`host_user_id === user.id`) atau `admin`.
  * Guest mendapat **401 `UNAUTHENTICATED`**; public ID yang tidak ditemukan mendapat **404 `MATCH_NOT_FOUND`**.
* **Proteksi Kebocoran Kunci Jawaban (Answer Leakage Protection)**:
  * Field `correct_option` dan `explanation` **dilarang keras** dikirim ke client jika status ronde belum mencapai `revealed`.
  * Pada database, kolom `correct_option` (`utiplay_side_questions`) dan `correct_option_snapshot` (`utiplay_side_rounds`) disimpan dalam bentuk terenkripsi (`casts => 'encrypted'`).

---

## 2. Rate Limiting

Dikonfigurasi di `app/Providers/AppServiceProvider.php`:
* `utiplay-side-create`: 10 request per menit per user ID.
* `utiplay-side-snapshot`: 300 request per menit per user ID.
* `utiplay-side-lifecycle`: 60 request per menit per user ID.
* `utiplay-side-observation`: 30 request per menit per user ID.
* `utiplay-side-report`: 30 request per menit per user ID.

Bucket polling, mutation, observation, dan report terpisah. HTTP 429 mengembalikan `RATE_LIMITED`, `retry_after`, header `Retry-After`, dan instruksi mengulang intent yang sama.

---

## 3. Endpoints

### 3.1 Daftar Bank Soal (Packs)

Mengambil daftar bank soal aktif yang siap digunakan untuk match.

* **Metode**: `GET`
* **Path**: `/api/utiplay/pick-a-side/packs`
* **Header**:
  * `Accept: application/json`
* **Status**: `200 OK`
* **Contoh Response**:
```json
{
  "packs": [
    {
      "id": 1,
      "slug": "english-ix-quick-review",
      "name": "English IX - Quick Review",
      "description": "Tinjauan kilat materi Bahasa Inggris Kelas IX: tenses, modals, comparative, conjunctions, dan expressions.",
      "subject": "Bahasa Inggris",
      "grade_level": "Kelas IX",
      "language": "id-en",
      "pilot_ready": true,
      "questions_count": 20
    }
  ]
}
```

---

### 3.2 Pembuatan Match Baru (Create Match)

Membuat sesi match Pick A Side baru beserta snapshot pertanyaan yang diisolasi dari perubahan pack di masa mendatang.

* **Metode**: `POST`
* **Path**: `/api/utiplay/pick-a-side/matches`
* **Header**:
  * `Accept: application/json`
  * `Content-Type: application/json`
  * `X-CSRF-TOKEN: <csrf_token>`
* **Request Body**:
```json
{
  "command_id": "client-generated-uuid",
  "pack_slug": "english-ix-quick-review",
  "mode": "survival",
  "question_limit": 5,
  "round_seconds": 8,
  "shuffle_questions": false,
  "observation_enabled": false
}
```
* **Validasi Input**:
  * `command_id`: UUID wajib. Retry create dengan UUID yang sama oleh user yang sama mengembalikan match yang sama.
  * `pack_slug`: string, wajib, harus ada di `utiplay_side_packs` dan aktif.
  * `mode`: in:`survival,practice`, default: `survival`.
  * `question_limit`: in:`5,10,15,20`, default: `5`.
  * `round_seconds`: in:`5,8,10,15`, default: `8`.
  * `shuffle_questions`: boolean, default: `true`.
  * `observation_enabled`: boolean, default: `false`.
* **Status**: `201 Created`
* **Contoh Response**:
```json
{
  "public_id": "d9b7f524-7f15-4a25-83e9-cf4d2325c110",
  "status": "setup",
  "mode": "survival",
  "question_limit": 5,
  "round_seconds": 8,
  "observation_enabled": false,
  "current_round_sequence": 1,
  "sequence": 1,
  "expires_at": "2026-09-23T04:30:00.000000Z",
  "started_at": null,
  "finished_at": null,
  "pack": {
    "slug": "english-ix-quick-review",
    "name": "English IX - Quick Review",
    "subject": "Bahasa Inggris",
    "grade_level": "Kelas IX"
  },
  "current_round": {
    "sequence": 1,
    "status": "queued",
    "question_text": "Choose the correct sentence.",
    "option_a": "She goes to school every day.",
    "option_b": "She go to school every day.",
    "media_type": null,
    "media_url": null,
    "media_alt": null,
    "starts_at": null,
    "expires_at": null,
    "locked_at": null,
    "revealed_at": null
  },
  "rounds": [
    {
      "sequence": 1,
      "status": "queued",
      "question_text": "Choose the correct sentence.",
      "option_a": "She goes to school every day.",
      "option_b": "She go to school every day.",
      "media_type": null,
      "media_url": null,
      "media_alt": null,
      "starts_at": null,
      "expires_at": null,
      "locked_at": null,
      "revealed_at": null
    }
  ]
}
```
*(Catatan: `correct_option` dan `explanation` tidak ada dalam respon di atas karena status ronde adalah `queued`)*.

---

### 3.3 Snapshot Match

Mengambil kondisi otoritatif terkini dari sebuah match untuk inisialisasi atau pemulihan setelah refresh.

* **Metode**: `GET`
* **Path**: `/api/utiplay/pick-a-side/matches/{public_id}/snapshot`
* **Status**: `200 OK`
* **Conditional read**: `?after_sequence={integer >= 0}`; sequence yang sama menghasilkan `204 No Content`.
* **Perilaku Filter Kunci Jawaban**:
  * Saat `status !== 'revealed'`: field `correct_option` dan `explanation` dihilangkan.
  * Saat `status === 'revealed'`: field `correct_option` (`"A"` atau `"B"`) dan `explanation` disertakan.

---

## 4. Lifecycle Mutation dan Error Envelope

Semua mutasi lifecycle, termasuk `rematch`, wajib membawa `command_id` UUID dan `expected_sequence` integer minimal 1. Route `lock`, `reveal`, `skip`, dan `observation` wajib memakai `{round}` numerik yang sama dengan ronde aktif; mismatch menghasilkan HTTP 409 `ROUND_MISMATCH` tanpa mutasi.

```json
{
  "command_id": "client-generated-uuid",
  "expected_sequence": 12
}
```

Observation hanya tersedia bila match `survival` dan `observation_enabled=true`. Payload hanya memuat count nullable integer 0–200. Free-text `notes` dilarang (`422`) dan tidak memiliki kolom database. Jika semua count diisi setelah Reveal, survivor tidak boleh melebihi jumlah pada sisi jawaban benar. Mode `practice` memaksa `observation_enabled=false`.

| HTTP | `code` | Recovery |
|---:|---|---|
| 401 | `UNAUTHENTICATED` | lakukan handoff login baru |
| 403 | `NOT_MATCH_HOST` | gunakan akun Host/admin |
| 404 | `MATCH_NOT_FOUND` | hentikan restore ID tersebut |
| 409 | `SEQUENCE_CONFLICT` | ambil snapshot terbaru |
| 409 | `INVALID_TRANSITION` | periksa fase server |
| 409 | `ROUND_MISMATCH` | gunakan ronde aktif dari snapshot |
| 409 | `COMMAND_ID_REUSED` | buat ID baru hanya untuk intent baru |
| 409 | `OBSERVATION_DISABLED` | jangan kirim count pada Practice/non-observation |
| 410 | `MATCH_EXPIRED` | buat match baru |
| 422 | validation / `INVALID_OBSERVATION` | koreksi payload |
| 429 | `RATE_LIMITED` | tunggu `retry_after`, ulangi command ID intent yang sama |

## 5. Report dan Batas Data

`GET /matches/{public_id}/report` mengembalikan mode, pack, status, waktu mulai/selesai, setup/duration seconds, total/revealed/skipped, serta agregat count nullable. Observation kosong/parsial aman dan bukan submission siswa.

Report tidak memuat nama, ID siswa, media, biometric, jawaban individu, device ID, atau free-text. Hak akses report sama dengan snapshot.

## 6. Skema Database (`utiplay_side_*`)

1. **`utiplay_side_packs`**: ID, slug, name, description, subject, grade_level, language, pilot_ready, is_active, created_by, timestamps.
2. **`utiplay_side_questions`**: ID, utiplay_side_pack_id, position, question_text, option_a, option_b, correct_option (encrypted), explanation, difficulty, media_type, media_url, media_alt, is_active, timestamps.
3. **`utiplay_side_matches`**: ID, public_id (UUID), host_user_id, utiplay_side_pack_id, status (`setup|ready|playing|paused|finished|cancelled`), mode (`survival|practice`), question_limit, round_seconds, shuffle_questions, observation_enabled, current_round_sequence, sequence, expires_at (4 jam), started_at, finished_at, cancelled_at, timestamps.
4. **`utiplay_side_rounds`**: ID, match/question FK, sequence, status (`queued|countdown|answering|locked|revealed|skipped`), question/media snapshots, starts_at, expires_at, paused_remaining_seconds, locked_at, revealed_at, timestamps.
5. **`utiplay_side_commands`**: ID, match FK, command_id (UUID), action, user_id, response_sequence, timestamps.
6. **`utiplay_side_observations`**: ID, round FK, nullable left_count/right_count/survivor_count, recorded_by, timestamps. Tidak ada kolom `notes`.
