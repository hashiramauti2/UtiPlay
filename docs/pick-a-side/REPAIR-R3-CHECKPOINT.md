# Pick A Side — Repair R3 Checkpoint

Tanggal: 30 September 2026
Status: **in progress** — fondasi repo-native Playwright dan slice browser lokal pertama selesai; full online E2E, device matrix, accessibility QA, dan release candidate belum selesai.

## Tujuan slice ini

- Menambahkan runner browser E2E yang dapat dijalankan langsung dari repo.
- Membuktikan alur lokal Pick A Side memakai browser nyata, bukan hanya reducer/unit test.
- Menutup evidence awal untuk fake camera, No-Camera Mode, permission denial, cleanup track, serta smoke launcher tanpa mengklaim production/device acceptance.

## Repo dan Git

- Repo: `C:\laragon\www\UtiPlay`
- Branch: `main`
- Commit awal: `94962922a79989d0be3e59ebf6448bacf8a3b7b7`
- `origin/main`: `94962922a79989d0be3e59ebf6448bacf8a3b7b7`
- Commit akhir: belum dibuat.
- Perubahan dokumentasi handoff/PRD yang sudah ada sebelum slice ini dipertahankan dan tidak di-stage/commit.

## Implementasi

- `@playwright/test` 1.63.0 ditambahkan sebagai dev dependency.
- Script `npm run test:e2e` dan `npm run test:e2e:headed` ditambahkan.
- `playwright.config.ts` menjalankan Chrome sistem pada `1280x720`, locale Indonesia, timezone Asia/Makassar, fake video device, satu worker, dan Vite `127.0.0.1:5174` melalui `webServer`.
- `e2e/pick-a-side.spec.ts` menambahkan empat skenario:
  1. launcher menampilkan Pick A Side dan Duel Rasi tanpa canvas Phaser eager;
  2. No-Camera Mode mencapai ronde pemanasan tanpa memanggil `getUserMedia`;
  3. fake camera meminta video dengan `audio: false`, tidak mengirim media, lalu video track menjadi `ended` saat sesi diakhiri;
  4. `NotAllowedError` menampilkan pesan dan fallback `Lanjut Tanpa Kamera`.
- Output Playwright (`playwright-report/`, `test-results/`) diabaikan Git.
- Vitest dibatasi ke `src/test` supaya file Playwright tidak dieksekusi oleh runner unit.

## Pengujian awal (slice empat tes)

- `npm run test:e2e` → **4 test lulus** pada Google Chrome sistem, viewport `1280x720`, fake camera Chromium.
- `npm run lint` → lulus.
- `npm run typecheck` → lulus.
- `npm test -- --run` → **17 file / 93 test lulus**.
- `npm run build` → lulus; Pick A Side tetap chunk terpisah dan Phaser tetap lazy chunk.
- `git diff --check` → lulus.
- `npm audit --omit=dev --audit-level=moderate` → **0 vulnerability production dependency**.
- Full `npm audit` masih melaporkan 3 vulnerability dev dependency (Vitest mocker dan brace-expansion); tidak diperbaiki otomatis karena salah satu jalur memerlukan upgrade Vitest breaking.

## Batas bukti

- Empat skenario awal memakai mode latihan lokal dan API `401` yang dimock hanya untuk membuka fallback latihan secara deterministik. Slice recovery tambahan di bawah memakai snapshot/session/command API fixture, bukan backend live.
- Ini bukan auth bootstrap online, lifecycle server UtiPlay, production smoke, kamera fisik, USB camera, Edge, atau proyektor.
- Fake device membuktikan kontrak browser/cleanup, bukan kualitas gambar atau permission perangkat nyata.
- Assertion nol media upload hanya mencakup request non-GET pada alur lokal ini; network privacy production tetap terbuka.
- Pada awal slice, koneksi browser interaktif gagal. Integrasi browser alternatif kemudian berhasil tersambung ke in-app browser Codex. Smoke production parsial dan bug refresh Word Pull dicatat terpisah di `../platform/PRODUCTION-SMOKE-2026-09-30.md`; full acceptance tetap terbuka.

## Checklist R3 yang masih terbuka

- fake-camera matrix unavailable/switch/mirror dan 10 siklus cleanup;
- online E2E auth/create/lifecycle/report/refresh/reconnect/409;
- request-log privacy untuk flow online;
- Chrome/Edge dengan internal dan USB camera;
- viewport 1024x600, 1366x768, 1920x1080 dan proyektor;
- keyboard/focus/ARIA/contrast/reduced-motion/mute;
- full UtiClass suite dan Pint repair candidate;
- release candidate SHA, deployment, production smoke, rollback, dan pilot kelas.

## Langkah berikutnya

Perluas harness dari API fixture ke backend UtiPlay test environment untuk auth/create dan lifecycle penuh. Smoke Word Pull production tetap prioritas pertama dan membutuhkan akun kedua untuk slot Solar.

## Tambahan regresi Word Pull setelah browser tersambung

