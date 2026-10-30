# PRD UtiPlay — Bank Soal, Live Tournament, Misi, dan Akses Terkunci

Tanggal: 31 Oktober 2026 (WITA). Versi: 1.9.

Tambahan v1.9: halaman Laporan Live Tournament di Studio, daftar sesi milik host, tab ringkasan/peserta/soal, dan unduhan `.xlsx` empat lembar dengan peringkat/poin/jawaban per soal. Peringkat mengikuti server, koreksi/pembatalan dan hasil sementara/final direkam, serta jawaban peserta lain tetap terlindungi. Bukti dan status publikasi berada di checkpoint.

Tambahan v1.8: target Live Tournament minimal 100 peserta individual, waktu membaca soal sebelum hitung mundur 3–2–1/pembukaan pilihan, serta penggantian tampilan LCD ↔ soal lengkap di HP saat live. Implementasi lokal tersedia; uji 100 sesi menerima seluruh 200 jawaban, dan 101 koneksi Supabase nyata menerima seluruh perubahan host yang diperiksa. Gate kecepatan, beban berkelanjutan/recovery, hosting, dan perangkat fisik belum ditutup. Ini tidak mengubah kapasitas mode Arcade mandiri atau menandakan produksi sudah mendukung 100 peserta.

Tambahan v1.7: siklus acak tanpa pengulangan lintas permainan per bank/versi terbit, mulai ulang setelah pool habis, status sisa dan tautan main lagi yang mempertahankan jumlah soal. Bukti rilis/migrasi dan smoke produksi terbatas berada di checkpoint; ini tidak menutup kapasitas 54/60 perangkat atau roadmap Misi/jadwal.

Status: roadmap penuh dengan implementasi awal Bank Soal, impor Excel, akses roster/guest, dan Tournament. **Pengguna memilih Kahoot untuk lomba 29 Oktober 2026; UtiPlay dilanjutkan bertahap tanpa tenggat acara tersebut.** Versi 1.5 mengikuti koreksi pengguna: masuk tanpa akun sebagai bawaan, wajib login per versi bank bila diaktifkan guru, panggung host satu halaman, mode LCD/tanpa LCD, reveal otomatis setelah semua menjawab atau waktu habis, dan Next oleh guru. Versi 1.6 menambahkan pemulihan draf perangkat, navigasi validasi, editor ringkas, pratinjau dari renderer permainan, dan pengaturan massal. Waktu soal baru bawaan 20 detik, dapat diatur 10–300 detik per soal; 20 bukan batas maksimal. Musik/animasi juara ditunda. Panggung/realtime sudah mendapat smoke produksi terbatas; acceptance kapasitas/perangkat dan roadmap penuh belum selesai. Bukti dan keterbatasan aktual berada di checkpoint.

Frontend: `C:\laragon\www\UtiPlay`. Backend: `C:\laragon\www\UtiPlay-API`.

Pelacak pekerjaan dan handoff: [TOURNAMENT-MISSIONS-CHECKPOINT](docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md).

Alur implementasi awal tersimpan pada [runbook](docs/game-modes/TOURNAMENT-URGENT-RUNBOOK.md); bagian yang masih memakai kode peserta adalah perilaku source lama, bukan alur wajib v1.5. Siswa memakai internet masing-masing; mulai manual oleh panitia diprioritaskan. Jadwal otomatis tetap fase F4.

## 1. Kebutuhan pengguna dan cakupan penuh

Empat ide harus tetap tercatat sampai pengembangannya selesai atau pemilik produk secara eksplisit mengubah cakupan:

1. Peserta dapat mengikuti permainan langsung melalui PIN/QR/tautan tanpa membuat akun.
2. Guru mempunyai bank soal; setiap babak mengambil sejumlah soal acak, sama bagi semua peserta, tanpa mengulang soal dari babak sebelumnya dalam lomba yang sama.
3. Permainan misi bertahap: tahap berikutnya terbuka setelah pemain memenuhi nilai tahap sebelumnya.
4. Soal khusus acara terkunci sampai dibuka guru, waktunya tiba, atau peserta memenuhi persyaratan kode akses.

**Live Tournament bukan akhir seluruh roadmap.** Misi Arcade dan akses terjadwal tetap menjadi hasil wajib dalam rencana ini. Pekerjaan lanjutan tidak boleh hilang ketika berpindah chat atau setelah lomba pertama selesai.

### 1.1 Skenario nyata: lomba Sumpah Pemuda

| Kebutuhan | Keterangan |
|---|---|
| Penyelenggara/konten | Ibu waka kesiswaan menyiapkan 150 soal untuk lomba Sumpah Pemuda. |
| Sumber bahan | PDF asli 150 soal telah diberikan pada 28 Oktober 2026. Keenam seed Arcade terpisah memakai seluruh soal sebagai kisi-kisi; Bank Soal Tournament tetap resource sendiri. Impor massal tetap didukung. |
| Peserta | 18 kelas, masing-masing 3 siswa perwakilan: total 54 siswa. |
| Cara menjawab | Setiap siswa menjawab sendiri pada perangkatnya. Bukan 18 tim dengan satu perangkat. |
| Peringkat | Individual. Kelas asal dicatat untuk daftar peserta dan rekap; tidak otomatis menghasilkan peringkat tim. |
| Pengalaman | Live Arena; guru memandu soal yang sama pada saat yang sama. |
| Kapasitas uji | 54 peserta individual + 1 host; uji tambahan 60 peserta + 1 host untuk ruang cadangan. |
| Tanggal/jam dan tempat | Pengguna menyebut acara besok pada 28 Oktober: 29 Oktober 2026, memakai Kahoot. Jam/tempat belum ditetapkan dalam PRD; tidak menjadi tenggat rilis UtiPlay. |
| Jumlah babak/soal dimainkan | Belum diputuskan guru. Bank 150 soal tidak mewajibkan seluruh soal dimainkan. |
| Akses utama | PIN → nama dan kelas → lobby tanpa akun. Jika bank mewajibkan login, gunakan Google/UtiClass. Guru memulai dari panggung yang sama. |
| Pilihan untuk acara besok | Pengguna memakai Kahoot pada 29 Oktober 2026. Skenario 54 siswa tetap menjadi fixture dan sasaran pengalaman UtiPlay, tanpa janji kesiapan untuk acara itu. |

Semua angka tersebut adalah kebutuhan produk. Kapasitas hosting, kesiapan jaringan lokasi, dan kemampuan 54 perangkat belum dibuktikan hanya dengan konfigurasi atau dokumentasi ini.

### 1.2 Pengalaman yang harus dapat diperagakan

Satu sesi penerimaan harus memperagakan perjalanan utuh berikut, bukan hanya endpoint yang berhasil:

1. Guru mengedit bank secara visual: daftar soal di kiri, soal aktif dan pilihan berwarna di tengah, properti di kanan; impor Excel tetap tersedia.
2. Guru memilih bank, kapasitas dan mode LCD/tanpa LCD, membuka lobby, lalu membagikan PIN/QR. Host langsung masuk panggung yang layak diproyeksikan dengan tombol Mulai/Next pada halaman yang sama. Tayangan baca saja di tab kedua tetap opsional.
3. Bawaan siswa masuk tanpa akun dengan PIN, nama dan kelas. Bank wajib login memakai UtiClass (nama/kelas sekolah otomatis) atau Google (nama/kelas manual), tanpa syarat NISN.
4. PIN ringkas ada di atas. Avatar, nama dan kelas peserta muncul di lobby; pada laptop 1366×768, 24 kartu dan tombol Lainnya untuk seluruh daftar. Layar besar dapat memuat lebih banyak. Kapasitas diperiksa atomik server; peserta baru ke-55 ditolak jika batas 54 sudah penuh. Batas kapasitas tidak membuktikan identitas wakil sekolah.
5. Guru mulai. Pertanyaan tampil tanpa opsi selama waktu membaca (0–30 detik, bawaan 3), dilanjutkan hitung mundur 3–2–1; pilihan dan waktu menjawab baru dibuka setelahnya. Pada mode LCD, soal/pilihan tampil di panggung dan HP hanya tombol A–D; mode tanpa LCD menampilkan soal/pilihan lengkap di HP. Host dapat mengganti kedua mode saat live untuk membantu siswa membaca, tanpa mereset waktu atau jawaban. Semua sudah menjawab atau tenggat waktu memicu penutupan dan reveal otomatis. Bar A–D, kunci dan pembahasan ditampilkan; **guru** menekan Next tanpa kembali ke editor. Sesi lama tanpa pengaturan intro mempertahankan countdown sebelumnya.
6. Pada akhir acara, tampil podium/peringkat, bar persentase benar/salah/kosong, dan rincian jawaban. Peserta dapat melihat hasil pribadinya kembali sesuai retensi; guru dapat melihat semua peserta.

Nuansa visual harus mengikuti UtiPlay: latar navy, aksen cyan/ungu, kartu pilihan berwarna, maskot yang sudah ada, teks besar, dan animasi singkat yang tidak mengganggu pembacaan. Referensi editor/game show dari pengguna menjadi acuan tata letak dan kemudahan penggunaan; identitas visual tetap UtiPlay. Tampilan proyektor adalah deliverable utama, bukan tabel admin yang diperbesar.

Urutan implementasi dan bukti tersimpan pada checkpoint. Editor baru, join akun, reveal per soal, dan hasil visual tidak dianggap selesai hanya karena salah satunya tersedia. Misi dan akses terjadwal tetap wajib pada roadmap penuh.

### 1.3 Laporan permainan dan ekspor Excel

- Guru membuka **Studio → Laporan** atau tautan laporan dari Bank Soal/panggung hasil. Laporan memiliki halaman dan URL sendiri, bukan hanya rincian di panggung live.
- Daftar sesi mendukung pencarian judul/bank, filter bank/status, dan pagination. Hanya sesi yang dipandu akun tersebut yang ditampilkan. Sesi aktif dapat dilanjutkan; laporan lengkap tersedia setelah selesai/kedaluwarsa.
- Detail mempunyai tab Ringkasan, Peserta, dan Soal. Guru melihat urutan juara, total poin utama, poin pemecah seri, jawaban benar/salah/kosong, kunci terkoreksi, soal dibatalkan, dan jawaban tiap peserta. Peringkat sama tetap sama; peserta dikeluarkan tidak masuk akurasi kelas atau papan juara.
- Excel memakai format `.xlsx` dengan lembar Ringkasan, Peringkat, Soal, dan Jawaban per Soal. Semua peserta/soal terbuka dimuat walau pencarian halaman aktif. Status hasil/revisi, versi bank, serta waktu WITA ikut tercatat. Angka/tanggal bertipe sesuai, pencarian/filter dan freeze header memudahkan penggunaan Excel; teks pengguna tidak dijadikan formula.
- Poin/ranking tidak diganti dengan aturan kecepatan Kahoot. Poin utama dan poin seri tetap dipisahkan sesuai kontrak Tournament. Akurasi kelas memakai soal utama yang sah; soal seri tidak ditafsirkan kosong untuk peserta yang mungkin tidak mengikutinya.
- Target pembuktian laporan mencakup 100 peserta × 500 soal / 50.000 jawaban tersimpan, tanpa menyamakannya dengan penerimaan gameplay 100 perangkat. Penerimaan hosting, HP fisik, dan aplikasi Microsoft Excel nyata tetap dicatat terpisah dari tes lokal.

## 2. Penempatan produk

| Area | Peran |
|---|---|
| Studio → Bank Soal | Menulis, mengimpor, mengelompokkan, memeriksa, dan menerbitkan versi bank. |
| Live Arena → Live Tournament | Lomba individual dipandu host, pengundian soal per babak, peringkat babak dan total. |
| Arcade → Misi | Jalur latihan bertahap, syarat kelulusan, pengulangan, dan progres akun. |
| Pengaturan akses | Kebijakan tamu/akun/kode peserta, PIN room, buka manual, jadwal, dan tutup akses. |

Live Tournament merupakan pengalaman baru di keluarga Live Arena yang memakai fondasi Live Quiz. Penambahan tidak mengganti perilaku Live Quiz, Battle, Race, Royale, Raid, Classroom Action, atau solo Arcade yang sudah ada.

Bank soal adalah sumber materi, bukan sesi permainan. Satu versi bank dapat dipakai untuk beberapa lomba atau misi yang mempunyai aturan dan hasil sendiri.

### 2.1 Hubungan dengan PRD terdahulu

- [PRD mode Battle/Live Arena](PRD-UTIPLAY-MODES-BATTLE-LIVE-ARENA.md) tetap mengatur mode yang telah dibuat. Pengecualian guest/turnamen dari cakupan PRD lama tidak membatalkan roadmap baru ini.
- [PRD Arcade](PRD-UTIPLAY-ARCADE.md) tetap menjadi acuan solo Arcade; Misi mempunyai aturan/progres dan hasil tersendiri.
- [PRD viewport](PRD-GAME-VIEWPORT-UX.md) menjadi acuan responsivitas, fullscreen, dan arena bermain.
- [Rencana platform](utiplay_standalone_editor_plan.md) tetap mengatur pemisahan frontend, API, dan identitas UtiClass.

Kontrak baru hanya berlaku untuk fitur pada dokumen ini. Perubahan terhadap mode lama harus dinyatakan dan diverifikasi tersendiri.

