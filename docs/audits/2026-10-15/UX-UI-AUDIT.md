# Audit UX/UI UtiPlay — 15 Oktober 2026

Audit lokal pada commit `f088d87`. Tidak ada perubahan implementasi aplikasi dalam pekerjaan ini.

## Kesimpulan

Keluhan tentang ikon, font, Studio, dan top bar didukung bukti. UtiPlay belum memiliki aturan tampilan dan navigasi bersama yang diterapkan konsisten. Beranda, Studio, login, dan persiapan game masing-masing mengatur warna, tombol, logo, ukuran teks, dan header sendiri. Akibatnya, perpindahan halaman terasa seperti berpindah aplikasi.

Ada pula hambatan penggunaan: login tidak dapat dijangkau pada layar pendek, navigasi utama menghilang pada layar kecil, perpindahan tab dapat membuang perubahan editor, dan indikator koneksi dapat menyatakan tersambung ketika layanan gagal.

## Cakupan dan batas bukti

- Browser lokal: `http://127.0.0.1:5174/`, menggunakan browser Chromium di dalam Codex.
- Inspeksi visual: beranda, Studio, login, persiapan Word Pull online, dan persiapan Pick A Side.
- Ukuran yang diperiksa: desktop 1440×900; HP 390×844; beranda/Studio 320×740; login 320×568.
- Inspeksi kode: komponen akun untuk guest/authenticated/error, daftar paket, dua editor, stylesheet, dan ikon runtime.
- Backend lokal `http://127.0.0.1:8010` tidak dapat dijangkau. Tampilan akun yang sudah login, isi paket nyata, dan perilaku editor dinilai dari kode; belum diuji melalui sesi login aktif.
- Ukuran browser meniru viewport HP. Ini bukan pengujian perangkat fisik, kamera, OAuth, atau production.
- Temuan error layanan di bawah adalah kondisi lokal saat audit, bukan kesimpulan bahwa production sedang gagal.
- Tidak menjalankan suite test/build karena kode aplikasi tidak berubah. Bukti audit berupa inspeksi source, pengukuran DOM, dan screenshot.

P1 berarti perlu didahulukan karena menghalangi tindakan, berisiko kehilangan pekerjaan, atau memberikan status yang menyesatkan. P2 berarti masalah konsistensi dan kejelasan yang perlu masuk pembenahan desain.

## Temuan

### 01 — P1 — Tombol login terpotong dan tidak dapat digulir pada layar pendek

**Teramati di browser.** Pada 320×568, tombol **Lanjutkan dengan UtiClass** mulai pada y=568,31 dan berakhir pada y=620,31, seluruhnya di bawah viewport. Tinggi `.auth-shell` sekitar 730px, sedangkan root 568px. Scroll dengan roda/gestur tidak memindahkan halaman: `scrollY=0`, posisi tombol tetap.

Penyebab: `body` memakai `overflow: hidden`, tetapi `.auth-shell` tidak menyediakan area scroll sebagaimana `.platform-shell` dan `.studio-shell`.

Rujukan: `src/styles/app.css:28–38`, `src/auth/auth.css:1`. Bukti: [login 320×568](assets/login-320x568.png).

**Arah perbaikan:** berikan halaman login area scroll yang jelas, gunakan perataan atas ketika konten melebihi layar, dan pastikan seluruh provider login tetap dapat dicapai pada layar pendek/zoom teks.

### 02 — P1 — Navigasi utama hilang tanpa pengganti pada tablet/HP

**Teramati di browser dan kode.** Pada lebar ≤1040px, `.platform-nav` menjadi `display: none`; tidak ada tombol menu atau navigasi pengganti. Akses Studio di header ikut hilang. Pada 390×844, satu tautan Studio yang masih terlihat dalam alur halaman berada sekitar y=4294px dari posisi awal.

Rujukan: `src/styles/app.css:1077–1079`, `src/App.tsx:174–179,271`. Bukti: [beranda 390px](assets/home-390.png), [beranda desktop](assets/home-1440.png).

**Arah perbaikan:** pertahankan akses Game dan Studio pada HP melalui navigasi ringkas atau menu berlabel, dengan status halaman aktif yang jelas.

### 03 — P1 — Pergantian game/tab Studio melewati perlindungan perubahan belum disimpan

**Teridentifikasi dari kode; belum direproduksi dengan akun aktif.** Kedua editor memiliki `hasUnsavedChanges`, `beforeunload`, dan fungsi `exitEditor()` yang meminta konfirmasi. Namun, navigasi milik induk memanggil `switchGame()` atau `setTab(); closePack()` langsung. Perubahan state tersebut melepas editor tanpa memanggil `exitEditor()`; perpindahan internal ini juga tidak memicu `beforeunload`.

