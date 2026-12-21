# AUDIT & RENCANA PENGEMBANGAN UTIPLAY

**Tanggal audit:** 18–19 Desember 2026 (WITA)
**Auditor:** Senior Pengembang Game Edukasi (sesi OpenCode)
**Baseline:** frontend `3867089` (`C:\laragon\www\UtiPlay`), backend `UtiPlay-API` (`C:\laragon\www\UtiPlay-API`)
**Status dokumen:** Rencana induk (living plan). Centang hanya setelah ada bukti.

> Dokumen ini menyimpan hasil audit lintas game, keputusan produk dari pemilik, urutan prioritas, dan catatan teknis. PRD per game tetap menjadi kontrak rinci masing-masing.

---

## 0. Keputusan Pemilik (19 Desember 2026)

- **Fokus utama: Arcade dulu.** Siswa paling sering memakai Arcade.
- **Pemilihan mode membingungkan** — pemilik merasakan hal yang sama; perlu disederhanakan.
- **Live Tournament belum terlihat di gerbang beranda** — perlu ditampilkan di penemuan game.
- **Live Arena cukup untuk sekarang** — rata-rata 5–10 peserta; optimasi kapasitas 54–100 bukan prioritas saat ini.
- **SpeakQuest ditunda.**
- **Pick A Side: deteksi gerak diinginkan, tetapi dianggap berat → dikerjakan nanti.** (Fase 8, 20 Desember 2026: selesai sebagai deteksi on-device opsional dengan fallback manual; tanpa upload/simpan frame.)
- **Memory:** siswa melakukan *brute force* sehingga hampir pasti benar. Tampilan lama tidak disukai. Pemilik ingin nuansa 2D yang lebih hidup (referensi *Kamar Hilang*) atau tampilan **Mystery Board** yang dinilai keren, diadaptasi ke mode Arcade yang memakai kotak-kotak: **Memory, Mengelompokkan, Menyusun Kata/Kalimat, Menjodohkan, Melengkapi Kalimat**.
- Guru saat ini **hanya memakai Pilihan Ganda** karena tipe lain terasa kurang menarik/kurang matang.
- **Analisis butir soal (1.5) ditunda.** Pemilik sudah punya aplikasi CBT untuk ujian resmi; analisis per soal dianggap beban guru. Cukup **sorotan ringan "5 soal tersulit"** di laporan paket bila nanti dibutuhkan. Analisis penuh (p, daya beda, pengecoh) bisa dipertimbangkan lagi setelah guru lain ikut memakai.
- **Saat ini hanya pemilik yang memakai UtiPlay** (tahap pengembangan); prioritas pada pengalaman bermain Arcade, bukan alat administrasi guru.

---

## 1. Ringkasan Audit

**Kekuatan teknis (di atas rata-rata):**
- Skor, jawaban, timer, dan progres divalidasi server (`ArcadeEngine.php`, `ArcadeRunService.php`), idempoten, versi paket dibekukan saat terbit.
- Suite tes besar: 47 file / 308 unit test frontend (lulus saat audit), ±79 spesifikasi E2E, ratusan tes API.
- UX viewport matang: arena satu viewport, font minimum 10px + kontrol baca, reduced-motion, safe-area (`PRD-GAME-VIEWPORT-UX.md`, `docs/arcade/MOBILE-UI-AUDIT-20261102.md`).
- Fitur kelas lengkap: Bank Soal, Live Tournament, Asesmen (kuota, rata-rata 0–100, remedial, kebijakan pembahasan), Live Arena (4 mode), Battle, Mystery Board, SpeakQuest.

**Celah utama:**
1. **Penemuan & pemilihan (sebagian selesai).** Beranda kini 6 kartu (Live Tournament masuk) untuk 10 nama game di `GAME_NAMES`; ada 6 format kuis (Live Quiz, Tournament, Battle, Royale, Boss Raid, Mystery Board) + Asesmen.
2. **Tipe soal Asesmen sempit** — hanya `multiple-choice` dan `true-false` (`content.ts:47`, `ArcadeContent.php:17`).
3. **Misi Arcade (learning path) belum ada** — sudah dirancang di `PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md §9`, belum ada kode.
4. **Paritas tipe soal live** — Live Quiz/Battle/Royale/Boss Raid kini 12 tipe (4 pilihan + 8 puzzle: Pilihan Ganda, Benar–Salah, Tebak Gambar, Menjodohkan, Susun Kata, Melengkapi Kalimat, Pengelompokan, Urutkan, Hotspot/Label Diagram, Memory, Cari Kata, Tebak Audio); Race 12 tipe. Paritas live Gelombang 1.8 SELESAI.
5. **Belum ada analisis mutu soal** (indeks kesukaran, daya beda, distribusi pengecoh).
6. **Memory bisa di-brute-force** — salah pasangan hanya menunda 900 ms tanpa biaya skor/waktu.
7. **Tipe puzzle kotak-kotak terasa datar** (Memory, Pengelompokan, Susun Kata, Menjodohkan, Melengkapi Kalimat) dibanding Mystery Board → guru cenderung hanya memakai Pilihan Ganda.
8. **QA perangkat fisik** (iPhone/Safari, Android, proyektor) masih terbuka; bukti saat ini berbasis Chrome lokal/fixture.
9. **PWA offline** baru untuk aset publik; latihan offline belum ada.

- **Akses terjadwal F4 — slice Tournament (21 Desember 2026):** `opens_at`/`starts_at`/`closes_at` UTC + tampil WITA di Tournament, validasi urutan, gate jam server tanpa scheduler, lobby buka otomatis, host tetap mulai setelah `starts_at`, `closes_at` menutup join baru namun peserta sah tetap lanjut, edit jadwal hanya sebelum aktif dengan histori `details.previous`. `AccessScheduleService` reusable; `ArcadeAccessService::scheduleStatus` mendelegasikan ke service yang sama. Status: `[~]` slice Tournament selesai & teruji lokal; integrasi penuh Misi/Asesmen, riwayat jadwal, dan gladi hosting masih terbuka.

---

## 2. Peta Game & Kondisi

| Game | Kekuatan | Celah utama |
|---|---|---|
| **Arcade (12 tipe)** | Engine skor lengkap, bonus waktu, streak/charge, leaderboard, TTS, laporan + Excel, Asesmen, remedial, PWA, Urutkan & Hotspot | Analisis butir belum ada; kulit Papan Warna baru 7 tipe; pemilihan mode sudah dipandu |
| **Cari Kata mandiri** | Generator solid, 3 tema, keyboard/touch, audio WebAudio | Hasil tidak tersimpan ke akun; tumpang tindih dengan Arcade |
| **Duel Rasi: Word Pull** | Phaser cosmic, host+controller, recovery online | Kanvas tetap 960×360 → letterbox di portrait; hanya Picture→Word |
| **Pick A Side** | Lifecycle server-authoritative, privasi kamera | Kamera panggung visual; **deteksi gerak per zona on-device opsional (Fase 8 selesai, fallback manual default)**; belum diuji kamera fisik/proyektor |
| **Mystery Board** | Aturan strategis terkaya (bom, lempar bom, Sudden Death + sisa waktu); visual paling disukai pemilik; roster Direktori Utiverse | Hanya proyektor satu layar; belum ada mode perangkat siswa |
| **Live Arena** | Boss Raid kooperatif rapi; Race 12 tipe; PIN `L` | Live Quiz/Royale 3 tipe; kapasitas besar belum terbukti (cukup untuk 5–10 peserta saat ini) |
| **Live Tournament** | 100 peserta di source, bank 500, impor Excel, LCD/HP, koreksi & finalisasi, karakter, laporan | Tidak muncul di beranda; kapasitas/beban hosting belum terbukti |
| **Battle** | Private PIN, publik, matchmaking FIFO, rematch, tanpa rating | Hanya 3 tipe; lobby publik sepi |
| **SpeakQuest** | Level bertahap, listening + speaking, TTS, riwayat | Penilaian speaking = cocok kata dari transkripsi; bergantung Web Speech API; hanya Inggris; belum ada AI Lab |
| **Asesmen (mode Arcade)** | Desain asesmen paling matang (kuota, rata-rata, jadwal, remedial, Papan Rekor, Telegram) | Tipe soal terbatas MC/TF; belum ada isian singkat/numerik; belum ada analisis butir |

