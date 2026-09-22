# Pick A Side — Phase 2 Checkpoint

Tanggal: 22 September 2026  
Status: complete (source, automated gates, and trusted browser QA verified)

## Tujuan fase

Membuat pengalaman satu perangkat Host layak diuji di ruang kelas secara lokal dengan dukungan penuh kamera, kalibrasi, keselamatan, fallback, mode layar penuh (fullscreen), preferensi audio, reduced motion, navigasi keyboard, dan layout 4 target resolusi (termasuk 1024×600).

## Repo dan branch

- Repo Frontend: `C:\laragon\www\UtiPlay`.
- Branch: `codex/pick-a-side-camera-quiz`.
- Base: `050163f`.
- Perubahan lokal lama yang sengaja tidak disentuh: `src/styles/app.css`.
- Repo Backend: `C:\laragon\www\UtiClass` (branch `codex/utiplay-platform-reconcile`, bersih).

## Implementasi

1. **Pengelolaan Perangkat & Pergantian Kamera (`use-camera-stream.ts`)**:
   - `switchDevice`: menghentikan track kamera aktif sebelum mengalokasikan stream perangkat baru untuk mencegah `NotReadableError` pada perangkat Windows.
   - Deteksi dinamis: memantau event `devicechange` pada `navigator.mediaDevices` agar daftar kamera terbarukan saat webcam USB dicolokkan atau dicabut.
   - Pelacakan `activeDeviceId` dan penanganan event `ended` pada track video jika kamera terputus tiba-tiba dengan panduan aksi fallback.
   - Penanganan error lengkap: `NotAllowedError` (denied), `NotFoundError` (unavailable), `NotReadableError` (hardware in-use), `OverconstrainedError` (resolution unsupported), serta fallback umum dalam bahasa Indonesia yang manusiawi.
2. **Preferensi Audio & Reduced Motion (`src/games/shared/`)**:
   - `use-audio-preference.ts`: preferensi suara guru (aktif / senyap) disimpan di `localStorage` (`utiplay.sound-muted`). Menggunakan Web Audio API sintetis lokal tanpa dependensi file audio eksternal.
   - `use-reduced-motion.ts`: mendeteksi preferensi sistem `(prefers-reduced-motion: reduce)` dan menerapkan kelas `.reduced-motion` untuk meniadakan animasi dan transisi.
3. **State Machine & Fase Resetting (`state-machine.ts`, `types.ts`)**:
   - Menambahkan fase `'resetting'` ("Kembali ke tengah") berdurasi 2 detik setelah fase Reveal ronde nyata sebelum memulai Countdown soal berikutnya.
   - Aksi `SKIP_RESET` untuk memperbolehkan guru melompati jeda resetting secara langsung jika siswa sudah berada di posisi tengah.
4. **Panggung, Pembingkaian, & Aksesibilitas (`PickASideHost.tsx`, `pick-a-side.css`)**:
   - Toolbar topbar lengkap: tombol Mute suara (`S`), tombol Mirror kamera (`M`), tombol Fullscreen (`F`), dan dropdown pemilih kamera saat terdeteksi lebih dari satu perangkat.
   - Fullscreen API dengan penanganan graceful fallback jika ditolak atau tidak didukung, plus integrasi Screen Wake Lock API selama sesi aktif.
   - Pemandu pembingkaian (framing guide tick markers pada sudut panggung) dan zona tengah tebal (12% lebar stage) dengan label `— TENGAH —` serta status `— BELUM MEMILIH`.
   - Triple indicator pada fase Reveal: warna (hijau/merah), ikon simbolik (`✓` / `×`), dan teks (`BENAR` / `BELUM TEPAT`).
   - Navigasi keyboard: `Space` / `Enter` untuk aksi utama, `M` untuk mirror, `F` untuk fullscreen, `S` untuk mute suara. Outline fokus terlihat jelas (`:focus-visible`).
   - Responsive CSS: dioptimalkan untuk 4 resolusi (`1920×1080`, `1366×768`, `1280×720`, dan `1024×600`). Panggung muat tanpa scrollbar vertikal maupun horizontal.

## Pengujian aktual