Rujukan: `src/studio/StudioPage.tsx:144–151,209,223`; `src/studio/PackEditor.tsx:85–101`; `src/studio/WordPullPackEditor.tsx:100–116`.

**Arah perbaikan:** gunakan satu pemeriksaan perubahan untuk tombol kembali, tab, pemilih game, dan navigasi keluar. Tawarkan Simpan / Buang perubahan / Tetap mengedit sesuai kemampuan form.

### 04 — P1 — Status Word Pull menampilkan “Tersambung” saat layanan gagal

**Teramati di browser.** Persiapan Word Pull menampilkan indikator hijau **Tersambung**, bersamaan dengan **Layanan akun belum tersedia** dan error backend tidak dapat dijangkau. Label saat ini hanya membedakan `reconnecting` dengan semua status lainnya.

Rujukan: `src/games/word-pull/WordPullOnlineHost.tsx:193–194`. Bukti: [Word Pull desktop](assets/word-pull-1440.png).

**Arah perbaikan:** tampilkan label berdasarkan status sesungguhnya. Sebelum sesi/koneksi terbentuk, jangan menampilkan status berhasil; error, guest, memeriksa, dan terhubung perlu dibedakan.

### 05 — P2 — Beranda, Studio, login, dan persiapan game memakai sistem visual terpisah

**Teramati di browser dan kode.** Beranda memakai hitam kebiruan dan tombol utama putih. Studio memakai latar ungu, tab kapsul, dan tombol gradien sian-kuning. Login memakai kartu navy dengan simbol U berbeda. Word Pull memakai CTA kuning, sedangkan Pick A Side memakai gradien sian-ungu.

Rujukan: `src/styles/app.css:1–24,43–65,388–418,2429–2448`; `src/studio/studio.css:1–27,127–166`; `src/auth/auth.css:1–12`; `src/games/pick-a-side/pick-a-side.css`.

Bukti: [beranda](assets/home-1440.png), [Studio](assets/studio-1440.png), [login](assets/login-1440.png), [Pick A Side](assets/pick-a-side-1440.png).

**Arah perbaikan:** satukan warna aplikasi, font, tombol, field, border, radius, focus, dan header. Warna tim/arena boleh khas tiap game, dengan kerangka aplikasi yang konsisten.

### 06 — P2 — Area akun berbentuk panel status, belum menjadi menu akun yang jelas

**Browser untuk error; kode untuk guest/login aktif.** Guest menampilkan judul **Masuk ke UtiPlay** ditambah tombol **Masuk**. Akun aktif memakai tanda centang sebagai avatar, nama, dan tombol **Keluar** langsung. Studio hanya menampilkan nama pengguna, tanpa menu akun atau logout yang sama.

Pada HP ≤560px, informasi akun beranda disembunyikan. Dalam kondisi backend gagal, yang tersisa hanya simbol **!** yang bukan tombol dan ditandai `aria-hidden`; pesan status tidak tersedia melalui teks yang terlihat. Pada akun aktif, nama ikut tersembunyi. Nama panjang juga belum memiliki batas/truncation yang eksplisit di header.

Rujukan: `src/auth/UtiClassSessionStatus.tsx:45–82`; `src/styles/app.css:239–303,1105–1109,2538–2562`; `src/studio/StudioPage.tsx:230–232`.

**Arah perbaikan:** guest cukup satu tombol Masuk. Akun aktif memakai avatar/inisial dan menu akun dengan akses Studio serta Keluar. Kondisi layanan gagal tetap memiliki label yang terbaca dan tindakan pemulihan. Gunakan komponen yang sama di beranda dan Studio.

### 07 — P2 — Tipografi tidak memiliki skala bersama; ada kontrol yang kembali ke font browser

**Kode dan pengukuran browser.** `Inter` disebut di CSS, tetapi tidak ada pemuatan font melalui `@font-face`, import font, link HTML, atau aset font di repo yang diperiksa. Hasilnya bergantung pada font yang tersedia di perangkat.

Ini bukan bukti bahwa setiap halaman sengaja memuat banyak keluarga font. Kesan berbeda terutama dipengaruhi ukuran, ketebalan, tracking, fallback perangkat, dan kontrol yang tidak mewarisi font. CSS memuat ketebalan 600, 700, 750, 800, 850, 880, 900, dan 950 tanpa skala token bersama.

