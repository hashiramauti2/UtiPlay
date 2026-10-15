# PRD — UtiPlay: Pick A Side

**Nama produk:** UtiPlay: Pick A Side  
**Nama teknis:** Pick A Side: Camera Quiz  
**Slug game:** `pick-a-side-camera-quiz`  
**Protocol:** `pick-a-side.v1`  
**Versi PRD:** 1.1 — Repair Release

**Tanggal:** 23 September 2026

**Status:** Production pilot aktif; source/runtime authority hijau dan smoke production utama lulus, tetapi R3 device/E2E serta R4 pilot/rollback belum selesai

**Frontend:** repo `UtiPlay` — React, Vite, TypeScript  
**Backend runtime saat ini:** repo `UtiPlay-API` — Laravel API mandiri
**Identity provider dan rollback legacy:** repo `UtiClass` — Laravel

> **Pembaruan arsitektur — 28 September 2026:** kontrak target platform pada `utiplay_standalone_editor_plan.md` menggantikan UtiClass sebagai backend permanen. PRD ini tetap otoritatif untuk gameplay, state machine, privasi kamera, answer secrecy, dan acceptance repair; endpoint/data UtiClass tetap hidup sampai migrasi Pick A Side mencapai parity dan rollback gate.

---

## 0. Cara Menggunakan Dokumen Ini

Dokumen ini adalah sumber kebenaran produk dan implementasi untuk game kedua UtiPlay. Tujuannya agar Codex, Antigravity, atau pengembang lain dapat melanjutkan pekerjaan tanpa menebak ulang keputusan produk.

Aturan kerja wajib:

1. Baca seluruh bagian **Keputusan Terkunci**, **Batas MVP**, **State Machine**, **Privasi Kamera**, **Kontrak API**, dan fase yang akan dikerjakan sebelum mengubah kode.
2. Periksa keadaan aktual repo dan branch sebelum memulai. Snapshot Git di dokumen ini hanya mencatat kondisi pada 22 September 2026 dan dapat berubah.
3. Kerjakan fase secara berurutan. Fase boleh dilompati hanya setelah PRD diperbarui dengan alasan dan dampaknya.
4. Jangan mengubah aturan, tabel, API, atau UI Duel Rasi untuk memaksa Pick A Side masuk ke pola Word Pull.
5. Jangan menandai checkpoint selesai hanya karena file sudah ada. Checklist baru boleh dicentang setelah bukti pengujian dicatat.
6. Jangan menyentuh, men-stage, atau menimpa perubahan lokal yang bukan bagian fase aktif.
7. Fase implementasi awal menghasilkan checkpoint `docs/pick-a-side/PHASE-N-CHECKPOINT.md`; repair release menghasilkan `docs/pick-a-side/REPAIR-RN-CHECKPOINT.md`.
8. Setiap checkpoint wajib mencatat: branch/commit awal, file yang berubah, migrasi, kontrak API, pengujian, hasil visual/device QA, risiko tersisa, dan status Git kedua repo.
9. Jangan menyebut fitur “siap produksi” hanya karena build atau push berhasil. Rilis, migrasi, izin kamera, perangkat nyata, dan deployment harus diverifikasi terpisah.
10. Bila implementasi aktual bertentangan dengan PRD, hentikan perluasan scope, catat selisihnya, lalu perbarui PRD atau kembalikan implementasi ke kontrak ini.

### Status fase

- [x] PRD 1.0 — keputusan produk dan kontrak implementasi diselesaikan
- [x] PRD 1.1 — audit pascamerge dan kontrak Repair Release diselesaikan
- [x] Fase 0 — rekonsiliasi fondasi UtiPlay/UtiClass dan isolasi branch
- [x] Fase 1 — registry, launcher, dan vertical slice kamera lokal
- [x] Fase 2 — pengalaman kamera, kalibrasi, keselamatan, dan fallback
- [x] Fase 3 — konten, data, autentikasi, dan API UtiClass
- [ ] Fase 4 — source/automated gate selesai; repo-native browser E2E penuh masih terbuka
- [ ] Fase 5 — dibuka kembali: accessibility, automated test, browser/device QA, dan hardening
- [ ] Fase 6 — dibuka kembali: pilot kelas nyata, tuning, dan keputusan go/no-go
- [ ] Fase 7 — deployment dan smoke produksi utama lulus; rollback, network privacy audit, dan parity backend eksak masih terbuka
- [x] R0 — audit, koreksi status bukti, dan perencanaan repair
- [x] R1 — server-authoritative lifecycle, timer, retry, dan recovery
- [x] R2 — kontrak API, mode, laporan, validasi, dan security headers
- [ ] R3 — automated E2E, regression, browser/device, privacy, dan accessibility QA
- [ ] R4 — release candidate, production smoke terautentikasi, dan pilot kelas nyata
- [ ] Fase 8 — riset deteksi zona anonim, opsional dan bukan bagian MVP

**Definition of Done MVP v1.1:** bukti Fase 0–3 tetap berlaku dan seluruh R0–R4 selesai. Checkpoint historis Fase 4–7 bukan lagi bukti final untuk acceptance yang dibuka kembali. Fase 8 tidak menahan rilis.

**Evidence refresh 30 September 2026:** frontend production memakai build lokal terbaru (asset hash HTML cocok), API health/CORS/session/public-library sehat, dan pemilik produk menyelesaikan login UtiClass → Studio → membuat paket/soal → Survival → finish/report pada Chrome production tanpa Demo Lokal. Automated gate terbaru: frontend 17 file/93 test + lint/typecheck/build; UtiPlay API 71 test/815 assertion + Pint; regression UtiClass/UtiPlay legacy 74 test/649 assertion. Evidence ini tidak menggantikan fake-camera E2E, device matrix, refresh/reconnect production, zero-media network capture, pilot kelas, atau rollback drill.

Rincian repair, defect ID, urutan kerja, dan evidence gate berada di `docs/pick-a-side/REPAIR-CHECKLIST.md`. Status produksi saat ini adalah **pilot terbatas**, bukan MVP final untuk kelas online.

---

## 1. Ringkasan Produk

**UtiPlay: Pick A Side** adalah permainan kuis gerak untuk kelas. Satu laptop dengan webcam dan proyektor menampilkan kamera kelas sebagai panggung. Setiap soal mempunyai tepat dua jawaban:

- jawaban **A** berada di sisi kiri tampilan;
- jawaban **B** berada di sisi kanan tampilan.

Siswa memulai dari zona tengah lalu berpindah ke zona A atau B sebelum timer habis. Setelah guru mengunci pilihan, sisi jawaban benar diberi overlay hijau transparan dan tanda centang, sedangkan sisi salah diberi overlay merah transparan dan tanda silang. Dalam mode Survival, siswa yang salah berpindah ke Zona Penonton. Permainan berlanjut sampai guru mengakhiri permainan atau pertanyaan habis.

Game ini tidak menggunakan ponsel siswa, controller tim, pengenalan wajah, atau upload video. Kamera hanya hidup pada perangkat Host dan videonya tidak meninggalkan browser.

Tagline produk:

> Bergerak. Memilih. Bertahan.

### 1.1 Posisi di UtiPlay

```text
UtiPlay
├── Duel Rasi: Word Pull
│   ├── Host Arena
│   └── Team Controllers
└── Pick A Side: Camera Quiz
    └── Camera Host — satu laptop, satu kamera, satu proyektor
```

Pick A Side adalah game kedua yang terdaftar pada registry UtiPlay. Ia tidak menggantikan dan tidak mengubah Duel Rasi.

---

## 2. Snapshot Repo dan Peringatan Handoff

Snapshot ini dicatat saat PRD dibuat dan harus diverifikasi ulang sebelum implementasi.

### 2.1 Repo UtiPlay

- Branch saat audit: `main`.
- Commit saat audit: `9db3038` (`feat: add phase 6 pilot content and reports`).
- `main` sama dengan `origin/main` pada saat audit.
- Terdapat perubahan lokal yang belum di-commit pada `src/styles/app.css`.
- Perubahan lokal tersebut bukan bagian PRD ini dan tidak boleh ditimpa atau ikut di-stage tanpa instruksi terpisah.
- Launcher `src/App.tsx` masih mengarahkan view secara hard-coded ke Word Pull.
- Registry saat ini hanya memiliki Duel Rasi dan tipe capability belum mencakup kamera/fullscreen.

### 2.2 Repo UtiClass

- Branch saat audit: `main`.
- Commit saat audit: `91fcb65`.
- Backend UtiPlay masih berada pada `feature/utiplay-backend`, commit `03f4cb8`.
- Pada saat audit, `main...feature/utiplay-backend` berbeda **30 commit di sisi main dan 6 commit di sisi feature**.
- Implementasi Pick A Side tidak boleh dibangun langsung di atas branch backend yang tertinggal tanpa rekonsiliasi terhadap `main` terbaru.

### 2.3 Konsekuensi wajib

Sebelum membuat migrasi atau API Pick A Side:

1. buat branch rekonsiliasi baru dari `UtiClass/main` terbaru;
2. integrasikan backend UtiPlay yang sudah ada dengan riwayat yang dapat diaudit;
3. selesaikan konflik tanpa menghapus perubahan UtiClass terbaru;
4. jalankan seluruh test UtiClass dan test UtiPlay backend;
5. baru tambahkan tabel/API Pick A Side pada fondasi yang sudah direkonsiliasi.

Jangan menganggap push frontend UtiPlay berarti backend UtiClass ikut tersedia di produksi.

---

## 3. Keputusan Produk yang Dikunci

| Area | Keputusan v1 |
|---|---|
| Nama publik | **UtiPlay: Pick A Side** |
| Jenis | Kuis dua pilihan berbasis gerak dan kamera kelas |
| Repo frontend | `UtiPlay` |
| Backend dan akun | Laravel `UtiClass`; tidak ada akun kedua |
| Perangkat | Satu laptop/PC Host, satu webcam, satu proyektor/TV |
| Controller siswa | Tidak ada |
| Jumlah opsi | Tepat dua: A dan B |
| Pemetaan layar | A selalu kiri tampilan; B selalu kanan tampilan |
| Kamera | Hanya tampil dan diproses di browser Host |
| Upload/rekaman | Dilarang pada MVP |
| Penilaian | Server menentukan jawaban benar dan lifecycle ronde |
| Eliminasi | Dilakukan secara fisik dan diawasi guru; bukan identifikasi otomatis |
| Mode MVP | Survival dan Latihan Tanpa Eliminasi |
| Engine | React DOM + CSS + `<video>`; tidak memakai Phaser |
| URL MVP | `/?game=pick-a-side-camera-quiz&view=host` |
| Input guru | Mouse, keyboard, atau layar sentuh pada Host |
| Nama/roster siswa | Tidak dikumpulkan |
| Nilai akademik | Tidak dikirim ke rapor/gradebook |
| AI/computer vision | Tidak digunakan pada MVP |
| Pengenalan wajah | Tidak boleh dibuat |
| Rilis MVP | Hanya setelah uji perangkat nyata dan pilot kelas |

Keputusan di tabel ini tidak boleh diubah diam-diam oleh implementor.