- `npm run lint`: **0 warning, 0 error** (`eslint .`).
- `npm run typecheck`: **0 error** (`tsc -b --pretty false`).
- `npm test -- --run`: **7 test files, 35 tests lulus**.
  - `src/test/pick-a-side-state.test.ts`: lulus (menguji setup, calibration, practice, real round, resetting phase, skip reset, dan finish).
  - `src/test/pick-a-side-fase2.test.ts`: lulus (menguji pemetaan error kamera dan fallback message).
  - `src/test/pick-a-side-camera.test.ts`: lulus (menguji penghentian semua media track).
  - Seluruh test regresi UtiPlay eksisting (mock match, reconnect policy, registry, api) tetap lulus 100%.
- `npm run build`: **Lulus dalam 6.76 detik**.
  - Chunk Pick A Side: JS `20.99 kB` (gzip `6.13 kB`), CSS `11.52 kB` (gzip `3.15 kB`), jauh di bawah anggaran batas 200 kB gzip.
  - Chunk Phaser (`1,208.42 kB`) tetap terisolasi dan tidak dimuat oleh Pick A Side.
- **Browser QA & Device Acceptance (22 September 2026)**:
  - Diuji melalui `browser_subagent` pada 4 resolusi:
    - `1024×600`: Setup, Kalibrasi, dan Kontrol Guru muat nyaman tanpa scrollbar panggung.
    - `1280×720`: Stage panggung, countdown, lock, dan reveal terverifikasi dengan webcam fisik lokal.
    - `1366×768`: Fase `resetting` ("KEMBALI KE TENGAH") terverifikasi muncul di antara soal 1 dan soal 2.
    - `1920×1080`: Skala teks dan kontras tombol tetap tajam dan terbaca.
  - Tombol kontrol topbar (Suara, Mirror, Fullscreen) dan pintasan keyboard (`Space`, `M`, `S`, `F`) berfungsi sesuai spesifikasi.
  - Camera cleanup terbukti: tombol Akhiri mematikan stream, me-release wake lock, dan menampilkan layar Selesai dengan konfirmasi privasi.
  - Network audit: **0 upload request**. Tidak ada transmisi video, audio, gambar, atau data biometrik.
  - Rekaman sesi dan bukti tangkapan layar tersimpan pada brain session:
    - Rekaman WebP: `pick_a_side_phase2_qa_1790086201580.webp`
    - Tangkapan layar: `setup_screen_1024x600_*.png`, `calibration_1024x600_*.png`, `reveal_stage_1280x720_*.png`, `resetting_phase_1366x768_*.png`.

## Checklist acceptance fase

- [x] internal/USB camera dapat dipilih dan diganti;
- [x] track lama selalu berhenti saat switch/finish/unmount;
- [x] semua error camera memiliki jalan keluar;
- [x] overlay tidak hanya mengandalkan warna;
- [x] tidak ada horizontal/vertical scroll pada target stage fullscreen;
- [x] kontrol guru tetap dapat diakses pada 1024×600;
- [x] network audit membuktikan tidak ada media upload;
- [x] kamera tidak aktif setelah meninggalkan game.

## Batas klaim

- Pengalaman satu perangkat Host lokal telah selesai dan diverifikasi penuh pada browser nyata.
- Belum ada integrasi ke backend/API UtiClass (merupakan lingkup **Fase 3**).
- File `src/styles/app.css` tetap tidak disentuh.
- Belum ada push ke repository remote atau deployment ke produksi.

## Langkah pertama fase berikutnya

Lanjutkan ke **Fase 3 — Konten, Data, Autentikasi, dan API UtiClass**:
1. Buat branch fitur atau siapkan migrasi database Laravel UtiClass untuk tabel `utiplay_side_matches`, `utiplay_side_rounds`, `utiplay_side_packs`, `utiplay_side_questions`.
2. Implementasikan rate limiter `/api/utiplay/pick-a-side/` dan policy otorisasi guru/tenant.
3. Seeding konten starter pack `english-ix-quick-review` (10 A / 10 B) dan proteksi agar kunci jawaban tidak bocor sebelum Reveal.
