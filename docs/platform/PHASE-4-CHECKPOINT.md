# Phase 4 Checkpoint — Runtime Pick A Side

Tanggal: 29 September 2026  
Status: **vertical slice lokal selesai; browser/device, rollback rehearsal, migrasi histori, dan production belum selesai**

## Hasil implementasi

### UtiPlay API

- Tabel additive `pick_a_side_matches`, `pick_a_side_rounds`, `pick_a_side_commands`, dan `pick_a_side_observations` memakai foreign key user/content UtiPlay.
- Pertanyaan, opsi, jawaban terenkripsi, penjelasan, dan media disalin sebagai snapshot per ronde agar edit paket tidak mengubah match berjalan atau histori.
- Service server-authoritative menangani ready, start, countdown/answer timer, lock, reveal, skip, observasi anonim, next, pause/resume, end, expiry, dan rematch.
- Semua mutation memakai UUID `command_id`, optimistic `expected_sequence`, row lock, dan deduplikasi global. Rematch menyimpan `result_match_id` agar retry mengembalikan match yang tepat.
- Presenter tidak mengirim `correct_option` atau `explanation` sebelum ronde berstatus `revealed`.
- Policy mengizinkan host teacher/admin aktif; user lain tidak dapat membaca snapshot/report atau memutasi match.
- Selector runtime hanya membaca pack Studio berstatus `published` yang lolos visibility policy.
- Rate limit dipisahkan untuk create, snapshot, lifecycle, observation, dan report.
- Scheduler harian `utiplay:pick-a-side-prune` memiliki konfigurasi retensi command 90 hari, observation 90 hari, dan match terminal 548 hari.

### UtiPlay frontend

- `PickASideApiClient` memakai `VITE_PLAY_API_BASE_URL`, endpoint versi `/api/v1/utiplay`, session cookie UtiPlay, dan CSRF Sanctum UtiPlay.
- Host tidak lagi memanggil `bootstrapSession()` atau runtime Pick A Side legacy UtiClass.
- Login tetap diarahkan ke `GET /auth/uticlass/redirect`; setelah validasi UtiClass, browser memakai session backend UtiPlay.
- Copy UI membedakan UtiClass sebagai penyedia identitas dari UtiPlay sebagai pemilik bank soal, match, dan report.
- Mode latihan lokal dan seluruh kontrak kamera tetap dipertahankan; tidak ada upload video, foto, biometrik, atau identitas siswa.

## Verifikasi

- UtiPlay API full suite: `php artisan test --compact` → **46 test, 384 assertion, lulus**.
- Test runtime baru: **9 test, 97 assertion**, mencakup role gate, visibility selector, snapshot immutable, answer secrecy, lifecycle, pause/resume, timer sync, conditional polling, idempotency, stale sequence, invalid skip/mutasi setelah selesai, practice mode, non-host rejection, report anonim, dan exact rematch retry.
- Pint: `vendor/bin/pint --dirty --format agent` → lulus.
- Frontend: lint dan typecheck lulus; **15 file / 79 test lulus**; production build Vite sukses.
- CSP source Vercel mengizinkan `https://api-play.utiverse.app` untuk `connect-src` dan `form-action` tanpa menghapus allowlist UtiClass legacy.
- Migration SQLite development UtiPlay dan import starter pack berhasil; prune dry-run berhasil dengan nol kandidat.
- Health lokal frontend `http://127.0.0.1:5174` dan backend `http://127.0.0.1:8010/api/health` mengembalikan `200`.

## Yang belum boleh dicentang final

- Bridge browser internal menolak koneksi tepercaya pada percobaan 29 September 2026; tidak ada assertion render/UI otomatis setelah switch runtime.
- Kamera/perangkat fisik, fullscreen, refresh/reconnect browser, dan classroom pilot belum diuji ulang terhadap backend baru.
- Rollback frontend ke endpoint legacy belum direhearsal secara operasional.
- Match aktif/historis legacy belum diimpor atau direkonsiliasi; pekerjaan ini hanya membuat runtime baru dan starter content lokal.
- Header CSP production, DNS/API domain, cookie HTTPS, MySQL production, scheduler production, observability, dan deployment belum diverifikasi.
- Backend legacy UtiClass masih dipertahankan dan belum dibekukan/dihapus.

## Rollback

- Tidak ada tabel atau route legacy yang dihapus. Frontend dapat dikembalikan ke client legacy selama data yang dibuat di backend baru direkonsiliasi lebih dahulu.
- Tabel runtime baru additive dan hanya dimigrasikan pada database development lokal.
- Jangan drop tabel, membekukan writer legacy, atau memindahkan histori sebelum backup, dry-run import, count reconciliation, dan rollback rehearsal diterima.

## Gate berikutnya

1. Smoke browser/device: login via UtiClass, selector pack Studio, create match, ready/start/lock/reveal/next/end/report, refresh/reconnect, dan no-camera.
2. Rehearse switch balik ke endpoint legacy di environment aman dan dokumentasikan data reconciliation.
3. Putuskan/import match historis setelah mapping identity UtiPlay tervalidasi.
4. Mulai Phase 5 Word Pull hanya dengan legacy tetap tersedia sampai parity.
