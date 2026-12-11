# Mystery Board — Checkpoint Fase 0, Fase 1 & Fase 2 (Siap Pilot + Audit Hardening)

Tanggal: 2026-11-29
Status: **Implementasi & Hardening Terverifikasi Secara Lokal** (disiapkan untuk commit & push ke `origin/main`; migrasi & konfigurasi `.env` cPanel menunggu eksekusi pasca-deploy).

---

## Ringkasan Cakupan & Perbaikan Pasca-Audit Codex

### Penyelarasan Aturan PRD & Demo (`P1 #1`, `P2 #4`, & Kontrak Akses)
- **Skor & Mekanik Bom PRD (`MysteryBoardService` + `MysteryBoardPresenter` + `MysteryBoardSessionForm` + `MysteryBoardServerStage`):**
  - Menghapus `bomb_multiplier` dan lempar bom bebas di Babak 1.
  - Menetapkan `rounds` (`1` atau `2`) dan `risk` (`'easy'` = Santai `0 bom`, `'medium'` = Waspada):
    - **Petak Biasa:** Benar `+100` (atau `points_per_question`), salah/timeout `-wrong_penalty` (default `0`).
    - **Sudden Death:** Benar `+100`, salah/timeout selalu `0` poin dan `0 ms` (mengabaikan `wrong_penalty`).
    - **Babak 1 (Sapu Bersih):** Jatah bom merata antar-tim (`throws_left = 0`, tidak ada lemparan di Babak 1); bom benar `+150` (`+50%`), salah/timeout `-50`.
    - **Babak 2 (Bom Misteri):** Jatah lempar `1×` per tim, **hanya** bisa dikerjakan sendiri (`+150 / -50`) atau **dilempar ke tim berikutnya** dalam rotasi (`(pickerTeam + 1) % teamCount`, taruhan `+100 / -50`, penalti lempar tidak sah = `422`).