Tidak ada pertanyaan produk terbuka yang menahan Fase 0–7. Perubahan keputusan setelah dokumen ini harus masuk Decision Log dengan alasan, dampak migrasi/API, dan persetujuan pemilik produk.

---

## 4. Masalah dan Peluang

Kuis kelas biasa membuat siswa menjawab dari kursi, mengangkat tangan, atau mengetuk ponsel. Format itu efektif tetapi tidak selalu menciptakan energi bersama. Pick A Side mengubah jawaban biner menjadi keputusan fisik yang langsung terlihat oleh seluruh kelas.

Peluangnya:

1. mengaktifkan seluruh kelas tanpa mewajibkan setiap siswa memiliki perangkat;
2. memberi umpan balik visual yang kuat dan cepat;
3. membuat latihan pilihan ganda dua opsi terasa seperti game show;
4. memberi guru mode icebreaker, review, dan evaluasi formatif ringan;
5. menambah jenis game UtiPlay tanpa menyalin arsitektur controller Duel Rasi.

Masalah yang sengaja tidak diselesaikan pada v1 adalah mengenali identitas atau posisi setiap siswa secara otomatis. Kondisi kelas nyata—siswa saling menutupi, berpindah silang, kamera beresolusi rendah, dan pencahayaan tidak rata—membuat pelacakan individual tidak cukup andal untuk menentukan eliminasi secara adil.

---

## 5. Tujuan, Indikator Keberhasilan, dan Non-Goals

### 5.1 Tujuan MVP

1. Guru memahami setup dalam maksimal 2 menit.
2. Siswa memahami aturan setelah satu ronde latihan.
3. Kamera dan overlay berjalan mulus pada laptop sekolah tanpa plugin/native app.
4. Jawaban benar tidak terlihat di client sebelum fase Reveal.
5. Video kamera tidak direkam, diunggah, atau dikirim ke UtiClass.
6. Guru tetap dapat bermain bila kamera ditolak atau rusak melalui No-Camera Mode.
7. Refresh halaman dapat memulihkan match online tanpa menggandakan transisi ronde.
8. Penambahan game tidak meregresi Duel Rasi atau modul akademik UtiClass.

### 5.2 Indikator pilot

- minimal 90% sesi pilot berhasil dimulai tanpa bantuan pengembang;
- median setup dari launcher sampai layar Ready tidak lebih dari 2 menit;
- minimal 95% lifecycle command mendapat respons atau pesan recovery yang jelas dalam 1 detik pada jaringan sekolah yang wajar;
- overlay Reveal tampil maksimal 150 ms setelah snapshot hasil diterima;
- tidak ada frame, foto, audio, face landmark, atau identitas siswa pada network request/log/server;
- minimal 90% siswa memahami A-kiri/B-kanan setelah kalibrasi satu kali;
- tidak ada salah sisi akibat mirror setelah kalibrasi;
- tidak ada insiden siswa berlari, bertabrakan, atau keluar dari area aman selama pilot;
- guru dapat menjalankan ronde berikutnya tanpa bantuan teknis;
- Duel Rasi tetap lulus suite test dan build yang ada.

### 5.3 Non-goals MVP

- face recognition atau biometric identification;
- menyimpan foto/video kelas;
- merekam audio;
- menghitung siswa otomatis;
- mengetahui nama siswa yang salah atau benar;
- leaderboard siswa;
- controller ponsel siswa;
- empat pilihan/four corners;
- soal dengan lebih dari dua jawaban;
- penilaian sumatif atau sinkronisasi rapor;
- AI-generated questions secara realtime;
- multiplayer antar sekolah;
- native Android/iOS;
- mode offline penuh yang menyimpan hasil kemudian menyinkronkannya;
- Phaser, Three.js, atau Babylon.js untuk game ini.

---

## 6. Pengguna dan User Stories

### 6.1 Guru/Host

- Sebagai guru, saya ingin membuka Pick A Side memakai sesi UtiClass agar tidak membuat akun baru.
- Saya ingin memilih paket soal dan durasi ronde dalam beberapa langkah.
- Saya ingin memeriksa arah A/B dan mirror kamera sebelum siswa bermain.
- Saya ingin mengunci pilihan, mengungkap jawaban, melewati soal, menjeda, dan mengakhiri game.
- Saya ingin game tetap dapat berjalan tanpa kamera jika izin ditolak.
- Saya ingin laporan ringkas tanpa nama siswa dan tanpa rekaman kamera.
- Saya ingin dapat memulihkan match setelah refresh atau koneksi terputus.

### 6.2 Siswa aktif

- Sebagai siswa, saya ingin membaca pertanyaan dan dua pilihan dari jauh.
- Saya ingin tahu dengan jelas area A, area B, dan batas tengah.
- Saya ingin mendapat countdown dan tanda pilihan sudah dikunci.
- Saya ingin melihat sisi benar dan salah tanpa hanya mengandalkan warna.
- Saya ingin aturan eliminasi adil dan tidak mempermalukan siswa yang salah.

### 6.3 Siswa di Zona Penonton

- Saya tetap dapat melihat pertanyaan dan mendukung permainan.
- Saya tidak ditandai dengan nama, wajah, atau label “gagal” pada layar.
- Guru dapat mengaktifkan ronde comeback secara manual di luar sistem bila diperlukan.

### 6.4 Admin teknis

- Saya ingin kamera hanya diizinkan pada origin UtiPlay dan microphone tetap ditolak.
- Saya ingin memastikan tidak ada media yang meninggalkan perangkat.
- Saya ingin retensi data match dapat dipangkas dengan command terjadwal.

---

## 7. Terminologi

| Istilah | Definisi |
|---|---|
| Camera Host | Halaman utama yang membuka kamera, pertanyaan, kontrol, dan overlay |
| Zona A | Sisi kiri tampilan video |
| Zona B | Sisi kanan tampilan video |
| Zona Tengah | Strip netral untuk posisi awal; bukan jawaban sah saat Lock |
| Zona Penonton | Area fisik di luar frame untuk siswa yang tereliminasi |
| Calibration | Langkah memastikan A/B, mirror, framing, cahaya, dan ruang aman |
| Lock | Saat perpindahan berhenti dan pilihan tidak boleh berubah |
| Reveal | Saat jawaban benar dan salah diperlihatkan |
| Survival | Mode siswa yang salah keluar dari barisan aktif |
| Practice | Mode semua siswa kembali ke tengah setelah setiap ronde |
| No-Camera Mode | Game tetap berjalan memakai latar grafis tanpa video |
| Match | Satu sesi dari setup hingga selesai |
| Round | Satu pertanyaan, timer, lock, reveal, dan reset |
| Pack | Kumpulan pertanyaan dua pilihan yang telah direview |
| Observation | Jumlah anonim opsional yang dicatat guru setelah Reveal |
| Server sequence | Nomor versi state match untuk polling/recovery |
| Command ID | UUID unik agar retry mutation tidak menggandakan transisi |

---

## 8. Aturan Permainan

### 8.1 Konfigurasi default

| Pengaturan | Default | Pilihan v1 |
|---|---:|---|
| Mode | Survival | Survival / Practice |
| Jumlah soal | 10 | 5 / 10 / 15 / 20, maksimum isi pack |
| Timer memilih | 8 detik | 5 / 8 / 10 / 15 detik |
| Countdown awal | 3 detik | Tetap 3 detik |
| Pemetaan | A kiri, B kanan | Tidak dapat dibalik saat match berjalan |
| Mirror video | Aktif | Dapat diubah hanya di Setup/Calibration |
| Audio | Aktif | Aktif / mute |
| Motion | Mengikuti preferensi sistem | Penuh / reduced motion |
| Kamera | Kamera default browser | Dapat memilih device setelah permission |
| Resolusi target | 1280×720 ideal | Browser boleh fallback |
| Shuffle soal | Aktif | Aktif / nonaktif |
| Observation count | Nonaktif | Opsional per match |

### 8.2 Peraturan siswa

1. Semua siswa aktif berdiri di Zona Tengah sebelum pertanyaan.
2. Setelah pertanyaan tampil, siswa **berjalan**, bukan berlari, menuju A atau B.
3. Saat countdown selesai dan layar menunjukkan **KUNCI**, siswa berhenti.
4. Tubuh harus sudah berada jelas pada satu sisi. Berdiri di Zona Tengah saat Lock dianggap tidak memilih dan diperlakukan sebagai salah.
5. Setelah Reveal:
   - Survival: siswa di sisi salah menuju Zona Penonton;
   - Practice: semua siswa kembali ke Zona Tengah.
6. Guru menekan **Ronde Berikutnya** hanya setelah area aman dan Zona Tengah siap.
7. Dalam Survival, guru menekan **Akhiri & Rayakan** bila pemenang terakhir sudah diperoleh. Jika tidak, game berakhir saat pertanyaan habis.

### 8.3 Penentuan benar/salah

- Server menyimpan `correct_option` sebagai `A` atau `B`.
- Sebelum Reveal, snapshot client hanya membawa teks pertanyaan dan kedua opsi.
- Pada Reveal, server mengirim correct option dan penjelasan.
- Client memberi overlay berdasarkan correct option dari server, bukan jawaban yang tertanam di frontend.
- Guru tidak mengubah correct option di tengah match.
- Jika soal diketahui ambigu, guru memakai **Batalkan Soal**. Ronde berstatus `skipped` dan tidak mengeliminasi siapa pun.

### 8.4 Cara menentukan pemenang

MVP tidak menyimpan nama pemenang.

- Survival: guru menentukan secara fisik siapa yang tersisa dan mengakhiri match.
- Practice: tidak ada pemenang individual; match selesai setelah soal terakhir atau guru mengakhiri.
- Laporan hanya menyimpan match selesai, jumlah ronde, durasi, correct side per ronde, dan observation count anonim bila fitur itu diaktifkan.

### 8.5 Observation count opsional

Setelah Reveal, guru dapat mencatat:

- jumlah siswa di A;
- jumlah siswa di B;
- jumlah survivor setelah ronde.

Semua field opsional, hanya bilangan bulat, tidak mengandung nama/ID siswa, dan tidak menahan tombol Ronde Berikutnya.

---

## 9. Alur Pengalaman End-to-End

### 9.1 Membuka game

1. Guru membuka launcher UtiPlay dari UtiClass.
2. One-time handoff membuat session UtiClass pada origin UtiPlay.
3. Launcher menampilkan kartu **Pick A Side** dengan badge **Kamera · 1 perangkat**.
4. Guru menekan **Buka Camera Host**.
5. URL menjadi `/?game=pick-a-side-camera-quiz&view=host`.

### 9.2 Setup

1. Guru memilih pack.
2. Guru memilih Survival atau Practice.
3. Guru memilih jumlah soal dan timer.
4. Guru memilih apakah observation count digunakan.
5. Guru menekan **Lanjut ke Kamera**.

### 9.3 Permission dan fallback

1. Halaman menjelaskan bahwa video tidak direkam atau dikirim.
2. Kamera baru diminta setelah guru menekan **Aktifkan Kamera**.
3. Browser menampilkan permission prompt.
4. Jika berhasil, tampil preview dan daftar kamera bila lebih dari satu.
5. Jika ditolak/tidak tersedia/error, tampil pilihan:
   - **Coba Lagi**;
   - **Pilih Kamera Lain** jika dapat dienumerasi;
   - **Lanjut Tanpa Kamera**.
