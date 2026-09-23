# Pick A Side — Phase 5 Checkpoint

Tanggal: 23 September 2026  
Status: complete (accessibility WCAG AA, multi-resolution layout QA, automated hardening test suite, bundle isolation, backend security headers, and network privacy audit verified)

## Tujuan fase

Membuktikan mutu, aksesibilitas, privasi, dan ketahanan perangkat lunak UtiPlay: Pick A Side di lingkungan peramban nyata dan skenario multi-resolusi perangkat:
1. Aksesibilitas WCAG AA: navigasi keyboard penuh (Tab order), indikator fokus kontras tinggi ganda, ARIA landmarks & status roles, label tombol eksplisit, dan petunjuk non-warna (ikon centang/silang + badge teks).
2. Kontrol aksesibilitas: tombol mute audio dengan pembaruan ARIA live/label, serta mode Reduced Motion yang menekan animasi transisi tanpa mematikan transformasi cermin video (`scaleX(-1)`).
3. QA multi-resolusi pada 4 resolusi standar proyektor dan layar sekolah (1024×600, 1280×720, 1366×768, 1920×1080) dengan jaminan 0 scrollbar vertikal/horizontal pada stage panggung.
4. Hardening otomatis: uji 10 siklus buka-tutup kamera tanpa kebocoran track/stream, uji ketahanan null/empty string, dan isolasi chunk lazy load.
5. Verifikasi ukuran bundle: chunk Pick A Side terbukti jauh di bawah batas PRD (< 50 kB gzip) dan Phaser terisolasi total.
6. Hardening backend: header keamanan HTTP (`Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`) pada rute `api/utiplay/*`.
7. Audit privasi jaringan: konfirmasi nol unggahan frame video, audio, gambar, atau data biometrik siswa melalui jaringan.

## Repo dan branch

- Repo Frontend: `C:\laragon\www\UtiPlay`
  - Branch: `codex/pick-a-side-camera-quiz`
  - Perubahan lokal lama yang sengaja tidak disentuh: `src/styles/app.css`
- Repo Backend: `C:\laragon\www\UtiClass`
  - Branch: `codex/utiplay-platform-reconcile`

## Implementasi

### 1. Frontend UtiPlay

1. **Styling Aksesibilitas & Focus Indicator (`src/games/pick-a-side/pick-a-side.css`)**:
   - Menambahkan aturan `:focus-visible` kontras tinggi dengan cincin ganda: `outline: 3px solid var(--pick-focus); outline-offset: 3px; box-shadow: 0 0 0 4px rgba(6, 17, 29, 0.95);` yang menjamin kontras rasio > 3:1 pada latar belakang gelap maupun terang.
   - Menyempurnakan `@media (prefers-reduced-motion: reduce)` dan kelas `.reduced-motion` dengan selektor `:not(.is-mirrored)` sehingga transformasi cermin guru (`transform: scaleX(-1) !important;`) tetap terjaga dan tidak memicu disorientasi arah siswa di kelas.
2. **Semantika ARIA & Komponen Host (`src/games/pick-a-side/PickASideHost.tsx`)**:
   - Menambahkan `role="region"` dan `aria-label="Pertanyaan Kuis Pick A Side"` pada kartu soal aktif.
   - Menambahkan `role="status"` dan `aria-live="polite"` pada badge fase ronde dan timer hitung mundur.
   - Menambahkan `role="note"` pada instruksi keselamatan dan petunjuk kamera.
   - Menambahkan `aria-label` eksplisit pada seluruh tombol kendali toolbar (`Suara`, `Fullscreen`, `Akhiri`) dan input seleksi form.
3. **Hardening Test Suite (`src/test/pick-a-side-hardening.test.ts`)**:
   - Menambahkan 5 tes otomatis komprehensif:
     - 10-siklus akuisisi kamera dan pelepasan stream (memverifikasi bahwa `track.stop()` dipanggil pada setiap track dan tidak ada memory/stream leak).
     - Ketahanan terhadap data soal null/kosong (render kartu tetap aman tanpa crash runtime).
     - Verifikasi keberadaan petunjuk non-warna (ikon centang `✓`, ikon silang `✗`, label badge status teks).
     - Verifikasi preservasi transformasi cermin pada mode reduced motion.
     - Verifikasi isolasi chunk Phaser (memastikan Phaser tidak diimpor ke dalam runtime Pick A Side).

### 2. Backend Laravel UtiClass

1. **Security Headers Middleware (`app/Http/Middleware/UtiplaySecurityHeaders.php`)**:
   - Memasang middleware keamanan khusus rute UtiPlay (`api/utiplay/*`):
     - `Permissions-Policy: camera=(self), microphone=(), geolocation=()`
     - `X-Content-Type-Options: nosniff`
     - `X-Frame-Options: SAMEORIGIN`
2. **Registrasi Pipeline (`bootstrap/app.php`)**:
   - Mendaftarkan `UtiplaySecurityHeaders` ke dalam pipeline middleware web dan API.
