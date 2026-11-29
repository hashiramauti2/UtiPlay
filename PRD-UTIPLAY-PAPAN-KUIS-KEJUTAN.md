# PRD UtiPlay — Mystery Board

Versi v1.0 (Final untuk Pilot & Koneksi Backend) · 28 November 2026 WITA · Nama kerja sebelumnya: *Papan Kuis Kejutan*

**Mystery Board** adalah permainan kuis tim rebut poin satu layar di dalam **Classroom Action** UtiPlay. Siswa dibagi ke dalam tim, mengundi petak tertutup di papan proyektor, menjawab soal Pilihan Ganda, dan mengumpulkan poin. Petak **Bom** memberi bonus lebih besar sekaligus taruhan pengurangan poin, ditambah mekanik **Lempar Bom** di Babak 2 dan pemecah seri berbasis **Sudden Death + sisa waktu menjawab benar**.

---

## 1. Posisi Produk, Akses, dan Penamaan

| Aspek | Keputusan Final |
| --- | --- |
| Nama resmi | **Mystery Board** |
| Letak navigasi | **Classroom Action** (`/?game=classroom-action`), bersanding dengan *Duel Rasi: Word Pull* dan *Pick A Side* |
| Sampul kartu | Ilustrasi **SVG khusus Mystery Board** (menggambarkan papan petak tertutup & kejutan bom) |
| Perangkat bermain | Satu laptop/layar guru yang diproyeksikan ke kelas (tanpa HP siswa saat mode proyektor) |
| Akses Guru / Admin **UtiClass** | Masuk Studio membuat/mengedit Bank Soal, membuat/menyimpan/duplikat/reset sesi Mystery Board, memilih Bank Soal terbit milik sendiri atau publik, menarik daftar **Kelas & Siswa** dari salinan **Direktori Utiverse** di `UtiPlay-API`, serta melihat riwayat/hasil |
| Akses **Member Publik** (Utiverse/Google umum) | **Tidak dapat** masuk Studio, membuat Bank Soal, atau mengakses daftar kelas/siswa sekolah. **Dapat login dan memainkan Mystery Board** menggunakan paket soal bawaan atau **Bank Soal berstatus Publik** yang dibuka guru, dengan mengisi nama tim dan daftar nama anggota secara manual |
| Akses **Tamu** (tanpa login) | **Tidak dapat** masuk Studio atau menyimpan sesi server. **Dapat bermain langsung** menggunakan paket soal bawaan (50 PG) di mode demo serta melihat katalog nama Bank Soal publik |

> **Catatan transisi rute:** Demo pengembangan lokal saat ini masih memakai parameter `/?game=papan-kuis-kejutan` dan dibatasi `import.meta.env.DEV` di [src/App.tsx](src/App.tsx) dengan banner sementara di [LiveArenaPage.tsx](src/games/live-arena/LiveArenaPage.tsx). Saat rilis ke *Classroom Action*, game didaftarkan di [src/games/registry.ts](src/games/registry.ts), kartu sementara di *Live Arena* dihapus, dan alias slug lama dapat dipertahankan seperlunya.

---

## 2. Aturan Permainan (Mode Kelompok)

### 2.1 Format Papan, Babak, dan Jumlah Soal

Jumlah petak per babak selalu merupakan kelipatan jumlah tim agar seluruh tim mendapat giliran yang sama tanpa sisa petak.

| Pengaturan | Ketentuan Pilot & Bawaan |
| --- | --- |
| Jumlah tim | 2–4 tim (bawaan **4 tim**) |
| Format babak | **2 Babak** (bawaan): **Babak 1 (Sapu Bersih)** lalu **Babak 2 (Bom Misteri)** + **Sudden Death** bila seri (opsi 1 babak tersedia untuk uji singkat) |
| Format uji cepat | **3 tim × 3 petak × 2 babak = 18 soal utama** + **minimal 3 soal cadangan** |
| Format bawaan | **4 tim × 5 petak × 2 babak = 40 soal utama** + **minimal 4 soal cadangan** |
| Durasi menjawab | Mengikuti pengaturan **`seconds` per soal** di Bank Soal (10–300 detik; paket bawaan memakai 20 detik/soal) |
| Skor di bawah nol | **Diizinkan** (skor tim bisa menjadi negatif, mis. `−50`, saat salah/waktu habis pada petak bom) |