---

## 3. Roadmap Berprioritas

Legenda: `[x]` selesai + bukti, `[~]` dikerjakan, `[ ]` belum, `[-]` ditunda atas keputusan pemilik.

### Gelombang 1 — Arcade (fokus sekarang)

| # | Inisiatif | Dampak | Effort | Status |
|---|---|---|---|---|
| 1.1 | **Memory anti-brute-force**: salah pasangan = −10 poin & −2 detik; ruleset baru `arcade.competitive.v7` (v6 tetap dihitung aturan ketepatan), lokal `arcade.practice.v6` | ★★★★★ | M | `[x]` |
| 1.2 | **Kulit "Papan Warna" ala Mystery Board** untuk Memory, Menjodohkan, Susun Kata, Melengkapi Kalimat, Pengelompokan (ubin chunky 2D, papan navy palet Arcade, animasi flip/shake/pop) | ★★★★★ | M | `[x]` |
| 1.3 | **Pemilihan mode Arcade lebih jelas**: deskripsi berbasis tujuan + panduan singkat "Bingung pilih arena?" | ★★★★ | S | `[x]` |
| 1.4 | **Live Tournament di beranda** (kartu ke-6 di "Pilih petualanganmu") | ★★★★ | S | `[x]` |
| 1.5 | ~~**Analisis butir soal** di laporan guru & Excel~~ → ditunda; diganti opsional **"5 soal tersulit"** di laporan paket | ★★ | S | `[-]` |
| 1.6 | **Misi Arcade (Learning Path)** — peta tahap linear, ambang lulus, progres server, pembahasan per tahap | ★★★★★ | M | `[x]` |
| 1.7 | **Tipe soal baru**: Urutkan (ordering) dan Hotspot/Label Diagram | ★★★★★ | M | `[x]` |
| 1.8 | **Paritas tipe soal live**: Menjodohkan, Susun Kata, Melengkapi Kalimat, Pengelompokan, Urutkan, Hotspot di Live Quiz/Battle/Royale/Boss Raid (satu jawaban utuh per ronde) | ★★★★ | M | `[x]` |
| F4 | **Akses terjadwal/gabungan** (slice Tournament selesai 21 Des 2026; sisa integrasi Misi/Asesmen) | ★★★★ | M | `[~]` |

**Urutan eksekusi Gelombang 1:** 1.1 → 1.2 → 1.3 → 1.4 → 1.7 → **1.6** (selesai) → 1.8. (1.5 ditunda; opsional "5 soal tersulit" kapan saja.)

### Gelombang 2 — Pendalaman Arcade & Asesmen
- Isian Singkat & Numerik (auto-grading: toleransi, pecahan, satuan) untuk Asesmen Matematika/IPA.
- Review Harian (spaced retrieval ringan) dari soal yang salah.
- Offline Practice PWA untuk paket latihan (bukan Asesmen/Tournament).
- Perluasan kulit "Papan Warna" ke seluruh arena Arcade (Pilihan Ganda, Benar/Salah, Tebak Gambar, Tebak Audio, Cari Kata) setelah dievaluasi pada 5 tipe pertama.
- Target latihan 80% dapat diatur guru.

### Gelombang 3 — Ditunda / setelah Arcade stabil
- `[x]` **Pick A Side motion detection** (on-device, anonim, opsional; fallback manual host) — selesai 20 Desember 2026 (Fase 8); syarat terpenuhi: tidak menyimpan/mengunggah frame, tetap jalan tanpa kamera.
- `[-]` **SpeakQuest / AI Lab** (ASR backend, umpan balik jujur, multi-bahasa).
- `[-]` **Kapasitas Live 54–100** (baru relevan bila peserta naik dari 5–10).
- Uji perangkat fisik iPhone/Safari/Android/proyektor masuk Definition of Done tiap rilis.

---

## 4. Rincian Teknis Gelombang 1 (yang dikerjakan sekarang)

### 4.1 Memory anti-brute-force
- **Aturan baru (ruleset ketepatan `arcade.competitive.v7`, lokal `arcade.practice.v6`):**
  - Membalik dua kartu berbeda = **salah pasangan**.
  - Setiap salah pasangan: **−10 poin** dari skor soal Memory (minimal 0) dan **−2 detik** dari timer aktif (timer bersama di Sprint/Per Babak, timer soal di Belajar).
  - Pasangan benar tetap **+5 detik** (mode non-bersama) dan **+100 / parsial** sesuai aturan lama.
  - `v6` dan versi lebih lama tidak berubah perilakunya; helper `isAccuracyRuleset()` dipakai di backend & frontend agar `active_ms` dan teks aturan tetap benar untuk v6/v7.
- **Bukti:** `mistakes` disimpan di state run & hasil soal; ditampilkan di umpan balik ("Belum cocok! −2 detik & −10 poin") dan ringkasan.
- **File backend:** `ArcadeContent.php`, `ArcadeEngine.php`, `ArcadePublishing.php` (lewat konstanta), `ArcadeRunService.php`, `ArcadeRunController.php`, `ArcadeRanking.php`, `ArcadeReportService.php`, `ArcadePackResource.php`, `RaceRoomRules.php`.
- **File frontend:** `src/games/arcade/engine.ts`, `ranking-time.ts`, `ArcadeOnline.tsx`, `ArcadeGame.tsx`, `ArcadePackCover.tsx`, `ArcadeLeaderboard.tsx`, `src/studio/ArcadeReports.tsx`, `src/services/arcade-api.ts`.

### 4.2 Kulit "Papan Warna" (adaptasi Mystery Board)
- File baru: `src/games/arcade/arcade-board-skin.css`, diimpor di `ArcadePlayLayout.tsx`.
- Cakupan: `.arcade-play.ap-type-memory`, `.ap-type-matching`, `.ap-type-scramble`, `.ap-type-fill`, `.ap-type-grouping`.
- Vibe chunky 2D Mystery Board dipertahankan, tetapi **warna memakai palet Arcade**: papan navy berpola titik + sorot cyan, ubin cerah cyan/amber/pink/mint/violet dengan sisi bawah tebal dan tinta gelap/putih kontras. Punggung kartu Memory memakai maskot UtiPlay (`/assets/mascots/arcade-reader-v1.webp`).
- Animasi 2D: kartu Memory berputar dengan pantulan, bergetar saat salah, memantul saat cocok; token terangkat saat hover, tertekan saat disentuh, muncul dengan pop saat dipindahkan.
- Tidak mengubah ukuran layout terukur (padding/border-width/baris grid) agar kontrak viewport & fit-text tetap lulus.

### 4.3 Pemilihan mode Arcade
- `src/games/arcade/arena.ts`: deskripsi berbasis tujuan untuk Semua Arena / Sprint / Per Babak / Belajar.
- `ArcadeArenaPicker.tsx`: panduan ringkas lipat ("Bingung pilih mode?") di luar grup tombol agar jumlah tombol tetap 4.

### 4.4 Live Tournament di beranda
- `LandingPage.tsx`: kartu ke-6 `live-tournament` dengan tautan `/?game=live-tournament`, mengikuti status visibilitas game (`GameVisibilityControl`).
- `landing.css`: sampul `.arcade-cover-live-tournament`.
- Tes `e2e/game-modes.spec.ts` diperbarui (6 kartu + tautan Live Tournament).

### 4.5 Tipe soal Urutkan & Hotspot/Label Diagram (1.7)
- **Urutkan:** `{ type: 'ordering', prompt, items: string[] }` — urutan array adalah jawaban benar; 2–12 item, ≤80 karakter, unik. Bermain memakai `arrangement` + command `arrange`, posisi benar `pos-<posisi>`, koreksi sampai timeout, skor parsial per posisi.
- **Hotspot / Label Diagram:** `{ type: 'hotspot', prompt, imageUrl, imageAlt, spots: {id,label,x,y}[] }` — 2–8 titik, label ≤40 karakter unik, x/y persen 1 desimal. Bermain memakai `fill` + command `label`; daring mengirim label lewat `presentation.hotspotLabels` agar jawaban tidak bocor. Reuse `ArcadeImageController`/editor gambar.
- Berkas utama: `content.ts`/`engine.ts`, `ArcadeChallenge.tsx`, `ArcadeReview.tsx`, `ArcadeGame.tsx`, `ArcadeStructuredFields.tsx`, `ArcadeQuestionFields.tsx`, `arcade-draft.ts`, `arcade-board-skin.css`, `arcade-editor.css`; backend `ArcadeContent.php`, `ArcadeCommandInput.php`, `ArcadeEngine.php`, `ArcadeReportService.php`, `SaveArcadePackRequest.php`, `PresenceController.php`.

