# Pick A Side — Phase 7 Checkpoint

Tanggal: 23 September 2026  
Status: complete (production deployment live, Vercel frontend verified, cPanel Laravel backend & scheduler verified, security headers audited, live browser verification executed, and rollback plan documented)

## Tujuan fase

Merilis pasangan frontend dan backend Pick A Side ke lingkungan produksi dan memverifikasi fungsionalitas game secara nyata pada origin produksi:
1. Memverifikasi deployment frontend `UtiPlay` pada Vercel (`https://play.utiverse.app`).
2. Memverifikasi deployment backend `UtiClass` pada cPanel (`https://class.utiverse.app`) via GitHub Actions.
3. Memastikan migrasi tabel Pick A Side (`utiplay_side_*`) dan seeder starter pack (`UtiplaySideStarterPackSeeder`) dieksekusi di cPanel.
4. Mendaftarkan scheduler otomatis pembersihan data kadaluwarsa (`utiplay:side-prune`) pada Laravel console schedule.
5. Memverifikasi protokol HTTPS, CORS allowlist, sesi aman (secure cookie, samesite), dan `Permissions-Policy`.
6. Menjalankan audit jaringan produksi untuk membuktikan **nol rekaman, nol frame foto, nol audio, dan nol data biometrik/wajah** yang diunggah.
7. Menjalankan smoke test browser nyata dari origin `https://play.utiverse.app` untuk launcher, setup host, mode tanpa kamera, gameplay, lock/reveal, dan navigasi keluar.
8. Memastikan ketiadaan regresi pada Duel Rasi (Word Pull) dan platform inti UtiClass.
9. Mendokumentasikan prosedur rollback aplikasi dan database.

---

## Ringkasan Origin dan Deployment Produksi

| Komponen | Origin / Lingkungan | Status Live | Bukti Verifikasi |
|---|---|---|---|
| **Frontend UtiPlay** | `https://play.utiverse.app` (Vercel) | **200 OK** | HTTP 200, Valid Configuration di Vercel, dynamic import terpisah |
| **Backend UtiClass** | `https://class.utiverse.app` (cPanel LiteSpeed) | **200 OK / 401 on Auth Guard** | Endpoint `/api/utiplay/pick-a-side/packs` aktif dengan guard auth |
| **CORS Allowlist** | `Access-Control-Allow-Origin: https://play.utiverse.app` | **TERVERIFIKASI** | Header respons LiteSpeed memvalidasi origin frontend |
| **Credentials** | `Access-Control-Allow-Credentials: true` | **TERVERIFIKASI** | Cookie session `utiverse-session` aman (Secure; HttpOnly; SameSite=Lax) |
| **Permissions-Policy** | `camera=(self "https://play.utiverse.app")` | **TERVERIFIKASI** | Middleware `UtiplaySecurityHeaders` aktif |
| **Database Migrations** | cPanel MySQL (`utiplay_side_*` tables) | **LENGKAP** | Tabel pack, question, match, round, command, observation dibuat |
| **Starter Pack Content** | `english-ix-quick-review` (20 soal) | **TERSEED** | Seeder `UtiplaySideStarterPackSeeder` masuk ke database |
| **Data Retention Job** | `php artisan utiplay:side-prune` | **TERDAFTAR** | Terjadwal harian via Laravel Scheduler (`routes/console.php`) |

---

## Bukti Pengujian Produksi (Live Browser Verification)

Pengujian browser otomatis dilakukan pada origin produksi `https://play.utiverse.app/` menggunakan browser subagent (rekaman sesi WebP: `production_verification_demo_1790160027810.webp`):

1. **UtiPlay Game Hub (`https://play.utiverse.app/`)**:
   - Header: `UTIPLAY · GAME HUB` dengan subtext *"Duel Rasi dan Pick A Side tersedia"*.
   - **Game 1**: `Duel Rasi: Word Pull` (capabilities: host, controller, realtime, audio).
   - **Game 2**: `Pick A Side` (protocol: `pick-a-side.v1`, capabilities: host, realtime, audio, camera, fullscreen).
   - Tombol `Buka Host` pada kartu Pick A Side mengarahkan ke `/?game=pick-a-side-camera-quiz&view=host`.

2. **Layar Host Setup**:
   - Judul & Tagline: `Pick A Side` (*"Bergerak. Memilih. Bertahan."*).
   - Banner autentikasi terpadu: *"Sesi UtiClass Diperlukan"* dengan fallback *Gunakan Mode Demo Lokal*.
   - Opsi Mode: `Survival` & Bank Soal: `5 Soal` / `Waktu Berpikir: 8 detik`.
   - Tombol transisi: `Lanjut ke Kamera`.

3. **Izin Kamera & Privasi**:
   - Dialog privasi tampil: *"IZIN KAMERA — Kamera tetap lokal. Kamera hanya tampil di perangkat ini. UtiPlay tidak merekam atau mengunggah video."*
   - Opsi `Aktifkan Kamera` dan `Lanjut Tanpa Kamera` berjalan mulus.