Contoh nyata: teks Studio memakai stack Inter/system, tetapi tombol error **Coba lagi** memakai **Arial 13,33px** dengan tinggi **21,2px**. Tab Studio berukuran **16px**, sementara menu beranda ditetapkan **0,84rem** dan teks akun compact **0,68rem**. Metadata tertentu bahkan ditetapkan 0,5–0,56rem.

Rujukan: `src/styles/app.css:19,199,212,2551`; `src/studio/StudioPage.tsx:253`; `src/studio/studio.css:54–63`; `index.html`.

**Arah perbaikan:** pilih satu keluarga font yang dimuat secara eksplisit atau satu stack sistem yang disepakati; tetapkan token ukuran/weight/line-height; semua kontrol mewarisi font. Gunakan ukuran kecil secara terbatas, terutama untuk teks penjelas dan status penting.

### 08 — P2 — Ikon fungsi mencampur SVG, emoji, dan karakter teks

**Teridentifikasi dari kode dan sebagian tampilan.** Beranda memakai SVG outline dengan stroke 1,8; akun memakai `✓`, `↗`, `!`; runtime memakai emoji `🔇`/`🔊`, simbol `⛶`, dan karakter arah. Bentuk, warna, baseline, dan ketebalannya bergantung pada font/OS.

Rujukan: `src/App.tsx:16–65`; `src/styles/app.css:89–96`; `src/auth/UtiClassSessionStatus.tsx:48,62,75`; `src/games/word-pull/WordPullOnlineHost.tsx:188–191`; `src/games/pick-a-side/PickASideHost.tsx:920,931,957`.

**Arah perbaikan:** sediakan satu komponen ikon SVG dengan ukuran dan stroke baku untuk navigasi, audio, fullscreen, status, dan editor. Logo provider seperti Google tetap memakai bentuk resminya. Maskot tetap menjadi ilustrasi game.

### 09 — P2 — Identitas logo berubah di berbagai tempat

**Teramati di browser dan kode.** Beranda/Studio memakai U dengan orbit; login memakai U sederhana dengan bingkai; runtime memakai wordmark UtiPlay beraksen kuning; favicon berupa bintang emas. Pengguna tidak memperoleh satu penanda visual yang stabil saat berpindah halaman/tab.

Rujukan: `src/styles/app.css:172–200`; `src/auth/LoginPage.tsx:33`; `src/auth/auth.css:4`; `src/games/word-pull/WordPullOnlineHost.tsx:179`; `public/favicon.svg`.

**Arah perbaikan:** gunakan satu aset logo, varian wordmark/ikon yang diturunkan dari aset itu, dan favicon yang selaras.

### 10 — P2 — Header Studio menumpuk dua tingkat pilihan dengan hierarki setara

**Teramati di browser; daftar lengkap dari kode.** Logo, pemilih game, dan tab cakupan ditempatkan dalam satu header. Pada 390px header menjadi tiga baris. Pada 320px tingginya **241,6px**, label **Paket Saya** terlipat, dan grup tab memiliki scroll horizontal 277px dalam area 264px.

Kedua game juga mengubah pola pengelolaan: Pick A Side menampilkan Paket Saya/Publik/Organisasi tanpa pencarian/status filter setara; Word Pull menampilkan filter status dan pencarian di badan halaman. Fungsi berbeda ini belum dijelaskan oleh struktur halaman.

Rujukan: `src/studio/StudioPage.tsx:194–228,297–373`; `src/studio/WordPullStudioList.tsx:117–177`; `src/studio/studio.css:638–643`.

Bukti: [Studio 390px](assets/studio-390.png), [Studio 320px](assets/studio-320.png).

**Arah perbaikan:** header hanya berisi brand, navigasi aplikasi, dan akun; pemilih game serta filter menjadi toolbar konten. Bedakan pemilihan game, cakupan perpustakaan, dan status paket secara visual. Samakan pola daftar sesuai fitur yang benar-benar tersedia.

### 11 — P2 — Error dan konfirmasi belum mengikuti komponen aplikasi bersama

**Error teramati; konfirmasi dari kode.** Studio menampilkan tombol retry native yang sangat kecil, login memakai error cokelat dan retry berupa teks bergaris bawah, sementara runtime memakai panel/error dan tombol lain. Editor memakai `window.confirm` untuk perubahan belum disimpan dan hapus permanen. Top bar error tidak memiliki aksi coba lagi.

Rujukan: `src/studio/StudioPage.tsx:249–254`; `src/auth/auth.css:18–20`; `src/studio/PackEditor.tsx:98–101`; `src/studio/WordPullPackEditor.tsx:113–116,303`; `src/studio/WordPullStudioList.tsx:106`.

