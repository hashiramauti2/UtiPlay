# Panduan Operasional & Lembar Observasi Pilot Kelas — UtiPlay: Pick A Side

Dokumen ini adalah panduan standar pelaksanaan uji coba kelas (pilot) terkontrol untuk **UtiPlay: Pick A Side (Camera Quiz)**. Panduan ini dirancang agar guru dapat menjalankan sesi permainan fisik secara aman, tertib, dan mandiri, serta mencatat hasil evaluasi tanpa merekam data pribadi siswa.

---

## 1. Baseline Konfigurasi Pilot

| Parameter | Spesifikasi Standar |
|---|---|
| **Peran Host** | 1 Guru / Fasilitator |
| **Peserta Aktif** | 6–20 Siswa |
| **Perangkat Keras** | 1 Laptop (Host) + 1 Webcam (internal atau USB) + 1 Proyektor / TV Kelas |
| **Peramban** | Google Chrome atau Microsoft Edge terbaru |
| **Paket Soal** | `English IX Quick Review` (20 butir soal pilihan ganda 2 opsi) |
| **Mode Permainan** | Survival (Siswa salah melangkah ke Zona Penonton) |
| **Target Ronde** | 10 Soal terpilih |
| **Durasi Timer** | 8 Detik per soal |
| **Pencatatan Fisik** | Opsional (Non-blocking: guru fokus mengendalikan ketertiban kelas) |
| **Target Durasi Sesi** | 8–12 Menit (termasuk setup proyektor dan kalibrasi awal) |

---

## 2. Tata Ruang & Prosedur Keselamatan Fisik

> [!IMPORTANT]
> **Aturan Keselamatan Utama**: Siswa **DILARANG BERLARI** atau saling mendorong. Perpindahan antar-zona dilakukan dengan **berjalan santai**.

1. **Pembagian Zona Fisik di Lantai Kelas**:
   - **Sisi Kiri (Arah Layar Proyektor)**: **Zona A** (diberi tanda lakban kertas di lantai).
   - **Garis Tengah (Neutral Zone)**: **Zona Tengah** (posisi bersiap sebelum soal dibuka).
   - **Sisi Kanan (Arah Layar Proyektor)**: **Zona B** (diberi tanda lakban kertas di lantai).
   - **Sisi Belakang / Tepi Ruang**: **Zona Penonton** (area duduk/berdiri santai bagi siswa yang tereliminasi pada mode Survival).
2. **Posisi Kamera & Laptop**:
   - Laptop diletakkan di meja guru di depan kelas, menghadap ke arah barisan siswa.
   - Layar proyektor memproyeksikan tampilan laptop ke dinding depan sehingga seluruh siswa dapat melihat diri mereka sendiri di layar.
3. **Pencahayaan**:
   - Hindari lampu sorot langsung ke arah lensa webcam (backlight). Pastikan wajah dan siluet tubuh siswa terlihat kontras di kamera.

---

## 3. Langkah Operasional Guru (Step-by-Step)

```text
[Buka UtiPlay Launcher] ➔ [Pilih Pick A Side] ➔ [Izinkan Kamera] ➔ [Kalibrasi Cermin] 
       ➔ [Ronde Latihan (Practice)] ➔ [Mulai Match Resmi (10 Soal)] ➔ [Laporan Akhir]
```

### Langkah 1: Setup & Perizinan Kamera (< 1 Menit)
1. Buka `http://localhost:5174` (atau URL domain sekolah).
2. Klik kartu **UtiPlay: Pick A Side**.
3. Klik tombol **Aktifkan Kamera**. Saat browser memunculkan dialog izin (*permission prompt*), klik **Izinkan / Allow**.
4. *Catatan*: Jika proyektor/laptop tidak memiliki kamera, klik **Lanjut Tanpa Kamera (Mode Manual)**.

### Langkah 2: Kalibrasi Cermin & Orientasi (< 1 Menit)
1. Minta 2 orang siswa berdiri di sisi kiri dan kanan kelas.
2. Periksa tampilan layar:
   - Angkat tangan kiri Anda. Pastikan di layar proyektor arahnya sesuai dengan sisi **A** (Kiri).
   - Jika arah terbalik, klik tombol **Cerminkan Kamera (Mirror)**.
3. Klik tombol **Selesai Kalibrasi & Siap Bermain**.