### 2.2 Aturan Poin, Babak 1, dan Babak 2

- **Petak Biasa:** Benar **`+100`**, salah atau waktu habis **`0`**.
- **Babak 1 — Sapu Bersih:**
  - Pada mode **Waspada**, seluruh tim mendapat **jatah petak bom yang sama banyak** dengan urutan kemunculan acak rahasia.
  - Seluruh petak (termasuk bom) wajib dikerjakan sendiri oleh tim yang mendapat giliran: benar **`+150`**, salah/waktu habis **`−50`**.
- **Babak 2 — Bom Misteri:**
  - Papan mengumumkan jumlah bom tersembunyi di babak ini (mis. `10` bom dari `20` petak pada format bawaan 4 tim × 5 giliran).
  - Saat membuka petak bom, tim aktif memilih:
    - **Kerjakan Sendiri:** benar **`+150`**, salah atau waktu habis **`−50`**.
    - **Lempar ke Tim Berikutnya** *(maksimal **1×** per tim sepanjang Babak 2)*: tim pengoper mendapat **`0`** poin dan jatah lemparnya habis; tim berikutnya wajib menjawab dengan taruhan benar **`+100`**, salah atau waktu habis **`−50`**. Setelah itu giliran normal tetap berlanjut ke tim berikutnya sesuai urutan rotasi.

### 2.3 Tingkat Risiko

| Level | Nama | Perilaku |
| --- | --- | --- |
| 1 | **Santai** (`easy`) | Semua petak berisi soal biasa (0 bom). |
| 2 | **Waspada** (`medium`) | Sebagian petak berisi bom sesuai aturan Babak 1 dan Babak 2. |
| 3–4 | **Tegang** / **Ekstrem** | **Pasca-pilot:** komposisi bom tambahan, kotak kejutan seperti **Jackpot**, serta aturan risiko lanjutan ditetapkan setelah evaluasi pilot Level 1 dan 2. |

### 2.4 Pengelompokan Kesulitan Soal (Soal Sulit untuk Petak Bom)

- Di layar **Buat Permainan**, tersedia opsi **"Utamakan soal Sulit untuk petak Bom"** (**aktif secara bawaan**).
- Saat opsi ini aktif dan sesi dibuat, server membagi soal Bank Soal yang dipilih menjadi dua kolam terpisah:
  - **Kolam Bom:** mengambil soal berlabel **`hard` (Sulit)** terlebih dahulu. Bila stok `hard` kurang dari kebutuhan jumlah bom di papan, layar persiapan **wajib memberi informasi jumlah kekurangannya** dan otomatis melengkapi sisa kebutuhan bom dari `medium` → `easy`.
  - **Kolam Biasa:** mengambil soal **`easy` (Mudah)** dan **`medium` (Sedang)** terlebih dahulu; jika kurang, baru memakai sisa `hard`.
  - **Kolam Cadangan Sudden Death:** disisihkan terpisah di luar petak papan sebelum permainan dimulai (diutamakan dari sisa `medium`/`hard` yang belum dipakai).
- **Kontrak adil Babak 1:** Penyetaraan jatah bom Babak 1 antar-tim **tidak boleh** menukar label `'bomb'`/`'normal'` secara terpisah dari soalnya (koreksi atas logika demo di [engine.ts](src/games/papan-kuis/engine.ts)). Soal baru dipasangkan dari **Kolam Bom** atau **Kolam Biasa** sesuai jenis petak yang terundi, sehingga petak bom **selalu** memunculkan soal dari Kolam Bom.

### 2.5 Aturan Sudden Death dan Pemecah Seri Sisa Waktu

