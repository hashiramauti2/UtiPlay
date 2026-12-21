# Bukti verifikasi F4 — akses terjadwal Tournament (21 Desember 2026)

Slice pertama F4: jadwal `opens_at`/`starts_at`/`closes_at` Tournament + fondasi `AccessScheduleService` reusable.

## Bukti visual
- `schedule-join-gate-1280x720.png` — halaman masuk peserta menampilkan gate "Lobby belum dibuka · dibuka 21 Des 2026, 10.00 WITA." dan tombol **Periksa ulang**; tombol masuk dinonaktifkan.
- `schedule-lobby-host-1280x720.png` — panel jadwal lobby host: badge status `Belum dibuka`, daftar waktu WITA, dan tombol **Ubah jadwal**.

## Backend (`C:\laragon\www\UtiPlay-API`)
- Migrasi `2026_12_21_000001_add_access_schedule_to_tournament_events.php` (nullable, guard `Schema::hasColumn`, forward-safe).
- `app/Services/AccessScheduleService.php` — `status()`, `isOpen()`, `meta()`, `assertChronology()`.
- `ArcadeAccessService::scheduleStatus()` didelegasikan ke `AccessScheduleService` (satu aturan).
- Gate waktu memakai jam server di setiap request (tanpa scheduler): buka lobby otomatis `opens_at`, host mulai hanya sesudah `starts_at`, `closes_at` menolak peserta baru tetapi peserta lama tetap rejoin/lanjut.
- Edit jadwal hanya `status=lobby && round_number=0` lewat command `schedule` idempoten; histori `details.previous` + nilai baru tersimpan terenkripsi di `tournament_commands` (belum diekspos API).
- `tests/Feature/TournamentScheduleTest.php` — 5 tes lulus.
- `php artisan test --filter=TournamentScheduleTest` 5/5; `--filter=Tournament` 72/72; `--filter="Arcade|Tournament|LiveRoom"` 337/337 (4.738 assertion); `vendor/bin/pint --dirty --format agent` bersih.

## Frontend (`C:\laragon\www\UtiPlay`)
- `src/services/tournament-api.ts` — tipe `TournamentSchedule`/`TournamentScheduleStatus`/`TournamentScheduleInput`, capability `schedule`.
- `src/games/live-arena/tournament-schedule.ts` — konversi WITA ↔ UTC, validasi urutan, label status, pesan gate.
- `src/games/live-arena/TournamentSchedulePanel.tsx` — status, daftar waktu WITA, form edit hanya bila `canEdit`.
- `TournamentPage.tsx` / `TournamentStage.tsx` / `TournamentEntry.tsx` — setup jadwal opsional, panel lobby, gate halaman masuk + **Periksa ulang**.
- `src/test/tournament-schedule.test.ts` — 4 tes lulus.
- `e2e/tournament-schedule.spec.ts` — 2 tes lulus (gate masuk + cek ulang; setup WITA, status lobby, edit via command `schedule`).
- `npm run typecheck`, `npm run lint`, `npm run test:e2e:typecheck` lulus; `npm test` 53 file / 342 tes lulus; `npm run build` lulus.

## Regresi Playwright terkait (berurutan, 1 worker)
- `e2e/join-page.spec.ts`, `e2e/tournament-live-controls.spec.ts`, `e2e/tournament-reports.spec.ts`, `e2e/tournament.spec.ts`, `e2e/live-arena.spec.ts`, `e2e/tournament-cycle.spec.ts` → 50 lulus, 14 dilewati, 4 gagal.
- 4 kegagalan **pre-existing** (sudah ada di HEAD `97934d5`, bukan akibat F4):
  - `join-page.spec.ts:150` (3 tes B/L/T) mencari teks `Masuk atau daftar` yang tidak ada di `src`.
  - `tournament-live-controls.spec.ts:30` mencari label `Waktu membaca sebelum hitung mundur (detik)` padahal UI `Waktu membaca sebelum hitung mundur (opsional, detik)`.

## Batas slice ini
- Baru Tournament; Misi Arcade dan Asesmen belum memakai `AccessScheduleService` secara penuh (sisa F4 lanjutan).
- Histori perubahan jadwal tersimpan tetapi belum ada endpoint/UI riwayat.
- Scheduler tidak dipakai (gate murni jam server); belum ada uji beban/gladi hosting atau produksi.

## Pembersihan Playwright pasca-F4 (21 Desember 2026)

Suite penuh awal (949 tes, 1 worker) menghasilkan **869 lulus, 56 dilewati, 24 gagal**; seluruh kegagalan berasal dari 13 spec usang dan bukan regresi perilaku. Perbaikan hanya menyentuh `e2e/` agar selaras dengan UI/transport aktual (tanpa mengubah source produksi):
- heading login `Pilih akun` / `Masuk ke UtiPlay` (timeout 15 detik melewati auto-retry), label `Waktu membaca sebelum hitung mundur (opsional, detik)`, link `Masuk langsung lewat UtiClass`.
- auto-retry command Language Lab dan respons 503 persisten pada simpan Word Search Studio.
- gate akses offline `Status akses belum dapat diperiksa. Coba lagi.` serta pengecualian request `rooms/my-race` dan `game-visibility`.
- posisi scroll Studio dipertahankan lewat `page.mouse.click`; storage dibersihkan dan cover snapshot ditunggu sebelum klik preset Mystery Board.
- tes outage sesi Studio memakai flag route persisten; tes akun/storage offline Word Search hanya menggagalkan `/api/v1/auth/session`.

Verifikasi akhir 13 spec terdampak dijalankan ulang berurutan (1 worker): **219 tes — 212 lulus, 7 dilewati, 0 gagal**; `npm run lint` dan `npm run test:e2e:typecheck` lulus. Seluruh 949 tes tidak dijalankan ulang; spec lain sudah lulus pada run awal. Screenshot sementara hasil tes dipulihkan sebelum commit.