## 3. Kondisi source saat audit

Tabel berikut adalah baseline audit awal 28 Oktober 2026 untuk mode lama. Status implementasi baru dan audit produksi susulan berada di checkpoint; jangan membaca tabel baseline sebagai status terbaru Tournament.

| Temuan | Sumber yang memiliki aturan |
|---|---|
| Editor Arcade membatasi tambah/gandakan sampai 50 soal. | `src/studio/ArcadeEditorWorkspace.tsx` |
| Pilihan ganda biasa belum menyimpan/menampilkan lampiran gambar; gambar ditangani tipe `image-quiz` (Tebak Gambar), yang pada solo Arcade memakai blur/clue. | `src/studio/ArcadeQuestionFields.tsx`, `src/studio/arcade-draft.ts`, `src/games/arcade/content.ts`, `src/games/arcade/ArcadeImageQuiz.tsx` |
| Editor/API paket Arcade yang diperiksa belum mempunyai jalur impor soal Excel/CSV. | `src/studio/ArcadeEditorWorkspace.tsx`, `src/services/arcade-api.ts`, API: `ArcadePackController.php`, `routes/api.php` |
| Parser paket frontend menerima 1–50 soal. | `src/games/arcade/content.ts` |
| API penyimpanan paket juga membatasi 50 soal. | API: `app/Http/Requests/Studio/SaveArcadePackRequest.php` |
| Konten pertanyaan disimpan sebagai JSON; validasi JSON pertanyaan membatasi 5.000.000 byte. | API: `database/migrations/2026_10_18_160915_create_arcade_tables.php`, `app/Services/ArcadeContent.php` |
| Batas bawaan jumlah peserta room adalah 30; environment dapat menimpanya. | API: `config/utiplay.php`, `LiveRoomController.php` |
| Join/snapshot/jawaban live berada di jalur autentikasi akun. Identitas peserta dan command terkait `user_id`. | API: `routes/api.php`, migrasi live room, `LiveRoomService.php` |
| Rate limiter live memakai identitas akun; jalur guest perlu key tersendiri. | API: `app/Providers/AppServiceProvider.php` |
| Live Quiz memakai versi paket dan state server, PIN, serta fase answering/locked/revealed. | API: `app/Services/LiveRoomService.php` |
| Pembaruan live memakai conditional polling sekitar 1 detik saat aktif, 2 detik lobby, 5 detik saat tab tersembunyi. | `src/games/live-arena/use-live-room.ts` |
| Arcade sudah mempunyai alur `staged`, tetapi kontraknya pembagian timer/jeda babak, belum syarat kelulusan misi. | `src/studio/ArcadeFlowFields.tsx`, API: `app/Services/ArcadeEngine.php` |

Angka 50 merupakan batas produk/validasi saat ini, bukan hasil pengukuran maksimum server. Angka 30 adalah nilai konfigurasi bawaan, bukan bukti kapasitas lomba. PRD lama juga masih mempunyai gate pengukuran hosting dan perangkat fisik; hasil tes lokal historis tidak menutup gate baru.

## 4. Rekomendasi kapasitas

### 4.1 Batas yang dituju

| Dimensi | Target rancangan | Ketentuan |
|---|---|---|
| Bank soal baru | 1–500 soal per versi bank | Mencakup kebutuhan 150; bukan perubahan batas produksi hari ini. |
| Paket Arcade lama | Tetap mengikuti kontrak lama, saat audit 50 | Tidak dinaikkan otomatis atau dipaksa bermain 500 soal. |
| Soal per babak Tournament | Default 20; dapat diatur 1–50 | Tidak boleh melebihi pool yang tersedia; aturan babak terakhir lihat bagian 7. |
| Total soal satu Tournament | Maksimal 500 dari satu versi bank | Guru boleh memainkan hanya sebagian bank; batas durasi dan beban tetap diperiksa. |
| Tahap Misi | Maksimal 25 tahap, masing-masing 1–50 soal | Maksimal total 500 referensi soal per versi misi awal; soal tidak diduplikasi antar tahap pada versi awal. |
| Peserta kebutuhan Sumpah Pemuda | 54 individu + host | Wajib lulus simulasi dan pilot lingkungan yang dituju. |
| Peserta target peluncuran Tournament | Sampai 60 individu + host | Batas aktif mengikuti kapasitas terukur dan konfigurasi server; belum merupakan janji kapasitas. |
| Lebih dari 60 peserta / 1.000+ soal | Backlog pengembangan kapasitas | Dibuka hanya setelah ada kebutuhan dan hasil pengukuran; tidak masuk acceptance v1. |

**500 soal tidak berarti 500 pemain bersamaan.** Banyaknya soal terutama memengaruhi penyimpanan, publikasi, editor, dan pengundian; jumlah perangkat memengaruhi polling, jawaban serentak, transaksi, dan jaringan.

Target 500 diterapkan pada resource Bank Soal baru. Pemisahan ini menghindari perubahan diam-diam terhadap parser, timer, leaderboard, dan seluruh runtime paket Arcade lama. Materi lama dapat disalin ke bank baru melalui tindakan eksplisit; data lama tidak dipindah/dihapus otomatis.

### 4.2 Media dan ukuran data

- Banyak soal dan ukuran byte merupakan dua batas terpisah; UI/API harus menjelaskan keduanya.
- Jangan menaikkan batas JSON/upload, batas PHP/proxy, dan penggunaan memori tanpa pengukuran. Angka 5 MB lama tidak membuktikan 500 soal bergambar dapat disimpan.
- Target bank baru: maksimal 5.000.000 byte JSON pertanyaan/referensi per versi pada v1; validasi di browser dan server dengan definisi ukuran yang sama. Metadata dan upload mempunyai batas terpisah yang ditampilkan.
- Gambar bank baru menggunakan asset terpisah milik aplikasi; metadata menyimpan referensi, bukan ratusan gambar base64. Aset bank rahasia disajikan melalui akses terotorisasi sesuai sesi. Media eksternal yang dapat dibuka publik tidak dinyatakan rahasia.
- Batas awal gambar baru: 750 KB/file; audio dan tipe lain belum masuk Tournament v1. Tetapkan kuota total aset per bank berdasarkan kapasitas storage saat F1, sebelum fitur upload dibuka. Kuota ini merupakan keputusan teknis terbuka, bukan unlimited.
- Mengambil materi lama dengan base64 harus mengonversi ke asset baru atau menolak secara jelas; tidak mengubah versi lama. Pembersihan aset memperhatikan versi/lomba/misi yang masih merujuknya.
- Paket pertanyaan lengkap, seed, kunci, dan daftar soal cadangan tidak dikirim melalui snapshot peserta.

## 5. Peran dan identitas

| Peran | Hak |
|---|---|
| Penulis bank | Akun dengan capability Studio; mengelola bank miliknya dan menerbitkan versi. |
| Host | Akun yang boleh menggunakan versi bank; mengelola acara, peserta, babak, dan laporan. V1 penulis merangkap host; delegasi panitia merupakan backlog. |
| Peserta tamu | Mengikuti sesi yang diizinkan dengan identitas peserta sesi, tanpa memperoleh akun atau akses Studio. |
| Peserta akun | Mengikuti sesi memakai akun; tetap mempunyai identitas peserta acara sendiri. |
| Pemain Misi | Akun aktif untuk progres yang tersimpan lintas perangkat. Preview tanpa akun tidak mencatat progres resmi. |

### 5.1 Jalur masuk

- Kelas santai: PIN/QR/tautan → nama tampilan → lobby → host mulai.
- Jalur bawaan Tournament: satu PIN room → nama/kelas → lobby tanpa akun → host mulai. Jika versi bank mewajibkan akun: login Google/UtiClass → satu PIN room (atau QR/tautan) → konfirmasi identitas → lobby → host mulai. Jika PIN dimasukkan sebelum login, simpan tujuan dan kembalikan ke acara yang sama sesudah login.
- **UtiClass:** nama siswa serta kelas aktif diisi dari data sekolah yang tepercaya. Integrasi harus mengirim referensi siswa, kelas dan tahun pelajaran; data tersebut belum ada seluruhnya pada payload login saat audit. Jika data kelas belum tersedia, tampilkan alasan dan jalur perbaikan; jangan membuat kelas atau menganggap sinkronisasi berhasil.
- **Google:** siswa mengisi nama peserta dan kelas untuk acara tersebut. Jalur ini memang diperlukan karena sebagian NISN kelas VII belum benar. Tidak mewajibkan NISN, kode pribadi, atau penautan ke akun UtiClass. Guru memeriksa identitas tampilan di lobby; login Google membuktikan akun Google, bukan otomatis membuktikan identitas sekolah.
- Host dapat memilih `guest`, `account`, atau `roster-code`; `guest` menjadi bawaan baru. Pengaturan Wajib login di editor disimpan dalam versi bank terbit dan ditegakkan server saat membuat acara; bank wajib login menolak konfigurasi guest/roster. Kode roster tetap opsi khusus/kompatibilitas, bukan syarat semua lomba. UI menyebutnya sebagai kode peserta terpisah dari PIN room.
- Panitia memeriksa nama, kelas dan keterwakilan di lobby, dapat menolak/mencabut akses sebelum mulai, dan melihat kelas yang belum lengkap. Batas tiga siswa per kelas dapat diterapkan pada acara 18×3; siswa yang masuk lebih awal tidak otomatis dianggap wakil resmi tanpa pemeriksaan panitia. Pemilihan daftar siswa langsung dari UtiClass boleh menyusul tanpa mengembalikan kewajiban distribusi CSV.
- Identitas akun ditautkan ke peserta acara melalui ID akun/referensi sekolah yang stabil; nama tampilan dan kelas adalah snapshot metadata. Satu akun hanya mendapat satu slot dalam satu acara, termasuk join serentak, refresh dan dua tab. Akun Google dan UtiClass tidak digabung hanya karena email/nama sama; duplikasi orang dengan dua akun dapat ditindak panitia, bukan diklaim terdeteksi sempurna.
- NISN, email, subject login, dan credential tidak ditampilkan pada proyektor atau leaderboard. NISN adalah data identitas, bukan credential login Tournament tersendiri.
- Daftar acara berisi nama tampilan, kelas, sumber/kelengkapan identitas dan status keikutsertaan. Kode acak per peserta hanya ada jika host memilih roster-code.
- Kode peserta disimpan sebagai hash; nilai aslinya hanya dibagikan panitia, tidak muncul pada leaderboard, analytics, URL, atau log.
- Satu kode terikat pada satu peserta acara. Dua permintaan join bersamaan tidak membuat dua peserta/slot. Nama sama bukan dasar menggabungkan identitas.
- Rejoin memakai credential sesi peserta yang aman, berumur terbatas, dan dibatasi acara; tidak memberi hak host atau akses bank. Cookie HttpOnly first-party diutamakan; keputusan implementasi dicatat F0.
- Refresh/reconnect mempertahankan jawaban, skor, dan slot. Peserta akun dapat kembali melalui akun yang sama; perpindahan perangkat tidak membuka dua sesi penjawab aktif, tidak mereset timer, dan mengikuti kebijakan pengambilalihan sesi yang jelas serta diaudit. Jalur guest/roster mempertahankan pemulihan oleh host, dengan credential lama dicabut.
- Host dapat mengunci pendaftaran, menolak peserta, dan mencabut akses. Setelah babak pertama dimulai, join baru ditutup pada v1; peserta yang sudah terdaftar boleh rejoin.
- Menutup pendaftaran tidak menutup rejoin peserta sah. Akun/tamu tidak boleh mengirim command bagi identitas orang lain.
- Guest tidak masuk leaderboard global akun, tidak otomatis dibuatkan akun palsu, dan tidak mengubah login mode lama.
- Rate limit memakai identitas guest/roster dan proteksi join/IP. Banyak siswa pada satu Wi-Fi tidak boleh semuanya berbagi satu bucket `user_id=null` atau tertolak oleh batas NAT yang terlalu kecil.

## 6. Bank Soal dan Studio

### 6.1 Isi dan versi

- Setiap pertanyaan memiliki ID stabil, tipe, teks, pilihan/kunci, waktu, pembahasan opsional, topik, dan tingkat `easy/medium/hard` yang ditentukan guru. Soal manual baru memakai waktu 20 detik; guru dapat mengatur 10–300 detik termasuk 1–5 menit. Runtime mengikuti waktu versi bank, tanpa pemotongan ke 20 detik.
- Tingkat kesulitan umum bank berbeda dari `difficulty` ukuran papan Cari Kata. Sistem tidak menyimpulkan kesulitan otomatis dari panjang soal atau urutannya.
- Tournament v1 mendukung pilihan ganda satu jawaban, benar/salah, dan gambar dengan pilihan ganda. Tipe yang belum didukung ditandai; tidak dibuang diam-diam dari hasil undian.
- Versi bank diterbitkan sebagai snapshot immutable. Draf dapat diubah, tetapi acara/misi tetap mengacu versi yang dibekukan; penerbitan baru tidak mengubah soal acara berjalan.
- Duplikasi ID ditolak. Teks yang tampak sama diberi peringatan duplikasi untuk diperiksa guru; soal sama yang sengaja dibuat dengan ID berbeda tidak bisa dijamin terdeteksi sempurna.
- Bank lomba dapat tetap pribadi. Izin peserta berlaku pada pertanyaan yang dibuka dalam acaranya, bukan seluruh bank atau jalur latihan solo.