- **Pencatatan sisa waktu adil:** Sepanjang Babak 1 dan Babak 2, server mencatat akumulasi **sisa waktu menjawab (milidetik)** **hanya untuk jawaban yang BENAR**. Jawaban salah atau waktu habis mencatat sisa waktu **`0 ms`** agar tim tidak bisa meraih keuntungan dari menjawab salah secara terburu-buru.
- Jika peringkat 1 masih seri setelah babak utama selesai:
  1. **Syarat mulai & lanjut putaran Sudden Death:** Sudden Death hanya dimulai—dan hanya membuka putaran baru—jika **`sisa soal cadangan ≥ jumlah tim yang seri`**. Semua tim seri wajib mendapat giliran yang setara dalam satu putaran penuh.
  2. Setiap tim seri mendapat 1 soal penentu bergantian tanpa bom (`+100` benar, `0` salah/timeout).
  3. Jika setelah 1 putaran penuh poin tim seri **berbeda** → tim dengan poin tertinggi menang.
  4. Jika setelah 1 putaran penuh poin **masih sama**:
     - Bila tim-tim seri sama-sama menjawab **benar** pada putaran Sudden Death tersebut → **tim dengan sisa waktu menjawab paling banyak (ms) pada putaran Sudden Death itu langsung ditetapkan menang**.
     - Bila semua tim seri **sama-sama salah/timeout** dan cadangan untuk putaran berikutnya masih memenuhi syarat (`≥ jumlah tim seri`) → lanjut ke putaran Sudden Death berikutnya.
  5. **Fallback jika cadangan tidak cukup/habis:** apabila di awal atau di tengah putaran lanjutan soal cadangan tidak cukup (`< jumlah tim seri`) sementara skor masih sama, pemenang langsung ditentukan dari **total akumulasi sisa waktu menjawab benar (ms) sepanjang Babak 1 & Babak 2**. *(Juara bersama hanya tersisa sebagai fallback matematis terakhir apabila total poin dan total milidetik benar persis identik).*

---

## 3. Sumber Soal & Studio Bank Soal

1. **Satu sumber soal di Studio:** Pembuatan dan penyuntingan soal menggunakan **Studio → Bank Soal** (`/?view=studio&game=question-bank`) yang sudah ada di `UtiPlay` dan `UtiPlay-API` (khusus guru/admin UtiClass). Tidak membuat editor soal terpisah yang menduplikasi Bank Soal.
2. **Cakupan tipe soal tahap awal:** Tahap koneksi backend pertama **hanya mengambil soal bertipe Pilihan Ganda (`multiple-choice`, 4 opsi A–D)** dari Bank Soal yang sudah diterbitkan, lengkap dengan dukungan **gambar soal (`image_id`/`image_alt`)**, **waktu per soal (`seconds`)**, **`topic`**, **`difficulty`**, dan **`explanation`**. Tipe *Benar/Salah* (`true-false`) dan format lain menyusul setelah alur Pilihan Ganda berjalan stabil.
3. **Visibilitas Bank Soal (`private` vs `public` — wajib ditambah di backend):**
   - Tambahkan kolom visibilitas pada `question_banks` (dan salinan versinya) di `UtiPlay-API` dengan nilai bawaan **`private`** (hanya dapat dimainkan oleh guru pembuatnya).
   - Guru dapat secara eksplisit menandai sebuah Bank Soal terbit sebagai **`public`** agar pengguna umum / member publik dapat memainkannya di Mystery Board (tetap dengan kunci jawaban aman di server).
   - Pengaturan `requires_login` yang sudah ada pada Bank Soal tetap berlaku untuk mode perangkat peserta (*Live Tournament*), dan **tidak** memblokir guru host memainkan bank miliknya sendiri di proyektor Mystery Board.
4. **Pemilihan soal di halaman Buat Permainan:** Guru memilih Bank Soal terbit langsung dari halaman persiapan Mystery Board (bisa memfilter `topic` bila diperlukan) tanpa harus membuat paket perantara tambahan di Studio.

---

## 4. Manajemen Sesi & Roster Kelas (Alur Terinspirasi Sibiti)

### 4.1 Siklus Sesi Guru

Meniru kepraktisan alur *Ular Tangga Kelompok* pada Sibiti, guru UtiClass memiliki daftar sesi Mystery Board di backend:
- Membuat dan menyimpan konfigurasi permainan berstatus **Siap dimainkan** atau langsung **Mainkan**;
- Mengedit nama permainan, kelas, tim/anggota, dan pilihan bank sebelum sesi dimulai;
- **Duplikat** sesi yang sudah dibuat untuk langsung dipakai ulang di kelas lain (mis. `8A` → `8B`) tanpa menata soal dari awal;
- **Reset** sesi untuk mengosongkan giliran/skor sambil mempertahankan susunan soal & kelompok;
- Melihat **Hasil / Rekap** setelah sesi selesai (skor tim, riwayat petak, serta kontribusi jawaban tiap perwakilan siswa).