### 4.6 Misi Arcade (1.6)
- **Data:** `arcade_packs.mission` (json), `arcade_runs.mission_version_id/mission_stage/mission_ratio/mission_passed`, tabel `arcade_mission_progress` (unik versi+akun+tahap). Versi terbit menyimpan `content.mission` beku dengan ruleset `arcade.mission.v1`.
- **Service backend:** `ArcadeMissionService` (normalizeConfig, configForVersion, stageQuestions, status, authorizeStage, createRun, recordAttempt, ratio), `MissionController` (`/arcade/missions`, `/arcade/missions/{pack}`), integrasi `ArcadeRunService` (create/handle/snapshot), `ArcadeEngine` (`missionScoring`), `ArcadePublishing` (ruleset + mission beku), `SaveArcadePackRequest` + `ArcadePackController` (normalisasi mission setelah soal dibersihkan).
- **Frontend:** `content.ts` (tipe + validasi), `engine.ts` (shared timer & skor ketepatan mission), `arcade-api.ts` (tipe & client misi + `stage` pada createRun), `ArcadeMissions.tsx` + `arcade-missions.css`, `ArcadeGame.tsx` (rute `view=missions`), `ArcadeLobby.tsx` (pintasan Misi Saya), `ArcadeOnline.tsx` (layar selesai tahap & kembali ke peta), `ArcadeFlowFields.tsx` + `ArcadeMissionFields.tsx` + `arcade-editor.css`.

---

## 5. Backlog Terperinci (belum dikerjakan)

### 5.1 Analisis butir soal (Gelombang 1.5)
- Sumber data sudah tersedia di `arcade_runs` / jawaban per soal.
- Tampilkan di laporan guru: distribusi pilihan per opsi, persentase benar (p), daya beda (point-biserial atau selisih kelompok atas–bawah), tanda "kemungkinan kunci salah" bila pengecoh dipilih > benar.
- Tambahkan lembar baru di ekspor Excel. Tidak mengubah skor/leaderboard.

### 5.2 Misi Arcade (Gelombang 1.6)
- Ikuti `PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md §9`: peta tahap linear, ambang lulus per tahap, progres monotonic di server, percobaan & jeda, pembahasan per tahap, rekap guru.
- Reuse: Bank Soal, engine Arcade, laporan, akses terjadwal.
- UI peta tahap 2D bergambar (bintang/tahap selesai) — selaras dengan kulit Papan Warna.

### 5.3 Tipe soal baru (Gelombang 1.7)
- **Urutkan (ordering):** drag/tap urutan (sejarah, prosedur, siklus), skor parsial per posisi.
- **Hotspot / Label Diagram:** unggah gambar/diagram, tentukan titik atau seret label; skor parsial per titik. Reuse `ArcadeImageController` & editor.

### 5.4 Paritas tipe live (Gelombang 1.8) — SELESAI 12 tipe
- `LiveRoomService::TYPES` = 4 tipe pilihan langsung (`multiple-choice`, `true-false`, `image-quiz`, `audio-quiz`); `LivePuzzleRules::TYPES` = 8 tipe puzzle satu jawaban utuh (`matching`, `scramble`, `fill`, `grouping`, `ordering`, `hotspot`, `memory`, `word-search`). Matriks kompatibilitas pack (`LiveRoomController::packs`) memakai `LiveRoomService::supportedTypes()` (12 tipe), jadi paket 12 tipe kompatibel untuk Live Quiz, Battle privat/publik, Battle Royale, dan Boss Raid; tidak ada lagi tipe Race-only.
- Setiap puzzle dinilai sebagai **satu jawaban utuh per ronde** (bukan parsial seperti Race): peserta menyusun jawaban di perangkat, menekan tombol kirim sebelum waktu habis, lalu server memvalidasi bentuk dan menilai memakai data asli versi terbit. Data acak (sisi kanan Menjodohkan, bank Isian, id item Pengelompokan, urutan token Susun/Urutkan, bank label Hotspot, kartu Memory teracak, papan+placement Cari Kata) dibekukan di `live_rooms.puzzle_template` (terenkripsi) saat room dibuat; snapshot tidak memuat kunci (Cari Kata hanya mengirim `placements` saat revealed).
- Bentuk jawaban: `memory` → `{matches:[[idx,idx],...]}` (satu entri per pasangan); `word-search` → `{answers:[{start:{row,col},end:{row,col}}]}` (urutan bebas, server cocokkan maju/mundur ke placement belum terpakai); `audio-quiz` → indeks opsi orisinal (`LiveChoice` integer) dengan audio via `GET /rooms/{id}/audio?round=N` (sumber `room-audio` dibaca dari versi terbit; respons bytes + `Cache-Control: private, no-store`).
- Poin mengikuti kontrak live lama: benar 1.000 + bonus kecepatan hingga 500, salah/waktu habis 0, satu jawaban per soal. Battle Royale (nyawa), Boss Raid (damage), dan Battle otomatis tetap memakai `correct` boolean yang sama.
- Bukti: `docs/arcade/assets/live-puzzle-20261220/` (27 png + `verification.md`, termasuk `memory-*`, `wordsearch-*`, `audioquiz-*`).

### 5.5 Pick A Side motion detection (selesai — Fase 8, 20 Desember 2026)
- **Kontrak:** deteksi gerak per zona (A / TENGAH / B) sepenuhnya on-device di canvas kecil 64×36 per zona, sampling ≤10 fps (interval 100 ms, `requestVideoFrameCallback` dengan fallback `requestAnimationFrame`). Tidak ada endpoint/backend baru; tidak ada upload atau penyimpanan frame, video, audio, atau data wajah. Tanpa kamera atau dengan toggle OFF, jalur manual/default tidak berubah.
- **Logika murni:** `src/games/pick-a-side/motion-zones.ts` — `zoneDeltas`, `rgbaToGray`, `emaDeltas`, `motionThresholds`, `motionMeterValue`, `decideZone`. Hysteresis masuk ≥1,8× baseline / keluar ≤1,2× (baseline floor 0,006), minimal 3 frame konsisten, debounce 400 ms, kalibrasi 2 detik saat fase calibration; output `{ zone, confidence, status }`.
- **Engine & UI:** `use-motion-zones.ts` (engine canvas + hook, mirror mapping, cleanup canvas 1×1), `MotionZonePanel.tsx` (badge aktif/nonaktif, toggle `Deteksi otomatis` & `Kunci otomatis` default OFF, meter `role="meter"`, `aria-live`, tombol `Kunci A/B · yakin N%`), integrasi `PickASideHost.tsx` tanpa mengubah `state-machine.ts` maupun `use-camera-stream.ts`. Auto-lock opsional memanggil `handleLock()` yang sama.
- **Verifikasi lokal:** `npm test` 52 file / 338 tes lulus; `typecheck`, `lint`, `test:e2e:typecheck`, `build` lulus; Playwright motion 2 lulus (1280×720, 1024×600) dan regresi Pick A Side 20 lulus. Bukti: `docs/pick-a-side/evidence/2026-12-20/` + `docs/pick-a-side/PHASE-8-CHECKPOINT.md`.
- **Batas:** bukti memakai kamera sintetis/fixture Chrome lokal, belum kamera fisik/proyektor/produksi.

### 5.6 SpeakQuest / AI Lab (ditunda)
- Pindahkan penilaian speaking dari Web Speech API browser ke ASR backend + umpan balik jujur (kelengkapan kata/kelancaran), biaya & kuota dikelola backend.

---