6. Permission denial tidak boleh membuat halaman blank atau match hilang.

### 9.4 Calibration

Calibration wajib sebelum match pertama atau setelah kamera/mirror berubah.

1. Video tampil penuh dengan garis Zona Tengah.
2. Overlay menampilkan **A — KIRI LAYAR** dan **B — KANAN LAYAR**.
3. Guru meminta satu siswa uji berdiri di A lalu B.
4. Guru mengubah mirror bila arah terasa terbalik.
5. Guru memeriksa seluruh area gerak masuk frame dan tidak ada meja/kabel berbahaya.
6. Guru mencentang:
   - “A dan B sudah sesuai layar”;
   - “Area gerak aman dan cukup terang.”
7. Tombol **Siap Bermain** baru aktif setelah dua konfirmasi.

### 9.5 Ronde latihan

1. Match selalu memiliki satu ronde latihan lokal yang tidak disimpan ke server dan tidak masuk laporan.
2. Pertanyaan latihan: **“Pilih A”** dengan opsi A dan B yang eksplisit.
3. Sistem menjalankan Countdown → Answering → Lock → Reveal.
4. Guru dapat mengulang ronde latihan.
5. Setelah berhasil, client menandai calibration lokal selesai, memanggil endpoint Ready, lalu guru menekan **Mulai Game**.

### 9.6 Ronde utama

1. Semua siswa kembali ke Zona Tengah.
2. Guru menekan **Mulai Ronde**.
3. Countdown 3–2–1.
4. Pertanyaan dan opsi terlihat jelas; timer berjalan.
5. Saat waktu habis, server/client masuk Lock.
6. Layar memberi jeda Lock 600–900 ms agar gerakan berhenti.
7. Guru menekan **Buka Jawaban**. V1 tidak memakai auto-reveal agar guru tetap mengendalikan kondisi fisik kelas.
8. Sisi benar hijau + ikon centang; sisi salah merah + ikon silang; Zona Tengah abu/amber + label **Belum memilih**.
9. Penjelasan singkat tampil.
10. Guru dapat mencatat observation count opsional.
11. Selama state Reveal, guru mengarahkan siswa yang masih aktif kembali ke tengah.
12. Setelah area siap, guru menekan **Ronde Berikutnya**. Endpoint Next langsung memulai countdown tiga detik untuk ronde berikutnya.

### 9.7 Pause, refresh, dan recovery

- Pause mempertahankan kamera tetapi menutup panggung dengan banner **Permainan dijeda**.
- Timer server berhenti dan sisa waktu disimpan.
- Refresh memulihkan match melalui `match` query parameter dan session Host.
- Kamera harus diminta/diaktifkan ulang bila browser menghentikan stream setelah refresh.
- State match dipulihkan lebih dahulu; kamera tidak pernah dipulihkan dari server.
- Jika refresh terjadi saat Reveal, hasil Reveal yang sama harus tampil tanpa menggandakan ronde.
- Jika jaringan putus, kamera lokal tetap terlihat, kontrol mutation dikunci, dan banner reconnect tampil.
- Guru tidak boleh memulai ronde baru sampai snapshot server tersinkron kembali.

### 9.8 Selesai

1. Guru menekan **Akhiri & Rayakan** atau pertanyaan habis.
2. Server mengubah match menjadi `finished`.
3. Camera track dihentikan.
4. Layar celebration tidak menampilkan nama siswa.
5. Guru dapat membuka laporan minimum, memainkan ulang pack, atau kembali ke launcher.

---

## 10. Kontrak Visual dan Interaksi

### 10.1 Prinsip

- Kamera adalah panggung utama, bukan thumbnail.
- Pertanyaan harus terbaca dari belakang kelas.
- Area A/B harus dikenali lewat posisi, huruf, ikon, dan warna.
- Overlay tidak boleh menutupi wajah sepenuhnya.
- Kontrol guru tidak boleh mudah tertekan siswa secara tidak sengaja.
- UI harus terasa satu keluarga dengan UtiPlay, tetapi tidak menyalin Cosmic Arena secara paksa.

### 10.2 Komposisi layar 16:9

```text
┌──────────────────────────────────────────────────────────┐
│ Soal 4/10 · Pertanyaan singkat                 00:08     │
├───────────────────────┬──────┬───────────────────────────┤
│         A             │      │             B             │
│   opsi kiri           │zona  │        opsi kanan         │
│                       │tengah│                           │
│                LIVE CAMERA STAGE                         │
│                                                         │
├──────────────────────────────────────────────────────────┤
│ Status · Kamera · Mute · Pause · Lock/Reveal/Next        │
└──────────────────────────────────────────────────────────┘
```

- Zona A: 44% lebar stage.
- Zona Tengah: 12% lebar stage.
- Zona B: 44% lebar stage.
- Garis batas tebal dan kontras.
- Video memakai `object-fit: cover` dengan safe-area calibration.
- Hanya elemen `<video>` yang menerima `transform: scaleX(-1)` saat mirror. Teks, kontrol, huruf A/B, dan overlay tidak ikut terbalik.

### 10.3 State visual wajib

| State | Tampilan wajib |
|---|---|
| Setup | Pack, mode, jumlah soal, timer, observation toggle |
| Permission | Penjelasan privasi + tombol Aktifkan Kamera |
| Camera denied | Error manusiawi + retry + No-Camera Mode |
| Calibration | Feed, A/B, garis tengah, mirror/device control, checklist aman |
| Ready | Ringkasan aturan dan tombol Ronde Latihan |
| Countdown | 3–2–1 besar, stage netral |
| Answering | Pertanyaan, dua opsi, timer, stage netral |
| Lock | Label KUNCI/BERHENTI, timer nol, tombol Reveal |
| Reveal | Hijau/check, merah/cross, penjelasan |
| Resetting | “Kembali ke tengah” dan stage netral |
| Paused | Scrim jelas; kamera tetap hidup dengan indikator |
| Reconnecting | Feed lokal tetap tampil; kontrol lifecycle dikunci |
| No camera | Latar grafis A/B dengan fitur permainan tetap utuh |
| Finished | Celebration, ringkasan, rematch, laporan, kembali |

### 10.4 Warna dan aksesibilitas

- Correct: hijau transparan + ikon `✓` + teks **BENAR**.
- Incorrect: merah transparan + ikon `×` + teks **BELUM TEPAT**.
- Center/uncommitted: amber/abu + ikon `—` + teks **BELUM MEMILIH**.
- Jangan memakai warna sebagai satu-satunya pembeda.
- Kontras teks mengikuti WCAG AA.
- Reduced motion menghapus zoom, shake, confetti berat, dan flash cepat.
- Audio dapat dimute dan bukan satu-satunya penanda state.
- Semua kontrol guru memiliki label, focus ring, dan dapat dijalankan keyboard.

### 10.5 Copy utama

Gunakan copy ini agar implementor tidak menebak:

- Permission: **“Kamera hanya tampil di perangkat ini. UtiPlay tidak merekam atau mengunggah video.”**
- Safety: **“Berjalan ke pilihanmu. Jangan berlari atau mendorong.”**
- Calibration: **“Ikuti huruf di layar: A di kiri, B di kanan.”**
- Lock: **“KUNCI — berhenti di tempat.”**
- Reset: **“Kembali ke tengah.”**
- Camera error: **“Kamera belum dapat digunakan. Coba lagi, pilih kamera lain, atau lanjut tanpa kamera.”**
- Reconnect: **“Koneksi UtiClass terputus sementara. Kamera tetap lokal; kontrol game dikunci sampai tersambung.”**

### 10.6 Target viewport/perangkat

Host wajib diverifikasi pada:

- 1920×1080;
- 1366×768;
- 1280×720;
- 1024×600 sebagai batas minimum proyektor/laptop pendek.

Host ponsel portrait bukan target v1. Tablet landscape dapat berfungsi tetapi bukan acceptance gate utama.

---

## 11. Keselamatan Kelas dan Inklusi

### 11.1 Setup fisik

- Area gerak harus bebas meja, kursi, tas, kabel, dan permukaan licin.
- Gunakan penanda lantai A, Tengah, B, dan Zona Penonton.
- Siswa hanya berjalan cepat; berlari dan mendorong dilarang.
- Kepadatan harus disesuaikan dengan ruang. Bila semua siswa tidak muat aman, gunakan kelompok bergiliran.
- Guru tetap bertanggung jawab atas batas fisik; kamera tidak menilai keamanan.

### 11.2 Akomodasi

- Siswa yang tidak dapat berpindah sisi boleh memilih dengan kartu A/B, menunjuk, atau mengangkat tangan.
- Guru dapat memakai Practice Mode agar tidak ada siswa yang dikeluarkan.
- No-Camera Mode harus tetap menyediakan permainan dua sisi.
- Jangan memakai soal yang mempermalukan, mengungkap kesehatan, agama, kondisi keluarga, politik, atau data sensitif.
- Siswa yang salah disebut **Zona Penonton/Tim Pendukung**, bukan “pecundang”.

### 11.3 Batas kelas yang disarankan

- 6–20 siswa aktif dalam frame adalah target pilot.
- Untuk kelas lebih besar, gunakan beberapa gelombang, perwakilan kelompok, atau Practice Mode.
- Angka ini bukan batas software; ia adalah batas keselamatan dan keterbacaan visual yang harus divalidasi di ruang nyata.

---

## 12. Arsitektur Frontend

### 12.1 Prinsip

1. React DOM mengelola seluruh UI.
2. Video berasal dari `navigator.mediaDevices.getUserMedia({ audio: false, video: ... })`.
3. Stream dipasang lewat `video.srcObject`; tidak boleh diubah menjadi blob, frame upload, atau rekaman.
4. Overlay dibuat dengan DOM/CSS di atas video.
5. Phaser tidak dimuat untuk Pick A Side.
6. Modul Pick A Side harus lazy-loaded dari registry.
7. CSS game diletakkan dalam file khusus dan tidak bergantung pada perubahan global Word Pull.
8. Lifecycle camera dan lifecycle online match dipisahkan; server tidak pernah menerima objek media.

### 12.2 Struktur target

```text
src/
├── App.tsx
├── games/
│   ├── registry.ts
│   ├── shared/
│   │   ├── use-audio-preference.ts
│   │   └── use-reduced-motion.ts
│   ├── word-pull/
│   └── pick-a-side/
│       ├── game-definition.ts
│       ├── types.ts
│       ├── state-machine.ts
│       ├── mock-pack.ts
│       ├── PilihSisiHost.tsx
│       ├── PilihSisiSetup.tsx
│       ├── PilihSisiCameraStage.tsx
│       ├── PilihSisiTeacherControls.tsx
│       ├── PilihSisiReport.tsx
│       ├── use-camera-stream.ts
│       ├── use-pick-a-side-match.ts
│       ├── camera-errors.ts
│       └── pick-a-side.css
├── services/
│   ├── utiplay-api.ts
│   └── pick-a-side-api.ts
└── test/
    ├── pick-a-side-state.test.ts
    ├── pick-a-side-camera.test.tsx
    ├── pick-a-side-api.test.ts
    └── registry.test.ts
```

