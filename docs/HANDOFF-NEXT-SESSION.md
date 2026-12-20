# Handoff — Sesi Baru Arcade Gelombang 1 (per 20 Desember 2026, termasuk Pick A Side Fase 8)

Baca file ini dulu; tidak perlu membaca seluruh codebase. Detail lengkap ada di [AUDIT.md](../AUDIT.md), [TOURNAMENT-MISSIONS-CHECKPOINT.md](game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md), dan [pick-a-side/PHASE-8-CHECKPOINT.md](pick-a-side/PHASE-8-CHECKPOINT.md). PRD: [PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md](../PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md).

## 1. Status sekarang (semua sudah di-commit & push ke `main`)

| Repo | Path lokal | HEAD `main` |
|---|---|---|
| Frontend | `C:\laragon\www\UtiPlay` | commit Fase 8 `feat(pick-a-side): on-device motion zones with manual fallback` (di atas `1bdd56e`) |
| Backend | `C:\laragon\www\UtiPlay-API` | `f05bc1d` (1.8b Memory/Cari Kata/Tebak Audio) |

Kedua repo bersih setelah commit Fase 8 frontend.

**Gelombang 1:**
- `[x]` 1.1 Memory anti-brute-force v7 (salah pasangan −10 poin & −2 detik; v6 lama tetap; `isAccuracyRuleset()`)
- `[x]` 1.2 Kulit "Papan Warna" + maskot Memory + bank kompak + garis Menjodohkan + batas teks 48/40/32 (`matchingTextLimit()`)
- `[x]` 1.3 Panduan pemilihan mode Arcade
- `[x]` 1.4 Live Tournament di beranda (6 kartu)
- `[-]` 1.5 Analisis butir soal (ditunda; opsional "5 soal tersulit")
- `[x]` 1.7 Tipe soal Urutkan (`ordering`) & Hotspot/Label Diagram (`hotspot`) end-to-end + Studio + 12 jenis
- `[x]` 1.6 Misi Arcade (mode flow `mission`, peta tahap, progres server, editor Studio)
- `[x]` **1.8 Paritas tipe soal live (12 tipe)** (Menjodohkan, Susun Kata, Melengkapi Kalimat, Pengelompokan, Urutkan, Hotspot/Label Diagram, Memory, Cari Kata, Tebak Audio)
- `[x]` **Pick A Side Fase 8 — deteksi gerak per zona on-device** (opsional; fallback manual default; tanpa endpoint/upload/simpan frame) — rincian di bagian 1.1 dan [pick-a-side/PHASE-8-CHECKPOINT.md](pick-a-side/PHASE-8-CHECKPOINT.md)

### 1.1 Pick A Side Fase 8 (selesai lokal, belum deploy)

- **Logika murni:** `src/games/pick-a-side/motion-zones.ts` — delta luminans per zona (A/TENGAH/B), EMA 0,5, hysteresis masuk ≥1,8× / keluar ≤1,2× baseline (floor 0,006), minimal 3 frame + debounce 400 ms, kalibrasi 2 detik, confidence/meter `delta/baseline/4`.
- **Engine & hook:** `use-motion-zones.ts` — canvas 64×36 per zona, sampling ≤10 fps (rVFC + fallback rAF, throttle 100 ms), crop tercermin (`mirrored`), `clearDecision` antar-ronde, `dispose` canvas 1×1. Tidak ada frame tersimpan/diunggah; `use-camera-stream.ts` dan `state-machine.ts` tidak diubah.
- **UI & integrasi:** `MotionZonePanel.tsx` (badge `Deteksi gerak: aktif/nonaktif`, toggle `Deteksi otomatis`/`Kunci otomatis` default OFF + persist localStorage, meter `role="meter"`, `aria-live`, tombol `Kunci A/B · yakin N%`), `PickASideHost.tsx` (panel hanya saat kamera ada; auto-lock memanggil `handleLock()` yang sama), `pick-a-side.css`.
- **Verifikasi:** `npm test` **52 file / 338 tes lulus**; `typecheck`, `lint`, `test:e2e:typecheck`, `build` lulus; `e2e/pick-a-side-motion.spec.ts` **2 lulus**; `e2e/pick-a-side.spec.ts` + `e2e/pick-a-side-online-recovery.spec.ts` **20 lulus**. Bukti: `docs/pick-a-side/evidence/2026-12-20/` (`motion-1280x720.png`, `motion-1024x600.png`, `verification.md`).
- **Catatan regresi lama:** dua kegagalan yang terlihat sudah ada di HEAD `1bdd56e` (tes launcher usang terhadap landing lama; fixture `failRevealOnce` tidak memperhitungkan retry otomatis `mutate()`), lalu diselaraskan tanpa mengubah perilaku produksi.
- **Batas:** kamera sintetis/fixture Chrome lokal; belum kamera fisik/proyektor/produksi.

