# PRD Ringkasan — Mode UtiPlay, Battle, dan Live Arena

Tanggal: 24 Oktober 2026 (WITA). Versi: 0.5.

Roadmap tambahan 28 Oktober 2026: [Bank Soal, Live Tournament, Misi, dan Akses](PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md), dengan [checkpoint lintas chat](docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md). Dokumen baru merencanakan guest, Tournament, dan jadwal yang dikecualikan dari scope awal PRD ini; status selesai mode lama tidak menyatakan roadmap tambahan sudah diimplementasikan.

Status: Fase 0 selesai sebagai kontrak desain/audit source; Fase 1–6 telah diimplementasikan, termasuk antrean 4B dan Boss Raid opsional yang dipilih pengguna melalui instruksi “kerjakan semuanya”. Penutupan di sini merupakan implementasi dan verifikasi fungsional lokal; kapasitas hosting, evaluasi aktivitas publik, pilot kelas, perangkat fisik, serta penerimaan produksi tetap terbuka. Izin push/auto-deploy dan langkah migrasi produksi dicatat pada bagian 8. Bukti: [Fase 0](docs/game-modes/PHASE-0-CHECKPOINT.md), [Fase 1](docs/game-modes/PHASE-1-CHECKPOINT.md), [Fase 2](docs/game-modes/PHASE-2-CHECKPOINT.md), [Fase 3A](docs/game-modes/PHASE-3A-CHECKPOINT.md), [Fase 3B](docs/game-modes/PHASE-3B-CHECKPOINT.md), [Fase 4A/4B](docs/game-modes/PHASE-4-CHECKPOINT.md), [Fase 5](docs/game-modes/PHASE-5-CHECKPOINT.md), dan [Fase 6](docs/game-modes/PHASE-6-CHECKPOINT.md).

Frontend: `C:\laragon\www\UtiPlay`. Backend: `C:\laragon\www\UtiPlay-API`.

## 1. Tujuan dan keputusan produk

Rapikan pengelompokan permainan dan perluas paket Arcade agar dapat dimainkan mandiri, berdua, atau bersama kelas. Guru cukup menyiapkan materi sekali, kemudian memilih cara bermain yang kompatibel.

| Pintu masuk | Pengalaman utama | Isi |
|---|---|---|
| Arcade | Mandiri, latihan, kejar rekor | Paket campuran atau satu jenis permainan: Cari Kata, Susun Kata/Kalimat, Memory, kuis, dan tipe Arcade lainnya. |
| Classroom Action | Aktivitas kelas dipandu guru | Duel Rasi: Word Pull dengan dua controller tim; Pick A Side dengan gerak/pilihan sisi. |
| Battle | Kompetisi dua pemain | Versus private melalui PIN/link, tantangan terbuka, dan pencarian lawan otomatis. |
| Live Arena | Guru sebagai host, peserta memakai perangkat masing-masing | Live Quiz, Arcade Race, Battle Royale, dan Boss Raid. |

- Studio menjadi tempat membuat dan mengelola paket; bukan kategori permainan kelima.
- Beranda menyediakan akses cepat **Masuk dengan PIN** setelah alur gabung room tersedia.
- Cari Kata dan Susun Kata ditemukan di dalam Arcade. Cari Kata mandiri tetap dapat diakses lewat tautan lama atau pintasan yang jelas.
- Fitur yang belum dapat dimainkan diberi status rencana; tidak ditampilkan sebagai tombol permainan yang seolah sudah berfungsi.
- Pertahankan permainan campuran, timer, replay, dan perebutan rekor Arcade yang sudah ada.

## 2. Acuan yang diperiksa dan hubungan dengan PRD lama

Pada awal audit source 24 Oktober 2026, sebelum implementasi Fase 1, ditemukan:

- Registry saat ini berisi Word Pull, Pick A Side, Cari Kata, dan Arcade. Landing juga mempunyai kartu Susun Kata berstatus coming soon, sementara tipe tersebut sudah ada di Arcade.
- Arcade mempunyai paket berversi, akses public/unlisted/private, permainan individual, validasi skor server, dan leaderboard. Hak private sekarang belum memberikan akses kepada peserta room multiplayer.
- Word Pull mempunyai pola host/controller, PIN, snapshot, dan pemulihan koneksi yang dapat dijadikan referensi. Pola tersebut belum membuktikan kapasitas room banyak pemain.
- Repo lama `C:\laragon\www\utiverse-monorepo\apps\uti-play` mempunyai duel public/private serta multiplayer dengan host pemantau ranking. Multiplayer itu lebih dekat dengan Arcade Race daripada Live Quiz yang dipandu per soal.
- Temuan di atas berasal dari source, bukan bukti deployment, kapasitas produksi, atau QA perangkat saat ini.

PRD ini mengatur navigasi lintas mode serta perluasan multiplayer. Aturan permainan yang sudah ada tetap merujuk ke:

- [PRD Arcade](PRD-UTIPLAY-ARCADE.md).
- [PRD Duel Rasi: Word Pull](PRD-DUEL-RASI-WORD-PULL.md).
- [PRD Pick A Side](PRD-PICK-A-SIDE-CAMERA-QUIZ.md).
- [PRD arena satu viewport](PRD-GAME-VIEWPORT-UX.md).

Untuk pengelompokan beranda dan posisi Cari Kata/Susun Kata, keputusan dalam PRD baru ini menjadi acuan. Status lama, jumlah tipe, dan checklist PRD terdahulu harus dicocokkan dengan source sebelum digunakan kembali. Legacy menjadi referensi perilaku; target implementasi tetap pasangan UtiPlay/UtiPlay-API saat ini.

## 3. Ringkasan fase

Seluruh fase mempunyai implementasi serta checkpoint lokal. Gate evaluasi aktivitas/pilot merupakan syarat pembukaan layanan produksi, bukan klaim yang dipenuhi oleh tes otomatis. Permintaan implementasi seluruh fase mengizinkan pengembangan 4B lebih awal; belum ada data aktivitas publik atau pilot yang membuktikan kesiapan rollout antrean. Tidak ada estimasi tanggal rilis pada ringkasan ini.

| Fase | Yang dibuat | Hasil yang dapat diperiksa | Dependensi |
|---|---|---|---|
| 0 — selesai, kontrak | Kontrak produk dan kesiapan teknis | Aturan akses, kompatibilitas soal, room, skor, dan baseline polling terdokumentasi. Kapasitas/hosting live tetap gate F2. | PRD ini |
| 1 — selesai lokal | Pengelompokan beranda dan Arcade | Empat area produk, sepuluh pintasan latihan Arcade, Classroom Action, dan tautan lama terverifikasi lokal. | 0 |
| 2 — selesai lokal | Live Quiz private dengan PIN | Host dan siswa menyelesaikan sesi tiga tipe melalui API nyata; rekap sesuai peran, recovery, media private, dan 30 peserta HTTP diuji lokal. Pilot/kapasitas produksi tetap terbuka. | 0–1 |
| 3A — selesai lokal | Battle private 1v1 | Dua pemain bergabung melalui PIN/link, siap bersama, bertanding, menerima hasil, dan rematch. | 2 |
| 3B — selesai lokal | Arcade Race | Paket sepuluh tipe, progres mandiri, refresh, ranking sesi, dan hasil terpisah dari solo. | 2; implementasi setelah 3A |
| 4A — selesai lokal | Tantangan Battle terbuka | Discovery aman, tepat satu lawan, kesiapan, cancel/accept serentak, hasil dan rematch private. | 3A; evaluasi pilot/kapasitas untuk rilis |
| 4B — selesai fungsional lokal | Cari lawan otomatis | FIFO paket/versi/tingkat/aturan identik, status antrean kosong, heartbeat, retry, dan pembatalan. | 4A; evaluasi aktivitas/pilot tetap gate rollout |
| 5 — selesai lokal | Battle Royale | Tiga nyawa, latihan setelah gugur, seluruh aturan akhir/seri, dan rekap sesuai peran. | 2; pilot multiplayer untuk rilis |
| 6 — selesai lokal, opsi dipilih | Boss Raid kelas | HP/target beku, damage tepat sekali, kontribusi, dan hasil bersama tanpa ranking versus. | Fondasi Live Arena; bukan syarat rilis inti |