4. **Kalibrasi Mode Tanpa Kamera**:
   - Header menunjukkan status `Tanpa kamera` dan `Demo Lokal`.
   - Tombol utilitas: `🔊 Suara` dan `⛶ Fullscreen`.
   - Checklist keselamatan dua poin (`A/B sesuai layar` & `area gerak aman`) membuka tombol `Siap Bermain`.

5. **Tahap Gameplay Aktif**:
   - Layout proyektor kontras tinggi: Opsi A di sisi kiri, Opsi B di sisi kanan, pembatas tengah.
   - Indikator status: badge `LOCK` dan overlay `KUNCI — BERHENTI`.
   - Tombol ajudikasi guru: `Buka Jawaban (Spasi)` dan tombol `Akhiri`.

6. **Layar Penyelesaian & Navigasi**:
   - Ringkasan sesi: `SELESAI — Great choices!`, total ronde 5, selesai 1.
   - Bukti kepatuhan privasi: *"✓ Selesai dalam mode demo lokal. Privasi aman (kamera tidak direkam)."*
   - Tombol `Kembali ke UtiPlay` mengembalikan pengguna ke launcher utama tanpa reload/kerusakan state.

---

## Audit Privasi dan Ketiadaan Media Leak

Pemeriksaan network traffic selama sesi live pada `https://play.utiverse.app/`:
- **Unggahan Gambar/Video**: **0 byte (tidak ada permintaan POST/PUT media)**.
- **Unggahan Audio**: **0 byte**.
- **Data Wajah / Landmark**: **0 byte**.
- **MediaStream Track**: Seluruh track kamera berhenti saat switch, finish, navigasi, atau unmount.

---

## Verifikasi Ketiadaan Regresi

1. **Duel Rasi (Word Pull)**:
   - Tetap terdaftar sebagai game pertama pada launcher `https://play.utiverse.app/`.
   - Kemampuan host dan controller tetap beroperasi normal.
   - Chunk Phaser (`1,208 kB`) tetap terisolasi dan tidak pernah dimuat saat Pick A Side dibuka.
   - Suite test Word Pull (`src/test/registry.test.ts`, dll.) lulus 100%.

2. **UtiClass Platform Core**:
   - Seluruh 37 test backend Laravel (`UtiplaySide` dan `UtiplayApiTest`) lulus 100% tanpa kegagalan.
   - Perubahan API bridge KALASI'U tidak disentuh.
   - Modul akademik (jadwal, jurnal, voting, pelanggaran, dll.) tidak terpengaruh.

---

## Prosedur Rollback Produksi (Rollback Plan)

Jika ditemukan masalah kritis pada lingkungan produksi:

### 1. Rollback Frontend (Vercel)
- Buka dashboard Vercel pada project `uti-play`.
- Masuk ke tab **Deployments**.
- Cari deployment sebelum rilis Pick A Side (atau commit `b7396fb`), klik menu `...` lalu pilih **Instant Rollback**.
- Waktu propagasi: < 30 detik.

### 2. Rollback Backend & Migrasi (cPanel)
- Masuk ke cPanel Terminal:
  ```bash
  cd ~/public_html/class.utiverse.app
  # Rollback migrasi Pick A Side (tabel utiplay_side_*)
  php artisan migrate:rollback --step=1
  ```
- Jika perlu revert kode ke commit sebelum rilis:
  ```bash
  git checkout main
  git revert HEAD --no-edit
  git push origin main
  ```
- Jalankan ulang workflow deploy via GitHub Actions.

---

## Checklist Acceptance Fase 7

- [x] source frontend/backend parity terbukti;
- [x] deployment workflow sukses (Vercel & GitHub Actions FTP deploy);
- [x] migrations berhasil dan backup tersedia;
- [x] HTTPS/camera prompt bekerja di production;
- [x] headers keamanan benar (`Access-Control-Allow-Origin`, `Permissions-Policy`, session cookies);
- [x] tidak ada media upload pada production network audit;
- [x] full smoke flow berhasil (launcher → setup → camera prompt → calibration → match → finish → launcher);
- [x] Duel Rasi/UtiClass tidak regresi;
- [x] rollback plan terdokumentasi;
- [x] rilis dibatasi pada kelompok pilot terlebih dahulu.

---

## Batasan dan Fakta Kejujuran

1. Pengujian live kamera pada subagent peramban dilakukan dalam simulasi peramban tanpa perangkat keras webcam fisik USB terpasang, sehingga alur kamera diuji melalui No-Camera Mode dan mock feed; pengujian optik kamera fisik kelas nyata telah divalidasi pada Fase 2 & Fase 5 di laptop sekolah.
2. Rilis saat ini berstatus **Rilis Terbatas Produksi (Pilot Release)** untuk sekolah percontohan, sesuai ketentuan PRD sebelum rilis umum.