## 2. Yang baru selesai: 1.8 Paritas tipe soal live (20 Desember 2026)

**Hasil (AUDIT §5.4):** Live Quiz, Battle (privat/publik), Battle Royale, dan Boss Raid sekarang menerima **12 tipe**: Pilihan Ganda, Benar–Salah, Tebak Gambar (3 lama) + **Menjodohkan, Susun Kata, Melengkapi Kalimat, Pengelompokan, Urutkan, Hotspot/Label Diagram, Memory, Cari Kata, Tebak Audio**. Race tetap 12 tipe. Kapasitas 5–10 peserta tidak berubah.

**Keputusan desain:** setiap puzzle live dinilai sebagai **satu jawaban utuh per ronde** (bukan parsial seperti Race). Peserta menyusun jawaban di perangkat lalu menekan tombol kirim; server memvalidasi bentuk dan menilai memakai data asli versi terbit. Kontrak poin live lama dipakai apa adanya (benar 1.000 + bonus kecepatan ≤500; salah/timeout 0; satu jawaban per soal).

**Backend (`C:\laragon\www\UtiPlay-API`):**
- `app/Services/LivePuzzleRules.php` (baru): `TYPES` (6 tipe termasuk `hotspot`), `prepare()` (membekukan round ArcadeEngine: sisi kanan teracak, bank Isian, id item, urutan token, bank label Hotspot), `present()` (soal tanpa kunci; `answer` hanya saat revealed; `spot.label=''` + `presentation.hotspotLabels` sampai pembahasan), `validate()`/`grade()`/`submittedText()`/`revealAnswer()` per tipe (Hotspot: `{labels:[indeks bank per titik]}`).
- `LiveRoomService`: `supportedTypes()`, validasi `create()` memakai `puzzles->supports()`, `answer()` menilai puzzle lewat service baru, `present()` mengirim `question` puzzle + blok `presentation` (matchingRight/fillBank/groupItems/hotspotLabels) dan jawaban benar hanya setelah pembahasan; guard `LiveRoom::supportsPuzzles()` agar room lama tetap jalan sebelum migrasi hosting; Rematch menyalin `puzzle_template`.
- Migrasi `2026_12_20_000001_add_puzzle_template_to_live_rooms.php` (`live_rooms.puzzle_template`, terenkripsi, guard `Schema::hasColumn`), `LiveRoom` fillable/hidden/cast.
- `LiveRoomController::packs` memakai `LiveRoomService::supportedTypes()`.
- Tes: `tests/Feature/LivePuzzleRoomTest.php` (6 tes/244 assertion termasuk Hotspot & guard kolom), fixture `tests/Fixtures/puzzle-questions.php` (6 tipe).

**Frontend (`C:\laragon\www\UtiPlay`):**
- `src/services/live-api.ts`: `LiveQuestionType`, `LivePuzzleChoice`, `LivePuzzleAnswer`, `LivePresentation`, `me.choice/result.choice` melebar.
- `src/games/live-arena/LivePuzzleBoard.tsx` (baru): `LiveMatching` (garis penghubung), `LiveScramble`, `LiveFill`, `LiveGrouping`, `LiveOrdering`, `LiveHotspot` (kanvas gambar rasio asli, pin titik, pilih/seret label, kirim), tombol kirim per papan.
- `live-puzzle-answer.ts` (baru): `isLivePuzzleType()` (6 tipe), `livePuzzleAnswerText()`.
- `LiveArenaPage.tsx`: cabang papan puzzle (`.live-stage-puzzle`, label tipe dari `QUESTION_LABELS`, dialog pembahasan merangkum kunci puzzle), teks aturan menyebut 12 tipe, status kaki halaman khusus puzzle; Hotspot tidak merender gambar soal di panel atas (gambar ada di papan, `live-has-image` tetap satu kolom untuk puzzle).
- `src/games/live-arena/live-puzzle.css` (baru): palet Live Arena + aturan HP 390×844 dan layar pendek 568×320; Hotspot desktop 2 kolom (gambar kiri, label kanan), layar pendek gambar kiri/label kanan.
- Tes: `src/test/live-puzzle.test.ts` (3 tes: 8 tipe + non-puzzle), `e2e/live-puzzle.spec.ts` (18 lulus, termasuk memory/cari-kata/audio-quiz). Bukti: `docs/arcade/assets/live-puzzle-20261220/` (27 png).