### 6.2 Editor untuk 150–500 soal

- Daftar berhalaman/tervirtualisasi, pencarian, filter topik/kesulitan/tipe, status validasi, dan editor hanya untuk soal yang dipilih.
- Tampilkan jumlah valid, belum lengkap, total, batas soal, dan ukuran data. Tambah/gandakan dibatasi konsisten oleh konfigurasi UI/API.
- Draf dipertahankan ketika validasi gagal atau jaringan terputus; simpan ulang tidak menggandakan pertanyaan. Gunakan revisi untuk mencegah tab lama menimpa perubahan terbaru.
- Salinan pemulihan lokal juga menyimpan soal belum lengkap sebelum penyimpanan akun pertama. Pisahkan per akun/bank, beri status lokal versus akun, retensi 14 hari, dan pilihan pulihkan. Versi server berbeda atau perubahan tab lain tidak boleh digabung/ditimpa diam-diam; storage penuh harus memberi pesan tanpa menghalangi simpan akun.
- Pesan validasi dapat diklik untuk memilih soal, membuka properti bila perlu, dan memfokuskan isian yang bermasalah. Daftar kesalahan tetap dapat ditelusuri pada bank besar.
- Tindakan massal untuk topik/kesulitan, urut ulang, duplikasi, dan hapus dengan pemulihan draf/konfirmasi sesuai dampaknya.
- Simpan draf dan terbitkan versi dibedakan. Menerbitkan menolak soal belum lengkap; host melihat jumlah kompatibel sebelum memilih bank.

#### 6.2.1 Editor visual UtiPlay

- Desktop: bilah atas untuk judul bank, status penyimpanan, pratinjau, simpan, serta tinjau/terbitkan. Identitas bank dan soal aktif tetap jelas.
- Kiri: daftar/kartu mini bernomor dengan ringkasan soal, tipe, waktu dan penanda belum lengkap; pencarian, tambah, gandakan, urut ulang dan hapus. Hanya editor soal aktif yang dirender penuh; bank 150–500 tidak membuat ratusan form sekaligus.
- Tengah: kanvas soal dengan kolom pertanyaan yang jelas, ilustrasi opsional tanpa crop penting, dan pilihan A-D berwarna dalam grid. Guru dapat memilih kunci langsung pada pilihan; huruf dan penanda benar tetap tersedia selain warna. Benar/salah memakai dua pilihan sesuai kontrak.
- Kanan: jenis soal, waktu, topik, kesulitan, deskripsi gambar dan pembahasan. Pengaturan massal waktu/topik/kesulitan mengikuti konfirmasi dampak dan tidak mengubah versi terbit/acara aktif.
- Pratinjau siswa dan proyektor memakai renderer/layout yang sesuai; pratinjau guru tidak menciptakan run, skor, undian, atau membuka akses bank bagi siswa.
- Pratinjau memakai komponen soal yang sama dengan panggung: proyektor, HP soal lengkap, dan HP tombol untuk LCD. Timer contoh dibekukan dan jawaban contoh hanya disimpan selama pratinjau. Area tambah gambar tanpa media dibuat ringkas.
- Pengaturan massal memilih soal tertentu/hasil pencarian/seluruh bank; waktu 10–300 detik, topik dan kesulitan dapat diubah tanpa menyentuh isi/kunci. Kolom kosong berarti pertahankan nilai lama. Sediakan pembatalan terakhir sebelum/selesai simpan; perubahan versi terbit tetap memerlukan alur terbitkan.
- Impor Excel/CSV, template resmi, gambar batch/manual, validasi baris, undo impor, revisi dan peninjauan publikasi tetap tersedia. Panel impor dapat dilipat agar kanvas menjadi fokus, tanpa menyembunyikan error atau hasil impor.
- Tablet/HP: area berubah menjadi navigasi soal dan panel pengaturan yang dapat dibuka dengan jelas. Tombol simpan, soal aktif, dan error tetap terjangkau; tidak ada overflow horizontal atau ketergantungan hover/drag saja.
- Referensi HP dari pengguna menetapkan bilah atas ringkas berisi identitas/pengaturan dan Simpan, kanvas pertanyaan/media/pilihan, serta rel mini soal horizontal di bawah dengan tombol tambah. Rel bawah tidak menutup jawaban terakhir atau tombol saat keyboard terbuka; area editor mempunyai ruang aman dan scroll-to-focus yang diuji. Pilihan dua kolom hanya dipakai bila tetap terbaca; pada layar sempit dapat menjadi satu kolom. Target sentuh minimal 44 px, state soal aktif jelas, dan panel properti dapat ditutup tanpa kehilangan isi.
- Tidak memperkenalkan editor video/audio, multi-jawaban, gambar pada opsi, atau aturan skor per soal hanya karena terlihat pada referensi. Fitur tersebut memerlukan kontrak terpisah. Pemeriksaan visual dilakukan sebelum fase editor dinyatakan selesai.

### 6.3 Impor untuk kebutuhan panitia

**Prioritas editor: impor Excel `.xlsx` menjadi kebutuhan rilis awal F1**, bersama CSV UTF-8. Pengguna memilih alur Word/PDF dikonversi menggunakan AI di luar aplikasi agar sesuai template, lalu file Excel diunggah ke UtiPlay. Importer Word/PDF/OCR di dalam aplikasi tidak menjadi syarat rilis editor ini.

#### 6.3.1 Alur yang dituju

Unduh template → isi/tempel tabel atau gunakan hasil konversi Word/PDF → unggah `.xlsx` → pilih sheet/petakan kolom → cocokkan gambar → validasi seluruh baris → preview → konfirmasi impor ke draf → tinjau → terbitkan versi.

- Tombol **Unduh Template Excel** tersedia pada Studio → Bank Soal, editor daftar soal, dan langkah pertama wizard Impor Soal; dapat digunakan sebelum guru mempunyai bank/soal. Template resmi diunduh dari UtiPlay sebagai `.xlsx`, disertai versi format, sheet input kosong, contoh, dan petunjuk. Tidak mensyaratkan guru menyusun header dari nol atau mengunduh file dari chat lama.
- Tombol **Impor Excel** berdekatan dengan unduh template dan tambah manual. Panduan ringkas menjelaskan alur unduh → isi/konversi → unggah → tinjau. Importer menerima template versi yang didukung; perubahan kolom di masa depan mempertahankan jalur kompatibilitas atau pesan pemetaan yang jelas.
- Sheet `Soal` menjadi pilihan default. Sheet `Contoh` dan `Petunjuk` tidak diimpor otomatis. Jika nama sheet berbeda, pengguna memilih dan melihat preview; sistem tidak menggabungkan semua sheet.
- Pilihan ganda menjadi tipe bawaan wizard untuk kebutuhan lomba. Guru dapat memberi topik/kesulitan/waktu secara massal agar tidak perlu mengisi metadata yang sama 150 kali. Kesulitan bawaan harus dipilih guru, bukan ditebak aplikasi.
- Preview memperlihatkan jumlah soal, gambar ditemukan/belum cocok, error dan peringatan per baris, serta kunci yang disamarkan sampai guru membuka tinjauan. Tersedia preview tampilan siswa untuk memastikan ilustrasi dan pilihan terbaca.
- Satu kesalahan wajib tidak membuang seluruh hasil ekstraksi/unggah. Pengguna dapat memperbaiki baris pada tabel preview atau memperbaiki file lalu mengunggah ulang; draf lama tetap aman sampai commit.
- Setelah valid, guru memilih buat bank baru, tambah ke draf, atau ganti isi draf. Ganti isi membutuhkan ringkasan dampak/konfirmasi dan mekanisme pemulihan revisi draf. Versi terbit/acara aktif tidak diubah.
- Commit impor pertanyaan/referensi aset bersifat atomik dengan request ID/fingerprint; retry tidak menggandakan isi. Perbedaan revisi draf ditolak agar perubahan dari tab lain tidak tertimpa.
- Batas hasil bank tetap 500 termasuk isi lama saat menambah. File tidak dipotong diam-diam menjadi 50 atau 500 soal. Setelah impor, seluruh soal dapat diedit satu per satu atau lewat tindakan massal.
- Impor menghasilkan **draf**, bukan otomatis publik atau siap lomba. Pemeriksaan format dan konfirmasi peninjauan isi tetap berbeda.

#### 6.3.2 Kontrak template versi 1.0

Template nyata: [template-impor-soal-utiplay-v1.xlsx](docs/game-modes/templates/template-impor-soal-utiplay-v1.xlsx). Jalur upload/import dasar sudah diimplementasikan; kelengkapan acceptance dan editor visual baru dilacak terpisah pada checkpoint.

Satu baris mewakili satu soal. Header berada pada baris pertama; contoh dipisahkan dari sheet input yang menyediakan 150 baris awal. Data dapat diperluas sampai 500 soal sesuai batas bank baru.

| Kolom | Kewajiban / aturan |
|---|---|
| `nomor` | Label bantu pengguna, bukan ID global soal. Tidak dipakai sebagai satu-satunya identitas update. |
| `pertanyaan` | Wajib; teks maksimal 500 karakter. Baris baru di dalam sel dipertahankan. |
| `opsi_a`, `opsi_b` | Wajib untuk PG; masing-masing maksimal 200 karakter. |
| `opsi_c`, `opsi_d` | Opsional untuk PG 2–4 pilihan; tidak boleh ada celah, misalnya C kosong tetapi D berisi. Opsi teks tidak boleh duplikat setelah trim/case-fold. |
| `kunci` | PG: satu huruf A/B/C/D yang opsinya terisi. BS: BENAR/SALAH atau TRUE/FALSE. Huruf kecil/spasi luar dinormalisasi; nilai ganda/ambigu ditolak. |
| `gambar` | Opsional; nama file yang dipilih bersamaan saat impor, contoh `soal-017.png`. V1 gambar berada pada pertanyaan, bukan masing-masing opsi. |
| `deskripsi_gambar` | Wajib jika gambar diisi; maksimal 160 karakter dan tidak membocorkan kunci. |
| `topik` | Opsional di file; dapat diisi massal dalam wizard. |
| `kesulitan` | `mudah/sedang/sulit` dipetakan ke `easy/medium/hard`; boleh kosong di file jika guru memilih nilai bawaan dalam wizard. |
| `waktu_detik` | Bilangan bulat 10–300; kosong menggunakan pilihan bawaan wizard, awalnya 30 detik. |
| `pembahasan` | Opsional, maksimal 1.000 karakter. Mengikuti kebijakan reveal acara. |
| `tipe` | `pg` atau `bs`, dipetakan ke pilihan ganda/benar-salah. Kosong menggunakan tipe bawaan wizard; awalnya PG. |

- Baris yang tidak mempunyai pertanyaan/opsi/kunci/gambar dianggap baris persiapan kosong walaupun nomor, waktu, tipe, atau metadata bawaan terisi. Baris dengan sebagian konten wajib yang hilang ditandai error, bukan dibuang.
- Formula Excel pada kolom konten tidak dieksekusi dan tidak ditebak dari cached value; pengguna diminta mengubahnya menjadi teks/nilai tetap. Angka dalam pertanyaan/opsi diperlakukan sebagai teks soal, waktu tetap nilai numerik.
- `.xlsx` dan CSV didukung; `.xls`, `.xlsm`, macro, external links aktif, serta gambar yang ditempel di dalam sel Excel tidak dinyatakan didukung v1. Panduan menjelaskan memakai nama file gambar dan pemilihan aset terpisah.
- Batas awal file tabel 5.000.000 byte; batas parser jumlah baris/sel/dekompresi dibekukan F0. File gambar mempunyai batas terpisah. Teks/soal yang melebihi batas tidak dipotong otomatis.
- CSV membaca delimiter/quote/UTF-8 dan newline dalam sel dengan parser yang sesuai; ekspor menetralkan formula spreadsheet dari teks pengguna. Header/format version dan pemetaan tipe/kunci didokumentasikan agar file yang sudah disiapkan tidak berubah tanpa jalur kompatibilitas.

#### 6.3.3 Gambar diunggah massal

- Wizard menyediakan pemilihan beberapa PNG/JPG/WebP sekaligus; nama file dicocokkan dengan kolom `gambar`. Pengguna tidak perlu memasang gambar satu per satu jika pemetaan sudah jelas.
- Preview menandai referensi tidak ditemukan, nama ambigu/duplikat, file tidak dipakai, tipe/ukuran tidak cocok, serta deskripsi kosong. Duplikasi nama yang ambigu harus diselesaikan pengguna, bukan memilih file pertama diam-diam.
- V1 memakai nama file sederhana tanpa path, URL, atau rumus `IMAGE()`. Pemilihan file oleh pengguna tetap diperlukan; aplikasi tidak membaca folder lokal dari nama/path Excel secara otomatis. Referensi aset milik bank dipakai setelah unggah, bukan nama file sebagai URL publik.
- Format/ukuran mengikuti bagian 4.2 dan quota asset F0. File staging dibersihkan jika impor dibatalkan/kedaluwarsa; commit gagal tidak meninggalkan bank setengah jadi. File gambar yang sama boleh dirujuk beberapa soal tanpa menduplikasi penyimpanan.
- Media yang sudah tersedia sebagai link publik dapat ditangani oleh alur editor manual terpisah, tetapi tidak disebut rahasia. Impor ZIP/folder arsip dan ekstraksi gambar embedded Excel adalah backlog tambahan.