## 6. Risiko & Catatan Rilis
- Perubahan aturan skor Memory memerlukan **rilis backend dan frontend bersama** agar v7/v6 konsisten. Paket lama (v6) tetap memakai aturan lama; publikasi baru memakai v7.
- Migrasi data tidak diperlukan (tidak ada kolom baru; `mistakes` tersimpan di JSON state run).
- Semua bukti tes di dokumen ini adalah lokal/fixture; penerimaan perangkat fisik dan produksi tetap dicatat terpisah.
- Jangan menandai `[x]` sebelum tes backend, frontend, lint, typecheck, dan build lulus.

---

## 7. Log Implementasi

### 19 Desember 2026 — Gelombang 1 (1.1–1.4)
- **1.1 Memory anti-brute-force selesai di source.** Ruleset ketepatan baru `arcade.competitive.v7` (lokal `arcade.practice.v6`). Salah pasangan Memory: `mistakes + 1`, deadline −2 detik (minimal `now`), skor soal −10 per salah (minimal 0). `mistakes` tersimpan di state/snapshot/hasil. v6 dan versi lama tetap memakai aturan lama; helper `isAccuracyRuleset()` dipakai di backend (`ArcadeContent`, `ArcadeEngine`, `ArcadeRunService`, `ArcadeRunController`, `ArcadeRanking`, `ArcadeReportService`, `ArcadePackResource`, `RaceRoomRules`) dan frontend (`ranking-time.ts`, `ArcadeOnline`, `ArcadePackCover`, `ArcadeLeaderboard`, `ArcadeReports`). Umpan balik Memory menampilkan penalti; teks aturan v7 di Info paket menyebut penalti.
- **1.2 Kulit "Papan Warna" selesai di source (revisi 3 sesuai umpan balik pemilik).** `src/games/arcade/arcade-board-skin.css` diimpor oleh `ArcadePlayLayout`. Berlaku untuk Memory, Menjodohkan, Susun Kata/Kalimat, Melengkapi Kalimat, dan Pengelompokan. **Vibe** chunky 2D playful (sisi bawah tebal, pantulan, getar, pop) dipertahankan, tetapi **warna memakai palet Arcade** (papan navy berpola titik + sorot cyan; ubin cerah cyan/amber/pink/mint/violet bertinta gelap/putih kontras) agar menyatu dengan HUD gelap — bukan palet krem/pastel Mystery Board. Punggung kartu Memory menampilkan **maskot UtiPlay** `/assets/mascots/arcade-reader-v1.webp` (robot membaca buku, WebP transparan) menggantikan tanda tanya, dengan label kecil `UTIPLAY` di desktop; keadaan `is-mismatch` tetap memakai 5 nada warna.
- **1.2c Memory di HP: kartu lanskap 4:3, tidak memanjang.** `phoneMemoryColumns()` di `ArcadeChallenge.tsx` menghitung kolom dari jumlah kartu dan ruang `.ap-memory` (diukur lewat `frameRef`): utamakan pembagi rata yang muat (mis. 3 pasang = 2×3 di 390×844; 6 kartu = 3×2 di 320×568; 3 pasang di 844×390 = 6×1), maksimal 4 kolom di portrait dan 8 di landscape. Kartu memakai rasio 4:3 (bukan kolom tinggi yang melar), grid + teks petunjuk dipusatkan vertikal (`align-content: center`), dan ukuran maskot mengikuti lebar kartu (`--memory-mascot`, 24–72px). Berlaku untuk 4–16 kartu (2–8 pasang).
- **1.2a Menjodohkan punya garis penghubung.** `MatchingChallenge` menggambar SVG kurva berwarna di gutter antarkolom untuk setiap pasangan yang cocok (warna bergiliran per pasangan, titik di kedua ujung, animasi masuk halus). Posisi diukur ulang saat resize, ganti halaman PagedGrid, dan perubahan `found`; gutter kolom dilebarkan (26px desktop, 10px HP) agar garis terbaca. `data-match-id`/`data-match-side` ditambahkan pada tombol; aria tetap sama.
- **1.2b Pengelompokan, Susun Kata, Melengkapi Kalimat: kata pendek tidak lagi melar.** Jika seluruh teks ≤28 karakter (Pengelompokan & bank Isian ≤12 item; Susun Kata ≤10 token), bank/zona susunan memakai aliran flex-wrap `.am-bank-flow` dengan tombol `.am-token-compact` berukuran sesuai teks (min 48px desktop / 40px HP) sehingga tidak membesar mengisi arena saat item berkurang. Item panjang atau jumlah lebih banyak tetap memakai `PagedGrid` lama (paginasi, fit-text, dan kontrol baca). Di HP, `align-self: stretch` menjaga bank tetap selebar arena dan `.ap-input` tetap menjadi satu-satunya area gulir. **Konten ringkas di HP diletakkan di tengah arena** memakai spacer flex `::before`/`::after` pada `.am-arrange`, `.am-fill`, `.am-sort` (bukan `justify-content: center`) sehingga tidak ada ruang kosong menumpuk di bawah dan konten tetap tidak terpotong saat lebih tinggi dari layar.
- **1.3 Pemilihan mode Arcade selesai di source.** Deskripsi arena berbasis tujuan + panel lipat panduan "Bingung pilih mode?" di `ArcadeArenaPicker` (di luar grup 4 tombol).
- **1.4 Live Tournament masuk beranda.** Kartu ke-6 di "Pilih petualanganmu" (`LandingPage.tsx`, `landing.css`) mengikuti `GameVisibilityControl` dan `/?game=live-tournament`. Tes `e2e/game-modes.spec.ts` diperbarui (6 kartu, tautan Live Tournament, dan ekspektasi tautan Studio Mystery Board yang sudah usang).
- **Verifikasi (lokal, 19 Desember 2026):**
  - Backend: `phpunit tests/Feature/Api/Arcade` — **207 tes / 3.226 assertion lulus** (termasuk tes baru `test_memory_mistakes_cost_points_and_time_on_v7_but_legacy_v6_stays_unchanged`); `RaceRoomTest` — **10 tes lulus**; `pint --dirty` bersih.
  - Frontend: `npm test` — **48 file / 310 tes lulus**; `npm run typecheck`, `npm run lint`, `npm run test:e2e:typecheck`, `npm run build` lulus (dicek ulang setelah revisi kulit).
  - Playwright terarah (kode final): `arcade-text-cards` (34 lulus, termasuk assertion baru `.am-match-lines .am-match-line` setelah pasangan cocok) & `arcade-mixed` (6 lulus); `arcade-font-floor` + `arcade-powerups` — 14 lulus, 1 dilewati (butuh API nyata); `arcade-viewport` selektif — matriks 4 ukuran (320×568, 390×844, 568×320, 1366×650) + `maximum token, slot, matching and group pages…` + `Memory retains positions…` semuanya lulus; `game-modes` (18 lulus) dan `arcade-arena` (7 lulus) lulus untuk perubahan non-kulit.
  - Playwright putaran pertama (sebelum revisi kulit): `arcade-viewport` + `arcade-mobile-audit` — 45 lulus, 6 dilewati (audit mobile opt-in), **1 gagal**.
  - **Kegagalan yang tersisa (sudah ada di baseline HEAD, bukan akibat batch ini):** `e2e/arcade-viewport.spec.ts` → `expired login keeps the login link reachable without replaying an answer` gagal karena `.ap-header` overflow 306px/271px pada 568×320 (sesi login kedaluwarsa). Diverifikasi dengan `git stash` pada HEAD. Masuk backlog perbaikan viewport header; tidak memblokir perubahan Gelombang 1.
  - Bukti visual revisi 3: `docs/arcade/assets/arcade-skin-20261219/` — `memory-mascot-desktop-1280.png`, `memory-mascot-phone-390.png`, `memory-phone-390.png`, `memory-desktop-1366.png`, `grouping-compact-phone-390.png` (terpusat di HP), `grouping-compact-desktop-1366.png`, `scramble-compact-phone-390.png` (terpusat di HP), `fill-compact-desktop-1280.png`, `matching-lines-desktop-1280.png`, `matching-desktop-1366.png`.
  - Verifikasi tambahan setelah pemusatan HP + maskot Memory: matriks `arcade-viewport` 320×568, 390×844, 568×320, 1366×650 lulus; `maximum token, slot, matching and group pages…` dan `Memory retains positions…` lulus; `arcade-mixed` 6 lulus; `arcade-font-floor` 13 lulus; `npm test` 310 lulus; typecheck, lint, build lulus.
  - Verifikasi setelah layout Memory HP 4:3: matriks `arcade-viewport` 320×568, 390×844, 568×320, 844×390 + `Memory retains positions…` lulus (5 tes); `arcade-mixed` 6 lulus + `arcade-powerups` 1 lulus/1 dilewati; `npm test` 310 lulus; typecheck, lint, build lulus. Bukti: `memory-phone-390.png` (4 pasang, 2×4), `memory-phone-320.png` (3 pasang, 3×2), `memory-landscape-844x390.png` (6×1), `memory-phone-8-pairs-390.png` (4×4).