## 4. Scope dan acceptance per fase

### Fase 0 — Bekukan kontrak dan kesiapan

**Status:** kontrak dibekukan pada [checkpoint Fase 0](docs/game-modes/PHASE-0-CHECKPOINT.md). MVP menggunakan conditional polling HTTP; tanpa dependency/daemon baru. Pengujian 30 peserta dan kesiapan produksi harus dibuktikan pada Fase 2.

Audit ulang frontend/API, routing, akun, paket/media private, deployment, dan kapasitas hosting. Tentukan kontrak sebelum menambah dependensi atau membuat migrasi.

- Pisahkan jenis permainan, paket/versi materi, mode bermain, dan sesi pertandingan.
- Definisikan matriks kompatibilitas soal, lifecycle room, identitas peserta, aturan join/rejoin, tenggat, pembahasan, dan hasil.
- Gunakan baseline conditional polling sesuai pola existing dan pipeline cPanel yang diperiksa. Evaluasi transport lain setelah pengukuran kebutuhan serta kesiapan infrastruktur; lihat checkpoint untuk interval, recovery, dan batas klaim.
- Tetapkan aturan penilaian per mode serta pengujian beban. Target pilot awal: satu host dan 30 peserta aktif; ini target pengujian, bukan klaim kapasitas yang sudah terbukti.
- Gunakan akun/sesi yang sudah ada sebagai baseline. Guest/nickname tanpa login merupakan perluasan terpisah dan tidak menjadi syarat MVP.

**Selesai bila:** kontrak dan keputusan teknis tercatat, perbedaan dengan mode lama jelas, serta satu skenario uji lengkap tersedia untuk tiap mode yang akan dibangun. Kebutuhan hosting yang belum tersedia menjadi gap eksplisit.

### Fase 1 — Rapikan beranda dan penemuan game

**Status:** selesai pada implementasi dan verifikasi lokal; 200 unit test dan 68 skenario browser unik lulus, termasuk alur Susun Kata sampai hasil/replay serta regresi Arcade, Word Pull, Pick A Side, dan Cari Kata. Perangkat fisik dan produksi belum diuji pada batch ini. Rincian di [checkpoint Fase 1](docs/game-modes/PHASE-1-CHECKPOINT.md).

- Tampilkan empat area produk dengan status ketersediaan yang jujur. Battle/Live Arena baru aktif ketika runtime fasenya tersedia.
- Kelompokkan Word Pull dan Pick A Side dalam Classroom Action.
- Masukkan Cari Kata/Susun Kata ke penemuan Arcade; hapus kartu Susun Kata coming soon yang menduplikasi kemampuan Arcade.
- Sediakan filter/pintasan untuk bermain satu jenis atau memilih paket campuran. Jika pengguna belum memiliki paket tipe tersebut, arahkan ke latihan yang benar-benar tersedia.
- Pertahankan deep link, paket, hasil, dan leaderboard game lama. Jangan mengubah penyimpanan paket Cari Kata mandiri secara diam-diam menjadi paket Arcade.

**Selesai bila:** pengguna dapat menemukan permainan sesuai cara bermain, membuka Susun Kata dari Arcade, dan tetap memakai tautan lama. Periksa navigasi di HP/laptop dan regresi Arcade, Word Pull, serta Pick A Side.

### Fase 2 — Live Quiz private dengan PIN