#### 6.3.4 Persiapan Word/PDF melalui AI di luar aplikasi

- PDF aktual 150 soal sudah diberikan dan dipakai untuk seed kisi-kisi Arcade. Untuk impor Bank Soal, pengguna dapat memberikan sumber dan template resmi kepada AI pilihannya untuk menghasilkan `.xlsx` dengan header yang sama. UtiPlay tidak perlu mengurai dokumen bebas pada alur rilis awal.
- Pertahankan pasangan nomor-soal-opsi-kunci dan gambar. Untuk PDF scan/foto, nomor ganda, kunci pada lampiran terpisah, opsi terpotong, atau hasil OCR yang meragukan, minta hasil konversi menandai kekurangan pada laporan terpisah. Tidak mengarang kunci atau mengganti isi tanpa peninjauan.
- Setelah konversi, pengguna memeriksa jumlah soal, pasangan kunci, teks, dan gambar terhadap sumber aslinya. Validasi UtiPlay membuktikan format/kelengkapan, bukan membuktikan konversi AI selalu benar.
- File hasil konversi mengikuti wizard Excel yang sama: validasi, preview, koreksi, lalu commit ke draf. Bagian wajib yang belum terpenuhi memblokir commit; keberadaan file Excel tidak otomatis memenuhi peninjauan isi.
- Untuk gambar, hasil AI mengisi nama file dan pengguna memilih file gambar tersebut secara terpisah. Gambar Word/PDF yang tidak berhasil diekstrak tidak dianggap sudah tersedia hanya karena kolomnya terisi.
- Bantuan konversi melalui chat/file tools, jika diminta, merupakan pengolahan file terpisah. Dukungan impor Word/PDF/OCR langsung dalam aplikasi tetap backlog, bukan prasyarat rilis `.xlsx`.

Contoh instruksi konversi: "Konversi soal pada dokumen ini ke sheet Soal pada template Excel UtiPlay yang saya lampirkan. Pertahankan header, pertanyaan, opsi, dan pasangan kunci. Jangan memasukkan soal contoh dari template. Untuk bagian tidak terbaca atau kunci tidak ditemukan, buat daftar masalah terpisah untuk saya periksa. Jangan menebak isi yang hilang."

Pengujian F1 wajib mencakup `.xlsx`/CSV 150 dan 500 soal, penolakan 501, mapping kunci, multiline/Unicode, partial error, retry/revisi draf, gambar batch dan round-trip ekspor/import. Tinjauan sampel hasil konversi Word/PDF memperkuat workflow pengguna; bukan klaim adanya parser Word/PDF pada aplikasi. Template v1.0 tidak bergantung pada formula Excel untuk menentukan kunci atau kesulitan.

### 6.4 Pemeriksaan isi dan kisi-kisi lomba

- Sebelum acara dikunci, guru meninjau soal, kunci, pilihan yang ambigu, media, waktu membaca, topik, dan tingkat kesulitan. Validasi format oleh aplikasi tidak membuktikan kunci atau isi materi sudah benar.
- Catat konfirmasi peninjauan oleh penulis/host beserta versi bank. Publikasi versi baru membatalkan konfirmasi untuk versi baru; acara yang sudah dibekukan tetap merujuk versi lamanya. Peran reviewer/panitia tambahan belum diperlukan pada v1.
- Ringkasan bank menunjukkan jumlah soal per topik/kesulitan, pool utama, dan cadangan. Guru dapat menyiapkan kisi-kisi, misalnya proporsi topik sejarah/organisasi/tokoh, tanpa aplikasi menentukan kesulitan sendiri.
- Untuk pengundian berimbang, jumlah dan proporsi ditetapkan guru serta divalidasi terhadap pool pada setiap babak. Babak terakhir yang lebih pendek mempunyai kuota eksplisit atau aturan pembulatan yang diperiksa sebelum mulai; tidak diam-diam mengabaikan kisi-kisi.
- Soal utama dan cadangan sebaiknya ditinjau dengan standar yang sama. Jika soal berasal dari paket yang sudah terbuka untuk latihan umum, tampilkan peringatan kepada host bahwa materi pernah dapat dipelajari; tidak mengklaimnya sebagai bank lomba rahasia baru.
- Distribusi undian dapat diperiksa pada simulasi terpisah. Simulasi tidak mengubah ledger atau membocorkan urutan yang akan dipakai pada acara resmi.

### 6.5 Pilihan ganda dengan ilustrasi gambar opsional

- Bank Soal baru menyediakan pilihan ganda biasa dengan satu ilustrasi opsional pada pertanyaan. Guru dapat menulis soal → melampirkan gambar → mengisi A–D → memilih kunci dalam satu editor.
- Gambar ilustrasi ditampilkan jelas sejak soal dibuka, dapat diperbesar tanpa memotong bagian penting, dan tidak memakai blur, petunjuk berbayar poin, atau kewajiban menebak gambar. Deskripsi alternatif tidak berisi kunci; waktu tetap mengikuti aturan soal/acara.
- Gambar dipertahankan saat save, publish, preview siswa, Tournament, Misi kuis, ekspor metadata, serta impor kembali. Kunci/aset yang belum dibuka tetap mengikuti policy peran dan jadwal.
- Tipe Tebak Gambar lama (`image-quiz`) dan mekanik blur/clue solo Arcade tetap menggunakan kontraknya. Gambar PG baru tidak diubah diam-diam menjadi Tebak Gambar untuk menghindari perubahan gameplay.
- Parser/API/serializer/ruleset dan renderer jalur baru perlu mendukung asset ilustrasi; menambah tombol upload saja tidak cukup. Paket lama tidak kehilangan media atau berubah skor. Gambar pada opsi, beberapa gambar dalam satu pertanyaan, audio PG, dan rich text matematika lanjutan merupakan backlog terpisah.

## 7. Kontrak Live Tournament

### 7.1 Konfigurasi acara

Layar dasar host berisi bank terbit, nama permainan, batas pemain dan pilihan Pakai LCD/Tanpa LCD. Cara masuk, kuota kelas, pembagian babak, batas babak dan cadangan berada di Pengaturan lanjutan. Bawaan kuota kelas 60 agar kelas biasa tidak tertolak oleh aturan lomba 3 wakil; panitia dapat mengaturnya menjadi 3. Transisi antar-babak sesi panggung baru mengikuti satu tombol Next tanpa langkah undi tambahan.

Default rancangan: individual, 20 soal/babak, urutan seragam, semua peserta tetap bermain sampai akhir, skor akumulasi, tanpa eliminasi, tanpa power-up, join baru tutup saat mulai, dan pembahasan per soal sesudah jawaban dikunci. Guru mengendalikan perpindahan soal. Jumlah babak mengikuti pilihan host; tidak dipaksakan memainkan 150 soal. Acara lama yang menahan kunci sampai akhir mempertahankan kebijakan versi acaranya; migrasi perilaku tidak mengubah acara aktif secara diam-diam.

| Pilihan bank 150 | Babak utama | Cadangan / sisa |
|---|---|---|
| Gunakan sampai habis, 20/babak | 7 babak × 20 + babak 8 × 10 | 0; seri tanpa soal cadangan menghasilkan peringkat sama. |
| Contoh sesi lebih singkat | 5 babak × 20 = 100 soal | Host dapat mengalokasikan 10 cadangan; 40 lainnya tidak dimainkan. |
| Contoh dengan babak awal pendek | 3 babak × 20 = 60 soal | Sisanya belum dipakai; acara boleh selesai tanpa menghabiskan bank. |

Contoh adalah opsi produk, bukan keputusan panitia. Estimasi anggaran waktu ditampilkan: 150 soal × 30 detik = 75 menit untuk waktu menjawab saja; jeda, pembahasan, transisi, dan persiapan menambah durasi.

### 7.2 Undian tanpa pengulangan

1. Server membekukan versi dan daftar ID yang kompatibel ketika konfigurasi dikunci. Cadangan, bila ada, dipisah secara acak dan disimpan atomik.
2. Sebelum babak dimulai, server memilih dari pool utama yang belum diambil. Pilihan dan urutan disimpan; semua siswa melihat soal yang sama pada posisi yang sama.
3. ID terpilih dicatat dalam ledger acara dengan constraint unik `(event_id, question_id)`. Transaksi/lock mencegah dua host command atau retry mengambil soal yang sama dua kali.
4. Refresh, resume, pergantian perangkat, restart proses, dan permintaan ulang tidak membuat undian baru. Seed atau urutan lengkap hanya ada pada server.
5. Soal yang sudah dialokasikan tidak kembali ke pool meskipun host melewati/membatalkan babak; soal yang pernah terbuka tidak dapat terundi ulang. Pembatalan sebelum mulai dicatat, bukan menghapus jejak.
6. Mode independen mempunyai ledger baru setiap acara. **Siklus bank antar permainan** (v1.7) menambahkan pool per bank dan versi terbit, sehingga permainan berikutnya hanya mengambil soal yang belum diundi dalam siklus tersebut. Acara lama/client tanpa pilihan siklus tetap independen.
7. Jika soal tersisa kurang dari ukuran babak, mode sampai habis membuat babak terakhir lebih pendek dengan pemberitahuan sebelum dimulai. Mode ukuran tetap menolak mulai dan meminta host mengubah rencana; tidak mengambil soal lama atau mengurangi diam-diam.
8. Kuota topik/kesulitan dapat dipilih untuk undian berimbang. Bila pool tidak memenuhi kuota, sistem menolak konfigurasi dengan jumlah kekurangan; tidak melonggarkan aturan secara diam-diam. Undian berimbang dapat menyusul undian sederhana, tetapi dibutuhkan sebelum acara yang mensyaratkan kisi-kisi tersebut.
9. Siklus v1.7: bawaan satu babak per permainan; bank 100 pada 30/babak menghasilkan 30/30/30/10, dan bank 150 menghasilkan 5×30. Babak terakhir memakai sisa tanpa mengulang soal untuk memenuhi jumlah. Permainan berikutnya memulai siklus acak baru setelah pool habis dan permainan aktif pada siklus sebelumnya selesai.
10. Membuka lobby tidak mengurangi pool. Saat babak dimulai, semua soal babak dialokasikan dan dihitung terpakai; mengakhiri permainan lebih awal tidak mengembalikan soal yang sudah dialokasikan. Mode siklus memakai cadangan 0; guru dapat mematikannya untuk acara independen dengan cadangan seri. Belum ada reset manual sebelum habis.
11. Draf tidak mereset progres; versi terbit baru mempunyai siklus sendiri. Dua lobby/command berimpitan tidak boleh mengambil soal sama dalam satu siklus. Lobby lama pada siklus habis ditolak saat mulai dan diminta membuka permainan baru. Constraint unik siklus/soal dan transaksi mempertahankan histori, termasuk setelah siklus berikutnya dimulai.

Cadangan tidak masuk babak utama. Soal pemecah seri hanya diambil dari cadangan yang belum pernah dipakai; bila cadangan habis, hasil seri dipertahankan atau acara ditutup untuk keputusan panitia yang dicatat.

### 7.3 Siklus acara dan pertanyaan

- Acara: `draft → scheduled/lobby → active ↔ paused → finished`; jalur terminal tambahan `cancelled/expired`. Detail transisi dan masa berlaku dibekukan F0.
- Babak: `prepared → active → completed`; babak yang sudah dialokasikan dapat `cancelled` dengan ledger tetap ada.
- Pertanyaan default baru: `waiting/countdown → answering → locked → revealed → next`. `locked` menolak seluruh jawaban berikutnya; `revealed` menampilkan statistik dan pembahasan soal yang sudah ditutup. Cabang `withheld` mempertahankan kebijakan acara lama/khusus yang ditetapkan sebelum mulai.
- Saat menjawab, panggung memuat pertanyaan/pilihan/jumlah menjawab; HP mode LCD menerima tombol A–D, mode tanpa LCD menerima isi lengkap. Kunci, distribusi A–D dan pilihan siswa lain tidak dikirim saat answering. Tenggat server atau seluruh peserta sah pada soal tersebut sudah menjawab menutup jawaban dan otomatis masuk revealed; tidak memajukan soal.
- Setelah jawaban ditutup, hasil/pembahasan terbuka otomatis: bar jumlah dan persentase pemilih A-D, jumlah belum menjawab, penanda jawaban benar, serta pembahasan. Pada HP, siswa melihat pilihan sendiri dan benar/salah/kosong; identitas pemilih lain tidak disiarkan di bar agregat. Pengiriman kunci/statistik dibatasi fase di server.
- Tombol soal berikutnya tersedia bagi host setelah fase pembahasan yang sesuai. Peserta dan layar proyektor tidak dapat memajukan soal. Dua klik/retry/dua tab host hanya menghasilkan satu transisi. Daftar soal masa depan dan cadangan tetap rahasia.
- Host mengendalikan mulai, jeda bersama, kunci, lanjut, akhir babak, dan akhir acara. Dua klik/dua tab host tidak memajukan dua soal atau dua babak.
- Batas waktu menggunakan waktu server. Jawaban dinilai berdasarkan penerimaan server; waktu dari browser tidak dipercaya. Pause menyimpan sisa waktu dan menghentikan penerimaan jawaban sampai resume.
- Pilihan pertama yang diterima sah bersifat final pada v1. Retry mengembalikan hasil yang sama; payload berbeda dengan ID command yang sama ditolak.
- Saat koneksi gagal, UI membedakan mengirim, diterima, dan belum diterima. Browser tidak menampilkan keberhasilan sebelum server mengonfirmasi.
- Host putus tidak membuat acara maju otomatis. Timer soal yang sudah aktif tetap berjalan dan mengunci pada tenggat; host yang terautentikasi dapat kembali ke state yang sama.
- Rekomendasi TTL: konfigurasi/draf 7 hari, sesi aktif maksimal 6 jam, pause maksimal 15 menit, sesi peserta sampai akhir acara + 24 jam. Nilai final dan pembersihan wajib ditetapkan F0; TTL lobby 30 menit lama tidak diterapkan begitu saja pada lomba panjang/terjadwal.
- Penjadwal membantu pembersihan/aktivasi, tetapi perubahan efektif harus diperiksa saat request; scheduler mati tidak membuka sesi sebelum waktu atau membatalkan hak akses secara salah.