### 19 Desember 2026 — Revisi papan Menjodohkan (umpan balik pemilik)
- **Gutter & garis:** jarak antarkolom Menjodohkan menjadi `clamp(26px, 5vw, 88px)` di desktop/tablet dan 8–22px di HP (sebelumnya 26px/10px), sehingga kartu tidak bersentuhan dan garis penghubung terbaca. Titik ujung garis digambar sebagai cincin berwarna pasangan dengan inti gelap (`stroke-width: 3`).
- **Tinggi baris adaptif di HP:** `MatchingChallenge` menghitung `--match-row-height` dari tinggi arena; portrait dibatasi 88px agar kartu tidak memanjang, layar pendek (mis. 568×320) memakai baris rapat dengan gap 8px. Berlaku hanya saat presentasi ringkas (`inline`), sehingga tata letak desktop/paginasi lama tidak berubah.
- **Batas teks pasangan dipendekkan** agar guru tidak menulis kalimat panjang yang merusak papan: 2–4 pasangan = 48 karakter/sisi, 5–6 = 40, 7–8 = 32. Berlaku untuk **Menjodohkan dan Memory** lewat helper bersama `matchingTextLimit()` (frontend `content.ts`, dipakai editor + validasi draf; backend `ArcadeContent::validateAuthoringLimits`). Konten lama tetap dibaca/dimainkan tanpa migrasi; paket lama berisi teks lebih panjang tetap berjalan.
- **Bukti visual:** `docs/arcade/assets/arcade-skin-20261219/matching-proportional-desktop-1280.png`, `matching-proportional-phone-390.png`, `matching-proportional-phone-390-5-pairs.png`, `matching-proportional-landscape-568x320.png`.
- **Verifikasi:** `npm test` 310 lulus; `typecheck`, `lint` bersih; Playwright `arcade-text-cards` + `arcade-mixed` + skrip screenshot = **41 lulus** (termasuk 568×320 practice & online); PHPUnit `ArcadeApiTest` filter `limits` 2 lulus / 24 assertion.
- **Commit:** frontend `0c822a1`, backend `ccc6598` (push `main`).

### 19 Desember 2026 — Gelombang 1.7: Urutkan & Hotspot/Label Diagram
- **Model soal & validasi.** `OrderingQuestion` (`items: string[]`, urutan array = jawaban benar; 2–12 item, ≤80 karakter, unik case-insensitive) dan `HotspotQuestion` (`imageUrl`, `imageAlt`, `spots: {id,label,x,y}[]`; 2–8 titik, label ≤40 karakter unik, x/y persen 0–100 dibulatkan 1 desimal). Validasi di `content.ts` dan `ArcadeContent.php`; Asesmen tetap hanya `multiple-choice` & `true-false`. Prompt maksimal 500 karakter.
- **Engine & skor.** Ordering memakai ulang state `arrangement` + command `arrange`; hotspot memakai state `fill` per titik + command baru `label` (`values: (number|null)[]` ke indeks bank label). Posisi benar ordering ditandai `found` ber-id `pos-<posisi>`; hotspot menandai id titik yang labelnya benar. Cek otomatis saat semua terisi, jawaban salah boleh diperbaiki sampai timeout, dan skor parsial `floor(100 × tuntas / total)` saat timeout. Umpan balik: ordering `'arrange'` (parsial) / `'miss'` (penuh tapi salah); hotspot `'label'` (belum lengkap) / `'miss'`.
- **Anti-bocor online.** Saat daring, `question.items`/`question.spots.label` dikosongkan dan label asli dikirim lewat `presentation.hotspotLabels`; bank label diacak di `round.labels`, urutan tampil mengikuti `run.orders[index]`. Backend: `ArcadeEngine::round/apply/present`, `ArcadeCommandInput` (command `label` + validasi), `ArcadeReportService` (unit & teks jawaban `' → '` dan `label (x%, y%)`), `PresenceController` (daftar tipe progres), `SaveArcadePackRequest` (arsip `items`/`spots`), fixture race `order`/`spot` + `RaceRoomTest` 12 tipe.
- **UI bermain.** `ArcadeChallenge.tsx`: `OrderingChallenge` (zona urutan bernomor, tombol geser kiri/kanan, hapus/klik balik ke bank, drag & drop) dan `HotspotChallenge` (kanvas gambar rasio asli via container query, pin persen, pilih label lalu ketuk titik atau seret, mode inline HP). `ArcadeReview` menampilkan jawaban urutan (` → `) dan diagram bernomor. Pesan status khusus koreksi ("Belum tepat. Posisi/Label yang benar tetap ditandai…"). Selaraskan dengan kulit Papan Warna; HP portrait memakai zona/bank yang mengisi arena, HP lanskap pendek memakai dua kolom agar bank muat tanpa gulir.
- **Authoring Studio.** `ArcadeOrderingFields` (2–12 item, naik/turun/hapus, 80 karakter) dan `ArcadeHotspotFields` (kanvas pratinjau gambar, klik untuk tambah titik, seret penanda dengan x/y 1 desimal, input label per titik, batas 8). Editor memakai ulang panel gambar `ArcadeQuestionFields` (unggah `arcadeApi.uploadImage` + URL + `imageAlt`, `imageRequired` untuk hotspot), draft `items`/`spots` tersimpan di draf lokal & cloud. Label Arcade Studio menjadi "12 jenis · Campuran".
- **Verifikasi (lokal, 19 Desember 2026).**
  - Backend: `phpunit tests/Feature/Api/Arcade` — **210 tes / 3.318 assertion lulus** (termasuk `test_ordering_and_hotspot_validate_authoring_limits`, `…award_partial_units_and_score_partial_on_timeout`, `…archived_questions_keep_their_editor_fields`); `RaceRoomTest` — **10 tes / 405 assertion lulus** (12 tipe termasuk ordering & hotspot); `pint --dirty` bersih.
  - Frontend: `npm test` — **49 file / 324 tes lulus** (termasuk `src/test/arcade-ordering-hotspot.test.ts` 10 tes); `npm run typecheck`, `npm run lint`, `npm run build` lulus.
  - Playwright: `arcade-ordering-hotspot` **11 lulus** (gameplay desktop/HP/touch, koreksi salah, timeout skor parsial, online mock command `arrange` & `label`, review tanpa membocorkan label, editor desktop + HP, bukti screenshot); `arcade-mixed` + `arcade.spec` **20 lulus**; `arcade-visual-editor` **16 lulus**; `arcade-catalog` warmup 4 lulus; `arcade-font-floor` + `arcade-text-cards` **47 lulus**; `arcade-online` (mock) lulus; `mobile-layout` warmup 12 jenis lulus.
  - Penyesuaian tes lama: `e2e/fixtures/arcade-editor.ts` (`fillArcadeQuestion` ordering/hotspot, arsip soal), `arcade-mixed` (12 soal, langkah urutkan & hotspot), `arcade.spec` (12 jenis), `arcade-visual-editor` (12 tipe, nomor soal), `race.spec` (12 tipe + main ordering/hotspot), `arcade-mobile-audit`, `arcade-online` (pembahasan 12), `mobile-layout` (12 pilihan), `studio-navigation` ("12 jenis · Campuran").
  - Catatan: dua kegagalan yang terlihat saat verifikasi (`arcade-visual-editor` tinggi panel 1440×900 dan `mobile-layout` jumlah kartu beranda) sudah ada di HEAD sebelum perubahan ini (diverifikasi via `git stash`); yang pertama diperbaiki dengan mengubah `.arcade-editor-panel` menjadi flex kolom (nomor 50 soal + daftar tetap muat), yang kedua memang mengharapkan 4 kartu beranda. `arcade-online` "unavailable catalog" juga gagal di HEAD karena mock 404 baru.
  - Bukti visual: `docs/arcade/assets/arcade-ordering-hotspot-20261219/` — `ordering-1366x768.png`, `ordering-390x844.png`, `ordering-568x320.png`, `ordering-feedback-*.png` (tanda benar/salah), `hotspot-1366x768.png`, `hotspot-390x844.png`, `hotspot-568x320.png`, `review-dialog-*.png` (diagram bernomor), `studio-ordering-1280x800.png`, `studio-hotspot-1280x800.png`, `studio-ordering-390x844.png`, `studio-hotspot-390x844.png`.
  - Sapuan penuh `e2e/arcade*.spec.ts` + `mobile-layout` + `game-modes` pada commit `09fd86f`: **383 lulus, 12 dilewati, 17 gagal**. Semua 17 kegagalan sudah ada di baseline `751db28` (bukan regresi 1.7) dan sudah dirapikan pada commit rapikan berikutnya:
    - tes usang disesuaikan ke kontrak UI terbaru: `arcade-assessment-preview` ("Uji coba guru"), `arcade-bank-sources`/`arcade-editor-workspace` (payload `action: publish`, judul "Versi terbit 2"), `arcade-online` (tautan hilang → "Masuk untuk membuka tautan" + latihan dari lobby), `mobile-layout` (6 kartu beranda/Studio, 3 kartu Classroom Action, tombol "Cari lawan publik").
    - bug nyata yang ikut diperbaiki: `mobile-layout` tombol kartu Studio di bawah 44px (`studio-density.css` + `.studio-game-copy .studio-button`), `arcade-sync` backoff (readArcade tanpa retry transport ganda), `arcade-viewport` `match-max`/`phone matching` di layar pendek (baris & gap Menjodohkan lanskap mengecil), `expired login` header 568×320 (chip skor/round dirapatkan), `short matching` (tes menyesuaikan bank ringkas untuk Susun Kata).
    - hasil setelah perapian: `arcade-viewport` 5 tes terkait (568×320, 844×390, expired login, phone matching, short matching) lulus; `mobile-layout` 12 lulus; `arcade-sync` 9 lulus; `arcade-visual-editor`+`arcade-assessment-preview`+`arcade-bank-sources`+`arcade-editor-workspace`+`arcade-online` 41 lulus/4 dilewati; `arcade-font-floor`+`arcade-text-cards` 47 lulus.