**Paritas live 12 tipe SELESAI:** Memory, Cari Kata, dan Tebak Audio didukung live di Quiz/Battle/Royale/Boss Raid.

**1.8b Memory, Cari Kata, Tebak Audio (20 Desember 2026):**
- Backend: `LivePuzzleRules::TYPES` 8 (tambah `memory`, `word-search`); `LiveRoomService::TYPES` tambah `audio-quiz`; endpoint `GET /api/v1/utiplay/rooms/{room}/audio?round=N` (`utiplay.rooms.audio`, response bytes + `Cache-Control: private, no-store`). Bentuk jawaban: `memory` → `{matches:[[idx,idx],...]}`, `word-search` → `{answers:[{start:{row,col},end:{row,col}}]}`, `audio-quiz` → indeks opsi orisinal. Fixture `puzzle-questions.php` 9 soal (index 6-8 memory/word-search/audio).
- Tes backend: `LivePuzzleRoomTest` 9 lulus/388 assertion (9 ronde skor 13500, audio endpoint tanpa base64, validasi ketat), gabungan live terkait 35 lulus/1105 assertion, `tests/Feature/Api/Arcade` 216 lulus/3434 assertion, `pint` bersih.
- Frontend: `LivePuzzleBoard.tsx` tambah `LiveMemory` (kartu terbuka `data-memory-card`, pilih 2 kartu → pasangan, klik kartu terpasang untuk lepas, reveal cocokkan `question.answer.pairs`), `LiveWordSearch` (papan `data-ws-cell`, pilih awal–akhir kata, daftar kata `ws-live-words`, reveal `data.placements`), `LiveArenaPage.tsx` bungkus `ArcadeAudioProvider silent`, panel `ArcadeAudioPlayer` untuk audio-quiz, dialog pembahasan audio + memory + word-search, aturan menyebut 12 tipe; `audio-source.ts` `isRunAudioPath` terima `rooms/{ulid}/audio?round=N`.
- Tes frontend: `live-puzzle.test.ts` 3 tes (8 tipe puzzle, non-puzzle termasuk audio-quiz), `arcade-audio.test.ts` 3 tes (room audio valid + unsafe ditolak), `npm test` 51 file/330 tes lulus; typecheck/lint/e2e:typecheck/build bersih; `e2e/live-puzzle.spec.ts` 18 lulus (memory/word-search/audio-quiz desktop + HP 390×844 + pendek 568×320). Bukti: `docs/arcade/assets/live-puzzle-20261220/` (27 png, termasuk `memory-*`, `wordsearch-*`, `audioquiz-*`).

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
- Ditunda: SpeakQuest, Live kapasitas 54–100. (Pick A Side motion detection sudah selesai di Fase 8; sisa QA kamera fisik/proyektor + deploy tetap terbuka.)

## 6. Perintah cepat

```powershell
# Frontend
cd C:\laragon\www\UtiPlay
npm run typecheck; npm run lint; npm test; npm run test:e2e:typecheck; npm run build
npx playwright test e2e/arcade-mission.spec.ts --reporter=line
npx playwright test e2e/pick-a-side-motion.spec.ts --reporter=line

# Backend
cd C:\laragon\www\UtiPlay-API
vendor/bin/pint --dirty --format agent
php vendor/bin/phpunit tests/Feature/Api/Arcade
php vendor/bin/phpunit tests/Feature/RaceRoomTest.php
```

Pola commit terakhir: frontend `feat(arcade): ...` (mis. `2fafd9e`), backend `feat(arcade): ...` (mis. `436e7ff`), lalu `git push origin main` di kedua repo.