**Status:** selesai sebagai implementasi frontend/API dan acceptance lokal. Sebelas skenario Live lulus, termasuk tujuh alur browser dengan API nyata dan satu simulasi HTTP 30 peserta; tiga lainnya memeriksa guest/layout. Suite backend 289 tes/3.200 assertion, frontend 200 unit test, dan 40 skenario regresi terkait juga lulus. Uji 30 peserta lokal tanpa error mencatat p95 jawaban 6.215 ms pada server PHP development yang memproses request bergantian; ini belum memenuhi bukti kapasitas hosting/latensi produksi. Rincian, migrasi, dan prosedur reproduksi: [checkpoint Fase 2](docs/game-modes/PHASE-2-CHECKPOINT.md).

Alur: guru memilih versi paket yang siap dimainkan → membuat room → membagikan PIN/link/QR → peserta masuk → guru memulai → jawab bersama per soal → pembahasan → podium dan rekap.

- Bangun fondasi room bersama: host, peserta, kapasitas, PIN sementara, status, kontrol sesi, pemulihan koneksi, dan hasil.
- Host mengatur mulai, jeda, lanjut soal, kunci jawaban peserta, tampilkan pembahasan, dan akhiri sesi. Setelah dikunci, jawaban peserta tidak dapat diubah.
- MVP mendukung Pilihan Ganda, Benar/Salah, dan Tebak Gambar. Paket dengan tipe di luar dukungan harus diberi penjelasan; tidak ada soal yang dilewati diam-diam.
- Paket private dapat digunakan peserta melalui izin khusus sesi tanpa mengubahnya menjadi public/unlisted.
- Siswa melihat soal dan pilihan di perangkatnya; layar host menampilkan progres menjawab tanpa membocorkan kunci sebelum tahap pembahasan.
- Tambahkan akses global Masuk dengan PIN untuk room baru. Resolver PIN tidak boleh merusak PIN/tautan Word Pull yang sudah ada.
- Targetkan uji satu kelas; batas kapasitas yang ditawarkan tidak melampaui kapasitas yang sudah lolos pengujian.

**Selesai bila:** satu host dan peserta menyelesaikan sesi melalui API nyata sampai rekap; paket private tetap tertutup di luar sesi; refresh/rejoin memulihkan peserta yang sama. Uji jawaban serentak, deadline, penguncian, duplikasi request, guru terputus, dan peserta yang koneksinya lambat. Target 30 peserta memerlukan bukti beban tersendiri.

### Fase 3A — Battle private 1v1

**Status:** selesai lokal. Runtime otomatis tiga tipe, kesiapan, batas pemulihan koneksi, hasil, serta rematch tercatat di [checkpoint 3A](docs/game-modes/PHASE-3A-CHECKPOINT.md).

- Pemain membuat tantangan dari paket yang boleh digunakannya, membagikan PIN/link, lalu menunggu lawan dan kesiapan kedua pemain.
- Tidak memerlukan guru sebagai pengendali. Pembuat room tetap mengikuti izin konten; member boleh bertanding tetapi tidak otomatis memperoleh hak author Studio.
- Versi paket, aturan, susunan/seed, dan tenggat setara untuk kedua pemain. Dukungan awal memakai tipe soal yang sudah aman di Fase 2; perluasan puzzle mengikuti matriks kompatibilitas.
- Nonaktifkan power-up pada MVP Battle. Aturan power-up kompetitif dapat dibuka setelah keseimbangan diuji.
- Tampilkan progres lawan, hasil menang/kalah/seri, serta rematch yang membuat pertandingan baru.
- Bekukan aturan disconnect/forfeit di Fase 0; gangguan koneksi singkat tidak boleh langsung menentukan kekalahan. Setelah batas pemulihan, hasil ditentukan server sesuai aturan tersebut.
- Battle private bersifat casual dan tidak memberi rating ranked, termasuk ketika pembuat paket mengetahui soal sebelumnya.