### 19 Desember 2026 — Gelombang 1.6: Misi Arcade (Learning Path)
- **Model & validasi.** Mode flow baru `mission` dengan konfigurasi `mission: { stages: [{ id, title, instructions, seconds, passing_score, question_ids }], attempts_per_stage (1–10 atau null), cooldown_minutes (0–1440) }`. 1–12 tahap linear, setiap soal hanya boleh ada di satu tahap, ambang lulus 1–100, waktu tahap 10–7200 detik, petunjuk ≤300 karakter. Validasi ganda: `content.ts` (`validateArcadePack`) + `ArcadeMissionService::normalizeConfig` + `SaveArcadePackRequest`. Tahap dibekukan di versi terbit (`arcade_versions.content.mission`, ruleset `arcade.mission.v1`); misi memakai soal yang ditulis di paket (bukan kuota Bank Soal).
- **Engine & kelulusan.** Setiap tahap adalah run Arcade tersendiri (soal tahap saja, `drawnQuestions`) dengan satu timer bersama (`flow.mode=mission`), skor ketepatan tanpa bonus waktu/streak/petunjuk/power-up. Rasio tahap = rata-rata rasio unit benar tiap soal (soal puzzle berbobot sama dengan kuis), dihitung server (`ArcadeMissionService::ratio`); lulus bila `ratio × 100 ≥ passing_score` tanpa pembulatan tampilan. Timeout dihitung parsial per unit. Run misi tidak pernah masuk leaderboard (`record.ranked=false`, `record.mission=true`) dan dikeluarkan dari katalog/lobby biasa.
- **Progres server.** Tabel `arcade_mission_progress` unik per (versi, akun, tahap): `attempts`, `best_ratio`, `passed_at`, `last_attempt_at`, `cooldown_until`; kolom `arcade_runs.mission_version_id/mission_stage/mission_ratio/mission_passed`. Kelulusan monotonic (nilai rendah tidak mengunci tahap yang sudah terbuka), retry finish tidak dobel (`mission_recorded_at`), satu percobaan aktif per tahap/versi (refresh memulihkan run yang sama), tahap terkunci ditolak server (`authorizeStage`), batas percobaan & jeda dicek server, progres terpisah per versi terbit. Endpoint baru: `GET /api/v1/utiplay/arcade/missions`, `GET /api/v1/utiplay/arcade/missions/{pack}`, `POST /api/v1/utiplay/arcade/catalog/{pack}/runs` menerima `stage`. Snapshot memuat blok `mission` (tahap, rasio, lulus, hasil percobaan); pembahasan hanya tersedia setelah run selesai.
- **UI siswa.** Halaman `/?game=arcade&view=missions` (`ArcadeMissions.tsx` + `arcade-missions.css`): daftar misi, peta tahap 2D (nomor/lencana, status Terkunci/Siap dikerjakan/Lulus/Kesempatan habis), fakta tahap (soal, waktu, ambang lulus, nilai terbaik, percobaan), tombol mulai/lanjutkan sesuai status + cooldown, kartu "sedang berjalan", progres bar, dan pintasan **Misi Saya** di lobi Arcade. Layar selesai tahap (`ArcadeOnline.tsx`): "Tahap lulus!" / "Tahap belum lulus.", persentase ketepatan + ambang lulus, info tahap berikutnya, tombol **Kembali ke peta misi**, tanpa Leaderboard/kejar rekor. Label header bermain "Misi · {tahap}".
- **Authoring Studio.** `ArcadeFlowFields` menawarkan mode **Misi** + `ArcadeMissionFields.tsx`: pengaturan batas percobaan & jeda, kartu tahap (nama, petunjuk, waktu, ambang lulus, naik/turun/hapus tahap), pemilih soal per tahap (klik untuk memindahkan soal, satu soal satu tahap), validasi minimal satu soal per tahap, pratinjau ringkas. Draft lokal/cloud menyimpan `mission`.
- **Verifikasi (lokal, 19 Desember 2026).**
  - Backend: `tests/Feature/Api/Arcade/ArcadeMissionTest.php` **6 tes / 116 assertion lulus** (validasi authoring; gating tahap, rasio 50% gagal vs 100% lulus, monotonic, anti-farming; batas percobaan & isolasi versi; rasio unit puzzle + timeout parsial; listing publik/privat; tidak masuk katalog & leaderboard); `phpunit tests/Feature/Api/Arcade` **216 tes / 3.434 assertion lulus**; `RaceRoomTest` 10 tes lulus; `pint --dirty` bersih.
  - Frontend: `src/test/arcade-mission.test.ts` **4 tes**; `npm test` **50 file / 328 tes lulus**; `typecheck`, `e2e:typecheck`, `lint` bersih.
  - Playwright: `e2e/arcade-mission.spec.ts` **5 lulus** (peta tahap + mulai tahap mengirim `stage`, peta dengan tahap lulus/berjalan + lanjutkan, layar selesai tahap, responsif 390/320/1366, authoring Studio simpan/muat ulang). Regresi terkait: `arcade.spec` + `arcade-flow` + `arcade-visual-editor` **35 lulus** (satu tes preview waktu tahap dibuat deterministik dengan `page.clock`).
  - Bukti visual: `docs/arcade/assets/arcade-missions-20261219/` — `mission-map-1366x768.png`, `mission-map-390x844.png`, `mission-finish-1366x768.png`, `mission-studio-1280x800.png`.