Gunakan struktur ini sebagai default implementasi. Perubahan nama/struktur harus dijelaskan pada checkpoint dan tidak boleh mencampurkan CSS atau lifecycle Pick A Side ke modul Word Pull.

### 12.3 Registry

Tambahkan capability:

```ts
type GameCapability =
  | 'host'
  | 'controller'
  | 'realtime'
  | 'audio'
  | 'camera'
  | 'fullscreen'
```

Definition target:

```ts
{
  slug: 'pick-a-side-camera-quiz',
  version: '1.0.0',
  displayName: 'Pick A Side',
  description: 'Jawab dengan bergerak ke sisi A atau B.',
  capabilities: ['host', 'realtime', 'audio', 'camera', 'fullscreen'],
  protocolVersion: 'pick-a-side.v1',
  load: () => import('./pick-a-side/game-definition'),
}
```

Launcher harus merender seluruh registry, bukan `gameRegistry[0]` saja.

### 12.4 Routing MVP

Tetap gunakan query routing agar kompatibel dengan static/Vite hosting saat ini:

```text
/?game=pick-a-side-camera-quiz&view=host
/?game=pick-a-side-camera-quiz&view=host&match={public_id}
```

Backward compatibility wajib:

- URL Word Pull lama tanpa `game` tetap membuka Word Pull sesuai perilaku sebelumnya.
- URL baru dengan slug tidak dikenal kembali ke launcher dengan pesan yang jelas.
- Pick A Side tidak memiliki `view=controller`.

Jangan menambahkan React Router hanya untuk fitur ini kecuali ada keputusan arsitektur UtiPlay yang lebih luas dan test regresi URL lama.

### 12.5 Camera manager

`use-camera-stream.ts` harus:

- meminta kamera hanya setelah user gesture;
- meminta `audio: false`;
- memilih resolusi ideal 1280×720 dan frame rate ideal 24–30;
- mendukung `deviceId` terpilih;
- mengenali `NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`, dan stream ended;
- melakukan `track.stop()` pada switch camera, finish, cancel, unmount, dan `pagehide`;
- membersihkan `video.srcObject`;
- tidak memanggil `MediaRecorder`;
- tidak menggambar frame ke canvas pada MVP;
- tidak mengirim frame ke worker, API, analytics, atau storage;
- menyediakan state `idle | requesting | streaming | denied | unavailable | error | ended`;
- mendukung No-Camera Mode tanpa melempar error berulang.

### 12.6 Fullscreen dan wake behavior

- Fullscreen hanya diminta lewat tombol guru.
- Jika Fullscreen API ditolak, game tetap berjalan normal.
- Gunakan wake lock hanya bila tersedia dan setelah gesture; kegagalannya tidak menahan game.
- Tampilkan tombol keluar fullscreen yang jelas.
- Jangan menyembunyikan indikator kamera/mute/status koneksi.

### 12.7 Performance budget

- Pick A Side tidak boleh memuat chunk Phaser.
- Initial launcher tidak boleh meminta kamera.
- Lazy chunk Pick A Side ditargetkan <200 kB gzip di luar React/shared bundle.
- Overlay harus memakai transform/opacity dan menghindari re-render video.
- Target stage 24 fps minimum pada laptop pilot.
- Tidak ada memory leak setelah 10 kali start/finish/switch camera.

---

## 13. Arsitektur Backend dan Batas Data

### 13.1 Tanggung jawab UtiClass

Laravel UtiClass bertanggung jawab atas:

- autentikasi dan one-time handoff;
- authorization Host;
- pack dan question source;
- pemilihan dan snapshot soal match;
- correct option dan penjelasan;
- state machine match/round;
- server timestamps dan expiry;
- idempotensi command;
- conditional snapshot polling;
- laporan minimum dan retensi.

UtiClass tidak menerima atau memproses camera stream.

### 13.2 Strategi tabel

Gunakan tabel game-specific untuk Pick A Side. Jangan memaksa runtime ke `utiplay_match_teams`, `target_pulls`, atau tabel attempt Word Pull.

Alasannya:

- Pick A Side tidak memiliki controller/team slot;
- tidak ada text attempt per siswa;
- lifecycle round berbeda;
- memisahkan tabel mengurangi risiko regresi Duel Rasi;
- generalisasi lintas game dapat dilakukan setelah dua runtime stabil dan memiliki bukti pola bersama.

Semua tabel tetap memakai prefix `utiplay_`.

### 13.3 Model data target

#### `utiplay_side_packs`

| Kolom | Tipe/aturan |
|---|---|
| `id` | bigint PK |
| `slug` | string unique |
| `name` | string |
| `description` | text nullable |
| `subject` | string nullable/index |
| `grade_level` | string nullable/index |
| `language` | string default `id` |
| `is_active` | boolean/index |
| `pilot_ready` | boolean default false/index |
| `created_by` | nullable FK users, null on delete |
| timestamps | wajib |

#### `utiplay_side_questions`

| Kolom | Tipe/aturan |
|---|---|
| `id` | bigint PK |
| `utiplay_side_pack_id` | FK cascade |
| `position` | unsigned small integer; unique per pack |
| `question_text` | string/text, wajib |
| `option_a` | string, wajib |
| `option_b` | string, wajib |
| `correct_option` | text encrypted cast; hanya `A`/`B` |
| `explanation` | text nullable |
| `media_type` | `none | image`, default `none` |
| `media_url` | string nullable |
| `media_alt` | string nullable, wajib bila image |
| `difficulty` | tiny integer 1–3 |
| `is_active` | boolean/index |
| timestamps | wajib |

Audio/video prompt bukan bagian v1.

#### `utiplay_side_matches`

| Kolom | Tipe/aturan |
|---|---|
| `id` | bigint PK |
| `public_id` | UUID unique |
| `host_user_id` | FK users, cascade on delete agar konsisten dengan runtime UtiPlay existing |
| `utiplay_side_pack_id` | FK restrict |
| `status` | `setup | ready | playing | paused | finished | cancelled` |
| `mode` | `survival | practice` |
| `question_limit` | 5/10/15/20 |
| `round_seconds` | 5/8/10/15 |
| `shuffle_questions` | boolean |
| `observation_enabled` | boolean |
| `current_round_sequence` | unsigned integer |
| `sequence` | unsigned bigint for snapshot version |
| `expires_at` | timestamp/index |
| `started_at` | nullable timestamp |
| `finished_at` | nullable timestamp |
| `cancelled_at` | nullable timestamp |
| timestamps | wajib |

Mirror dan mute adalah preference client-local. Jangan menyimpan browser `deviceId` atau camera label ke server; nilainya dapat menjadi fingerprint dan tidak dibutuhkan backend.

#### `utiplay_side_rounds`

| Kolom | Tipe/aturan |
|---|---|
| `id` | bigint PK |
| `utiplay_side_match_id` | FK cascade |
| `utiplay_side_question_id` | FK restrict |
| `sequence` | integer; unique per match |
| `status` | `queued | countdown | answering | locked | revealed | skipped` |
| `question_text_snapshot` | text |
| `option_a_snapshot` | text |
| `option_b_snapshot` | text |
| `correct_option_snapshot` | encrypted text |
| `explanation_snapshot` | text nullable |
| `media_type_snapshot` | `none | image` |
| `media_url_snapshot` | string nullable |
| `media_alt_snapshot` | string nullable |
| `starts_at` | nullable timestamp |
| `expires_at` | nullable timestamp |
| `locked_at` | nullable timestamp |
| `revealed_at` | nullable timestamp |
| timestamps | wajib |

#### `utiplay_side_commands`

| Kolom | Tipe/aturan |
|---|---|
| `id` | bigint PK |
| `utiplay_side_match_id` | FK cascade |
| `command_id` | UUID |
| `action` | string/index |
| `user_id` | FK users |
| `response_sequence` | bigint |
| timestamps | wajib |

Unique: `utiplay_side_match_id + command_id`. Tabel ini mencegah retry menggandakan transition.

#### `utiplay_side_observations`

| Kolom | Tipe/aturan |
|---|---|
| `id` | bigint PK |
| `utiplay_side_round_id` | FK cascade/unique |
| `left_count` | nullable unsigned small integer |
| `right_count` | nullable unsigned small integer |
| `survivor_count` | nullable unsigned small integer |
| `recorded_by` | FK users |
| timestamps | wajib |

Tidak ada `student_id`, nama, foto, atau koordinat tubuh.

### 13.4 Snapshot pertanyaan

Saat match dibuat, server memilih question set dan membuat snapshot. Perubahan pack setelah itu tidak boleh mengubah match yang sedang berlangsung.

Sebelum `revealed`, response dilarang memuat:

- `correct_option`;
- `correct_option_snapshot`;
- answer key dalam metadata tersembunyi;
- explanation yang membocorkan jawaban;
- urutan/class name yang mengodekan jawaban.

### 13.5 Retensi

Kebijakan v1 dikunci sebagai berikut:

- tidak ada video/frame/audio yang disimpan;
- command idempotency dan observation detail: 90 hari;
- round/match summary anonim: sampai akhir tahun ajaran berikutnya, maksimum 18 bulan;
- match aktif kedaluwarsa 4 jam setelah dibuat dan tidak diperpanjang otomatis;
- scheduler menjalankan `utiplay:prune` harian;
- penghapusan tidak memengaruhi nilai akademik karena fitur ini tidak menulis nilai.

Retention days harus configurable melalui environment, dengan nilai default di atas.

---

## 14. Kontrak API `pick-a-side.v1`

Semua endpoint berada di UtiClass, memakai session auth, CSRF, authorization policy, JSON, dan rate limit terpisah.

### 14.1 Endpoint

```text
GET    /api/utiplay/pick-a-side/packs
POST   /api/utiplay/pick-a-side/matches
GET    /api/utiplay/pick-a-side/matches/{public_id}/snapshot
POST   /api/utiplay/pick-a-side/matches/{public_id}/ready
POST   /api/utiplay/pick-a-side/matches/{public_id}/start
POST   /api/utiplay/pick-a-side/matches/{public_id}/rounds/{round}/lock
POST   /api/utiplay/pick-a-side/matches/{public_id}/rounds/{round}/reveal
POST   /api/utiplay/pick-a-side/matches/{public_id}/rounds/{round}/skip
POST   /api/utiplay/pick-a-side/matches/{public_id}/rounds/{round}/observation
POST   /api/utiplay/pick-a-side/matches/{public_id}/next
POST   /api/utiplay/pick-a-side/matches/{public_id}/pause
POST   /api/utiplay/pick-a-side/matches/{public_id}/resume
POST   /api/utiplay/pick-a-side/matches/{public_id}/end
POST   /api/utiplay/pick-a-side/matches/{public_id}/rematch
GET    /api/utiplay/pick-a-side/matches/{public_id}/report
```

`snapshot` mendukung `?after_sequence={n}` dan mengembalikan `204 No Content` bila tidak berubah.

### 14.2 Create match

Request:

```json
{
  "pack_slug": "english-ix-quick-review",
  "mode": "survival",
  "question_limit": 10,
  "round_seconds": 8,
  "shuffle_questions": true,
  "observation_enabled": false,
  "command_id": "uuid"
}
```