**Selesai bila:** dua akun menyelesaikan pertandingan yang sama; join serentak tidak merebut slot yang sama; skor sama menghasilkan seri sesuai aturan; retry/refresh tidak menggandakan hasil; rematch tidak menimpa riwayat.

### Fase 3B — Arcade Race

**Status:** selesai fungsional lokal untuk sepuluh tipe; kapasitas 30 browser tetap belum terkualifikasi. Kontrak skor, bonus, media, dan bukti ada di [checkpoint 3B](docs/game-modes/PHASE-3B-CHECKPOINT.md).

- Guru memilih paket campuran, membuka room, dan memulai peserta pada waktu server yang sama. Setiap peserta kemudian maju sendiri.
- Tampilkan ranking sesi, progres, status selesai, podium, dan rekap. Layar guru berfokus pada pemantauan, berbeda dari kontrol soal satu per satu pada Live Quiz.
- Perluas dukungan ke puzzle Arcade, termasuk Cari Kata, Memory, Menjodohkan, dan Susun Kata, per tipe yang telah terverifikasi.
- Bekukan versi aturan Race, batas waktu, partial score, dan kebijakan bonus/power-up. Semua peserta menerima aturan dan tantangan yang setara; hasil tidak dicampur dengan leaderboard Arcade solo.
- Tetapkan batas akhir sesi agar peserta yang pergi tidak membuat room menggantung. MVP tidak menyediakan jeda individual.

**Selesai bila:** paket campuran berjalan pada kecepatan berbeda per peserta, ranking dan hasil konsisten di server, peserta selesai tidak menunggu tanpa batas, dan refresh tidak mengulang progres atau bonus.

### Fase 4 — Battle publik

**Status:** 4A/4B selesai sebagai implementasi dan verifikasi fungsional lokal. Gate evaluasi aktivitas, pilot, dan kapasitas untuk pembukaan layanan tetap terbuka. API, migrasi, transaksi, dan bukti ada di [checkpoint Fase 4](docs/game-modes/PHASE-4-CHECKPOINT.md).

**4A — Tantangan terbuka:** lobby menampilkan room yang masih menunggu, materi, durasi, tipe game, dan aturan. Pemain login dapat memasang atau menerima tantangan sesuai izin. Terapkan satu lawan per room, kedaluwarsa otomatis, pembatalan, serta pembatasan spam/join. Room private tidak masuk daftar publik.

**4B — Cari lawan otomatis:** antrean FIFO mencocokkan paket, versi, tingkat tantangan pilihan pemain, dan aturan yang identik. Tingkat tersebut tidak mengklaim penilaian kesulitan otomatis dan tidak mengubah skor. Saat lawan belum ada, tampilkan keadaan yang jujur dan tawarkan membuat tantangan private; jangan menyajikan bot sebagai pemain manusia. Pembukaan ke produksi menunggu evaluasi aktivitas pengguna dan pilot.

Ranked/rating global bukan syarat 4A/4B. Jika dibangun kemudian, gunakan kumpulan soal yang disetujui dan pemilihan oleh sistem untuk mengurangi keuntungan pembuat soal; jelaskan bahwa ini tidak menjamin bebas hafalan, bot, atau bantuan eksternal. Paket private tidak masuk pemilihan publik pada MVP.

**Selesai bila:** dua akun menemukan dan menerima tantangan sampai hasil; room penuh/kedaluwarsa/private tidak dapat diambil sebagai tantangan terbuka; pembatalan dan penerimaan bersamaan menghasilkan satu keputusan server. Subfase 4B ditutup hanya setelah antreannya ikut diuji.

### Fase 5 — Battle Royale

**Status:** selesai fungsional lokal; [checkpoint Fase 5](docs/game-modes/PHASE-5-CHECKPOINT.md) merinci settlement, hasil deterministik, pemisahan latihan, dan bukti browser/API. Pilot kelas tetap terbuka.