- `e2e/word-pull-recovery.spec.ts`: tujuh tes pemulihan/keanggotaan, mencakup viewer `host` dan `controller`.
- QR generik tanpa `team` memulihkan tombol Ready pada lobby setelah reload.
- Reload saat playing memulihkan input; parameter tim yang basi tidak menimpa assignment server dan tidak memicu join ulang.
- Snapshot fixture sengaja ditunda setelah session bootstrap untuk menguji urutan request.
- Akun tanpa assignment tetap wajib memilih tim; role Host tidak otomatis memberi slot controller.
- Disconnect terkontrol mempertahankan tim/form, mengunci input, lalu memulihkan input saat online. Tes awal menemukan form menghilang saat reconnect; perbaikan memisahkan fase playing dari kesiapan koneksi dan tetap menonaktifkan input sampai tersambung.
- Full E2E terbaru → **11 test lulus** (4 Pick A Side + 7 Word Pull); lint, typecheck, **17 file / 93 unit test**, build, dan diff check lulus pada candidate terbaru.
- Ini bukti render frontend lokal dengan API mock, bukan kemenangan Word Pull production atau backend E2E live.

## Kelanjutan R3: recovery Pick A Side dan report outage

`e2e/pick-a-side-online-recovery.spec.ts` menambah tujuh tes browser dengan session guru dan API fixture lokal:

1. Restore/reload locked mempertahankan UUID, No-Camera, fase, dan pertanyaan server; penjelasan belum ditampilkan.
2. Refresh paused tidak mengirim resume otomatis; aksi Lanjut membawa command ID dan expected sequence server.
3. Respons Reveal 409 memicu fetch snapshot terbaru, mengikuti ronde server, tidak membuka jawaban secara optimistis, dan memakai command ID baru untuk intent berikutnya.
4. Network failure mengunci kontrol; setelah polling pulih, retry membawa command ID dan sequence yang sama.
5. Snapshot polling dengan sequence lebih lama tidak mengembalikan UI dari revealed ke locked.
6. Restore/reload finished mengambil report; rematch mengganti UUID, kembali ke kalibrasi, dan tidak menampilkan report match lama.
7. Report 503 setelah restore tidak menghapus UUID; error terlihat, tidak ada klaim report tersimpan, lalu refresh berhasil memuat report ketika fixture sehat kembali.

### Defect yang benar-benar ditemukan dan diperbaiki

Tes ketujuh awalnya gagal: error report masuk ke handler kegagalan restore match, menghapus query `match`, dan tidak muncul di layar finished. `PickASideHost.tsx` kini memisahkan error pemuatan report dari error snapshot match. Snapshot/UUID tetap dipertahankan; error report ditampilkan melalui `onlineError` tanpa klaim sukses palsu. Perbaikan **lokal, belum dideploy**.

### Gate terbaru pada candidate lokal

- `npm run test:e2e` → **18 test lulus** (4 Pick A Side latihan + 7 Pick A Side API fixture recovery + 7 Word Pull recovery).
- `npm run test:e2e:typecheck` → lulus; `tsconfig.e2e.json` mencakup seluruh spec dan konfigurasi Playwright, terpisah dari typecheck aplikasi.
- `npm run lint`, `npm run typecheck`, `npm test` → lulus, **17 file / 93 unit test**.
- `npm run build`, `git diff --check` → lulus.
- Backend UtiPlay API dan UtiClass tidak diubah; tidak ada commit, push, atau deploy.

### Yang tidak ditutup oleh fixture

Session fixture bukan login UtiClass/PKCE nyata. Respons command fixture bukan bukti transaksi/idempotency backend live. Tidak ada coverage baru kamera fisik, keseluruhan device/viewport matrix, media-network privacy production, ataupun pilot kelas. Full online backend E2E dan seluruh state production recovery tetap terbuka.

## Perbaikan pembatalan kamera — 22 Oktober 2026

Baseline frontend `6136246`, API `9f98cd8`, keduanya pada `main` dan bersih sebelum perubahan. Slice ini memperbaiki lifecycle kamera pada R3; tidak menutup acceptance R3/R4 lainnya.

- `use-camera-stream.ts` membatalkan hasil request lama melalui nomor permintaan. Stream yang tiba setelah stop, pagehide, unmount, atau pergantian perangkat langsung dihentikan. Error dan enumerasi perangkat yang sudah basi tidak menimpa sesi baru.
- Kedua jalur Tanpa Kamera pada `PickASideHost.tsx` memanggil stop, termasuk fallback toolbar ketika pergantian kamera masih berlangsung.
- `e2e/pick-a-side.spec.ts` menambah request video sintetis tertunda untuk menguji pembatalan pada izin awal, pagehide, fallback toolbar, serta pergantian perangkat dengan respons sukses/gagal yang datang tidak berurutan. Tes fake camera dan cleanup saat finis yang sudah ada tetap dipertahankan.
- Regresi `e2e/pick-a-side-online-recovery.spec.ts` diperiksa bersama katalog, delapan tipe Arcade, dan hasil: **37 tes browser lulus**. Unit frontend **178 tes lulus**; lint, typecheck aplikasi/E2E, build, dan diff check lulus. Warning ukuran chunk Phaser tetap ada.
- `npm run test:e2e -- e2e/arcade-studio-save.spec.ts e2e/pick-a-side.spec.ts e2e/arcade.spec.ts`: **27 tes lulus**, mencakup kelima skenario kamera tertunda di atas, fake camera, denial, No-Camera, serta regresi editor/latihan. Kedua perintah regresi browser menghasilkan **64 tes lulus**, tanpa skip.

Seluruh bukti kamera berasal dari Chrome lokal dengan stream sintetis/fake device. Izin dan hardware kamera nyata, produksi, serta pilot kelas belum diuji. API hanya berubah pada izin leaderboard arsip Arcade; tidak ada migrasi, perubahan UtiClass, commit, push, atau deployment dalam slice ini.
