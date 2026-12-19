# Handoff — Sesi Baru Arcade Gelombang 1 (per 20 Desember 2026)

Baca file ini dulu; tidak perlu membaca seluruh codebase. Detail lengkap ada di [AUDIT.md](../AUDIT.md) dan [TOURNAMENT-MISSIONS-CHECKPOINT.md](game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md). PRD: [PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md](../PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md).

## 1. Status sekarang (semua sudah di-commit & push ke `main`)

| Repo | Path lokal | HEAD `main` |
|---|---|---|
| Frontend | `C:\laragon\www\UtiPlay` | `2fafd9e` (Misi 1.6) → `7a6e64c` handoff → `0a38ce9` rapikan tes baseline |
| Backend | `C:\laragon\www\UtiPlay-API` | `436e7ff` (Misi 1.6) |

Kedua repo bersih (tidak ada perubahan tertunda).

**Gelombang 1:**
- `[x]` 1.1 Memory anti-brute-force v7 (salah pasangan −10 poin & −2 detik; v6 lama tetap; `isAccuracyRuleset()`)
- `[x]` 1.2 Kulit "Papan Warna" + maskot Memory + bank kompak + garis Menjodohkan + batas teks 48/40/32 (`matchingTextLimit()`)
- `[x]` 1.3 Panduan pemilihan mode Arcade
- `[x]` 1.4 Live Tournament di beranda (6 kartu)
- `[-]` 1.5 Analisis butir soal (ditunda; opsional "5 soal tersulit")
- `[x]` 1.7 Tipe soal Urutkan (`ordering`) & Hotspot/Label Diagram (`hotspot`) end-to-end + Studio + 12 jenis
- `[x]` 1.6 Misi Arcade (mode flow `mission`, peta tahap, progres server, editor Studio)
- `[ ]` **1.8 Paritas tipe soal live** ← **tugas berikutnya**

## 2. Tugas berikutnya: 1.8 Paritas tipe soal live

**Tujuan (AUDIT §5.4):** perluas `LiveRoomService::TYPES` dan matriks kompatibilitas Live Quiz/Battle/Battle Royale/Boss Raid agar mendukung tipe selain 3 sekarang. Race (`arcade-race`) sudah 12 tipe. Kapasitas 5–10 peserta; tidak perlu ubah infrastruktur.

**Titik awal yang sudah dicek (hemat eksplorasi):**

Backend (`C:\laragon\www\UtiPlay-API`):
- `app/Services/LiveRoomService.php`
  - `const TYPES = ['multiple-choice', 'true-false', 'image-quiz'];` (baris ~32) — dipakai validasi `create()` baris ~113: `if (! $isRace && ! in_array($question['type'], self::TYPES, true))` → pesan "Soal N (...) belum mendukung Battle/Live Quiz."
  - Mode: `live-quiz`, `battle-private`, `battle-public`, `battle-royale`, `boss-raid`, `arcade-race`.
  - `answer()` (~baris 480+) menilai jawaban: `award`/`points` berbasis `correct`. Cari bagaimana kunci jawaban dinilai per tipe (saat ini asumsi MC/TF/image-quiz = satu pilihan/boolean). Race punya jalur sendiri (`RaceRoomRules.php`, `race->present`).
  - `present()` (~baris 500–610) menyajikan soal/opsi/statistik ke peserta & proyektor.
- `app/Services/ClassroomRoomRules.php` — lifecycle Royale (nyawa) & Boss Raid (target damage/contrib); kemungkinan cukup pakai `correct` boolean per jawaban.
- `app/Services/BattleRoomRules.php` — aturan duel.
- `app/Http/Controllers/Api/V1/Runtime/LiveRoomController.php` — baris ~64 menghitung tipe tak didukung: `array_diff(array_unique(array_column($content['questions'], 'type')), LiveRoomService::TYPES)` untuk daftar kompatibilitas pack di lobby publik/Battle.
- `tests/Feature/RaceRoomTest.php` + `tests/Fixtures/race-questions.php` — pola fixture 12 tipe dan cara menguji tipe baru di live room; `tests/Feature/Api/Runtime/*` untuk live room.
- Engine Arcade backend `app/Services/ArcadeEngine.php` (`apply`, `units`, `present`, aksi `word/flip/choice/truth/match/group/arrange/label/fill`) — logika penilaian per tipe yang bisa ditiru untuk live (jangan refactor besar engine lama; cukup adapter/handler di LiveRoomService atau service kecil baru).