- Gunakan room Live Arena dengan guru sebagai host dan ronde bersama. MVP memakai tipe kuis singkat yang sudah tervalidasi.
- Baseline pilot: tiga nyawa. Salah/tidak menjawab mengurangi satu nyawa; pengurangan hanya sekali per ronde.
- Pemain tanpa nyawa tereliminasi dari kompetisi, tetapi dapat tetap menjawab dalam mode latihan tanpa memengaruhi ranking atau hasil kompetitif.
- Tetapkan akhir yang deterministik: satu survivor menang; jika beberapa pemain bertahan sampai soal habis, bandingkan nyawa lalu skor kompetitif; nilai akhir identik menjadi pemenang bersama. Jika seluruh pemain gugur bersamaan, gunakan skor kompetitif mereka dengan seri yang tetap diakui.
- Putus koneksi tidak menghapus identitas atau memulihkan nyawa. Selama ronde berjalan, tidak menjawab mengikuti aturan timeout; jeda hanya melalui host dan berlaku untuk semua peserta.

**Selesai bila:** eliminasi/nyawa konsisten, retry tidak mengurangi nyawa dua kali, latihan pemain gugur tidak mengubah podium, serta skenario semua gugur dan beberapa survivor selalu menghasilkan hasil akhir yang jelas.

### Fase 6 — Boss Raid, opsional

**Status:** opsi dipilih pengguna dan selesai fungsional lokal; kontrak `boss-raid.v1` serta bukti ada di [checkpoint Fase 6](docs/game-modes/PHASE-6-CHECKPOINT.md). Target start = `max(1, ceil(peserta × soal × 0.6))`; satu jawaban benar memberi satu damage saat reveal. Pilot kelas tetap terbuka.

Jawaban benar menyumbang damage pada boss bersama. Host memandu ronde; layar kelas menampilkan HP boss dan progres kerja sama. Kontribusi dinilai server, tidak dapat dikirim ulang untuk damage tambahan. Tentukan target, batas waktu, dan aturan kontribusi agar semua peserta mendapat kesempatan.

**Selesai bila:** seluruh kelas bisa menang/kalah sebagai tim, kontribusi tercatat tepat sekali, dan hasil tidak masuk ranking versus. Fase ini tidak menghambat penutupan rilis inti Fase 1–5.

## 5. Kontrak bersama yang harus dipertahankan

1. **Paket dan mode terpisah.** Satu versi materi dapat dipakai beberapa mode yang kompatibel. Word Pull/Pick A Side mempertahankan skema khususnya; konversi materi bukan migrasi paksa.
2. **Draf bukan versi pertandingan.** Host memilih versi siap main yang tetap private jika diperlukan. Room mengunci snapshot konten/aturan; edit paket tidak mengubah sesi berjalan.
3. **Izin room terpisah dari katalog.** PIN tidak mengganti pemeriksaan peserta/host oleh API. Mengetahui PIN bukan izin mengedit paket atau mengambil seluruh soal/kunci/media. Setelah sesi berakhir, akses bermain ditutup; riwayat hasil dibatasi menurut peran tanpa otomatis membuka bank soal.
4. **Server memutuskan.** Jawaban, waktu, skor, readiness, slot peserta, nyawa, dan winner ditentukan server. Klien mengirim tindakan, bukan skor akhir yang dipercaya langsung. Permintaan berulang menghasilkan efek tepat sekali.
5. **Lifecycle jelas.** Kontrak minimum room: lobby, countdown, active, finished, cancelled, expired; paused hanya untuk mode yang mendukung jeda bersama. Live Quiz/Royale menambahkan fase ronde menjawab, dikunci, pembahasan, dan transisi. Race menyimpan progres masing-masing peserta.
6. **Recovery dan kedaluwarsa.** Refresh/rejoin memakai identitas peserta yang sama. Room tidak bergantung pada laptop guru untuk menyimpan skor atau mengagregasi hasil. Default MVP menutup peserta baru setelah mulai; peserta lama boleh rejoin. Kebijakan host terputus dan masa pemulihan harus eksplisit.
7. **Hasil dipisahkan.** Latihan, rekor Arcade solo, Battle, Race, dan Royale mempunyai konteks hasil sendiri. Jangan gabungkan skor dari versi paket atau aturan berbeda. Tidak ada XP/rating global baru otomatis dalam MVP.
8. **Akun dan UX lama terjaga.** Gunakan identitas UtiPlay yang sudah ada; hak Studio tetap diperiksa API. Area interaksi saat bermain muat satu viewport; rekap/detail boleh scroll. Jaga keyboard/touch, reduced motion, audio preference, dan pemulihan navigasi.
9. **Satu identitas visual UtiPlay.** Arahan pengguna pada batch ini: seluruh halaman game baru harus senada dengan game existing. Gunakan navy kosmik, cyan/ungu, tombol utama kuning, Nunito Sans, ikon dan ilustrasi Arcade yang sudah tersedia. Setup, lobby, arena aktif, hasil, dan rekap memakai sistem yang sama. Hasil menonjolkan pencapaian pemain/kelas; aturan panjang tersedia melalui disclosure. Detail penyelarasan: [checkpoint visual](docs/game-modes/VISUAL-CHECKPOINT.md).