### 7.4 Skor, seri, dan rekap

- Default lomba resmi: benar = 100, salah/tidak menjawab = 0. Tidak ada bonus kecepatan, streak, atau power-up. Ini aturan Tournament baru; rumus Live Quiz lama tetap mengikuti versinya.
- Peringkat utama menurut total poin; tidak mengubah seri menjadi urutan siapa terdaftar lebih awal. UI menjelaskan peringkat sama dan skor maksimum aktual.
- Peringkat babak dan total dipisah. Kelas asal merupakan label/rekap keikutsertaan, bukan pengali atau agregasi skor kelas pada v1.
- Pemecah seri opsional hanya bagi peserta yang seri pada batas juara yang dipilih, memakai soal cadangan. Total utama dipertahankan; hasil tie-break mempunyai kolom dan urutan pembanding terpisah. Peserta lain melihat status menunggu hasil.
- Pembatalan soal oleh host karena masalah konten dicatat, berlaku bagi semua peserta terkait, dan menghitung ulang maksimum/poin secara konsisten. Soalnya tetap dianggap terpakai.
- Hasil resmi berasal dari server: nama, kelas, ID peserta publik, status, total benar/salah/kosong, poin babak/total, peringkat, dan hasil tie-break bila ada.
- Ekspor CSV host menyertakan versi bank/aturan, kebijakan skor, babak, pembatalan, dan waktu acara; menetralkan formula spreadsheet dari teks pengguna. Tidak memasukkan kode peserta/credential rahasia.
- Halaman peserta hanya menampilkan rekap yang diizinkan. Hasil acara tidak digabung dengan leaderboard solo Arcade atau Battle.

#### 7.4.1 Hasil visual dan tinjauan ulang

- Penutupan menampilkan podium/peringkat serta daftar seluruh peserta, dapat dicari atau dipilih, bukan hanya tiga juara. Rincian tiap siswa memuat bar bertumpuk benar/salah/kosong dengan jumlah, persentase dan legenda; contoh 15 benar, 4 salah, 1 kosong dari 20 soal = 75%, 20%, 5%.
- Penyebut persentase adalah jumlah soal utama yang telah dibuka dan sah untuk penilaian. Soal batal/void, soal belum dimainkan, dan pemecah seri tidak dicampur ke penyebut; tie-break ditampilkan terpisah. Jika penyebut nol, tampilkan belum ada soal sah, bukan persentase palsu atau pembagian nol.
- Angka laporan API, bar, skor, peringkat dan CSV harus sesuai, termasuk setelah koreksi/amandemen. Pembulatan hanya untuk label; ukuran bar memakai rasio asli dan total kategori menjelaskan keseluruhan soal sah.
- Guru dapat membuka rincian jawaban benar/salah/kosong untuk setiap siswa. Siswa hanya memperoleh rincian pribadinya, termasuk pilihan terkirim, kunci yang sudah boleh dibuka, pembahasan dan status soal dibatalkan. Ringkasan peringkat yang dibagikan tidak memberi akses ke jawaban rinci siswa lain.
- Riwayat & laporan tersedia pada setiap kartu bank soal, berhalaman dan hanya bagi pemilik bank. Setiap sesi mencatat versi bank, waktu pembuatan, jumlah peserta serta status hasil; hasil tersimpan dapat dibuka kembali sesuai retensi/akses yang ditetapkan. Reconnect atau berakhirnya timer tidak menghapus progres; laporan lama mengikuti revisinya. Animasi bar, transisi podium dan confetti singkat menghormati reduced motion serta tidak menghalangi angka/tombol.

### 7.5 Tata tertib, kesiapan peserta, dan gladi

Tambahan penilaian produk 28 Oktober 2026: kemampuan mengundi soal perlu disertai alur operasional lomba. Fitur pada bagian ini mendukung acara individual yang sama; tidak menambahkan eliminasi atau mengganti format menjadi tim.

#### 7.5.1 Ringkasan aturan yang disepakati sebelum mulai

- Sebelum check-in resmi, peserta dan panitia dapat melihat aturan yang aman dibagikan: jumlah babak/soal, waktu, cara menjawab, skor, seri, jadwal istirahat, gangguan, sanggah, dan ketentuan juara. Ringkasan tidak berisi materi rahasia atau susunan undian.
- Versi aturan dibekukan ketika acara dikunci. Perubahan jumlah babak, bobot skor, cadangan, atau syarat juara setelah mulai tidak dilakukan diam-diam; perubahan material membutuhkan penghentian dan keputusan panitia yang tercatat. Pembatalan/koreksi soal mengikuti bagian 7.6, bukan edit aturan bebas.
- Rekomendasi lomba ini tetap benar = 100 dan salah/kosong = 0, tanpa bonus kecepatan. Tujuannya mengurangi pengaruh perbedaan waktu jaringan; ini tidak menghilangkan seluruh pengaruh koneksi terhadap penerimaan jawaban.
- Konfigurasi juara harus menentukan kebijakan seri: menerima peringkat bersama atau memakai cadangan. Jika panitia menginginkan satu pemenang per posisi, wizard meminta alokasi cadangan dan aturan saat cadangan habis. Cadangan tidak menjamin seri pasti terpecahkan.
- Tampilkan perkiraan durasi menjawab, transisi, dan istirahat. Fitur jeda antar babak tersedia; menambah jeda tidak menambah soal atau mengundi ulang babak.

#### 7.5.2 Check-in dan pemeriksaan perangkat

- Roster memperlihatkan 18 kelas × 3 perwakilan dengan status terdaftar, sudah check-in, siap, tidak hadir, dan akses dicabut. Konfirmasi kesiapan peserta dipisahkan dari indikasi koneksi terakhir.
- Host melihat jumlah yang diharapkan, check-in, dan siap, termasuk kelas yang belum lengkap. Start dengan jumlah di bawah roster membutuhkan konfirmasi dan alasan panitia; aplikasi tidak menganggap siswa yang belum datang sudah siap.
- Peserta menjalani pemeriksaan perangkat/jaringan dan latihan cara menjawab, memuat gambar bila digunakan, menerima konfirmasi jawaban, serta rejoin. Siswa yang kesulitan perangkat dapat dibantu panitia sebelum lomba resmi.
- Status terhubung/terputus bersifat indikatif berdasarkan kontak terakhir. Indikator browser tidak membuktikan kondisi Wi-Fi, kehadiran fisik, atau kecurangan, dan tidak menimbulkan diskualifikasi otomatis.
- Nama tampilan dan kelas diperiksa sebelum start. Koreksi identitas hanya mengubah metadata yang diaudit; tidak membuat peserta baru, mengambil alih credential, atau menghapus jawaban.

#### 7.5.3 Simulasi yang terpisah dari soal resmi

- Sediakan 3–5 soal contoh nonrahasia untuk mencoba alur PIN/kode peserta, countdown, jawaban, kunci, reconnect, peringkat, serta layar proyektor bila digunakan.
- Sesi latihan mempunyai ID dan ledger sendiri, label Latihan, dan hasil yang tidak masuk laporan resmi. Simulasi tidak mengambil dari 150 soal resmi, tidak mengurangi cadangan/jatah, dan tidak membuka kunci bank lomba.
- Host dapat menutup simulasi lalu berpindah ke acara resmi; credential latihan tidak memberi akses otomatis ke acara resmi. Peserta tetap diverifikasi sesuai roster resmi.
- Gladi beban/perangkat di lokasi pada F6 memakai data contoh. Membuktikan alur lima soal pada beberapa HP tidak menggantikan pengukuran 54 peserta dan durasi acara sebenarnya.

### 7.6 Pemantauan panitia, gangguan, dan hasil resmi

#### 7.6.1 Layar panitia dan proyektor

- Layar panitia menunjukkan jumlah menjawab, indikasi koneksi, waktu, gangguan, dan kesiapan babak berikutnya. Isi pilihan/jawaban siswa tidak disiarkan kepada peserta lain sebelum jawaban dikunci.
- Panggung host merupakan satu halaman yang layak diproyeksikan, dengan PIN kecil di atas, kartu avatar/nama/kelas, serta Mulai/Next di bilah bawah yang selalu terjangkau. Administrasi peserta/koreksi berada di panel terpisah yang dibuka secara eksplisit. Tayangan baca saja dari akun host tetap opsional, bukan syarat untuk menggunakan satu laptop. Lobby laptop 1366×768 memuat 24 kartu, sisanya melalui Lainnya; seluruh 54 peserta tetap dapat diperiksa.
- Saat permainan, proyektor menampilkan judul/babak, soal yang sudah dibuka, timer serta jumlah menjawab. Saat revealed menampilkan bar A-D, kunci dan pembahasan yang sudah boleh dibuka. Saat penutupan menampilkan podium, seluruh peringkat dan ringkasan benar/salah/kosong yang dipilih host.
- Jangan menampilkan NISN, email, ID akun internal, kode peserta, credential, kunci tertahan, pilihan individu siswa lain, kontrol koreksi, atau soal cadangan pada panggung. Panggung memiliki tipografi besar, kontras jelas dan fullscreen dengan nuansa UtiPlay; animasi tidak menunda kontrol.
- Data proyektor diserialisasi khusus untuk tampilan tersebut di server; menyembunyikan tombol/kunci dengan CSS saja tidak cukup. V1 tidak memerlukan room penonton publik terbuka atau co-host.
- Default ranking ditampilkan antar babak dan pada penutupan, dengan opsi penayangan pada ringkasan aturan. Tidak menampilkan distribusi opsi jawaban saat soal masih aktif karena dapat memberi petunjuk bagi peserta lain.
- Tampilan proyektor wajib jika panitia memilih menggunakannya; siapkan gladi keterbacaan nama/kelas/soal/timer. Ini tidak menunda milestone yang secara eksplisit berjalan tanpa proyektor, tetapi tetap tercatat pada tracker.

#### 7.6.2 Aturan gangguan yang konsisten

- Gangguan satu perangkat: peserta dapat rejoin ke identitas/state yang sama. Tidak ada tambahan waktu atau pembukaan ulang jawaban untuk individu secara otomatis; kejadian yang memerlukan penilaian panitia dicatat sebagai insiden.
- Gangguan luas/server: host memiliki tindakan jeda seluruh peserta bila server masih dapat dihubungi. Jika server tidak dapat dihubungi, UI menyatakan jawaban belum diterima; tidak berpura-pura menyimpan jawaban offline sebagai jawaban resmi.
- Saat pulih, panitia memeriksa state server dan bukti penerimaan. Pilihan tindakan adalah melanjutkan dari state sah atau membatalkan soal untuk semua peserta terkait dan memakai soal pengganti yang belum terpakai. Soal yang telah terlihat tidak diputar ulang sebagai soal baru.
- Soal pengganti menggunakan pool yang ditetapkan sebelum acara; cadangan dapat diberi peruntukan gangguan/seri. Penggunaan cadangan untuk gangguan mengurangi jumlah yang tersedia dan membutuhkan keputusan tercatat bila mengubah rencana pemecah seri.
- Pembatalan karena gangguan diterapkan konsisten pada kelompok yang sedang dinilai, bukan memberi poin tebakan kepada sebagian siswa. Tidak mengubah waktu penerimaan server berdasarkan timestamp yang dikirim browser.
- Reconnect dari gangguan tetap mempertahankan nomor peserta, skor sah, ledger, dan audit. Bila keadilan tidak dapat dipulihkan, acara ditunda/diakhiri dengan hasil berstatus belum final; aplikasi tidak menetapkan pemenang otomatis dari data yang diragukan.
- Gladi mencakup satu HP putus, banyak HP kehilangan jaringan, host refresh, dan server sementara tidak tersedia. Rekomendasi prosedur manual/pencatatan cadangan panitia ditulis pada panduan operasional, bukan diasumsikan sebagai mode offline yang sudah tersedia.

#### 7.6.3 Sanggah, koreksi, dan finalisasi hasil

