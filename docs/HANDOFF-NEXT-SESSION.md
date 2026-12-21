# Handoff — sesi berikutnya (per 21 Desember 2026, termasuk F4 slice Tournament)

Baca file ini dulu; tidak perlu membaca seluruh codebase. Detail lengkap ada di [AUDIT.md](../AUDIT.md), [TOURNAMENT-MISSIONS-CHECKPOINT.md](game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md), dan [PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md](../PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md) §8/§9/§11.

## 1. Status sekarang

| Repo | Path lokal | HEAD `main` |
|---|---|---|
| Frontend | `C:\laragon\www\UtiPlay` | cleanup Playwright (di atas `c643a3a` F4 slice Tournament) |
| Backend | `C:\laragon\www\UtiPlay-API` | F4 slice Tournament (di atas `f05bc1d` 1.8b Memory/Cari Kata/Tebak Audio) |

**Yang baru (F4 slice Tournament — 21 Desember 2026):**
- Backend: `AccessScheduleService`, migrasi `2026_12_21_000001_add_access_schedule_to_tournament_events.php`, gate jadwal di `TournamentService` (join/start/create/snapshot), command `schedule` + histori `details.previous`, capability `schedule`, `ArcadeAccessService::scheduleStatus` delegasi ke service baru. Tes `tests/Feature/TournamentScheduleTest.php` 5 lulus.
- Frontend: tipe jadwal di `src/services/tournament-api.ts`, helper + panel di `src/games/live-arena/tournament-schedule.ts` & `TournamentSchedulePanel.tsx`, setup jadwal WITA di `TournamentPage.tsx`, panel lobby di `TournamentStage.tsx`, gate halaman masuk + **Periksa ulang** di `TournamentEntry.tsx`. Unit `src/test/tournament-schedule.test.ts` 4 lulus; E2E `e2e/tournament-schedule.spec.ts` 2 lulus.
- Bukti: `docs/game-modes/evidence/2026-12-21/` (`verification.md`, `schedule-join-gate-1280x720.png`, `schedule-lobby-host-1280x720.png`).

**Verifikasi terakhir:** backend `TournamentScheduleTest` 5/5; `--filter=Tournament` 72/72; `--filter="Arcade|Tournament|LiveRoom"` 337/337 (4.738 assertion); `pint --dirty` bersih. Frontend `npm test` 53 file / 342 tes lulus; `typecheck`, `lint`, `test:e2e:typecheck`, `build` lulus; Playwright `e2e/tournament-schedule.spec.ts` 2 lulus. Cleanup Playwright pasca-F4: 13 spec terdampak dijalankan ulang berurutan **219 tes — 212 lulus, 7 dilewati, 0 gagal**; `lint` dan `test:e2e:typecheck` lulus; seluruh 24 kegagalan pre-existing pada suite awal (949 tes) sudah dirapikan tanpa mengubah source produksi.

**Cleanup Playwright pasca-F4 (21 Desember 2026):**
- Perbaikan hanya di `e2e/` (13 spec): heading login, label durasi baca `(opsional, detik)`, link `Masuk langsung lewat UtiClass`, retry otomatis command Language Lab, gate akses offline, flag retry simpan/outage sesi persisten, klik koordinat scroll Studio, dan penantian snapshot/preset Mystery Board.
- Suite penuh awal: 869 lulus, 56 dilewati, 24 gagal (semua pre-existing). Spec lain sudah lulus pada run awal; seluruh 13 spec terdampak kini hijau.

## 2. Yang masih terbuka di F4 (lanjutan)
- Integrasi penuh Misi Arcade dan Asesmen ke `AccessScheduleService` / kebijakan akses gabungan (PRD §8: syarat AND antara kode/akun + waktu + status acara).
- Endpoint/UI riwayat perubahan jadwal (histori sudah tersimpan terenkripsi di `tournament_commands.details`, belum diekspos).
- Uji hosting/gladi/produksi untuk gate jadwal (tanpa scheduler; gate langsung jam server saat request).
- F4 **belum** ditandai selesai penuh; yang selesai baru slice Tournament.

## 3. Aturan & konvensi yang wajib diikuti
- **Backend PHP 8.4/Laravel** di `C:\laragon\www\UtiPlay-API`: wajib kurung kurawal, type hint & return type eksplisit, PHPDoc. Setelah ubah PHP jalankan `vendor/bin/pint --dirty --format agent`. Tes API terkait sebelum rilis.
- **Frontend**: `npm run typecheck`, `npm run lint`, `npm run test:e2e:typecheck`, `npm test`, `npm run build`. Playwright: `npx playwright test e2e/<spec>.spec.ts --reporter=line` (baseURL `http://127.0.0.1:5174`, Chrome, 1 worker; jangan jalankan dua Playwright paralel).
- **Kontrak bersama**: backend & frontend dirilis bersama. Migrasi baru harus forward-safe (`Schema::hasColumn` guard). Asesmen tetap `multiple-choice` & `true-false`.
- **Perbarui dokumen** setiap milestone: `AUDIT.md`, `docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md`, `docs/HANDOFF-NEXT-SESSION.md`, bukti di `docs/game-modes/evidence/<tanggal>/`, lalu commit & push kedua repo ke `main`.

## 4. Opsi roadmap berikutnya
- F5B Misi semua tipe Arcade (matriks acceptance semua tipe, kebijakan akses Misi, rekap guru per tahap).
- Opsional "5 soal tersulit" di laporan paket (pengganti 1.5 yang ditunda).
- QA/deploy: uji beban/hosting, perangkat fisik/proyektor, migrasi produksi.
- Cleanup tes Playwright pre-existing sudah selesai 21 Desember 2026; lanjutkan F4/F5B.

## 5. Perintah cepat

```powershell
# Frontend
cd C:\laragon\www\UtiPlay
npm run typecheck; npm run lint; npm test; npm run test:e2e:typecheck; npm run build
npx playwright test e2e/tournament-schedule.spec.ts --reporter=line

# Backend
cd C:\laragon\www\UtiPlay-API
vendor/bin/pint --dirty --format agent
php artisan test --filter=TournamentScheduleTest
php artisan test --filter="Arcade|Tournament|LiveRoom"
```

Pola commit terakhir: frontend & backend `feat(tournament): ...` / `feat(arcade): ...`, lalu `git push origin main` di kedua repo.