Server harus mengabaikan field tak dikenal atau menolaknya secara konsisten sesuai Form Request; jangan mass-assign payload mentah.

### 14.3 Mutation body

Semua mutation lifecycle membawa:

```json
{
  "command_id": "client-generated-uuid",
  "expected_sequence": 12
}
```

Setiap observation count berada pada rentang 0–200. Bila `left_count`, `right_count`, dan `survivor_count` semuanya diisi, survivor tidak boleh melebihi jumlah siswa pada sisi benar. Field boleh null karena pencatatan ini opsional.

- `command_id` yang sama mengembalikan hasil idempotent, bukan transition kedua.
- `expected_sequence` yang stale menghasilkan HTTP `409` dengan snapshot terbaru atau kode recovery yang jelas.

Observation request:

```json
{
  "command_id": "uuid",
  "expected_sequence": 18,
  "left_count": 7,
  "right_count": 9,
  "survivor_count": 7
}
```

### 14.4 Snapshot aman

```json
{
  "protocol_version": "pick-a-side.v1",
  "server_time": "2026-09-22T10:00:00+08:00",
  "match": {
    "id": "uuid",
    "status": "playing",
    "sequence": 18,
    "mode": "survival",
    "question_limit": 10,
    "round_seconds": 8,
    "observation_enabled": false,
    "started_at": "...",
    "expires_at": "..."
  },
  "viewer": {
    "role": "host"
  },
  "progress": {
    "current": 4,
    "total": 10
  },
  "round": {
    "id": 123,
    "sequence": 4,
    "status": "answering",
    "starts_at": "...",
    "expires_at": "...",
    "question": {
      "text": "Which sentence is correct?",
      "option_a": "She goes to school every day.",
      "option_b": "She go to school every day.",
      "media": null
    }
  },
  "last_resolution": null
}
```

Setelah Reveal, `round.resolution` boleh muncul:

```json
{
  "correct_option": "A",
  "explanation": "A singular subject uses goes in the simple present."
}
```

### 14.5 Error codes minimum

| HTTP | Code | Makna |
|---:|---|---|
| 401 | `UNAUTHENTICATED` | session tidak ada/expired |
| 403 | `NOT_MATCH_HOST` | user bukan host/admin |
| 404 | `MATCH_NOT_FOUND` | public id tidak ditemukan |
| 409 | `SEQUENCE_CONFLICT` | client state stale |
| 409 | `INVALID_TRANSITION` | aksi tidak sah untuk state sekarang |
| 409 | `ROUND_ALREADY_RESOLVED` | retry dengan command baru setelah resolved |
| 410 | `MATCH_EXPIRED` | match kedaluwarsa |
| 422 | `INVALID_CONFIGURATION` | setup tidak valid |
| 429 | `RATE_LIMITED` | terlalu banyak request |

Error response tidak boleh membawa answer key sebelum Reveal.

### 14.6 Authorization matrix

| Aksi | Host match | Admin | Guru lain | Siswa |
|---|---:|---:|---:|---:|
| Daftar pack aktif | Ya | Ya | Ya | Tidak untuk v1 |
| Create match | Ya | Ya | Ya, menjadi host baru | Tidak |
| Snapshot match | Ya | Ya | Tidak | Tidak |
| Lifecycle mutation | Ya | Ya | Tidak | Tidak |
| Observation | Ya | Ya | Tidak | Tidak |
| Report | Ya | Ya | Tidak | Tidak |

Policy harus memeriksa ownership pada setiap endpoint, termasuk route langsung.

### 14.7 Rate limit default

| Kelompok | Default |
|---|---:|
| daftar pack | 60 request/menit/user |
| create match | 10 request/menit/user |
| snapshot | 180 request/menit/user+match |
| lifecycle mutation | 60 request/menit/user+match |
| observation | 30 request/menit/user+match |
| report | 30 request/menit/user+match |

Nilai produksi dapat dipersempit berdasarkan pilot, tetapi tidak boleh dinaikkan tanpa memeriksa kapasitas dan abuse log. Respons 429 harus memakai pesan recovery dan tidak mengubah state match.

---

## 15. State Machine

### 15.1 Match

```text
setup
  └── ready
        └── playing ⇄ paused
              ├── finished
              └── cancelled

setup/ready/paused ──> cancelled
expired non-finished match ──> cancelled
```

Aturan:

- `ready` berarti konfigurasi server sudah valid; camera readiness tetap client-local.
- `playing` hanya setelah Host start.
- `finished` immutable selain membuat rematch baru.
- `rematch` membuat match baru dengan settings yang sama; tidak membuka kembali record lama.

### 15.2 Round

```text
queued
  └── countdown
        └── answering
              └── locked
                    ├── revealed
                    └── skipped

countdown/answering/locked ──> skipped
```

Aturan waktu:

- countdown 3 detik memakai timestamp server;
- `answering.expires_at` adalah otoritas;
- server `sync()` mengubah answering yang expired menjadi locked;
- Reveal hanya sah dari locked;
- Next hanya sah dari revealed/skipped;
- round terakhir yang selesai mengakhiri match bila question limit tercapai.

### 15.3 Camera client

```text
idle → requesting → streaming
          ├── denied
          ├── unavailable
          └── error

streaming → ended
streaming → idle (stop/switch/unmount/finish)
denied/unavailable/error/ended → requesting
semua error state → no-camera mode
```

Camera state tidak mengubah answer state server secara otomatis.

### 15.4 UI session

```text
bootstrapping → setup → permission → calibration → practice → match → report
                    └──────────────────────> no-camera calibration
```

### 15.5 Illegal transition behavior

- Client men-disable tombol yang tidak sah.
- Server tetap menolak direct HTTP request yang tidak sah.
- Setelah 409, client mengambil snapshot terbaru dan menampilkan state server.
- Jangan mencoba “memperbaiki” conflict dengan mengulang mutation menggunakan command ID baru.

---

## 16. Privasi dan Keamanan Kamera

### 16.1 Prinsip mutlak

1. Kamera hanya diminta pada Camera Host setelah tindakan guru.
2. `audio` selalu `false`.
3. Tidak ada MediaRecorder.
4. Tidak ada screenshot/frame capture.
5. Tidak ada upload video/frame/landmark.
6. Tidak ada penyimpanan IndexedDB/localStorage untuk media.
7. Tidak ada face detection/recognition.
8. Tidak ada analytics pihak ketiga pada halaman Camera Host.
9. Kamera berhenti saat match selesai, dibatalkan, halaman ditutup, atau component unmount.
10. UI selalu menunjukkan status **Kamera aktif** saat stream berjalan.

### 16.2 Header produksi

Origin UtiPlay harus mengirim minimal:

```text
Permissions-Policy: camera=(self), microphone=()
```

CSP harus membatasi script dan connect source ke origin UtiPlay/UtiClass yang disetujui. Jangan memakai wildcard untuk camera, connect, frame, atau script.

Karena UtiPlay adalah SPA, permission policy berlaku pada response shell. Keamanan utama tetap berasal dari tidak adanya pemanggilan kamera di launcher/game lain dan audit kode Camera Host.

### 16.3 Network audit acceptance

Saat camera aktif, pemeriksaan DevTools/network harus membuktikan:

- tidak ada request berisi binary image/video;
- tidak ada base64 frame dalam JSON;
- tidak ada websocket media;
- tidak ada request microphone;
- API hanya membawa lifecycle, question state, dan angka observation anonim.

### 16.4 Logging

Log server dilarang memuat:

- question answer sebelum kebijakan aplikasi mengizinkan;
- nama siswa;
- device ID;
- camera label lengkap bila mengandung identitas perangkat;
- frame/video/audio;
- raw CSRF/session/handoff token.

---

## 17. Konten dan Starter Pack

### 17.1 Kontrak konten

Setiap soal:

- memiliki tepat dua opsi yang sama-sama masuk akal;
- hanya memiliki satu jawaban benar yang tidak ambigu;
- dapat dibaca dan dipilih dalam timer yang ditentukan;
- tidak memakai trik arah kiri/kanan;
- tidak mengandung data sensitif atau mempermalukan;
- mempunyai explanation maksimal dua kalimat;
- memiliki bahasa yang telah direview;
- bila memakai gambar, memiliki alt text dan provenance/lisensi yang tercatat.

### 17.2 Starter pack v1

Slug: `english-ix-quick-review`  
Nama: **English IX — Quick Review**  
Jumlah target: 20 soal aktif  
Jumlah per match default: 10  
Media: text-only pada pilot pertama  
Bahasa instruksi: campuran Indonesia/English yang ringkas  
Kesulitan: 1–2 untuk onboarding  

Cakupan awal:

- simple present agreement;
- simple past forms;
- present perfect dasar;
- comparative/superlative;
- passive voice dasar;
- modal obligation/advice;
- conjunction/cause-effect;
- vocabulary in context;
- short functional expressions;
- factual reading micro-prompts.

### 17.3 Seed content baseline

Seeder Fase 3 harus membuat 20 soal. Daftar berikut adalah baseline yang harus melalui review guru sebelum `is_active=true` di pilot:

| No. | Pertanyaan | A | B | Benar | Penjelasan singkat |
|---:|---|---|---|:---:|---|
| 1 | Choose the correct sentence. | She goes to school every day. | She go to school every day. | A | A singular subject uses **goes**. |
| 2 | Past form of “go” is … | goed | went | B | **Went** is the irregular past form. |
| 3 | Choose the correct sentence. | They was happy yesterday. | They were happy yesterday. | B | **They** uses **were**. |
| 4 | Comparative form of “good” is … | better | gooder | A | **Better** is the irregular comparative. |
| 5 | Choose the correct sentence. | Rina has finished her homework. | Rina have finished her homework. | A | A singular subject uses **has**. |
| 6 | “The letter was written by Sinta” is … | active voice | passive voice | B | The subject receives the action. |
| 7 | You ___ wear a helmet when riding a motorcycle. | might | must | B | **Must** expresses strong obligation. |
| 8 | “Because” introduces … | a reason | a contrast | A | **Because** gives a reason. |
| 9 | Choose the correct sentence. | He is more tall than me. | He is taller than me. | B | The comparative of **tall** is **taller**. |
| 10 | A person who teaches students is a … | teacher | farmer | A | A teacher teaches students. |
| 11 | Choose the correct question. | Did you visited Bali? | Did you visit Bali? | B | After **did**, use the base verb. |
| 12 | “You should see a doctor” expresses … | advice | prohibition | A | **Should** commonly gives advice. |
| 13 | Choose the correct sentence. | The books is on the table. | The books are on the table. | B | Plural **books** uses **are**. |
| 14 | Opposite of “dangerous” is … | difficult | safe | B | **Safe** is the opposite of dangerous. |
| 15 | “Although it rained, we played outside” shows … | contrast | purpose | A | **Although** introduces contrast. |
| 16 | Choose the correct sentence. | I have lived here since two years. | I have lived here for two years. | B | **For** is used with a duration. |
| 17 | The superlative form of “small” is … | the smallest | the smaller | A | Superlative uses **the smallest**. |
| 18 | “Could you help me, please?” is … | a warning | a polite request | B | **Could you…?** makes a polite request. |
| 19 | Choose the correct sentence. | The room is cleaned every day. | The room cleans every day. | A | The first sentence is the correct passive form. |
| 20 | If you do not know a word, you can use a … | dictionary | calendar | A | A dictionary explains words. |