- Status pertandingan dan status hasil dibedakan. Setelah pertandingan selesai, hasil berstatus sementara; host memeriksa laporan dan insiden sebelum menetapkan final. `finished` tidak otomatis berarti juara sudah disahkan.
- Panitia menetapkan jendela sanggah pada aturan acara; rekomendasi awal 5 menit, dapat diatur 0–15 menit sebelum acara dikunci. Sanggah disampaikan melalui panitia/host dan dicatat; tidak menambah chat publik atau sistem tiket baru pada v1.
- Catatan sanggah memuat peserta/soal/babak yang relevan, alasan, bukti yang tersedia, keputusan panitia, dan waktu. Peserta tidak dapat mengedit kunci atau skor melalui pengajuan.
- Jika kunci salah, host dapat mencatat koreksi kunci khusus acara atau membatalkan soal, disertai alasan dan konfirmasi dampak. Koreksi dinilai ulang dari jawaban asli untuk seluruh peserta yang mengikuti pertanyaan tersebut; tidak mengedit skor siswa satu per satu.
- Koreksi merupakan lapisan penilaian acara yang berversi dan diaudit. Bank/versi pertanyaan asli, jawaban asli, hasil sebelumnya, dan ledger tidak ditimpa. Memperbaiki bank untuk acara berikutnya memerlukan versi bank baru tersendiri.
- Revisi hasil menghitung ulang skor babak/total/maksimum/rank dan status seri; keputusan tie-break yang terdampak ditandai perlu ditinjau sebelum finalisasi. Tidak melanjutkan pemecah seri memakai daftar peserta lama setelah dasar peringkat berubah.
- Hasil final mempunyai nomor revisi, waktu, host yang menetapkan, dan ekspor yang sesuai revisi. Halaman/CSV membedakan Sementara dan Final; revisi lama tidak dihapus diam-diam.
- Perubahan setelah final menggunakan tindakan amandemen dengan alasan dan revisi baru; tampilan memberi tahu bahwa hasil telah diperbarui. Hasil final tidak dapat diubah melalui command kontrol/jawaban biasa.
- Pencabutan akses peserta tidak otomatis berarti diskualifikasi atau menghapus skor. Keputusan tidak hadir/mengundurkan diri/diskualifikasi, bila diperlukan panitia, dicatat dengan alasan dan status terpisah; data jawaban tetap ada untuk pemeriksaan. Tidak ada diskualifikasi otomatis berdasarkan koneksi atau pergantian tab.

## 8. Akses terkunci dan kerahasiaan

### 8.1 Kebijakan terpisah

Visibilitas katalog, hak masuk, dan waktu bermain adalah tiga hal berbeda. `unlisted` hanya berarti tidak ditampilkan di daftar; bukan pengamanan bank rahasia.

| Kebijakan | Perilaku |
|---|---|
| Manual | Host membuka lobby/start; peserta yang memenuhi syarat tetap menunggu sampai host memulai. |
| Jadwal | Simpan `opens_at`, `starts_at`, `closes_at` dalam UTC, tampilkan WITA; validasi urutan dan gunakan waktu server. |
| PIN room | Satu PIN bersama mengarahkan peserta ke acara; identitas diverifikasi melalui akun atau kebijakan guest/roster yang dipilih host. PIN tidak memberikan hak host. |
| Kode peserta | Mengizinkan satu peserta roster; tidak melewati jadwal atau kontrol start. |
| Akun wajib | Identitas akun harus memenuhi akses acara; tidak otomatis membuka isi bank. |

- Mode jadwal v1 membuka lobby otomatis pada `opens_at`; permainan tetap dimulai host sesudah `starts_at`. Mulai permainan otomatis tanpa host adalah backlog tersendiri.
- Gabungan syarat menggunakan AND: kode benar + waktu sesuai + status acara mengizinkan. Host tidak mendapat bypass diam-diam; membuka lebih awal memerlukan perubahan kebijakan yang tercatat dan diberitahukan.
- `closes_at` menutup join baru. Peserta yang sudah sah dapat melanjutkan acara aktif sampai selesai/TTL; waktu akhir keras harus menjadi pengaturan terpisah yang terlihat sebelum mulai.
- Mengubah jadwal hanya sebelum acara aktif; histori perubahan dicatat. Start yang sudah terjadi tidak di-reset oleh edit jadwal.
- Respons sebelum dibuka hanya berisi informasi acara aman dan pesan menunggu; tidak menyertakan prompt soal, kunci, seed, aset rahasia, atau daftar soal berikutnya.
- Akses langsung ke katalog, detail bank, preview, solo run, media, hasil, serta URL yang ditebak harus memeriksa policy. Mengunci tombol di frontend saja tidak memenuhi acceptance.
- Respons rahasia memakai aturan cache privat/no-store; URL media tidak membawa credential permanen. Hak mengunduh file tidak menyembunyikan materi yang memang sudah diberikan kepada peserta.
- Kunci dan pembahasan dikirim hanya sesuai kebijakan reveal. Materi lomba tidak dipublikasikan sebagai paket latihan sebelum acara hanya untuk mempermudah host.

## 9. Misi Arcade — hasil wajib setelah Tournament

### 9.1 Authoring dan versi

- Guru membuat misi, memilih versi bank, menyusun tahap berurutan, dan menentukan soal, nama tahap, instruksi, waktu, ambang lulus, serta aturan percobaan.
- Tahap awal terbuka setelah akses misi terpenuhi. Tahap berikutnya membutuhkan tahap sebelumnya lulus; v1 jalur linear tanpa cabang.
- Contoh: Dasar 20 soal, ambang 80% → Menengah 20 soal, ambang 80% → Lanjutan 20 soal. Kesulitan konten ditentukan guru; label tahap tidak mengubah soal otomatis.
- Untuk tipe kuis biner, ambang 80% pada 20 soal berarti 16 benar. Untuk puzzle Arcade, rasio tahap = rata-rata rasio unit benar tiap soal × 100, sehingga soal dengan banyak pasangan tidak otomatis berbobot lebih besar; jawaban/unit sah dihitung server. Ambang dibandingkan tanpa pembulatan tampilan.
- Kelulusan tidak menggunakan bonus waktu atau skor leaderboard. Bantuan/power-up dimatikan pada percobaan resmi v1; preview guru dapat memakai bantuan tanpa mencatat kelulusan.
- Soal/susunan tahap disimpan pada versi misi. Memperbarui bank atau menerbitkan misi baru tidak menghapus progres versi sebelumnya; pemain harus memilih versi baru secara eksplisit.
- Dukungan awal kuis tiga tipe yang sama dengan Tournament. Perluasan ke seluruh tipe Arcade adalah bagian F5 lanjutan sebelum cakupan Misi penuh ditutup, dengan rumus rasio unit di atas dan matriks acceptance per tipe.

### 9.2 Pengalaman siswa dan progres

- Peta tahap menampilkan terkunci, tersedia, berlangsung, belum lulus, lulus, dan selesai misi beserta syarat yang jelas.
- Server memeriksa prasyarat pada setiap start/command/finish. Mengedit localStorage, mengganti URL tahap, atau memalsukan skor tidak membuka tahap.
- Percobaan ulang default tidak terbatas, hanya tahap yang belum lulus; guru dapat menetapkan 1–10 percobaan dan jeda 0–1.440 menit. Aturan dibekukan per versi.
- Satu percobaan aktif per akun/tahap/versi. Refresh memulihkan percobaan yang sama; deadline tidak di-reset. Dua tab tidak memperoleh dua kelulusan atau menambah jatah percobaan secara salah.
- Kelulusan server tersimpan monotonic pada versi yang sama: percobaan nilai lebih rendah tidak mengunci kembali tahap yang sudah terbuka. Percobaan yang benar-benar dimulai memakai jatah; retry request tidak.
- Akun menyimpan progres lintas perangkat. Guest hanya bisa preview/latihan berlabel; tidak mengklaim progres resmi atau melakukan konversi akun otomatis.
- Kebijakan manual/jadwal/kode akses dapat diterapkan ke misi; kode akses bersama mengizinkan masuk misi, bukan menggantikan identitas akun untuk progres.
- Setelah jadwal masuk ditutup, percobaan yang sudah sah dapat diselesaikan sesuai deadline. Tampilan menjelaskan perbedaan batas masuk dan batas waktu pengerjaan.
- Pembahasan mengikuti kebijakan guru: default setelah tahap selesai; membuka pembahasan pada percobaan gagal tetap merupakan keputusan latihan yang terlihat. Konten tahap yang belum terbuka tidak dikirim lebih awal.
- Rekap guru: progres per siswa/tahap, jumlah percobaan, rasio terbaik, kelulusan, dan versi. Tidak mencampur hasil dengan skor Tournament.

## 10. Rancangan teknis dan batas integrasi

Bagian ini mengarahkan implementasi; nama tabel/endpoint bukan API yang sudah tersedia. Detail migration/kontrak dibekukan pada F0 setelah inspeksi schema aktual.

### 10.1 Model domain yang dituju

| Domain | Data utama / invariant |
|---|---|
| Bank dan versi | Owner, metadata, draft revision, immutable content, hash, tipe, topic/difficulty, asset references. |
| Tournament | Host, bank version, ruleset, konfigurasi frozen, jadwal, state, TTL, sequence. |
| Roster/participant | Event, identitas akun/guest, kelas, hash kode/credential, status; identitas unik per acara. |
| Babak dan ledger | Event, urutan babak/soal, main/reserve, ID soal, status; soal unik pada satu acara. |
| Jawaban/command | Participant, babak/soal, received_at, payload fingerprint, hasil server; command idempotent. |
| Misi dan versi | Owner, bank version, linear stages, threshold, attempts policy, immutable rules. |
| Attempt/progress | Account, mission version, stage, deadline, hasil/ratio, unlock; transaksi kelulusan tepat sekali. |
| Access/audit | Aturan jadwal, perubahan host, pencabutan/pemulihan peserta, pembatalan soal, hasil. |

- Gunakan resource bank, acara, dan progres baru; jangan menambahkan guest palsu sebagai akun siswa atau menghapus autentikasi seluruh jalur live lama.
- Identitas guest harus didukung pada participant, command, policy, rate limit, laporan, dan retensi sekaligus; membuka route tanpa perubahan bagian lain tidak cukup.
- Reuse komponen/editor dan validasi tipe yang kompatibel; hindari refactor besar engine lama hanya untuk rilis pertama.
- Kunci/reveal, hasil, dan aset diserialisasi sesuai peran. Kegagalan policy memakai respons konsisten tanpa membocorkan keberadaan bank pribadi.
- Constraint database dan transaksi menegakkan ledger/jawaban/command unik; pembuktian konkurensi dilakukan pada database/worker yang mendekati hosting, bukan hanya SQLite single-worker.
- API mencakup authoring/version/import, konfigurasi/roster, join/rejoin, snapshot, kontrol host, jawaban, babak/undian, hasil/export, serta authoring/attempt/progress misi. Kontrak request, error, retry, pagination, CSRF/CORS harus dicatat sebelum integrasi UI.
- Jalur baru diisolasi dengan feature flag bank, Tournament, guest, jadwal, dan misi; default mati sampai gate fasenya terpenuhi. Mode lama tetap memakai ruleset/kontraknya.

### 10.2 Performa dan transport

- Keputusan 28 Oktober 2026: migrasi transport bertahap ke **Supabase Realtime privat pada organisasi Free**, mempertahankan akun/bank/penilaian di Laravel. Milestone pertama mencakup Tournament, Live Quiz dan Battle; Arcade Race, Royale, Raid, Word Pull dan Pick a Side belum berpindah. Setiap perluasan mode tetap mengikuti kontraknya.
- Laravel menerbitkan token hanya setelah memeriksa akses room/sesi. Client hanya membaca channel room; broadcast server berisi sequence, tanpa soal, kunci, nama atau jawaban pribadi. Snapshot dan seluruh tindakan tetap diotorisasi API.
- Saat realtime sehat: heartbeat peserta 15 detik, host/proyektor 3 detik, refresh berbasis perubahan dan tenggat server. Saat realtime gagal/nonaktif: gunakan polling yang ada. Progres jawaban kelas menuju channel guru agar tidak memicu satu kelas melakukan GET untuk setiap jawaban; perubahan fase menuju semua peserta. Kuota pesan tetap perlu diukur.
- Baseline memakai HTTP dengan conditional polling yang telah ada bila hasil pengukuran mencukupi; tidak mewajibkan WebSocket/Redis/daemon baru tanpa bukti kebutuhan.
- Snapshot ringkas hanya soal aktif dan data peran yang dibutuhkan; roster/ranking besar dipisah atau diperbarui berdasarkan sequence. Jangan memuat/decode seluruh media bank pada setiap poll.
- 54 peserta polling 1 detik menghasilkan kira-kira 54 request baca/detik + host sebelum jawaban/retry; 60 peserta sekitar 60 baca/detik. Ini estimasi pola request, bukan hasil benchmark.
- Ukur jawaban serentak tepat sebelum tenggat, save/publish bank, undian dua request bersamaan, lock contention, polling panjang, memori worker, query, bandwidth, rate limit, dan 2 room bersamaan.
- Rate limit produksi harus sesuai pola 54 siswa pada satu NAT. Proteksi spam tetap berlaku per credential/event dan join; naik angka global saja tidak menyelesaikan contention.
- Jika polling tidak memenuhi sasaran, evaluasi interval/payload/query/worker sebelum transport baru. Bila kapasitas 54 belum lolos, fitur tidak dilabel siap untuk lomba ini; alternatif operasional ditawarkan kepada panitia tanpa mengubah format lomba diam-diam.