### 4.2 Sumber Roster Kelas: Direktori Utiverse (`id.utiverse.app`) → `UtiPlay-API`

- **Siswa tidak perlu login** untuk bermain Mystery Board di proyektor.
- `UtiPlay-API` **tidak** membaca database `UtiClass`, **tidak** memanggil API MTs secara langsung, dan **tidak** mengandalkan tabel `users` UtiPlay untuk daftar siswa kelas (karena siswa yang belum pernah login ke UtiPlay tetap harus tampil di roster kelas).
- **Arsitektur resmi:**
  1. `UtiPlay-API` bertindak sebagai *read-only consumer* terotorisasi atas kontrak `utiverse.directory.v1` milik **Direktori Utiverse (`id.utiverse.app`)** (`GET /api/directory/v1/schools/{school}/manifest` dan `.../snapshot`), lalu menyimpan salinan tabel lokal roster sekolah (kelas & daftar siswa aktif per tahun ajaran aktif) terpisah dari tabel `users`.
  2. Endpoint baca kelas dan siswa di `UtiPlay-API` **hanya dapat diakses oleh user aktif yang terverifikasi sebagai guru/admin UtiClass** (dan bila suatu saat mendukung lebih dari satu sekolah, dibatasi sesuai sekolah tempat guru tersebut terdaftar).
  3. Pada form setup guru, tersedia pemilih kelas + tombol **Bagi Acak ke Tim** dan **Tambah / Keluarkan Anggota Manual** (satu siswa maksimal di satu tim, perwakilan dipanggil bergiliran per tim).
- **Member Publik & Tamu:** UI daftar kelas sekolah tidak ditampilkan dan endpoint direktori menolak akses (`403`/`401`). Pengguna publik tetap dapat mengisi nama tim, menempel daftar nama siswa di browser, atau memasukkan nama perwakilan secara manual.

---

## 5. Kontrak Keamanan, Otoritas Server, Visual, dan Audio

- **Otoritas server:** Setelah terhubung ke `UtiPlay-API`, server memegang kendali penuh atas pengundian petak, peta bom, pengalokasian soal dari Kolam Bom/Kolam Biasa, batas waktu menjawab, pencatatan sisa waktu benar (ms), penilaian, skor, dan urutan giliran.
- **Anti-bocoran:** `answer`, daftar petak bom yang belum dibuka, serta soal yang belum terundi **tidak pernah** dikirim ke browser sebelum petaknya dibuka atau jawabannya dinilai.
- **Idempotensi & pemulihan:** Setiap perintah (`start`, `draw`, `bomb-choice`, `answer`, `next-round`, `sudden-death`) memakai `command_id` dan `sequence`. Klik ganda, timeout jaringan, atau *refresh* halaman di tengah giliran harus menghasilkan satu aksi yang sah dan memulihkan layar aktif tanpa mengulang intro/hitung mundur.
- **Visual & Audio:** Pertahankan panggung terang ber-SVG, panggilan giliran, animasi buka petak, kartu bom, podium selebrasi, serta musik & efek Web Audio API (`question`, `question-bomb`, `reveal-bomb`, `bomb-throw`, `bomb-blast`, `utiplay.sound-muted`) dengan dukungan penuh `prefers-reduced-motion`.

---

## 6. Roadmap Implementasi & Kriteria Penerimaan Pilot

### Fase Implementasi

1. **Fase 0 — Perapihan Lokal & Pemindahan ke Classroom Action:**
   - Perbaiki bug `Sudden Death` (wajib cek `sisa >= jumlah tim seri`) dan bug swap Babak 1 (pasang soal sesuai jenis petak setelah/bersama swap) di `engine.ts`.
   - Terapkan pencatatan sisa waktu (ms) pada jawaban benar dan aturan tie-breaker di frontend demo.
   - Ganti penamaan publik ke **Mystery Board**, buatkan **sampul SVG** khusus, daftarkan di [registry.ts](src/games/registry.ts), dan pindahkan pintu masuk ke **Classroom Action** (hapus banner demo sementara dari *Live Arena* saat rilis).