Distribusi baseline sudah seimbang: 10 jawaban A dan 10 jawaban B. Seeder harus mempertahankan pasangan opsi dan correct option yang benar; urutan soal boleh diacak per match agar pola tidak mudah ditebak.

### 17.4 Content acceptance

Pack baru dapat diberi `pilot_ready=true` hanya bila:

- 20/20 soal lulus review bahasa dan correctness;
- distribusi A/B seimbang atau mendekati seimbang;
- tidak ada tiga correct option sama berturut-turut pada urutan non-shuffle;
- teks muat pada target 1024×600 tanpa mengecil di bawah ukuran aman;
- timer 8 detik cukup pada dry run;
- explanation tidak membocorkan jawaban sebelum Reveal;
- seed idempotent dan tidak menduplikasi pack.

---

## 18. Laporan Minimum

Laporan Host setelah match memuat:

- match public ID;
- nama pack;
- mode;
- waktu setup dan durasi;
- jumlah soal direncanakan/dimainkan/revealed/skipped;
- jumlah correct side A dan B;
- observation aggregate bila diaktifkan;
- jumlah pause/reconnect server bila tersedia;
- status selesai/cancelled/expired;
- privacy declaration: tidak ada nama siswa, jawaban individual, foto, video, atau audio.

Laporan tidak memuat:

- nama pemenang;
- daftar siswa benar/salah;
- frame camera;
- koordinat siswa;
- nilai rapor;
- leaderboard.

Export PDF/Excel bukan bagian MVP. Tampilan web dan print stylesheet sederhana cukup untuk rilis terbatas.

---

## 19. Realtime, Jaringan, dan Recovery

### 19.1 Transport v1

- Reuse conditional snapshot polling dari fondasi UtiPlay.
- Interval target 1 detik saat match aktif.
- `after_sequence` yang sama mengembalikan 204.
- Lifecycle command segera mengembalikan snapshot baru.
- WebSocket bukan syarat MVP karena hanya ada satu Host client.

### 19.2 Policy reconnect

- Satu request gagal tidak langsung menyatakan game offline permanen.
- UI masuk `reconnecting` setelah ambang kegagalan berurutan yang sama atau lebih baik daripada policy Word Pull yang sudah diuji.
- Feed kamera tetap lokal dan tidak dihentikan oleh gangguan API singkat.
- Semua tombol lifecycle dikunci saat state server tidak pasti.
- Setelah reconnect, server snapshot menang atas local state.
- Timer menggunakan `server_time` dan timestamps untuk menghindari drift.

### 19.3 Recovery wajib

Uji skenario:

- refresh di Setup;
- refresh saat Countdown;
- refresh saat Answering;
- refresh saat Locked;
- refresh saat Reveal;
- network offline lalu online saat Answering;
- double click Lock/Reveal/Next;
- retry timeout dengan command ID sama;
- tab background lalu foreground;
- camera track ended ketika server match masih aktif;
- server session expired saat camera aktif.

Tidak satu pun skenario boleh menggandakan ronde atau mengungkap answer key terlalu awal.

---

## 20. Strategi Pengujian

### 20.1 Frontend unit/component

Wajib mencakup:

- registry memuat dua game dan lazy loader benar;
- URL Word Pull lama tetap bekerja;
- Pick A Side tidak memuat controller;
- reducer/state machine menolak transition ilegal;
- A selalu kiri dan B selalu kanan;
- mirror hanya membalik video, bukan label/overlay;
- timer dan server timestamp;
- Reveal tidak muncul tanpa resolution server;
- No-Camera Mode menjalankan seluruh lifecycle;
- permission denied/not found/not readable/track ended;
- switch camera menghentikan track lama;
- unmount/finish/pagehide menghentikan seluruh track;
- audio selalu false;
- retry command memakai command ID sama;
- 204 mempertahankan snapshot terakhir;
- reduced motion dan mute;
- preferensi mirror/mute boleh disimpan sebagai boolean lokal; video, device ID, atau camera label tidak boleh disimpan;
- tidak ada import Phaser pada chunk Pick A Side.

### 20.2 Backend feature/unit

Wajib mencakup:

- hanya guru/admin dapat membuat match;
- guru lain/siswa tidak dapat membaca atau memutasi match;
- ownership dicek pada semua direct endpoint;
- validasi mode, timer, question limit, dan pack readiness;
- snapshot question dibuat dan tidak berubah saat pack diedit;
- correct option/explanation tidak bocor sebelum Reveal;
- transition match dan round valid/invalid;
- expiry mengunci round/membatalkan match secara otoritatif;
- command idempotency untuk semua mutation;
- sequence conflict 409 aman;
- duplicate Lock/Reveal/Next tidak menggandakan state;
- skip tidak menghitung eliminasi;
- observation menolak angka negatif, angka tak masuk akal, dan data selain integer;
- report tidak memiliki nama/ID siswa/media;
- prune 90 hari/18 bulan;
- rate limit dan CSRF;
- regresi seluruh test UtiClass, Duel Rasi, Quiz, Arena, Live Arena, dan Team Quest yang relevan.

### 20.3 E2E browser otomatis

Tambahkan Playwright pada fase hardening, bukan pada vertical slice pertama. Gunakan fake media stream Chromium untuk:

1. permission granted;
2. permission denied;
3. fake camera + calibration;
4. practice round penuh;
5. 10-round Survival sampai Finish;
6. skip ambiguous question;
7. refresh/reconnect/idempotent retry;
8. No-Camera Mode;
9. reduced motion;
10. legacy Word Pull launcher/host smoke.

Fake camera membuktikan flow browser, bukan kualitas perangkat nyata.

### 20.4 Device/manual matrix

Minimal:

| Lingkungan | Skenario |
|---|---|
| Chrome Windows + internal webcam | 1366×768 dan 1280×720 |
| Edge Windows + internal webcam | permission, fullscreen, refresh |
| Chrome Windows + USB webcam | camera selection/switch |
| Proyektor/TV 1920×1080 | keterbacaan dari belakang kelas |
| Laptop pendek 1024×600 | tidak ada kontrol penting terpotong |
| Cahaya terang dan redup | feed tetap dapat dipakai manual |
| Permission denied | fallback tanpa dead-end |
| Kamera dicabut | track-ended recovery |
| Jaringan terputus | feed lokal bertahan, controls locked |
| 6–20 siswa | framing, keselamatan, mirror, keterbacaan |

### 20.5 Quality gates per fase kode

Frontend UtiPlay:

```bash
npm run lint
npm run typecheck
npm test -- --run
npm run build
git diff --check
```

Backend UtiClass memakai quality script repo terbaru. Bila tidak ada satu command gabungan, minimal jalankan formatter/lint, static analysis, targeted test UtiPlay, dan full regression suite yang tersedia. Catat command serta jumlah test/assertion yang benar-benar berjalan.

---

## 21. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Siswa salah memahami kiri/kanan akibat mirror | Eliminasi tidak adil | Calibration wajib; A/B mengikuti layar; mirror hanya video |
| Permission kamera ditolak | Game tidak mulai | No-Camera Mode setara; retry/device selector |
| Kamera sibuk/rusak | Feed hilang | Error spesifik, switch camera, fallback |
| Siswa saling menutupi | Sulit melihat posisi | MVP tidak memakai CV; guru menjadi adjudicator |
| Ruang sempit/licin | Cedera | Safety checklist, berjalan saja, kelompok bergiliran |
| Anak yang salah merasa dipermalukan | Engagement turun | istilah Zona Penonton, Practice Mode, tidak menampilkan identitas |
| Correct answer bocor | Fairness rusak | server snapshot filtering + regression test |
| Double click/retry | Ronde lompat ganda | command ID + expected sequence + transaction/lock |
| Refresh saat ronde | State hilang | authoritative snapshot + match query parameter |
| Kamera terus hidup setelah game | Risiko privasi | explicit stop, unmount/pagehide cleanup, automated test |
| Video terunggah tanpa sengaja | Insiden privasi | no recorder/canvas/upload, network audit, CSP |
| Backend branch UtiPlay tertinggal | Konflik/regresi UtiClass | Fase 0 rekonsiliasi wajib sebelum migrasi baru |
| CSS global merusak Duel Rasi | Regresi visual | scoped CSS file/class root + legacy smoke tests |
| Soal terlalu panjang/ambigu | Siswa terlambat/salah | content review, dry run, skip command |
| Laptop lemah | Feed patah | DOM overlay, ideal constraints dengan fallback, tanpa Phaser/CV |
| Push dianggap deployment | Produksi tidak lengkap | verifikasi branch pair, migration, headers, live camera separately |

---

## 22. Fase Implementasi dan Checkpoint

### Fase 0 — Rekonsiliasi Fondasi dan Isolasi Branch

**Tujuan:** memastikan pekerjaan dimulai dari repo yang benar dan backend UtiPlay tidak tertinggal dari UtiClass main.

Pekerjaan:

- verifikasi `git status`, remote, branch, dan commit kedua repo;
- lindungi perubahan lokal `src/styles/app.css`; jangan stash/drop tanpa persetujuan pemilik;
- buat branch kerja UtiPlay `codex/pick-a-side-camera-quiz` dari `main` terbaru;
- buat branch UtiClass `codex/utiplay-platform-reconcile` dari `main` terbaru;
- integrasikan `feature/utiplay-backend` dengan merge non-destructive `--no-ff` ke branch rekonsiliasi; jangan rewrite branch historis;
- review konflik routes, middleware, providers, config, migrations, dan tests;
- jalankan seluruh quality gates existing;
- catat mapping deployment frontend/backend supaya pasangan branch tidak terpisah;
- buat `docs/pick-a-side/PHASE-0-CHECKPOINT.md`.

Acceptance:

- [x] tidak ada perubahan milik sesi lain yang masuk commit;
- [x] backend UtiPlay lama tersedia di atas UtiClass main terbaru;
- [x] Duel Rasi online contract tetap lulus;
- [x] full UtiClass suite yang tersedia lulus atau failure baseline terdokumentasi dan tidak disebabkan branch;
- [x] belum ada migrasi Pick A Side pada fase ini;
- [x] status Git dan commit hash kedua repo dicatat.

Evidence historis Fase 0 tercatat di `docs/pick-a-side/PHASE-0-CHECKPOINT.md`.

**Larangan:** jangan mulai UI kamera atau migrasi baru sebelum Fase 0 lulus.

### Fase 1 — Registry, Launcher, dan Vertical Slice Kamera Lokal

**Tujuan:** membuktikan game kedua dapat dibuka dan satu ronde lokal berjalan tanpa backend baru.

Pekerjaan:

- ubah launcher agar merender semua game registry;
- tambahkan capability camera/fullscreen;
- pertahankan URL Word Pull lama;
- lazy-load module Pick A Side;
- buat mock pack minimal lima soal;
- implementasikan Setup → Permission → Calibration → Practice → Countdown → Answering → Lock → Reveal → Next → Finish;
- implementasikan `use-camera-stream` dan No-Camera Mode;
- gunakan state machine lokal murni;
- buat scoped CSS;
- tambah unit tests registry, routing, state, dan cleanup camera;
- buat `docs/pick-a-side/PHASE-1-CHECKPOINT.md`.