**Arah perbaikan:** gunakan pola bersama untuk loading, kosong, error, sukses, dialog konfirmasi, dan retry. Target sentuh tindakan penting perlu cukup besar; pesan harus menjelaskan apa yang gagal serta langkah berikutnya.

### 12 — P2 — Bahasa dan penjelasan akun belum mengikuti pengalaman produk saat ini

**Teramati di browser dan kode.** Beranda menekankan **Satu akun UtiClass** dan CTA **Mulai sebagai guru**, sedangkan halaman login mendukung Google untuk member publik. Source saat ini dan README menyatakan member dapat host paket publik, sehingga CTA guru menyempitkan persepsi siapa yang dapat bermain.

Label juga mencampur **Game library**, **Next in UtiPlay**, **Built for teachers**, **Draft**, **prompt**, dan istilah Indonesia. Editor Pick A Side menampilkan status/visibility mentah pada sebagian konteks daftar, sementara konteks lain memakai label terjemahan.

Rujukan: `src/App.tsx:155,204,230,245,261,268`; `src/auth/LoginPage.tsx:36–47`; `src/studio/StudioPage.tsx:31–36,342`; `src/studio/PackEditor.tsx:282`; `src/studio/WordPullStudioList.tsx:185–191`; `README.md:5,55–59`.

**Arah perbaikan:** tetapkan bahasa utama Indonesia, pertahankan nama game, dan sesuaikan istilah akun dengan kontrak Google/member/UtiClass yang sudah ada. Gunakan CTA yang menyatakan tindakan seperti Mulai bermain atau Siapkan sesi. Jangan mengubah otorisasi hanya untuk menyamakan tampilan.

## Arah desain yang disarankan

1. **Kerangka aplikasi bersama:** logo tetap, akses Game/Studio yang mudah ditemukan, satu tombol masuk atau menu akun. Navigasi HP tetap tersedia.
2. **Studio sebagai ruang kerja:** judul dan tindakan utama jelas; pemilih game serta filter di bawah header; daftar, pencarian, status, empty state, dan editor memakai pola bersama.
3. **Fondasi UI:** satu palet aplikasi, satu skala teks, satu set ikon SVG, dan komponen Button/Field/Tabs/Alert/Dialog/AccountMenu. Warna game digunakan di arena dan materi permainan.
4. **Prioritas beranda:** pertahankan identitas produk sambil mempercepat akses ke koleksi game dan Studio. Ruang hero desktop saat ini sangat besar; pada HP, koleksi masih berada setelah hero, pratinjau, dan blok prinsip.
5. **Kontrak tindakan:** satu pemeriksaan perubahan editor, satu sumber status koneksi, dan area scroll yang bekerja di semua halaman.

## Urutan pembenahan

| Tahap | Hasil yang perlu dicapai |
| --- | --- |
| 1 — Hambatan penggunaan | Login dapat digulir; navigasi HP tersedia; perubahan editor terlindungi; status koneksi benar. |
| 2 — Fondasi dan header | Token warna/teks, font, ikon, logo, tombol, menu akun, dan navigasi dipakai bersama. |
| 3 — Studio dan beranda | Tata ulang toolbar Studio, pola daftar/editor, prioritas CTA, bahasa, dan state feedback. |
| 4 — Penerimaan visual | Periksa guest, guru, member, nama panjang, error, loading, dan halaman kosong pada desktop/390px/320px serta layar pendek; lanjutkan ke perangkat fisik dan smoke production secara terpisah. |

## Kriteria penerimaan

- Semua metode login dapat dicapai dengan scroll pada 320×568 dan saat teks diperbesar.
- Game dan Studio tetap dapat dibuka dari navigasi HP.
- Logo, warna tindakan utama, font, dan ikon fungsi konsisten antarhalaman.
- Guest memiliki satu tindakan Masuk; akun aktif memiliki menu yang sama pada beranda dan Studio; pesan gagal tetap terbaca pada HP.
- Header tidak melipat label tab secara tidak terencana; konten mempunyai hierarki dan area scroll yang jelas.
- Semua cara meninggalkan editor memeriksa perubahan belum disimpan.
- Indikator koneksi tidak menampilkan keberhasilan tanpa bukti koneksi/sesi aktif.
- Pesan dan CTA sesuai kemampuan guest, member, dan guru tanpa mengubah aturan akses.
- Verifikasi akun aktif, kamera, perangkat nyata, dan production dicatat terpisah dari audit lokal ini.

## Bukti visual tambahan

- [Beranda 320px](assets/home-320.png)
- [Login 390px](assets/login-390.png)

Seluruh screenshot di folder `assets` merekam kondisi lokal sebelum pembenahan, termasuk kegagalan backend lokal.