## 6. Batas scope dan rilis

Belum termasuk: penghentian Firebase lama, impor massal bank soal lama, chat publik, turnamen/bracket, hadiah berbayar, sistem akun baru, guest tanpa login, ranked global, dan dukungan otomatis semua jenis soal di semua mode. Boss Raid merupakan perluasan opsional yang sudah dipilih dan diimplementasikan dalam batch ini.

Tambahkan migrasi yang diperlukan tanpa mengubah hasil historis; verifikasi backup dan rollout/rollback sesuai perubahan sebelum produksi. Rilis frontend/API harus kompatibel. Pengujian lokal, browser otomatis, perangkat fisik, uji beban, pilot kelas, push, deployment, dan smoke produksi dicatat sebagai bukti berbeda.

## 7. Verifikasi dan handoff

Hasil akhir batch 4–6 dan penyelarasan visual:

| Pemeriksaan | Bukti lokal |
|---|---|
| Backend penuh | `php artisan test --compact`: **318 tes / 4099 assertion**, lulus. |
| Frontend unit | `npm test`: **201 tes / 28 file**, lulus. |
| Kompilasi/kualitas | Build, typecheck aplikasi/E2E, lint, Pint, dan diff check lulus. Warning chunk Phaser existing tetap ada. |
| Multiplayer setelah penyelarasan visual | **37 skenario Playwright** pada `battle`, `live-arena`, `multiplayer-modes`, dan `race`, seluruhnya tercakup lulus lewat run gabungan dan uji ulang terarah. Termasuk simulasi HTTP, bukan 37 uji perangkat fisik. |
| Penemuan mode/Arcade | **15 skenario** `game-modes` lulus pada batch ini. Total gabungan **52 skenario unik** dengan suite multiplayer; bukti fase sebelumnya tetap historis. |
| Migrasi tambahan F4–6 | Up → rollback satu migrasi → up lulus di file SQLite testing baru, terpisah dari database browser testing dan database utama. |

Run multiplayer setelah perubahan visual meloloskan 36/37 kasus; satu tes Battle private membaca jumlah peserta terlalu cepat saat tab pembuat tersembunyi (polling background lima detik). Tes diperbaiki untuk menunggu lobby lawan dan memakai batas yang mencakup interval tersebut. Uji ulang tiga skenario lulus: Battle private sampai rematch, race pembatalan/penerimaan publik, dan kemenangan Raid beserta hasil 320/390 px. Skenario publik awal juga diperbaiki agar menunggu perpindahan lobby sebelum memeriksa URL rematch. Ini memperbaiki sinkronisasi tes; kontrak produksi tidak dilonggarkan.