Acceptance:

- [x] launcher menampilkan Duel Rasi dan Pick A Side;
- [x] membuka launcher tidak meminta kamera;
- [x] camera prompt hanya muncul setelah tombol guru;
- [x] video lokal tidak menyebabkan network upload;
- [x] A kiri/B kanan dan mirror benar;
- [x] lima ronde mock dapat selesai tanpa backend;
- [x] No-Camera Mode dapat menyelesaikan flow yang sama;
- [x] seluruh quality gate frontend lulus;
- [x] Word Pull smoke test lulus.

### Fase 2 — Kamera, Kalibrasi, Keselamatan, dan Fallback Lengkap

**Tujuan:** membuat pengalaman satu perangkat layak diuji di ruang kelas secara lokal.

Pekerjaan:

- implementasikan device enumeration setelah permission;
- switch camera dengan cleanup;
- fullscreen dan fallback;
- calibration checklist, mirror, framing guide, center zone;
- overlay Answering/Lock/Reveal/Resetting;
- copy privasi/keselamatan final;
- audio preference dan reduced motion;
- keyboard navigation dan focus management;
- layout target empat resolusi;
- track-ended/pagehide/unmount cleanup;
- manual network audit tanpa upload;
- buat `docs/pick-a-side/PHASE-2-CHECKPOINT.md`.

Acceptance:

- [x] internal/USB camera dapat dipilih dan diganti;
- [x] track lama selalu berhenti saat switch/finish/unmount;
- [x] semua error camera memiliki jalan keluar;
- [x] overlay tidak hanya mengandalkan warna;
- [x] tidak ada horizontal/vertical scroll pada target stage fullscreen;
- [x] kontrol guru tetap dapat diakses pada 1024×600;
- [x] network audit membuktikan tidak ada media upload;
- [x] kamera tidak aktif setelah meninggalkan game.

### Fase 3 — Konten, Data, Autentikasi, dan API UtiClass

**Tujuan:** mengganti mock state dengan fondasi backend terotorisasi tanpa mengaktifkan seluruh lifecycle online sekaligus.

Pekerjaan backend:

- buat migrations/model/policy/request untuk tabel pada Bagian 13;
- tambahkan rate limiter terpisah;
- seed pack `english-ix-quick-review` dengan distribusi 10 A/10 B;
- review dan tandai pilot readiness;
- implementasikan packs, create match, dan snapshot;
- pastikan one-time handoff lama tetap dipakai;
- filter answer key sebelum Reveal;
- tambahkan tests authorization, validation, snapshot, leakage, dan seed idempotency.

Pekerjaan frontend:

- tambah `pick-a-side-api.ts`;
- bootstrap session melalui shared UtiClass session flow;
- load pack dari backend;
- create match dan simpan `match` pada URL;
- tampilkan error autentikasi dan return-to-login yang jelas;
- pertahankan mock mode hanya untuk test/dev eksplisit, bukan fallback diam-diam di produksi.

Acceptance:

- [x] create match hanya untuk guru/admin;
- [x] snapshot hanya dapat dibuka host/admin;
- [x] answer key tidak muncul sebelum Reveal;
- [x] refresh Setup/Ready memulihkan match;
- [x] seed tidak menduplikasi data;
- [x] frontend dan backend targeted tests lulus;
- [x] UtiClass regression suite dan Word Pull tests tetap lulus;
- [x] API contract aktual dicatat di `docs/pick-a-side/PHASE-3-API-CONTRACT.md`;
- [x] checkpoint Fase 3 selesai.

### Fase 4 — Lifecycle Online, Idempotensi, Recovery, dan Laporan

**Tujuan:** menjadikan server otoritas penuh untuk ronde dan menghasilkan match yang dapat dipulihkan.

Pekerjaan:

- implementasikan Ready/Start/Lock/Reveal/Skip/Observation/Next/Pause/Resume/End/Rematch;
- implementasikan transaction, row lock, command ID, expected sequence;
- implementasikan timer/expiry server dan sync;
- conditional polling 1 detik/204;
- recovery 401/403/409/410/429/network timeout;
- report minimum tanpa data pribadi;
- prune command dan scheduler;
- frontend optimistic UI hanya untuk feedback tombol, bukan state otoritatif;
- tambah full lifecycle tests dan local multi-refresh E2E;
- buat `docs/pick-a-side/PHASE-4-CHECKPOINT.md`.

Acceptance:

- [x] double click/retry memakai `command_id` stabil dan tidak menggandakan ronde;
- [x] refresh pada setiap state memulihkan reducer, ronde, dan timer dari snapshot server pada automated/local acceptance;
- [x] server expiry mengunci jawaban dan UI mengikuti waktu server;
- [x] Reveal selalu berasal dari `correct_option` server tanpa fallback lokal;
- [x] report lengkap, konsisten dengan match, dan bebas identitas/media;
- [x] prune policy teruji;
- [x] disconnect tidak menghentikan camera feed lokal;
- [x] reconnect menyelaraskan ke server tanpa local override pada automated/local acceptance;
- [ ] seluruh component, integration, concurrency, dan E2E lifecycle test lulus.

Acceptance Fase 4 dibuka kembali oleh audit 23 September 2026. Penyelesaiannya dilacak sebagai R1 dan bagian R2 dalam `REPAIR-CHECKLIST.md`.

### Fase 5 — Accessibility, Browser/Device QA, dan Hardening

**Tujuan:** membuktikan kualitas di browser dan perangkat, bukan hanya unit test/build.

Pekerjaan:

- tambah Playwright fake camera suite;
- jalankan manual matrix Chrome/Edge/internal/USB/proyektor;
- uji 1024×600, 1280×720, 1366×768, 1920×1080;
- audit keyboard, focus, screen reader labels, contrast, non-color cues;
- audit reduced motion dan mute;
- uji memory/track cleanup 10 siklus;
- ukur lazy chunk dan pastikan Phaser tidak dimuat;
- uji permission header/CSP pada environment release candidate;
- threat/privacy review dan DevTools network evidence;
- buat `docs/pick-a-side/PHASE-5-CHECKPOINT.md`.

Acceptance:

- [ ] Playwright fake-camera suite berjalan dan lulus di repository;
- [ ] device matrix memiliki bukti browser/perangkat nyata, bukan simulasi saja;
- [ ] tidak ada camera/media leak berdasarkan network dan track-cleanup evidence;
- [ ] tidak ada critical accessibility defect;
- [ ] performance target terpenuhi atau fallback tercatat;
- [x] tidak ada regresi launcher/Duel Rasi berdasarkan automated regression gate;
- [x] camera permission header benar pada document origin production (`camera=(self)`, `microphone=()`).

Acceptance Fase 5 dibuka kembali karena checkpoint lama belum membuktikan repo-native browser E2E, seluruh device matrix, dan header pada document `play.utiverse.app`.

### Fase 6 — Starter Pack, Pilot Kelas, dan Tuning

**Tujuan:** menjalankan satu pilot kelas terkontrol dan mengubah angka berdasarkan bukti.

Baseline pilot:

- satu guru;
- 6–20 siswa aktif;
- satu laptop dan satu proyektor;
- Chrome atau Edge;
- pack English IX Quick Review;
- Survival;
- 10 soal;
- 8 detik;
- mirror hasil Calibration;
- observation count nonaktif agar flow cepat;
- sesi 8–12 menit termasuk setup.

Lembar observasi mencatat tanpa nama siswa:

- waktu setup;
- perangkat/browser/camera;
- jumlah siswa aktif;
- apakah A/B dipahami;
- jumlah salah arah akibat mirror;
- keterbacaan soal;
- timer terlalu cepat/cukup/lambat;
- pause/reconnect/camera error;
- insiden keselamatan;
- respons siswa/guru;
- soal ambigu yang harus di-skip.

Acceptance:

- [x] 20/20 soal lulus review guru;
- [ ] pilot kelas nyata dilakukan dengan persetujuan dan kondisi sekolah yang sesuai;
- [ ] tidak ada data pribadi pada catatan pilot nyata;
- [ ] tidak ada insiden keselamatan/privasi pada pilot nyata;
- [ ] metrik pilot nyata dibandingkan dengan target Bagian 5.2;
- [ ] tuning timer/copy/layout dicatat berbasis bukti pilot nyata;
- [ ] keputusan `GO`, `GO WITH FIXES`, atau `NO-GO` ditulis setelah pilot nyata;
- [ ] setiap no-go defect diselesaikan dan diuji ulang sebelum penutupan R4.

Simulasi Fase 6 tetap berguna sebagai persiapan, tetapi tidak menggantikan pilot kelas nyata.

### Fase 7 — Rilis Terbatas dan Verifikasi Produksi

**Tujuan:** merilis pasangan frontend/backend yang cocok dan membuktikan game bekerja pada origin produksi.

Pekerjaan:

- pastikan branch UtiPlay dan UtiClass yang cocok sudah direview;
- backup database sesuai prosedur UtiClass;
- deploy backend/migrations/config/scheduler;
- deploy frontend UtiPlay;
- set HTTPS, CORS allowlist, session secure cookie, CSRF, Permissions-Policy, CSP;
- seed pack pilot secara idempotent;
- jalankan smoke auth/create/calibration/practice/reveal/report/prune;
- uji kamera nyata dari origin production;
- verifikasi camera berhenti setelah finish;
- verifikasi Duel Rasi dan UtiClass core flows;
- siapkan rollback aplikasi dan migration yang aman;
- buat `docs/pick-a-side/PHASE-7-CHECKPOINT.md`.

Acceptance:

- [ ] source frontend/backend repair release parity terbukti;
- [ ] deployment workflow repair release sukses;
- [ ] migrations repair berhasil dan backup tersedia, atau dinyatakan tidak ada migration;
- [x] HTTPS/camera prompt bekerja di production pada browser tepercaya berdasarkan smoke manual pemilik produk;
- [x] Permissions-Policy dan CSP benar pada document origin `play.utiverse.app`;
- [ ] tidak ada media upload pada production network audit;
- [x] full smoke flow terautentikasi Survival berhasil tanpa fallback Demo Lokal;
- [ ] Duel Rasi/UtiClass tidak regresi setelah repair release;
- [ ] rollback plan repair release terdokumentasi dan siap dipakai;
- [ ] rilis tetap dibatasi pada kelompok pilot sampai R4 selesai.

Deployment awal tetap tercatat sebagai bukti historis. Fase 7 baru ditutup lagi setelah candidate R4 lolos smoke terautentikasi dan evidence produksi yang dapat dipercaya.

### Fase 8 — Deteksi Zona Anonim, Opsional Pasca-MVP

**Status:** bukan bagian Definition of Done MVP dan tidak boleh dimulai sebelum Fase 6 menghasilkan GO.

Tujuan riset:

- mendeteksi pusat tubuh anonim dan menghitung jumlah orang di A/B;
- seluruh inference terjadi lokal di browser;
- tidak mengenali wajah/nama dan tidak menyimpan landmark;
- hasil hanya membantu guru, tidak menjadi hakim eliminasi tunggal.