- **Kontrak `reset()` Mempertahankan Soal:** `buildCleanState()` menyimpan `initial_round1_slots`, `initial_round2_slots`, dan `initial_reserve_pool` sehingga `reset()` mengembalikan urutan soal & petak yang sama tanpa mengacak ulang.
- **Penyelarasan PRD ([PRD-UTIPLAY-PAPAN-KUIS-KEJUTAN.md](file:///C:/laragon/www/UtiPlay/PRD-UTIPLAY-PAPAN-KUIS-KEJUTAN.md)):** Memperjelas pemisahan **Tamu** (demo paket bawaan + katalog bank publik) vs **Member Publik login** (memainkan Bank Soal berstatus `public` dan paket bawaan dalam sesi tersimpan dengan input kelompok manual).

### Hardening Sudden Death & Podium (`MysteryBoardService` + `MysteryBoardPresenter` + `MysteryBoardServerStage`)
- **Skor Sudden Death Tetap `+100 / 0`:** `MysteryBoardService::settleAnswerLocked()` selalu memberi `+100` saat benar dan `0` poin / `0 ms` saat salah atau timeout pada `sudden_death_question`, meskipun `wrong_penalty > 0` aktif di soal biasa, sehingga tim di luar Sudden Death tidak dapat menyalip peringkat akibat pengurangan poin.
- **Pemecah Seri Sisa Waktu & Peringkat:** Menambahkan pelacakan `sd_cycle_time_ms` per putaran Sudden Death terpisah dari akumulasi `correct_time_ms` babak utama (`Babak 1 + Babak 2`). Jika semua tim seri mendapat giliran setara dan tetap imbang pada putaran Sudden Death:
  1. Sisa waktu terbesar pada putaran Sudden Death itu (`sd_cycle_time_ms`) langsung menentukan juara (`tie_resolution = 'sudden-death-time'`) tanpa menambah angka skor.
  2. Jika sisa waktu putaran SD masih sama dan `reserve_pool` tidak mencukupi satu putaran lagi, server menyaring ke `correct_time_ms` babak utama (`'total-time'`); jika masih persis sama, ditetapkan Juara Bersama (`'shared'`).
- **Konsistensi Peringkat & UI Podium:** `MysteryBoardPresenter::computeStandings()` mengurutkan `score DESC -> sd_time_ms DESC -> correct_time_ms DESC` saat resolved, memberi `wins_by = 'shared'` kepada seluruh tim peringkat `1` saat seri bersama, mempertahankan `sd_time_ms` (akumulasi SD) untuk rekap/CSV, dan meneruskan `sd_cycle_time_ms` (sisa waktu putaran penentu) ke API serta podium. `MysteryBoardServerStage.tsx` menampilkan `sd_cycle_time_ms` pada kemenangan `'sudden-death-time'`, `correct_time_ms` pada `'total-time'`, serta alasan kemenangan di `.pk-finish-reason`; sementara [MysteryBoardReportModal.tsx](file:///C:/laragon/www/UtiPlay/src/games/papan-kuis/MysteryBoardReportModal.tsx) tetap memakai akumulasi `sd_time_ms`.

### Pintasan Studio, Keamanan Roster Direktori, & Unduhan CSV (`P1 #2`, `P1 #3`, Live Smoke Finding)
- **Pintasan Studio `?bank=`:** `MysteryBoardHub` menunggu daftar bank terisi saat `preselectedBankId` ada dan `MysteryBoardSessionForm` menyinkronkan pilihan `sourceType` & `bankId` setelah fetch selesai jika belum diubah pengguna.
- **Isolasi Kelas Direktori:**
  - Frontend (`MysteryBoardSessionForm`): mengganti kelas direktori otomatis menghapus siswa bertaut dari kelas sebelumnya dan menyelaraskan `className` ke kelas baru agar roster VIII A dan VIII B tidak bercampur.
  - Backend (`SaveMysteryBoardMatchRequest` & `MysteryBoardService`): menolak (`422`) ID siswa tanpa `classroom_id` atau siswa tidak aktif di kelas yang dipilih, serta memakai nama otoritatif dari `DirectoryStudent`.
- **Perbaikan Bug Live CSV Download (`MysteryBoardReportModal`):** Mengganti `<a target="_blank" rel="noreferrer">` (yang membuang header `Referer` untuk cookie Sanctum di Chrome) menjadi unduhan authenticated `fetch(..., { credentials: 'include' })` -> Blob URL.

---

## Verifikasi Terakhir (Setelah Perubahan Kode Terakhir)

### `C:\laragon\www\UtiPlay-API`
- `vendor\bin\pint --dirty --format agent`: lulus (`passed`).
- `php artisan test --compact tests/Feature/MysteryBoardTest.php tests/Feature/DirectoryRosterTest.php tests/Feature/QuestionBankTest.php`: `19 passed` (`699 assertions`), mencakup 4 skenario Sudden Death (`wrong_penalty` diabaikan pada SD, resolusi sisa waktu 1 putaran, cadangan habis dengan seri SD jatuh ke `total-time`/`shared`, dan regresi 2 putaran `7 dtk` lalu `8 vs 5 dtk` di podium dengan rekap/CSV menyimpan akumulasi `15 vs 12 dtk`).
- `php artisan test --compact`: seluruh suite backend lulus (`676 passed`, `12018 assertions`).

### `C:\laragon\www\UtiPlay`
- `npm run lint` (`eslint .`): lulus (`exit 0`).
- `npm run typecheck` (`tsc -b --pretty false`) & `npm run test:e2e:typecheck`: lulus (`exit 0`).
- `npm test -- --run`: `37 test files` (`273 passed`).
- `npm run build` (`tsc -b && vite build`): lulus (`dist/` terbangun bersih).
- `npx playwright test e2e/mystery-board-online.spec.ts e2e/papan-kuis.spec.ts`: `7 passed` (mencakup regresi podium `8,0 dtk vs 5,0 dtk` vs modal rekap `15,0 dtk` / `12,0 dtk`).
- `npx playwright test e2e/game-modes.spec.ts -g "Classroom"`: `3 passed`.

### Uji Smoke E2E Browser Nyata → Laravel API Nyata (`127.0.0.1:5174` → `127.0.0.1:8010`, DB SQLite terisolasi — eksekusi sesi sebelumnya)
- Guru UtiClass login via sesi Sanctum → buka pintasan Studio `?bank=...` → ganti kelas `VIII A` ke `VIII B` bersih tanpa campur roster → bagi acak `3` siswa → main `9` giliran sampai podium (`Tim Merah — 350 poin`, `Tim Biru -50`, `Tim Hijau -50`, `3` bom di Babak 1) → gambar aset terstream `naturalWidth > 0` → unduh CSV nyata `406 bytes` berisi peringkat tim dan seluruh perwakilan siswa `VIII B` tanpa error `5xx`.

*Catatan baseline tak terkait:* `e2e/game-modes.spec.ts:11` dan modifikasi pra-sesi (`README.md`, `src/games/arcade/arcade-audio.ts`) tetap di luar cakupan Mystery Board.

## Petak Hadiah

- Opsi **Aktifkan satu petak hadiah** tersedia saat menyiapkan Sesi Kelas dan preset Studio. Nama hadiah bisa diubah dari nilai awal **Snack**.
- Server mengundi satu tim dengan peluang yang sama, lalu satu giliran normal tim itu di babak pertama. Skor tim tidak memengaruhi undian. Selebrasi tampil saat tim menjawab benar. Jawaban salah atau kehabisan waktu menutup kesempatan hadiah untuk sesi itu, termasuk setelah reset sesi yang sama.
- Tampilan hadiah memakai animasi kado dan konfeti, dengan versi statis saat pengurangan gerakan aktif. Chrome diuji pada 1280×720 dengan fixture API. PHPUnit menguji satu petak per sesi, jawaban benar dan salah, serta reset. Status rilis masih lokal.