### 10.3 Retensi dan operasional

- Rekomendasi awal laporan/jawaban/audit lomba dan progres misi disimpan 1 tahun; credential guest berakhir akhir acara + 24 jam dan dibersihkan maksimal 7 hari. Retensi final harus diputuskan F0 serta dicatat pada konfigurasi/ekspor sebelum rilis.
- Pembersihan credential tidak menghapus skor atau mengubah identitas laporan. Bank/version yang dipakai laporan tidak boleh terhapus oleh cascade yang tidak diperiksa.
- Host mengekspor laporan sebelum penghapusan acara; penghapusan data mengikuti hak pemilik dan kebijakan layanan, tanpa menghapus data mode lain.
- Tambahkan log berkorelasi event/command tanpa kode/kunci/credential. Pantau tingkat error, timeout, latency, penolakan jawaban terlambat, dan bucket rate limit selama gladi.
- Database/asset backup, migration forward, dan rollback aplikasi dicatat pada checkpoint rilis. Jangan menjalankan migration down yang menghapus hasil untuk mematikan fitur; feature flag dapat menghentikan acara baru sambil memberi akses laporan lama.

## 11. Fase pengerjaan dan definisi selesai

Tidak ada jadwal rilis yang dijanjikan sebelum pengukuran dan kebutuhan operasional acara jelas. Implementasi dasar sudah tersedia; tabel ini mendefinisikan target penuh, sedangkan status aktual berada pada checkpoint. Tenggat lomba besok telah dilepas oleh pengguna. Urutan berikutnya: selaraskan kontrak/UX, editor visual, akses akun+lobby, reveal dan hasil, lalu pembuktian hosting/perangkat; F4/F5 tetap dilacak.

| Fase | Hasil | Dependensi | Definisi selesai minimum |
|---|---|---|---|
| F0 — kontrak | Finalisasi schema/API, akses, lifecycle/TTL, skor, kuota media, retensi, tata tertib/insiden/finalisasi, rencana pengujian | PRD ini | Keputusan terbuka tercatat; rancangan tidak memengaruhi mode lama; fixture 150/500 dan roster 18×3 tersedia dari data sintetis. |
| F1 — Bank Soal 500 dan impor Excel | Bank baru, editor visual desktop/HP, unduh template `.xlsx`, impor `.xlsx`/CSV, metadata massal, gambar PG/batch, versi, asset private | F0 | Import/simpan/terbitkan 150 dan 500; 501 ditolak; kunci/gambar/preview benar; template bisa diunduh sebelum ada bank; batas byte jelas; draft/versi lama aman; editor desktop/HP diperiksa visual dan authoring terukur. |
| F2 — akses peserta | Host akun, login Google/UtiClass + PIN sebagai jalur utama, guest/kode roster opsional, lock manual, rejoin dan lobby | F0; F1 untuk materi baru | UtiClass otomatis, Google nama/kelas manual tanpa NISN/kode pribadi; 54 peserta terlihat; duplicate/race/rejoin aman; bank tidak bocor; rate limit satu Wi-Fi benar. |
| F3 — Live Tournament | Babak, undian ledger, jawaban bersama, reveal setelah lock, kendali next oleh guru, hasil bar/podium, seri, latihan, insiden/koreksi dan final/export | F1–F2 | Skenario bank 150/54 siswa lengkap; tidak ada pengulangan; reveal tidak bocor; next hanya host; persentase/laporan benar; proyektor dengan nuansa UtiPlay serta hasil pribadi/semua peserta dapat diperagakan. |
| F4 — jadwal dan akses gabungan | Buka lobby terjadwal, gate waktu, kebijakan misi yang reusable | F2–F3 | Manual/jadwal/PIN/roster bekerja gabungan; batas waktu UTC/WITA dan scheduler gagal teruji; konten tetap tertutup. |
| F5A — Misi kuis | Authoring jalur linear, thresholds, attempts, progres akun, rekap | F1; policy F4 | 20 soal minimal 16 benar membuka tahap; 15 tidak; refresh/cross-device/versi/retry benar. |
| F5B — Misi seluruh tipe Arcade | Rasio unit, media, partial progress, dan aturan bantuan semua tipe | F5A | Matriks tipe lengkap; kelulusan konsisten tanpa bonus waktu; hasil mode lama tetap benar. |
| F6 — acceptance dan rilis | Uji beban, gladi fisik, migrasi/backup, deployment dan smoke | Per milestone fitur yang dirilis | Bukti 54/60 perangkat, hosting, laporan, dan regresi; sisa fase tetap ada di tracker. |

F6 dapat dijalankan untuk milestone Tournament sebelum Misi selesai agar acara nyata dapat memakai fitur yang sudah teruji. Milestone tersebut harus diberi nama **Tournament siap rilis**, bukan **seluruh roadmap selesai**. F4 dan F5A/F5B tetap terbuka sampai selesai atau dibatalkan eksplisit oleh pemilik produk.

### 11.1 Checklist cakupan penuh

- [ ] F0 kontrak dan keputusan teknis final.
- [ ] F1 Bank Soal 500, unduh template/impor `.xlsx`/CSV 150, metadata massal, dan PG dengan gambar opsional/batch.
- [ ] Panduan penggunaan hasil konversi Word/PDF melalui AI ke template resmi, tanpa menjadikan importer Word/PDF aplikasi sebagai syarat rilis.
- [ ] F1 editor visual desktop tiga area dan HP dengan rel soal bawah, pratinjau, serta penyimpanan yang jelas.
- [ ] F2 Google/UtiClass + PIN bersama, lobby 54 peserta, guest/roster opsional, dan akses manual.
- [ ] F3 reveal per soal, next oleh guru, proyektor, bar hasil dan laporan individual 54 siswa.
- [ ] Operasional lomba: peninjauan soal, tata tertib, check-in/gladi terpisah, penanganan gangguan, sanggah/koreksi, serta hasil sementara/final; proyektor aman jika dipakai.
- [ ] F4 penguncian terjadwal/gabungan.
- [ ] F5A Misi kuis dengan syarat nilai dan progres akun.
- [ ] F5B Misi tipe Arcade lainnya dengan aturan kelulusan teruji.
- [ ] F6 acceptance/rilis untuk setiap fitur yang diaktifkan.
- [ ] Handoff, checkpoint, keputusan, dan batas kapasitas diperbarui berdasarkan bukti.

## 12. Acceptance dan pengujian

### 12.1 Kasus fungsional wajib

| ID | Skenario | Hasil yang harus terbukti |
|---|---|---|
| BANK-01 | Bank 150 teks dan bank 500 teks | Simpan, muat, cari, edit, terbitkan tanpa hilang/duplikasi. |
| BANK-02 | 501 soal / JSON >5.000.000 byte / media berlebih | Penolakan jelas tanpa memotong atau menghilangkan draf. |
| BANK-03 | Impor salah kunci/ID/encoding dan request berulang | Error per baris; commit valid atomik/idempotent. |
| BANK-04 | Bank diperbarui setelah acara dikunci | Versi/urutan/kunci acara lama tetap sama. |
| EDITOR-01 | Bank 150/500 di desktop, pilih/cari/gandakan/urut soal dan ubah kunci | Tiga area jelas; hanya editor aktif dirender; ID unik; status validasi dan penyimpanan benar; versi terbit tidak berubah. |
| EDITOR-02 | HP 320/390 px, tablet dan desktop; keyboard terbuka | Simpan terjangkau; rel soal bawah dan tambah dapat disentuh; kolom terakhir tidak tertutup; properti dapat dibuka/ditutup; tidak ada overflow horizontal. |
| EDITOR-03 | Impor/gambar/save/publish melalui editor visual baru | Jalur fitur lama tetap berfungsi; preview sesuai renderer; error/jaringan putus tidak menghilangkan draf; peninjauan melekat pada isi yang tepat. |
| IMPORT-01 | `.xlsx` sheet Soal/Contoh/Petunjuk, 150/500/501, kunci A–D/BS, nomor/time saja | Hanya sheet terpilih diimpor; baris persiapan diabaikan; data utuh; batas/tipe/kunci benar. |
| IMPORT-02 | File invalid, formula, multiline/Unicode, duplikat, retry/revisi, append/replace | Error per baris tanpa kehilangan draf; tidak menjalankan formula; commit atomik/idempotent; versi terbit tetap. |
| IMPORT-03 | Beberapa gambar, nama hilang/ambigu, cancel, ukuran/quota | Pemetaan terverifikasi; tidak ada soal setengah jadi atau aset publik yang dianggap rahasia. |
| IMAGE-01 | PG baru dengan/tanpa ilustrasi → save/publish/preview/Tournament/Misi | Gambar jelas/utuh, kunci aman; tidak berubah menjadi gameplay Tebak Gambar lama. |
| TEMPLATE-01 | Guru belum mempunyai bank → unduh template dari UtiPlay | File `.xlsx` resmi berversi dapat dibuka; sheet/kolom/contoh/petunjuk sesuai importer; unggah kembali tidak membawa soal contoh. |
| SOURCE-01 | Excel hasil konversi AI dari Word/PDF | Mengikuti validasi/preview yang sama; kekurangan tetap terlihat; jumlah/pasangan kunci ditinjau guru; tidak mengklaim parser Word/PDF aplikasi. |
| JOIN-01 | 18 kelas × 3 perwakilan individual | 54 peserta unik, kelas tepat, peringkat per siswa. |
| JOIN-02 | Dua join dengan kode yang sama + refresh | Satu identitas/slot; pemulihan sah; pihak lain tidak mengambil alih. |
| JOIN-03 | Guest menebak room/media/host command | Tidak memperoleh bank, kunci, identitas rahasia, atau hak host. |
| JOIN-04 | 54 siswa pada satu IP/NAT | Tidak jatuh ke bucket guest null bersama; spam tetap dibatasi. |
| JOIN-05 | Login UtiClass → PIN/QR/tautan | Nama/kelas aktif otomatis dari sumber tepercaya; data kurang ditandai; tidak diminta kode CSV pribadi atau input NISN Tournament. |
| JOIN-06 | Login Google, NISN kelas VII belum benar → PIN | Nama/kelas dapat diisi; bergabung tanpa NISN atau wajib ditautkan ke UtiClass; metadata dicek panitia. |
| JOIN-07 | Akun sama join bersamaan, dua tab, refresh dan ganti perangkat | Satu peserta/slot/skor; hanya satu sesi penjawab aktif; tujuan PIN pulih setelah login; akun lain tidak mengambil alih. |
| DRAW-01 | Bank 150, 20/babak sampai habis | 8 babak: 20,20,20,20,20,20,20,10; 150 ID unik. |
| DRAW-02 | Dua draw/start serentak + retry/restart | Satu alokasi/urutan; ledger tetap sama. |
| DRAW-03 | Reserve, soal dilewati/dibatalkan, pool kurang | Reserve terpisah; soal dialokasikan tidak kembali; kekurangan eksplisit. |
| DRAW-04 | Dua acara memakai bank sama | Mode independen mempertahankan ledger terpisah; mode siklus memakai ledger unik lintas acara dalam bank/versi/siklus yang sama, termasuk dua lobby berimpitan. |
| DRAW-05 | Bank 100 pada 30 soal/permainan; bank habis lalu main lagi | 30/30/30/10 tanpa pengulangan; berikutnya siklus acak baru. Reload tidak mereset sisa/hasil; jumlah soal terbawa pada tautan main lagi. |
| LIVE-01 | 54 jawaban dalam burst, duplicate, late, pause | Skor server tepat; satu jawaban; deadline konsisten; tidak ada double advance. |
| LIVE-02 | Host/siswa putus lalu kembali | Timer/state/peserta pulih; tidak mengundi ulang/reset skor. |
| LIVE-03 | Answering → lock → reveal → next, retry dan klik siswa/proyektor | Selama answering tidak ada statistik/kunci; reveal baru sesudah lock; bar A-D dan jawaban benar sesuai; next hanya host, sekali, tanpa auto-advance. |
| SCORE-01 | Benar/salah/kosong, pembatalan, seri/tie-break | Rumus/maximum/rank konsisten; tanpa bonus kecepatan default. |
| ACCESS-01 | Sebelum/saat/sesudah jadwal, kode benar/salah | Syarat AND, waktu server, kelas/status/privasi benar. |
| ACCESS-02 | Bypass katalog/solo/preview/media/cache | Isi yang belum dibuka dan kunci tidak tersedia. |
| MISSION-01 | 20 soal, benar 15 atau 16, ambang 80% | 15 gagal; 16 lulus; syarat dicek server. |
| MISSION-02 | Mengganti URL/state, retry finish, dua tab | Tidak bypass, tidak double progress/jatah. |
| MISSION-03 | Ulang nilai lebih rendah, versi baru, perangkat lain | Unlock tidak turun; progres terpisah per versi dan pulih di akun. |
| MISSION-04 | Partial units puzzle dan bonus waktu | Rasio berbobot per soal sesuai kontrak; kecepatan tidak membuka tahap. |
| REPORT-01 | Rekap/CSV 54 peserta dan teks berbahaya | Nama/kelas/skor benar; tidak ada credential atau formula aktif. |
| REPORT-02 | 15 benar/4 salah/1 kosong; void; soal belum dimainkan; tie-break; nol soal sah | Bar 75%/20%/5% pada contoh; penyebut benar; tidak ada pembagian nol; API/UI/CSV konsisten, termasuk koreksi/amandemen. |
| REPORT-03 | Host membuka semua rincian, peserta melihat ulang hasil, coba ID peserta lain | Akses sesuai peran; hasil dan jawaban pribadi pulih; rincian siswa lain tidak bocor; podium tidak menyembunyikan daftar seluruh peserta. |
| REVIEW-01 | Publikasi/revisi bank dan konfirmasi isi | Konfirmasi terikat versi; validasi format tidak mengklaim kunci benar; kisi-kisi sesuai pool. |
| READY-01 | Roster 18×3, sebagian belum hadir/siap | Hitungan tepat; start tidak penuh membutuhkan keputusan tercatat; status koneksi bukan bukti kecurangan. |
| PRACTICE-01 | 3–5 soal contoh, lalu acara resmi | Ledger/hasil/credential latihan terpisah; 150 soal dan cadangan resmi tetap utuh. |
| DISPLAY-01 | Proyektor saat answering, locked, revealed dan withheld | Data sesuai fase; kunci/statistik hanya ketika diizinkan; tidak ada credential, NISN/email, pilihan individu, cadangan, atau kontrol panitia. |
| DISPLAY-02 | Lobby 54 nama/kelas dan hasil pada proyektor; reduced motion | Jumlah tepat, seluruh peserta dapat diperiksa, teks terbaca, fullscreen dan nuansa UtiPlay; animasi tidak menghalangi informasi/kontrol. |
| INCIDENT-01 | HP tunggal putus, gangguan luas, server pulih | Tidak ada jawaban offline palsu; state/rejoin sah; pembatalan/pengganti konsisten dan diaudit. |
| REVIEW-02 | Sanggah dengan kunci salah atau soal ambigu | Koreksi/pembatalan berlaku menyeluruh dari jawaban asli; bank dan histori tidak ditimpa; seri dihitung ulang. |
| FINAL-01 | Selesai → sementara → final → amandemen | Revisi/pengesahan/ekspor konsisten; hasil lama tidak hilang; akses dicabut tidak otomatis menghapus skor. |
| REG-01 | Mode/tautan/paket/akun lama | Arcade, Battle private/public/queue, Live Quiz, Race, Royale, Raid, Word Pull, Pick A Side, Cari Kata, SpeakQuest tetap berfungsi. |