### 20 Desember 2026 — Gelombang 1.8 (lanjutan): Hotspot / Label Diagram live
- **Cakupan.** Hotspot/Label Diagram kini juga didukung Live Quiz, Battle privat/publik, Battle Royale, dan Boss Raid. Total tipe live menjadi **9**: Pilihan Ganda, Benar–Salah, Tebak Gambar + Menjodohkan, Susun Kata, Melengkapi Kalimat, Pengelompokan, Urutkan, Hotspot. Race tetap 12 tipe.
- **Kontrak.** Seperti puzzle lain, Hotspot dinilai **satu jawaban utuh**: peserta memasang label di semua titik lalu menekan **Kirim label**; payload `{ labels: [indeks bank per titik] }`. `spot.label` dikosongkan sebelum pembahasan, bank label diacak (`presentation.hotspotLabels`), jawaban benar (titik → label) hanya dikirim saat pembahasan. Gambar memakai token `room-image` → endpoint `GET /rooms/{id}/image?round=N` (sudah ada, tidak berubah).
- **Backend.** `LivePuzzleRules` (TYPES + present/validate/grade/revealAnswer/submittedText untuk hotspot), fixture `tests/Fixtures/puzzle-questions.php` (6 tipe), `LivePuzzleRoomTest` diperluas (6 tipe + endpoint gambar hotspot + guard kolom `puzzle_template`).
- **Frontend.** `LivePuzzleBoard.tsx`: `LiveHotspot` (kanvas gambar rasio asli, pin titik, pilih label lalu ketuk titik, seret label, kirim); `live-puzzle-answer.ts` (`labels`); `live-api.ts` (`spots`, `hotspotLabels`, `LivePuzzleType` + `hotspot`); `LiveArenaPage.tsx` (ikon `image`, tidak menampilkan gambar soal di panel atas untuk hotspot, dialog pembahasan menampilkan label tersedia); `live-puzzle.css` (papan hotspot desktop 2 kolom, HP 390×844, layar pendek 568×320).
- **Verifikasi (lokal, 20 Desember 2026).**
  - Backend: `LivePuzzleRoomTest` **6 tes / 244 assertion lulus**; gabungan live terkait (termasuk `LiveRoomTest`, `BattleRoomTest`, `ClassroomModesTest`, `RaceRoomTest`, `LiveRoomReportTest`, `LiveRealtimeTest`) **71 tes / 1.756 assertion lulus**; `tests/Feature/Api/Arcade` **216 tes / 3.434 assertion lulus**; `pint --dirty` bersih.
  - Frontend: `npm test` **51 file / 330 tes**; `typecheck`, `lint`, `test:e2e:typecheck`, `build` lulus.
  - Playwright: `live-puzzle` **8 lulus** (termasuk hotspot kirim `labels`, pembahasan per titik, dan muat di 390×844 & 568×320); regresi `live-arena` + `live-question-layout` + `live-room-lobby` **73 lulus, 8 dilewati**.
  - Bukti visual tambahan: `docs/arcade/assets/live-puzzle-20261220/` — `hotspot-desktop-1280.png`, `hotspot-revealed-1280.png`, `hotspot-390x844.png`, `hotspot-568x320.png`.
- **Sisa paritas live:** Memory, Cari Kata, dan Tebak Audio.

### 20 Desember 2026 — Gelombang 1.8: Paritas tipe soal live
- **Cakupan & kontrak.** Live Quiz, Battle privat/publik, Battle Royale, dan Boss Raid menerima **8 tipe**: Pilihan Ganda, Benar–Salah, Tebak Gambar (3 lama) + Menjodohkan, Susun Kata, Melengkapi Kalimat, Pengelompokan, Urutkan. Race tetap 12 tipe; kapasitas 5–10 peserta dan infrastruktur tidak berubah. Setiap puzzle live dinilai **satu jawaban utuh per ronde** (bukan parsial seperti Race): peserta menyusun jawaban lalu menekan kirim; server memvalidasi bentuk dan menilai memakai data asli versi terbit. Poin memakai kontrak live lama (benar 1.000 + bonus kecepatan ≤500, salah/timeout 0, satu jawaban per soal). Nyawa Royale dan damage Boss Raid memakai `correct` boolean yang sama; Battle otomatis tetap menunggu kedua jawaban.
- **Anti-bocor.** Data acak per room dibekukan di `live_rooms.puzzle_template` (terenkripsi): sisi kanan Menjodohkan, bank Isian, id item Pengelompokan, urutan token Susun/Urutkan. Snapshot hanya memuat soal + `presentation` (matchingRight/fillBank/groupItems); `question.answer` (ringkasan kunci yang bisa dibaca manusia) hanya dikirim pada fase pembahasan. Rematch menyalin template.
- **Backend.** Baru: `app/Services/LivePuzzleRules.php` (`TYPES`, `prepare`, `present`, `validate`, `grade`, `submittedText`, `revealAnswer`), migrasi `2026_12_20_000001_add_puzzle_template_to_live_rooms.php` (guard `Schema::hasColumn`), `tests/Fixtures/puzzle-questions.php`, `tests/Feature/LivePuzzleRoomTest.php`. Diubah: `LiveRoomService` (`supportedTypes()`, validasi `create()`, jalur puzzle di `answer()`/`present()`, rematch), `LiveRoomController::packs`, `LiveRoom` (fillable/hidden/cast).
- **Frontend.** Baru: `src/games/live-arena/LivePuzzleBoard.tsx` (lima papan + tombol kirim), `live-puzzle-answer.ts`, `live-puzzle.css`, `src/test/live-puzzle.test.ts`, `e2e/live-puzzle.spec.ts`. Diubah: `src/services/live-api.ts` (`LiveQuestionType`, `LivePuzzleChoice`, `LivePuzzleAnswer`, `LivePresentation`), `LiveArenaPage.tsx` (label tipe via `QUESTION_LABELS`, cabang papan puzzle, dialog pembahasan merangkum kunci, aturan menyebut 8 tipe, status kaki halaman khusus puzzle).
- **Verifikasi (lokal, 20 Desember 2026).**
  - Backend: `LivePuzzleRoomTest` **5 tes / 199 assertion lulus** (lima tipe di Live Quiz dengan kunci tersembunyi + pembahasan, payload tidak valid & satu jawaban per ronde, Battle/Battle Royale/Boss Raid, Battle publik + template rematch, pack bertipe Race-only tetap tidak kompatibel). Gabungan live terkait (`LiveRoomTest`, `BattleRoomTest`, `ClassroomModesTest`, `LiveRoomReportTest`, `LiveRealtimeTest`, `LivePuzzleRoomTest`, `RaceRoomTest`) **70 tes / 1.711 assertion lulus**; `phpunit tests/Feature/Api/Arcade` **216 tes / 3.434 assertion lulus**; `RaceRoomTest` **10 tes / 405 assertion lulus**; `pint --dirty` bersih.
  - Frontend: `npm test` **51 file / 330 tes lulus** (termasuk `live-puzzle.test.ts` 2 tes); `typecheck`, `lint`, `test:e2e:typecheck`, `build` lulus.
  - Playwright: `live-puzzle.spec.ts` **5 lulus** (Menjodohkan desktop dengan garis penghubung dan payload `pairs`, Susun/Isian/Kelompok/Urutkan mengirim `order`/`values`/`groups`, pembahasan tanpa tombol kirim, papan muat di 390×844 & 568×320, Battle Royale + Boss Raid dengan status kelas). Regresi live: `live-arena` + `live-question-layout` + `battle` + `live-room-lobby` **84 lulus, 12 dilewati, 1 gagal**. Kegagalan `battle.spec.ts` "guest Battle link preserves the PIN for login" sudah ada di baseline (harapan "Masuk atau daftar" vs judul nyata "Pilih akun" di `LoginPage.tsx`; file itu tidak diubah di batch ini) dan dicatat sebagai backlog tes usang.
  - Bukti visual: `docs/arcade/assets/live-puzzle-20261220/` — `matching-desktop-1280.png`, `matching-revealed-1280.png`, `scramble-desktop-1280.png`, `fill-desktop-1280.png`, `grouping-desktop-1280.png`, `ordering-desktop-1280.png`, `ordering-390x844.png`, `ordering-568x320.png`, `matching-battle-royale-1280.png`, `matching-boss-raid-1280.png`.
- **Sisa paritas live:** Memory, Cari Kata, dan Tebak Audio (butuh state per peserta + endpoint media per ronde).