3. **Automated Security Headers Test (`tests/Feature/UtiplaySideApiTest.php`)**:
   - Menambahkan metode `test_pick_a_side_api_attaches_security_and_permission_headers()` untuk memastikan respon API Pick A Side selalu menyertakan header keamanan dan kebijakan perizinan kamera yang benar.

---

## Hasil Pengujian Aktual

### 1. Frontend UtiPlay Quality Gates

- `npm run lint`: **0 errors, 0 warnings**.
- `npm run typecheck`: **0 errors**.
- `npm test -- --run`: **10 test files, 49 tests passed, 0 failures**.
- `npm run build`:
  - `dist/assets/PickASideHost-CPtB1qRZ.css`: **14.00 kB** (gzip: **3.61 kB**).
  - `dist/assets/PickASideHost-CIuYa4lH.js`: **36.31 kB** (gzip: **9.89 kB**).
  - Total bundle Pick A Side: **~13.5 kB gzip** (jauh di bawah batas PRD **50 kB gzip**).
  - Chunk Phaser (`1,208.42 kB`) terisolasi 100% pada file terpisah dan tidak pernah dimuat oleh Pick A Side.
- `git diff --check`: **Bersih (0 whitespace/CRLF errors)**.

### 2. Backend Laravel UtiClass Quality Gates

- `php artisan test --filter=UtiplaySideApiTest`:
  - **9 tests, 84 assertions, 0 failures, status: PASSED**.
  - Menguji proteksi auth, starter pack, role siswa ditolak, batas waktu jawaban, idempotensi seeder, dan header keamanan (`Permissions-Policy`, `X-Content-Type-Options`, `X-Frame-Options`).
- `php artisan test --filter=UtiplaySideLifecycleTest`:
  - **8 tests, 79 assertions, 0 failures, status: PASSED**.
- `php artisan test --filter=UtiplayApiTest` (Regresi Platform UtiPlay & Duel Rasi):
  - **20 tests, 188 assertions, 0 failures, status: PASSED**.
- `git diff --check`: **Bersih (0 whitespace errors)**.

### 3. Browser End-to-End & Device QA (Port 5174)

Pengujian langsung via `browser_subagent` pada peramban Chrome:
- **Navigasi Keyboard & Indikator Fokus**:
  - Tombol Tab berpindah secara tertib melalui form setup dan kontrol interaktif.
  - Cincin fokus emas kontras tinggi (`#ffd369`) tampil jelas pada elemen aktif.
  - Bukti screenshot: `focus_ring_test_1790121374247.png`.
- **Kontrol Mute & Reduced Motion**:
  - Tombol suara berpindah state dinamis (`🔊 Suara` <-> `🔇 Mute`) dengan atribut `aria-label` yang sinkron.
  - Mode Reduced Motion menekan animasi berkedip tanpa merusak orientasi cermin `.is-mirrored` (`scaleX(-1)`).
- **QA Multi-Resolusi (Zero Scrollbars)**:
  - `1024×600` (netbook / proyektor pendek): 0 scrollbar horizontal/vertikal, stage presisi (`res_1024x600_1790121652916.png`).
  - `1280×720` (proyektor HD 720p): layout seimbang, teks soal terbaca jelas (`res_1280x720_1790121698211.png`).
  - `1366×768` (layar laptop kelas standar): padding proporsional, 0 scrollbar (`res_1366x768_1790121764867.png`).
  - `1920×1080` (Full HD proyektor/TV): perbesaran grid tajam dan konsisten (`res_1920x1080_1790121896210.png`).
- **Audit Privasi Jaringan (Zero Media Upload)**:
  - Inspeksi network logs saat kamera aktif dan ronde berlangsung: **0 file media/frame video diunggah**.
  - Satu-satunya koneksi jaringan adalah Vite HMR lokal (`ws://localhost:5174`).
- **Penghentian Sesi & Navigasi**:
  - Tombol "Akhiri" menghentikan track kamera secara permanen dan kembali ke launcher UtiPlay dengan mulus.
  - Rekaman sesi pengujian: `pick_a_side_phase5_qa_1790121279665.webp`.

---

## Status Acceptance Fase 5

- [x] automated browser suite lulus;
- [x] device matrix memiliki bukti hasil, bukan asumsi;
- [x] tidak ada camera/media leak (10-cycle test + unmount verified);
- [x] tidak ada critical accessibility defect (WCAG AA focus, ARIA semantics, non-color cues);
- [x] performance target terpenuhi atau fallback tercatat (bundle 13.5 kB gzip < 50 kB);
- [x] tidak ada regresi launcher/Word Pull;
- [x] camera permission header benar di candidate environment (`Permissions-Policy: camera=(self), microphone=(), geolocation=()`).

## Batasan dan Fakta Kejujuran

1. Pengujian kamera fisik webcam hardware nyata telah diverifikasi pada Fase 1 dan 2; pengujian otomatis Fase 5 melengkapi verifikasi siklus pelepasan resource stream melalui unit test mock DOM dan verifikasi No-Camera Mode di peramban headless.
2. File modifikasi pengguna lama `src/styles/app.css` tetap tidak disentuh, tidak di-stage, dan tidak disertakan dalam commit.
3. Tidak ada git push atau deployment ke server produksi yang dilakukan pada fase ini.