### 12.2 Gate kapasitas yang diusulkan

Sasaran berikut belum diukur. Perubahan sasaran harus punya alasan dan persetujuan produk sebelum dinyatakan lulus.

- Authoring bank 500: daftar dapat dipakai tanpa merender semua editor sekaligus; interaksi pencarian/pilih soal p95 ≤300 ms pada perangkat uji yang dicatat; simpan/publish p95 ≤3 detik pada jaringan uji normal.
- Live: minimal satu host +54 peserta, kemudian satu host +60 peserta, polling berkelanjutan minimal 30 menit dan sedikitnya dua babak, termasuk burst jawaban dan rejoin. Tambahkan uji durasi yang sesuai rencana acara panjang sebelum menggunakan seluruh 150 soal.
- Pada hosting/konfigurasi kandidat: p95 penerimaan jawaban ≤1 detik; p95 perubahan soal terlihat pada peserta ≤2,5 detik; error server/timeout tak terduga <1%. Tidak ada jawaban hilang/tergandakan, skor salah, alokasi berulang, atau kebocoran konten yang ditoleransi.
- Uji dua room bersamaan dengan total minimal 60 peserta; catat konfigurasi worker/database dan room lain yang sedang berjalan. Hasil satu room tidak membuktikan jumlah room tak terbatas.
- Simulasi HTTP membuktikan protokol/beban saja. Gladi di lokasi membuktikan pengalaman 54 HP/perangkat, host/proyektor, Wi-Fi atau seluler, audio/media bila dipakai, dan pengoperasian panitia.
- Catat build/commit, versi API/migration, fixture, transport, kapasitas, p50/p95/p99, timeout, memory/CPU/query/bandwidth, dan keterbatasan alat ukur. Konfigurasi batas peserta baru dinaikkan ke nilai yang lulus gate.
- Bila angka target gagal, lakukan optimasi/ukur ulang atau tunda pembukaan kapasitas. Mengganti batas konfigurasi dari 30 ke60 saja tidak memenuhi acceptance.

### 12.3 Verifikasi perubahan dan rilis

Gunakan tes fitur/backend untuk invariants, tes komponen/unit untuk aturan yang relevan, E2E untuk host/peserta/misi, dan uji beban untuk kapasitas. Tidak perlu membuat tes yang hanya menyalin implementasi.

Gate repository mengikuti aturan yang berlaku saat implementasi: frontend lint/typecheck/unit/E2E terkait/build, formatter dan tes API terkait, serta pemeriksaan diff. Perubahan database diuji pada database testing terpisah. Tidak ada tes tersebut dijalankan sebagai klaim implementasi pada tahap PRD ini.

Sebelum acara: backup, migration yang dibutuhkan, deployment frontend/API yang kompatibel, smoke login/guest/roster/media/rejoin/export, scheduler jika dipakai, gladi, dan penanggung jawab operasional. Push Git bukan bukti deployment atau penerimaan lomba.

## 13. Keputusan terbuka dan backlog terpisah

| Item | Status awal | Dampak / langkah |
|---|---|---|
| 18 kelas × 3, menjawab sendiri | Dikonfirmasi pengguna | Bekukan sebagai fixture utama 54 individu; simpan kelas asal. |
| Bank panitia 150 soal | PDF aktual diberikan; seed Arcade dibuat terpisah | Seluruh kisi-kisi berada pada 5×20 + 1×50; bukan bukti kesiapan Tournament atau impor otomatis PDF ke bank. |
| Target bank 500, babak 20, kapasitas 60 | Rekomendasi desain v1 | Finalkan F0 dan buktikan gate; batas source saat audit tetap 50 soal dan default 30 peserta. |
| Banyak babak, waktu/soal, cadangan, juara | Belum diputuskan panitia | Tersedia pilihan; rekomendasi ketepatan, tanpa eliminasi, seri eksplisit. |
| Tata tertib, proyektor, sanggah dan gangguan | Penyempurnaan rancangan v1.1 | Finalkan alur panitia, jendela sanggah, peruntukan cadangan dan aturan pengganti sebelum acara dikunci. |
| Acara besok dan tenggat pengembangan | Pengguna memilih Kahoot untuk 29 Oktober 2026 | Lanjutkan UtiPlay bertahap; tidak mengejar aktivasi/fitur darurat untuk acara tersebut. |
| Login dan identitas | Keputusan pengguna v1.4 | UtiClass otomatis; Google nama/kelas manual tanpa syarat NISN atau linking; kode CSV opsional. |
| Editor/proyektor/reveal/hasil visual | Keputusan pengguna v1.4 | Acuan bagian 1.2, 6.2.1, 7.3, 7.4.1 dan 7.6.1 beserta acceptance; belum dinyatakan selesai. |
| Media/format file asli | PDF 15 halaman/150 PG sudah diperiksa | Excel/CSV tetap jalur impor utama; koreksi konten diperiksa guru; parser PDF/OCR aplikasi tetap backlog. |
| Kuota total asset, TTL, retensi | Usulan / sebagian belum ditentukan | Tutup pada F0 sebelum schema/upload/rollout. |
| Hosting/env aktif dan kemampuan 54/60 | Health/provider/flag produksi diperiksa; acceptance kapasitas masih terbuka | Audit dasar tidak membuktikan 54/60 HP, backup atau seluruh migrasi; ukur pada lingkungan kandidat. |

Backlog tambahan, tidak menghilangkan kebutuhan inti: bracket/eliminasi, ranking tim/kelas gabungan, co-host, Tournament audio/puzzle lain, mulai otomatis tanpa host, importer Word/PDF/OCR langsung di aplikasi, ekstraksi gambar embedded Excel/arsip ZIP, gambar pada opsi/multi-gambar, jalur misi bercabang, analisis kesulitan empiris, adaptif/AI pembuat soal, notifikasi jadwal, 1.000+ soal, dan lebih dari 60 peserta. `.xlsx` serta panduan memakai hasil konversi AI ke template resmi diprioritaskan ke F1 pada revisi 1.2.

## 14. Protokol melanjutkan pekerjaan di chat baru

1. Baca PRD ini dan checkpoint terkait; periksa `git status` kedua repo serta source yang memiliki aturan sebelum mengubah kode.
2. Ambil fase aktif dari checkpoint, bukan dari ingatan percakapan. Baca keputusan pengguna terbaru dan bedakan target produk dari kemampuan terukur.
3. Sebelum menandai fase selesai, tulis perubahan, bukti tes/build/commit, batas kemampuan, status deployment/migration/pilot, dan fase selanjutnya.
4. Pada akhir setiap milestone, pertahankan checklist F4/F5 yang belum selesai. Selesainya lomba Sumpah Pemuda tidak otomatis menyelesaikan Misi Arcade.
5. Jika scope berubah, catat keputusan pengguna, tanggal, dan dampak backlog. Jangan mencentang fitur yang hanya didokumentasikan atau mengganti kebutuhan 54 individual menjadi 18 tim.

### 14.1 Catatan keputusan

| Tanggal | Asal | Keputusan / koreksi |
|---|---|---|
| 28-10-2026 | Pengguna | Susun PRD lengkap agar ide lintas chat tersimpan; tidak berhenti setelah Live Tournament. |
| 28-10-2026 | Pengguna | Ibu waka menyiapkan 150 soal untuk lomba Sumpah Pemuda. |
| 28-10-2026 | Jawaban klarifikasi pengguna | 54 siswa masing-masing menjawab sendiri. |
| 28-10-2026 | Koreksi pengguna | 18 adalah jumlah kelas; tiap kelas mengirim 3 siswa. Bukan 18 tim bersama. |
| 28-10-2026 | Rekomendasi dalam PRD | Bank baru target 500; default 20/babak; uji 54 lalu 60 peserta; Misi tetap fase wajib. |
| 28-10-2026 | Permintaan penilaian/pelengkapan PRD oleh pengguna | Versi 1.1 menambahkan peninjauan isi/kisi-kisi, tata tertib, check-in/gladi terpisah, proyektor aman, insiden, sanggah/koreksi dan hasil sementara/final. Ini rancangan pendukung lomba; belum implementasi atau keputusan operasional panitia. |
| 28-10-2026 | Kebutuhan editor dan jawaban klarifikasi pengguna | Bahan 150 soal sudah ada dalam Word/PDF. Versi 1.2 memprioritaskan `.xlsx`, konversi bertinjau, metadata massal, dan PG dengan ilustrasi opsional; tidak mewajibkan mengetik ulang satu per satu. File sumber belum dilampirkan. |
| 28-10-2026 | Penegasan alur oleh pengguna | Guru mengunduh template resmi dari UtiPlay; Word/PDF boleh dikonversi melalui AI di luar aplikasi mengikuti template, lalu impor Excel. Importer Word/PDF/OCR langsung di aplikasi tetap backlog. |
| 28-10-2026 | Pengguna setelah mencoba kode peserta | Jalur utama menjadi login + PIN bersama. UtiClass membawa nama/kelas; Google mengisi nama/kelas manual untuk siswa dengan NISN yang belum benar. Tidak mensyaratkan kode pribadi atau linking pada jalur Google. |
| 28-10-2026 | Pengguna menjelaskan pengoperasian lomba | Seluruh 54 siswa terlihat di lobby; guru memulai dan mengendalikan next sesudah statistik A-D, kunci dan pembahasan. Hasil akhir memiliki bar persentase dan tinjauan jawaban; proyektor harus mengikuti nuansa UtiPlay. |
| 28-10-2026 | Referensi editor desktop dan HP dari pengguna | Editor visual tiga area di desktop; HP memiliki Simpan yang terjangkau, kanvas soal dan rel mini soal bawah. Fitur impor/versi/validasi tetap dipertahankan. |
| 28-10-2026 | Pengguna memilih Kahoot untuk lomba besok | Tenggat acara 29 Oktober dilepas dari implementasi UtiPlay. Kerjakan bertahap mengikuti PRD yang telah diselaraskan dan bukti UX/fungsional, termasuk Misi serta jadwal yang belum selesai. |

Sumber kebutuhan: percakapan pemilik produk pada tanggal dokumen. Sumber perilaku saat ini: file source pada bagian 3. Dokumen tidak mengandalkan ingatan chat sebagai satu-satunya acuan pengerjaan.

Keputusan susulan 28 Oktober 2026 (v1.5): pengguna meminta panggung host satu halaman, kartu avatar/nama/kelas dengan Lainnya, guest sebagai bawaan dan wajib akun per bank, HP tombol saja saat memakai LCD, serta reveal otomatis sebelum Next. Koreksi terakhir: 20 detik hanya waktu bawaan; durasi soal sulit dapat diatur sampai 5 menit. Musik/animasi juara ditunda.