Simulasi 30 peserta HTTP semuanya konsisten tanpa error API, tetapi belum mengualifikasi kapasitas: Live Quiz p95 7780–8134 ms, Race 8868–9894 ms, Royale 8040–13972 ms, Raid 8219–9009 ms pada run batch ini. Lingkungan berupa satu PHP development server/SQLite dan mesin pengembangan. Sejumlah run melewati timeout frontend delapan detik; uji 30 browser dengan polling lama, beberapa room, worker/InnoDB hosting, serta pilot perangkat fisik tetap gate rilis. Lihat checkpoint tiap fase untuk hasil dan batas bukti.

Dokumen ringkasan ini cukup diperiksa isi, tautan lokal, dan `git diff --check`; perubahan dokumentasi tidak membutuhkan menjalankan seluruh tes aplikasi.

Saat implementasi, jalankan pemeriksaan yang relevan terhadap fase. Skrip frontend saat PRD ditulis: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e:typecheck`, dan `npm run build`. Gunakan `npm run test:e2e -- <file-spec>` untuk browser scenario yang sesuai; nama spec baru ditetapkan saat implementasi.

Di backend, ikuti `AGENTS.md` dan jalankan tes API yang mencakup perubahan melalui `php artisan test --compact --filter=<filter-yang-benar-benar-ada>`. Untuk perubahan PHP, jalankan formatter yang diwajibkan repo. Catat perintah, hasil aktual, dan gap pada checkpoint; jangan menyalin jumlah tes dari PRD lama.

Checkpoint tiap fase minimal berisi: scope yang selesai, repo/file dan migrasi terkait, kontrak API yang digunakan, versi aturan/kompatibilitas, hasil pengujian, acceptance yang masih terbuka, status source/deployment, dan langkah pertama fase berikutnya. Checklist hanya ditutup dengan bukti sesuai cakupannya.

Batch terakhir menambahkan Fase 4A/4B, 5, dan 6 pada fondasi Fase 0–3B; tidak ada fase fitur PRD yang masih menunggu implementasi. Langkah berikutnya adalah persiapan rilis pasangan frontend/API: migrasi lingkungan tujuan, verifikasi scheduler `utiplay:live-expire`, login/media live, pengukuran kapasitas hosting beberapa room dan polling berkepanjangan, evaluasi aktivitas antrean, serta pilot perangkat fisik. Ini adalah acceptance lingkungan/rilis yang belum dilakukan, bukan bukti yang dapat diganti oleh jumlah tes lokal. Rollback aplikasi harus memakai frontend/API yang kompatibel; migrasi down menghapus state/hasil room baru, sehingga backup dan penutupan room aktif diperlukan sebelum rollback schema.

## 8. Rilis source dan aktivasi produksi

Pada 24 Oktober 2026 pengguna mengizinkan push frontend/API ke `main`, mengetahui push memicu deployment produksi, dan akan melakukan acceptance di produksi. Urutan rilis: API dahulu, verifikasi workflow deploy, lalu frontend.

Workflow API `.github/workflows/deploy.yml` menjalankan tes lalu mengunggah source/dependency melalui FTP; **tidak menjalankan migrasi produksi**. Setelah deployment API selesai, operator harus menjalankan `php artisan migrate --force` dari direktori Laravel API di terminal cPanel. Empat migrasi room F2, Battle 3A, Race 3B, dan mode publik/kelas F4–6 diperlukan. Tidak ada seeder konten wajib. Menjalankan migrasi pada database lokal/testing tidak memenuhi langkah produksi ini.

Verifikasi cron hosting memanggil scheduler Laravel agar `utiplay:live-expire` berjalan setiap lima menit. Request room juga mengevaluasi deadline, sehingga scheduler tidak menjadi pemilik tunggal waktu permainan. Setelah migrasi, periksa login, buat room private, join dua akun, soal/media, dan hasil sebelum pilot kelas. Health endpoint 200 hanya membuktikan API merespons, bukan schema room atau acceptance permainan.