Frontend (`C:\laragon\www\UtiPlay`):
- `src/games/live-arena/LiveRoomLobby.tsx`, `LiveProjector.tsx`, `TournamentStage.tsx`/`TournamentQuestion.tsx` (Tournament sudah lebih kaya; lihat apakah ada renderer live untuk tantangan selain MC/TF/image-quiz), `LiveArenaPage.tsx` (pemilih mode/level), `live-arena.css`, `race-*` (referensi renderer Race untuk puzzle).
- `src/services/live-api.ts` (`LiveSnapshot`), `src/games/arcade/ArcadeChallenge.tsx` (renderer Arcade untuk ordering/hotspot/matching/grouping/fill/scramble — bisa diadaptasi untuk mode live tanpa merusak engine lokal).
- `e2e/live-question-layout.spec.ts` (matriks layout live), `e2e/arcade-arena.spec.ts`, `e2e/race.spec.ts` (pola main Race 12 tipe).

**Saran cakupan bertahap:** mulai dari tipe yang jawabannya paling mudah dinilai boolean di live (`matching`, `scramble`, `fill`, `grouping`, `ordering`) sebelum `word-search`/`memory`/`hotspot`/`audio-quiz` (yang butuh state/layout kompleks). Tentukan dulu daftar tipe target + matriks mode, catat di AUDIT/checkpoint, baru implementasi backend → frontend → tes → e2e → bukti screenshot → docs → commit/push.

## 3. Aturan & konvensi yang wajib diikuti

- **Backend PHP 8.4/Laravel** di `C:\laragon\www\UtiPlay-API`: wajib kurung kurawal, type hint & return type eksplisit, PHPDoc. Setelah ubah PHP jalankan `vendor/bin/pint --dirty --format agent`. Tes: `php vendor/bin/phpunit tests/Feature/Api/Arcade` (akhir: 216 tes/3434 assertion lulus), `php vendor/bin/phpunit tests/Feature/RaceRoomTest.php` (10 lulus). Pint sering mengubah CRLF→LF (wajar).
- **Frontend**: `npm run typecheck`, `npm run lint`, `npm run test:e2e:typecheck`, `npm test` (akhir: 50 file/328 tes), `npm run build`. Playwright: `npx playwright test e2e/<spec>.spec.ts --reporter=line` (baseURL `http://127.0.0.1:5174`, chrome, 1 worker; webServer dev Vite otomatis). **Jangan jalankan dua Playwright paralel** — port 5174 bentrok.
- **Dev server Vite lambat saat cold** untuk URL Arcade pertama: overlay "Sebentar, ya…" bisa 4–9 detik; di tes gunakan timeout `20_000–25_000` untuk elemen pertama (jangan mengira bug).
- **Bukti visual permanen** ke `docs/arcade/assets/<nama-folder-bertanggal>/` (test-results dihapus tiap run Playwright).
- **Kontrak bersama**: backend & frontend dirilis bersama. Asesmen tetap hanya `multiple-choice` & `true-false` (`ASSESSMENT_QUESTION_TYPES`). Konten lama tidak perlu migrasi.
- **Perbarui dokumen**: `AUDIT.md` (tabel status 1.8 `[x]`, log dengan angka verifikasi + bukti visual, bagian teknis), `docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md` (blok tanggal + status verifikasi), lalu commit & push frontend dan backend ke `main` (pesan commit gaya `feat(arcade): ...`).
- Rollback/reset tidak boleh menurunkan progres/leaderboard; migrasi baru harus forward-safe (guard `Schema::hasColumn`).

## 4. Yang sudah selesai di 1.7 & 1.6 (referensi cepat, jangan baca ulang semua)

**1.7 Urutkan/Hotspot:**
- `content.ts`/`engine.ts`: `OrderingQuestion {id,type,title,seconds,prompt,items[]}` (2–12 item, ≤80, unik); `HotspotQuestion {...,imageUrl,imageAlt,spots[{id,label,x,y}]}` (2–8 titik, label ≤40, x/y 1 desimal). Engine lokal state `arrangement`/`fill`, command `arrange`/`label`, `pos-<n>` di `found`; skor parsial timeout `floor(100*found/total)`.
- Backend: `ArcadeContent.php`, `ArcadeCommandInput.php` (command `label`), `ArcadeEngine.php`, `ArcadeReportService.php`, `SaveArcadePackRequest.php`, `PresenceController.php`. Online pakai `presentation.hotspotLabels` & `question.spots[].label=''`.
- UI: `ArcadeChallenge.tsx` (`OrderingChallenge`, `HotspotChallenge`), `ArcadeReview.tsx`, `ArcadeGame.tsx`, `ArcadeStructuredFields.tsx` (`ArcadeOrderingFields`, `ArcadeHotspotFields`), `ArcadeQuestionFields.tsx`, CSS `arcade-board-skin.css`, `arcade-phone.css`, `arcade-editor.css`. `SAMPLE_MIXED_PACK` = 12 soal (total skor campuran 6090).
- Tes: `src/test/arcade-ordering-hotspot.test.ts`, `e2e/arcade-ordering-hotspot.spec.ts` (11 lulus), `ArcadeApiTest` 1.7, `RaceRoomTest` 12 tipe.