Candidate teknologi: MediaPipe Pose Landmarker Web melalui dynamic import terpisah.

Go/no-go riset:

- diuji pada 6–10 siswa, berbagai tinggi/cahaya/occlusion;
- beban CPU tidak menurunkan feed di bawah target minimum;
- false zone classification di bawah 5% pada skenario uji terkontrol;
- UI selalu menyatakan **perkiraan** dan menyediakan manual override;
- tidak ada network request yang membawa frame/landmark;
- model/detector tidak dimuat bila fitur dimatikan.

Jika target tidak tercapai, fitur dibatalkan tanpa memengaruhi MVP manual.

Pengenalan wajah, persistent tracking identity, atau penyimpanan biometrik tetap dilarang.

---

## 23. Acceptance Criteria Produk MVP

### 23.1 Produk

- [x] Pick A Side muncul sebagai game kedua di launcher UtiPlay.
- [x] Guru masuk dan menyelesaikan flow produksi dengan identitas UtiClass yang sama.
- [x] Tidak diperlukan ponsel siswa.
- [x] Survival dan Practice dapat dipilih dan dimainkan end-to-end pada automated/local acceptance; Survival juga lulus smoke production.
- [x] Game berfungsi dengan dan tanpa kamera.
- [x] Laporan minimum lengkap tersedia tanpa identitas siswa.

### 23.2 Correctness

- [x] A selalu berada di kiri layar dan B di kanan.
- [x] Mirror tidak membalik label/logic.
- [x] Correct option tidak bocor sebelum Reveal.
- [x] Server menjadi satu-satunya otoritas lifecycle dan timer.
- [x] Idempotent retry memakai command ID stabil dan tidak menggandakan transition.
- [x] Refresh/reconnect memulihkan reducer, ronde, timer, dan sequence yang sama pada automated/local acceptance.
- [x] Soal skip tersedia dari Host dan tidak mengeliminasi siapa pun.

### 23.3 Kamera dan privasi

- [x] Permission hanya diminta setelah gesture.
- [x] Audio tidak pernah diminta.
- [x] Tidak ada rekaman, frame capture, upload, atau storage media.
- [x] Track berhenti pada finish/cancel/unmount/pagehide.
- [x] Permission denied/unavailable memiliki fallback.
- [x] Production document headers mengizinkan camera self dan menolak microphone.

### 23.4 UX, accessibility, keselamatan

- [x] Pertanyaan dan opsi terbaca dari belakang kelas.
- [x] Benar/salah dibedakan dengan warna, ikon, teks, dan posisi.
- [x] Reduced motion, mute, keyboard, dan focus states bekerja.
- [x] Calibration dan safety checklist tidak dapat dilewati pada match pertama.
- [x] UI menggunakan istilah Zona Penonton, bukan label yang mempermalukan.
- [ ] Device/kelas pilot nyata tidak menemukan collision/safety issue.

### 23.5 Kompatibilitas

- [x] URL lama dan game Duel Rasi tetap bekerja.
- [x] Phaser tidak dimuat oleh Pick A Side.
- [ ] UtiClass core suite dan modul game existing tidak regresi pada candidate R4.
- [ ] Branch frontend/backend repair release cocok.
- [x] Deployment dan production camera terautentikasi diverifikasi terpisah dari push oleh smoke manual 30 September 2026.

---

## 24. Definition of Done Teknis

MVP v1.1 hanya boleh dinyatakan selesai bila semuanya benar:

1. Fase 0–3 memiliki bukti yang tetap valid dan R0–R4 memiliki checkpoint baru.
2. Semua acceptance criteria Bagian 23 dicentang berdasarkan hasil nyata.
3. Lint, typecheck, unit/component tests, build, backend static analysis, targeted tests, dan regression tests lulus.
4. Automated fake-camera E2E lulus.
5. Manual internal/USB camera dan Chrome/Edge QA lulus.
6. Pilot kelas menghasilkan GO atau GO WITH FIXES yang sudah diselesaikan.
7. Source parity frontend/backend terbukti.
8. Migrations, scheduler prune, HTTPS, CORS, session, CSRF, Permissions-Policy, dan CSP aktif di release environment.
9. Production smoke membuktikan kamera hanya lokal dan berhenti saat selesai.
10. Duel Rasi dan UtiClass tidak mengalami regresi.
11. Tidak ada perubahan lokal pengguna yang ikut commit tanpa izin.
12. Fase 8 boleh tetap belum dimulai.

Pada evidence refresh 30 September 2026, Definition of Done ini **masih belum terpenuhi**. Source/runtime correctness dan jalur produksi utama telah terbukti, tetapi repo-native fake-camera E2E, device matrix lengkap, production refresh/reconnect + network privacy audit, backend commit parity, rollback drill, serta pilot kelas nyata masih terbuka. Status hanya boleh menjadi selesai setelah `docs/pick-a-side/REPAIR-CHECKLIST.md` seluruhnya tertutup dengan evidence.

---

## 25. Decision Log

| Tanggal | Keputusan | Alasan |
|---|---|---|
| 2026-09-22 | Game ditempatkan sebagai modul kedua di repo UtiPlay | UtiPlay adalah game hub; UtiClass tetap identitas/backend |
| 2026-09-22 | Nama publik **Pick A Side** | Ringkas, mudah dipahami siswa, sesuai mekanik |
| 2026-09-22 | MVP hanya satu Camera Host | Mengurangi perangkat dan kompleksitas kelas |
| 2026-09-22 | A kiri dan B kanan selalu tetap | Menghindari kebingungan dan kebutuhan menghafal mapping |
| 2026-09-22 | Eliminasi dikelola guru | Pelacakan crowd belum cukup andal/adil |
| 2026-09-22 | Tidak ada face recognition atau media upload | Privasi siswa dan scope MVP |
| 2026-09-22 | React DOM/CSS, tanpa Phaser | Kamera/video adalah stage; engine game tidak diperlukan |
| 2026-09-22 | Backend memakai tabel game-specific | Menghindari pemaksaan model Word Pull dan regresi |
| 2026-09-22 | Survival + Practice adalah mode v1 | Memenuhi konsep utama dan kebutuhan inklusif |
| 2026-09-22 | Starter pack English IX text-only | Mempercepat pilot dan menghindari produksi aset sebelum flow stabil |
| 2026-09-22 | CV anonim dipindahkan ke Fase 8 | Tidak menahan MVP; hanya dilanjutkan bila pilot membutuhkannya |
| 2026-09-22 | Backend branch wajib direkonsiliasi lebih dahulu | Branch UtiPlay backend tertinggal dari UtiClass main |
| 2026-09-23 | Membuka PRD 1.1 Repair Release dan mengoreksi Fase 4–7 | Audit pascamerge menemukan gap server authority, recovery, API contract, browser/device evidence, pilot nyata, dan production smoke terautentikasi |
| 2026-09-23 | Production diperlakukan sebagai pilot terbatas sampai R4 | Bundle live cocok dengan source, tetapi keberadaan deployment tidak membuktikan seluruh acceptance MVP |

---

## 26. Template Handoff Setiap Fase

Salin template ini ke checkpoint fase:

```md
# Pick A Side — Phase N Checkpoint

Tanggal:
Status: not started / in progress / blocked / complete

## Tujuan fase

## Repo dan branch
- UtiPlay branch/commit awal:
- UtiPlay branch/commit akhir:
- UtiClass branch/commit awal:
- UtiClass branch/commit akhir:
- Perubahan lokal yang sengaja tidak disentuh:

## Keputusan yang dipakai dari PRD

## Implementasi
- File frontend:
- File backend:
- Migration/config/env:
- Perubahan API/protocol:

## Pengujian aktual
- Command:
- Hasil/jumlah test/assertion:
- Browser/device:
- Bukti network/privacy:

## Checklist acceptance fase
- [ ] ...

## Risiko/defect tersisa

## Batas klaim
- Local source:
- Remote Git:
- Deployment:
- Production/browser/camera:

## Langkah pertama fase berikutnya
```

### Aturan handoff ke AI berikutnya

AI berikutnya harus:

1. membaca PRD ini;
2. membaca checkpoint fase terakhir;
3. membaca `PRD-DUEL-RASI-WORD-PULL.md` hanya untuk batas kompatibilitas, bukan menyalin mekaniknya;
4. memeriksa `git status` dan `git diff` kedua repo;
5. memastikan perubahan lokal `src/styles/app.css` sudah dipahami sebelum edit/stage;
6. memeriksa perbedaan `UtiClass/main` dan backend UtiPlay sebelum migration/API;
7. mengerjakan hanya fase aktif;
8. tidak mengaktifkan Fase 8 lebih awal;
9. mencatat bukti dan batas klaim secara jujur.

---

## 27. Ringkasan Kontrak yang Tidak Boleh Hilang

Jika hanya satu bagian dapat dibaca saat handoff, pertahankan ini:

- Pick A Side adalah game kedua di **UtiPlay**, bukan modul pengganti Duel Rasi.
- **UtiClass** menjadi identity provider akun sekolah; authorization, content, state, session, dan report kini dimiliki backend **UtiPlay**, mengikuti kontrak pemisahan platform.
- Satu Host memakai webcam/proyektor; siswa tidak memakai controller.
- A selalu kiri layar; B selalu kanan layar; mirror hanya membalik video.
- MVP memakai guru sebagai adjudicator eliminasi.
- Tidak ada face recognition, rekaman, screenshot, audio, upload, atau penyimpanan media.
- Game wajib dapat berjalan tanpa kamera.
- React DOM/CSS digunakan; Phaser tidak dimuat.
- Backend memakai tabel game-specific dan command idempotency.
- Correct option tidak boleh bocor sebelum Reveal.
- Histori/runtime legacy UtiClass harus direkonsiliasi ke backend UtiPlay sebelum cutover; legacy dipertahankan untuk rollback sampai acceptance diterima.
- Fase 0–3 dan Repair R0–R4 menyelesaikan MVP v1.1; computer vision anonim tetap Fase 8 opsional.

### Evidence kelanjutan — 30 September 2026

Practice production **No-Camera** berhasil 5/5 ronde sampai finish/report resmi; refresh ronde locked dan report finished mempertahankan match. Ada timeout jaringan selama smoke, sehingga reconnect/409/device/privacy matrix tetap terbuka. Runner repo-native memiliki 11 tes browser lulus (4 slice Pick A Side lokal, 7 recovery Word Pull), serta 93 unit test dan lint/typecheck/build lulus. Detail dan batas bukti: `docs/platform/PRODUCTION-SMOKE-2026-09-30.md` dan `docs/pick-a-side/REPAIR-R3-CHECKPOINT.md`. Tidak ada commit/push/deploy candidate ini.

Kelanjutan R3 menambah tujuh recovery Pick A Side **API fixture** dan memperbaiki report outage yang menghapus UUID saat refresh finished. Candidate terbaru **18 E2E / 93 unit test lulus**, termasuk typecheck E2E; fix tetap lokal dan belum dideploy. Coverage fixture tidak menutup full auth/lifecycle backend live atau production/device acceptance.