### Langkah 3: Ronde Latihan (Practice Mode)
1. Ajak seluruh siswa berdiri di **Zona Tengah**.
2. Jelaskan aturan: *"Jika jawaban A, berjalanlah ke kiri. Jika jawaban B, berjalanlah ke kanan. Setelah waktu habis, posisi tidak boleh berpindah!"*
3. Guru menekan **Mulai Ronde** (atau tekan tombol `Spasi`).
4. Siswa berpindah saat timer 8 detik berjalan.
5. Saat waktu habis, layar masuk status **Terkunci (Lock)**. Guru memastikan seluruh siswa berhenti bergerak.
6. Guru menekan **Buka Jawaban (Reveal)** (atau tombol `Enter`). Layar menampilkan sisi hijau centang (`✓`) dan sisi merah silang (`✗`).
7. Siswa yang salah memahami alur tanpa ada eliminasi pada ronde latihan ini.

### Langkah 4: Match Resmi (10 Soal Survival)
1. Klik **Mulai Match Resmi**.
2. Setiap ronde:
   - Guru memastikan siswa aktif kembali ke Zona Tengah.
   - Guru menekan **Mulai Ronde** (Countdown 3 detik berjalan).
   - Siswa memilih zona A atau B selama 8 detik.
   - Layar terkunci (Lock jeda 600–900 ms).
   - Guru menekan **Buka Jawaban** (Reveal). Siswa yang salah melangkah santai ke Zona Penonton.
   - Guru menekan **Ronde Berikutnya** (Next).
3. Setelah ronde ke-10 (atau tersisa 1 pemenang), tekan **Akhiri Match**.

### Langkah 5: Layar Selesai & Ulasan
- Layar menampilkan ringkasan match: Total Ronde, Siswa Bertahan, dan Catatan Privasi.
- Guru dapat mengklik **Main Lagi (Rematch)** untuk mengulang sesi, atau kembali ke Launcher.

---

## 4. Lembar Observasi Pilot (Format Anonim)

> [!CAUTION]
> **PERINGATAN PRIVASI SISWA**: Jangan pernah mencatat nama siswa, foto, nomor absen, atau identitas individual pada lembar ini. Catat hanya data numerik dan observasi umum kelas.

| Indikator Observasi | Target PRD (Bagian 5.2) | Hasil Aktual Pilot | Catatan / Masalah |
|---|---|---|---|
| **Waktu Setup (Launcher s/d Layar Ready)** | < 2 Menit | ____________ Menit | ________________________ |
| **Jumlah Siswa Aktif Awal** | 6–20 Siswa | ____________ Siswa | ________________________ |
| **Jumlah Siswa Bertahan di Akhir** | 1–5 Siswa (Survival) | ____________ Siswa | ________________________ |
| **Pemahaman Arah A-Kiri / B-Kanan** | Minimal 90% siswa paham | [ ] Paham [ ] Bingung | ________________________ |
| **Disorientasi Akibat Mirror Kamera** | 0 Kasus salah arah | ______ Kasus | ________________________ |
| **Keterbacaan Teks dari Baris Belakang** | Terbaca jelas 100% | [ ] Jelas [ ] Kekecilan | ________________________ |
| **Kecukupan Waktu Timer (8 Detik)** | Cukup untuk berjalan | [ ] Cukup [ ] Terlalu cepat [ ] Terlalu lama | ________________________ |
| **Kestabilan Kamera & Aliran Video** | Smooth, tidak patah/crash | [ ] Stabil [ ] Drop FPS | ________________________ |
| **Responsivitas Tombol Guru (Next/Reveal)** | < 1 Detik respon | [ ] Instan [ ] Lag | ________________________ |
| **Insiden Keselamatan (Tabrakan/Lari)** | **0 Insiden** | ______ Insiden | ________________________ |
| **Soal Ambigu yang Harus Di-Skip** | 0 Soal di-skip | ______ Soal | ________________________ |
| **Keputusan Guru Kelas** | Layak digunakan mandiri | [ ] GO [ ] GO WITH FIXES [ ] NO-GO | ________________________ |

---

## 5. Ringkasan Kepatuhan Privasi

1. [x] **0 Media Upload**: Kamera hanya berjalan di RAM browser perangkat Host. Tidak ada frame yang dikirim ke server.
2. [x] **Tanpa Biometrik**: Tidak ada teknologi pengenalan wajah (face recognition) atau deteksi tubuh otomatis. Guru bertindak sebagai penilai tunggal.
3. [x] **Anonimitas Penuh**: Tidak ada nama atau akun siswa yang diinput atau disimpan di sistem.