**1.6 Misi Arcade:**
- Flow mode `mission`, config `mission: {stages:[{id,title,instructions,seconds,passing_score,question_ids}], attempts_per_stage (1–10|null), cooldown_minutes (0–1440)}`. 1–12 tahap linear, soal hanya di satu tahap, dibekukan di versi terbit (`arcade.mission.v1`). Setiap tahap = run Arcade sendiri (timer bersama, skor ketepatan, tanpa bonus/power-up/petunjuk). Rasio = rata-rata rasio unit tiap soal; lulus bila `ratio*100 >= passing_score`; timeout parsial. Run misi `record.ranked=false`, tidak masuk katalog/lobby/leaderboard.
- Backend: migrasi `2026_12_16_000001_add_arcade_missions.php` (`arcade_packs.mission`, `arcade_runs.mission_version_id/mission_stage/mission_ratio/mission_passed`, tabel `arcade_mission_progress`), `app/Models/ArcadeMissionProgress.php`, `app/Services/ArcadeMissionService.php`, `app/Http/Controllers/Api/V1/Runtime/MissionController.php`, route `GET /api/v1/utiplay/arcade/missions`, `GET .../missions/{pack}`, `POST .../catalog/{pack}/runs` + field `stage`. Integrasi: `ArcadeRunService` (create/handle/snapshot/`missionResult`), `ArcadeEngine` (`missionScoring`), `ArcadePublishing` (ruleset + mission beku), `SaveArcadePackRequest`, `ArcadePackController::normalizeMission`, `ArcadePackResource`, `ArcadeAccessService` (`mission_mode`), `PresenceController`.
- Frontend: `content.ts` (`ArcadeMissionConfig`, validasi), `engine.ts` (sharedArcadeTime mission), `arcade-api.ts` (tipe & client), `ArcadeMissions.tsx` + `arcade-missions.css`, `ArcadeGame.tsx` (`view=missions`, `onMissions`), `ArcadeLobby.tsx` (pintasan "Misi Saya"), `ArcadeOnline.tsx` (layar selesai tahap: "Tahap lulus!"/belum, persentase + ambang, kembali ke peta, tanpa leaderboard; `modeLabel` "Misi · {tahap}"), `ArcadeFlowFields.tsx` + `ArcadeMissionFields.tsx` + `arcade-editor.css`. Editor tahap ada di dialog "Atur alur permainan" di tab Informasi game.
- Tes: `ArcadeMissionTest.php` (6 tes/116 assertion), `src/test/arcade-mission.test.ts` (4 tes), `e2e/arcade-mission.spec.ts` (5 lulus). Bukti: `docs/arcade/assets/arcade-missions-20261219/`.
- Sisa F5B (dicatat di checkpoint): matriks acceptance semua tipe untuk misi, kebijakan akses manual/jadwal/kode akses pada misi (F4), rekap guru per tahap.

## 5. Utang kecil / backlog (bukan blocker)

- `e2e/arcade-visual-editor.spec.ts` "single-question preview inherits the current stage time" dibuat deterministik dengan `page.clock` + regex `01:5[5-9]|02:00` (flaky timer saat dev lambat).
- `mobile-layout.spec.ts` dirapikan ke UI terkini (6 kartu beranda/Studio, 3 Classroom Action, tombol "Cari lawan publik", 44px touch target).
- Beberapa tes lama yang gagal di baseline sudah dirapikan di commit `0a38ce9` (mock publish `action`, copy "Uji coba guru", gate NIP "Masuk untuk membuka tautan", `readArcade` tanpa retry transport, Menjodohkan layar pendek, header 568×320, dsb).
- Deploy Vercel/FTP belum diverifikasi; migrasi baru Misi perlu dijalankan di hosting saat rilis backend.
- Opsional: "5 soal tersulit" di laporan paket (pengganti 1.5).
- Ditunda: SpeakQuest, Pick A Side motion detection, Live kapasitas 54–100.

## 6. Perintah cepat

```powershell
# Frontend
cd C:\laragon\www\UtiPlay
npm run typecheck; npm run lint; npm test; npm run test:e2e:typecheck; npm run build
npx playwright test e2e/arcade-mission.spec.ts --reporter=line

# Backend
cd C:\laragon\www\UtiPlay-API
vendor/bin/pint --dirty --format agent
php vendor/bin/phpunit tests/Feature/Api/Arcade
php vendor/bin/phpunit tests/Feature/RaceRoomTest.php
```

Pola commit terakhir: frontend `feat(arcade): ...` (mis. `2fafd9e`), backend `feat(arcade): ...` (mis. `436e7ff`), lalu `git push origin main` di kedua repo.