### 20 Desember 2026 — Pick A Side Fase 8: deteksi gerak per zona on-device
- **Logika murni.** `src/games/pick-a-side/motion-zones.ts`: `zoneDeltas` (mean absolute luminance difference per zona), `rgbaToGray`, `emaDeltas` (alpha 0,5), `motionThresholds` (masuk ≥1,8× baseline, keluar ≤1,2×, baseline floor 0,006), `motionMeterValue` (`delta / baseline / 4`), dan `decideZone` (kalibrasi 2 detik, minimal 3 frame konsisten, debounce 400 ms, hysteresis, tengah/ambigu tanpa rekomendasi). Output rekomendasi `{ zone, confidence, status }`; state machine Pick A Side tetap sumber kebenaran.
- **Engine on-device.** `src/games/pick-a-side/use-motion-zones.ts`: `createMotionZoneEngine` + hook `useMotionZones`; sampling tiga crop 64×36 (A/tengah/B) maksimal 10 fps via `requestVideoFrameCallback`/fallback rAF, mapping mirror agar zona A layar sesuai sisi sumber, throttle 100 ms, `clearDecision` antar-ronde, `dispose` mengecilkan canvas ke 1×1. Hanya frame grayscale sebelumnya di memori; tidak ada upload/storage frame, video, audio, atau data wajah; tidak ada endpoint baru. `use-camera-stream.ts` dan `state-machine.ts` tidak diubah.
- **UI & integrasi.** `MotionZonePanel.tsx` + gaya `pick-a-side.css`: badge `Deteksi gerak: aktif/nonaktif`, meter per zona `role="meter"` dengan `aria-valuetext`, live region sinyal zona, toggle `Deteksi otomatis` dan `Kunci otomatis` default OFF (persist localStorage), tombol `Kunci A/B · yakin N%` tersorot saat yakin; teks + garis bawah agar tidak bergantung warna; reduced-motion existing mematikan transisi. `PickASideHost.tsx`: panel hanya saat kamera aktif dan bukan No-Camera; auto-lock memanggil `handleLock()` yang sama (termasuk jalur online); rekomendasi di-clear saat masuk fase `answering`.
- **Verifikasi (lokal, 20–21 Desember 2026).**
  - Unit/integrasi: `src/test/pick-a-side-motion.test.ts` **8 tes lulus** (logika murni + engine dengan canvas tiruan, mirror crop, throttle, kalibrasi, debounce, hysteresis, dispose).
  - Frontend penuh: `npm test` **52 file / 338 tes lulus**; `npm run typecheck`, `npm run lint`, `npm run test:e2e:typecheck`, `npm run build` lulus.
  - Playwright: `e2e/pick-a-side-motion.spec.ts` **2 lulus** (sarankan + kunci A 1280×720; auto-lock B 1024×600, kamera sintetis canvas). Regresi `e2e/pick-a-side.spec.ts` + `e2e/pick-a-side-online-recovery.spec.ts` **20 lulus**.
  - Dua kegagalan regresi yang terlihat sudah ada di HEAD `1bdd56e` (direproduksi di worktree terpisah): tes launcher usang (landing kini kartu gabungan Classroom Action) diselaraskan; fixture `failRevealOnce` tidak memperhitungkan retry otomatis `mutate()` sehingga disesuaikan menjadi `failReveal` dan tes memverifikasi semua percobaan memakai command id/expected_sequence sama. Perilaku produksi tidak diubah.
  - Bukti visual & catatan: `docs/pick-a-side/evidence/2026-12-20/` — `motion-1280x720.png`, `motion-1024x600.png`, `verification.md`; checkpoint: `docs/pick-a-side/PHASE-8-CHECKPOINT.md`.

### 21 Desember 2026 — F4 slice Tournament: jadwal akses terjadwal
- **Kontrak.** `AccessScheduleService` (backend) menghitung status dari jam server saat request: `always|scheduled|open|closed`, `isOpen()`, `meta()` aman untuk peserta, `assertChronology()` untuk urutan `opens_at < starts_at < closes_at`. Tidak memakai scheduler. `ArcadeAccessService::scheduleStatus()` didelegasikan ke service ini.
- **Tournament backend.** Migrasi forward-safe `2026_12_21_000001_add_access_schedule_to_tournament_events.php` (nullable UTC, guard `Schema::hasColumn`); `TournamentEvent` fillable + cast. `TournamentService`: validasi urutan saat create/update, gate join (tutup sebelum `opens_at`, tolak peserta baru sesudah `closes_at` namun peserta sah tetap rejoin/lanjut), gate `start` terhadap `starts_at`, action command `schedule` (hanya lobby babak 0, idempoten, histori `details.previous` terenkripsi), snapshot `schedule` + `can_edit_schedule`; `TournamentController` capability `schedule` + validasi input + metadata aman.
- **Tournament frontend.** `src/services/tournament-api.ts` tipe jadwal; `tournament-schedule.ts` (konversi WITA ↔ UTC, validasi, label status, pesan gate); `TournamentSchedulePanel.tsx` (badge, waktu WITA, form edit hanya host lobby); setup jadwal opsional di `TournamentPage.tsx`; panel lobby di `TournamentStage.tsx`; gate halaman masuk + **Periksa ulang** di `TournamentEntry.tsx`; CSS terkait.
- **Verifikasi (lokal, 21 Desember 2026).** Backend: `TournamentScheduleTest` **5 tes lulus**, `--filter=Tournament` **72 lulus**, `--filter="Arcade|Tournament|LiveRoom"` **337 lulus / 4.738 assertion**, `pint --dirty` bersih. Frontend: `npm test` **53 file / 342 tes lulus** (termasuk `src/test/tournament-schedule.test.ts` 4 tes), `typecheck`/`lint`/`test:e2e:typecheck`/`build` lulus; Playwright `e2e/tournament-schedule.spec.ts` **2 lulus**. Regresi terkait berurutan: 50 lulus, 14 dilewati, 4 gagal **pre-existing** di HEAD `97934d5` (`join-page` text `Masuk atau daftar` tidak ada di source; `tournament-live-controls` label durasi baca soal mismatch). Bukti: `docs/game-modes/evidence/2026-12-21/verification.md` + 2 screenshot.
- **Status/batas.** Slice Tournament selesai; F4 penuh belum (Misi/Asesmen belum terintegrasi ke `AccessScheduleService`, riwayat jadwal belum diekspos API/UI, belum uji hosting/produksi).

### 21 Desember 2026 — Cleanup tes Playwright pasca-F4
- **Kondisi awal.** Suite penuh 949 tes (1 worker): 869 lulus, 56 dilewati, 24 gagal pre-existing pada 13 spec usang. Perbaikan hanya di `e2e/` agar selaras dengan UI/transport aktual; source produksi dan backend tidak diubah.
- **Perbaikan cakupan.** Heading login `Pilih akun`/`Masuk ke UtiPlay` (timeout 15 detik melewati auto-retry), label `Waktu membaca sebelum hitung mundur (opsional, detik)`, link `Masuk langsung lewat UtiClass`, auto-retry command Language Lab, respons 503 persisten simpan Word Search Studio, gate akses offline `Status akses belum dapat diperiksa. Coba lagi.` + pengecualian `rooms/my-race`/`game-visibility`, `page.mouse.click` untuk mempertahankan scroll Studio, flag route persisten untuk outage sesi Studio, abort `/api/v1/auth/session` khusus tes offline Word Search, dan pembersihan storage + penantian cover snapshot Mystery Board sebelum klik preset.
- **Verifikasi.** 13 spec terdampak dijalankan ulang berurutan (1 worker): **219 tes — 212 lulus, 7 dilewati, 0 gagal**; `npm run lint`, `npm run test:e2e:typecheck` lulus. Screenshot sementara dipulihkan sebelum commit. Backend tetap `0e2bddb`; frontend cleanup di atas `c643a3a`.

### Berikutnya (setelah Gelombang 1)
1. Opsional "5 soal tersulit" di laporan paket (pengganti 1.5 yang ditunda).
2. Perluasan paritas live lanjutan bila diperlukan: Memory, Cari Kata, Tebak Audio (state/media per ronde).
3. Backlog kecil: perbaiki overflow header pada sesi login kedaluwarsa 568×320; evaluasi perluasan kulit Papan Warna ke Pilihan Ganda/Benar-Salah/Tebak Gambar/Audio/Cari Kata setelah guru mencoba 5 tipe pertama; verifikasi rilis Vercel/FTP (baru source yang di-push).