2. **Fase 1 — Koneksi Bank Soal & Runtime Sesi `UtiPlay-API`:**
   - Tambah kolom `visibility` (`private`/`public`) pada `question_banks` beserta migrasi, policy, dan kontrol di Studio Bank Soal.
   - Buat migrasi, model, controller, policy, dan service sesi **Mystery Board** di `UtiPlay-API` (pemilihan Bank Soal terbit PG + gambar + `seconds` + prioritas bom `hard`, daftar sesi guru: simpan/edit/duplikat/reset/hasil, katalog publik non-bocor untuk tamu, serta sesi tersimpan dengan Bank Soal `public` atau paket bawaan bagi akun login dengan tim manual).
   - Sambungkan frontend Mystery Board ke `UtiPlay-API` dengan state recovery & command idempotensi.
3. **Fase 2 — Integrasi Roster Kelas Direktori Utiverse:**
   - Aktifkan consumer `utiverse.directory.v1` di `UtiPlay-API` (`directory_classes`, `directory_students`, sync terjadwal/manual oleh admin/sistem).
   - Sediakan endpoint baca kelas & siswa khusus guru/admin UtiClass dan sambungkan widget pemilihan kelas + bagi acak siswa ke tim di halaman Setup Mystery Board.
4. **Fase 3 — Pengembangan Pasca-Pilot:**
   - Dukungan tipe soal *Benar/Salah*, Level 3–4, petak **Jackpot**, fitur *Acak Ulang*, serta mode **Duel**.

### Kriteria Penerimaan Pilot

- Uji cepat `3 tim × 3 petak × 2 babak = 18 soal` (+ min. 3 cadangan) dan format bawaan `4 tim × 5 petak × 2 babak = 40 soal` (+ min. 4 cadangan) dapat diselesaikan sampai podium tanpa soal habis di tengah babak.
- Level 1 (*Santai*) dan Level 2 (*Waspada*) berjalan sesuai aturan; dengan opsi bom sulit aktif, petak bom Babak 1 & 2 mengambil soal `hard` (atau fallback `medium → easy` dengan pemberitahuan jelas bila stok `hard` kurang).
- Sudden Death tidak mulai jika cadangan `< jumlah tim seri`; jawaban benar mendapat `+100` dan salah/habis waktu selalu mendapat `0` poin serta `0 ms` (meskipun penalti salah biasa aktif) agar tim non-Sudden Death tidak menyalip; sisa waktu di putaran Sudden Death menjadi pemecah seri tanpa menambah skor, dengan fallback total sisa waktu benar babak utama lalu juara bersama bila masih identik, dan alasan kemenangan tampil di podium.
- Guru UtiClass dapat membuat soal PG (teks/gambar, durasi, kesulitan) di Bank Soal, menandai bank `private`/`public`, memilih kelas & membagi acak siswa dari Direktori Utiverse, menduplikat/mereset sesi, serta melihat hasil permainan.
- Member Publik & Tamu ditolak mengakses Studio (`403`/`401`) dan API direktori siswa. **Tamu** dapat bermain langsung memakai demo paket bawaan (50 PG) dan membaca metadata katalog Bank Soal publik (tanpa isi soal/kunci), sedangkan memainkan Bank Soal `public` dalam sesi tersimpan memerlukan login akun (**Member Publik** atau Guru) dengan pengisian tim manual.
- Klik ganda, keterlambatan jaringan, dan *refresh* di tengah soal aktif bersifat idempoten serta tidak membocorkan kunci jawaban atau peta bom sebelum dibuka.

---

## 7. Referensi Status Lokal Saat Ini

Implementasi demo lokal yang sudah ada berada di mode pengembangan Vite (`/?game=papan-kuis-kejutan`) pada folder [src/games/papan-kuis/](src/games/papan-kuis/) ([QuizBoardPage.tsx](src/games/papan-kuis/QuizBoardPage.tsx), [engine.ts](src/games/papan-kuis/engine.ts), [audio.ts](src/games/papan-kuis/audio.ts), [roster.ts](src/games/papan-kuis/roster.ts), [demo-questions.ts](src/games/papan-kuis/demo-questions.ts)) beserta uji lokal di [papan-kuis.test.ts](src/test/papan-kuis.test.ts) dan [e2e/papan-kuis.spec.ts](e2e/papan-kuis.spec.ts). Saat PRD v1.0 ini disahkan, kode game belum terhubung ke `UtiPlay-API` maupun `Direktori Utiverse`.
