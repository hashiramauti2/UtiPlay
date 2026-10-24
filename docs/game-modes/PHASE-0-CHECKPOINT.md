# Mode UtiPlay — Fase 0: kontrak dan kesiapan

Tanggal: 24 Oktober 2026 (WITA). Status: selesai sebagai kontrak desain dan audit source. Implementasi room, pengujian kapasitas, dan kesiapan produksi belum dinyatakan selesai.

Acuan: [PRD mode](../../PRD-UTIPLAY-MODES-BATTLE-LIVE-ARENA.md). Target tetap frontend UtiPlay dan backend UtiPlay-API, bukan repo legacy.

## 1. Bukti fondasi aktual

| Area | Source yang diperiksa | Implikasi |
|---|---|---|
| Penemuan game | `src/games/registry.ts`, `src/landing/LandingPage.tsx` | Registry runtime terpisah dari kategori tampilan; URL lama tetap dipertahankan. |
| Materi Arcade | `src/games/arcade/content.ts`, `src/services/arcade-api.ts` | Sepuluh tipe soal sudah ada. `ArcadeFlow` sprint/staged/learn mengatur alur Arcade individual; bukan Battle atau Live Arena. |
| Backend paket | API `app/Models/ArcadePack.php`, `ArcadeVersion.php`, `app/Services/ArcadePublishing.php` | Published version menjadi snapshot materi; visibility tidak identik dengan status publikasi. |
| Akses dan akun | API `app/Policies/ArcadePackPolicy.php`, `app/Models/User.php` | Private saat ini hanya pemilik; peserta room perlu policy baru. Studio tetap untuk capability yang sudah ada. |
| Skor | API `app/Services/ArcadeRunService.php` | Run solo menghitung skor di server dan mengikatnya pada pengguna/versi. Jangan memakai run solo sebagai room bersama atau mencampur leaderboard. |
| Recovery | `src/games/word-pull/use-online-match.ts`, `reconnect-policy.ts`, `src/services/utiplay-api.ts` | Polling satu detik, satu request berjalan, sequence, dan backoff menjadi pola acuan, bukan bukti beban multiplayer. |
| Deploy | API `.github/workflows/deploy.yml` | Pipeline PHP 8.4 ke cPanel lewat FTP; tidak menyiapkan proses WebSocket persisten dan tidak menjalankan migrasi produksi otomatis. |

Tidak membaca credential atau mengubah layanan produksi. Konfigurasi/proses hosting live dan kapasitas database belum diuji langsung.

## 2. Keputusan transport dan data

- MVP memakai HTTP API dan conditional snapshot polling; tidak memerlukan dependensi atau daemon baru. Ini sesuai pola runtime yang sudah ada dan pipeline cPanel yang diperiksa.
- Baseline active polling satu detik, lobby dua detik, tab tersembunyi lima detik; satu request berjalan per klien, sequence tidak berubah menghasilkan 204, kegagalan sementara memakai exponential backoff maksimal sepuluh detik. Kembali online/visible memicu refresh.
- Timer klien diturunkan dari `server_now`, `deadline`, dan snapshot. Ketepatan penerimaan jawaban ditentukan server, bukan kecepatan polling atau jam HP.
- Target uji Fase 2: satu guru + 30 peserta. Total request, latency, error, kontensi jawaban serentak, dan pemulihan jaringan harus diukur pada lingkungan uji dan pilot. Batas kapasitas hanya diaktifkan setelah lulus. WebSocket dapat dievaluasi setelah kebutuhan dan hostingnya terbukti.
- Tambahkan penyimpanan room/participant/round/answer/command sesuai konvensi backend pada Fase 2; jangan menggunakan tabel Pick A Side/Word Pull atau memindahkan data historis. Nama tabel dan indeks final dicatat bersama migrasinya.
- Room menyimpan referensi versi paket, snapshot aturan, urutan/seed, dan hasilnya sendiri. Isi draf tidak langsung menjadi konten pertandingan; guru memilih versi terbit yang boleh tetap private.

## 3. Kompatibilitas materi

Tabel berikut adalah kontrak target per fase, bukan klaim fitur room sudah tersedia. Satu paket yang mengandung tipe belum didukung ditolak dengan daftar soal/tipe yang perlu disesuaikan, tanpa melewatinya diam-diam.

| Tipe Arcade | Solo existing | Live Quiz F2 | Battle private F3A | Arcade Race F3B | Royale F5 |
|---|---|---|---|---|---|
| Pilihan Ganda | Ya | Ya | Ya | Ya | Ya |
| Benar/Salah | Ya | Ya | Ya | Ya | Ya |
| Tebak Gambar | Ya | Ya | Ya | Ya | Ya |
| Cari Kata | Ya | Belum | Belum | Ya | Belum |
| Memory | Ya | Belum | Belum | Ya | Belum |
| Menjodohkan | Ya | Belum | Belum | Ya | Belum |
| Susun Kata/Kalimat | Ya | Belum | Belum | Ya | Belum |
| Melengkapi Kalimat | Ya | Belum | Belum | Ya | Belum |
| Pengelompokan | Ya | Belum | Belum | Ya | Belum |
| Tebak Audio | Ya | Belum | Belum | Ya | Belum |

Seluruh tipe Race wajib diuji sebelum F3B ditutup. Word Pull memakai kontrak kosakata/prompt dan controller tim sendiri. Pick A Side mempertahankan pilihan A/B dan pengendalian host. Keduanya tidak dikonversi otomatis ke Arcade. Boss Raid awalnya memakai tiga tipe kuis singkat yang sama dengan Live Quiz.

Media private harus diaudit pada F2: endpoint gambar/audio yang membutuhkan autentikasi pemilik tidak otomatis terbuka bagi peserta. Gunakan akses scoped peserta/sesi. URL media eksternal yang sudah publik tidak dapat dijanjikan menjadi rahasia hanya karena paket private.

## 4. Aktor, akses, dan PIN

- Host Live Arena: akun aktif dengan capability Studio yang berlaku, memilih versi paket miliknya atau paket publik/unlisted yang diizinkan untuk dimainkan. Peserta dan pemain Battle: akun aktif yang sudah ada. Tidak ada akun baru atau guest/nickname pada MVP.
- Member boleh membuat/menerima Battle dari paket yang diizinkan; izin room tidak memberikan hak Studio, mengedit materi, atau menyalin seluruh bank soal.
- Private room hanya memberi akses bermain kepada host dan anggota yang berhasil join. Semua endpoint snapshot, jawaban, media, dan hasil memeriksa peran. Akun nonaktif tetap ditolak.
- Versi dan visibility diperiksa ketika room dibuat. Mengubah paket tidak mengganti snapshot pertandingan. Arsip mencegah pembuatan room baru; penarikan akses aktif oleh moderasi harus membatalkan room, bukan diam-diam mengubah pertanyaan.
- Untuk menghindari tabrakan dengan PIN Word Pull, PIN room baru memakai prefix namespace: `L` + enam digit untuk Live Arena, `B` + enam digit untuk Battle. API membuat kode acak dan unik di antara room aktif, menerima input normalisasi huruf/spasi, serta menerapkan rate limit join per akun dan perlindungan brute force per IP tanpa membatasi satu kelas lewat satu kuota polling IP.
- Tautan/QR berisi jalur internal dan kode room, tidak membawa token akun atau kunci jawaban. Resolver global baru ditambahkan F2; PIN/QR/deep link Word Pull tetap memakai kontrak lama.
- Private tidak tampil di lobby publik; unlisted berarti akses lewat tautan sesuai policy existing, bukan sinonim private. Paket private tidak dipakai dalam Battle publik MVP.
- Setelah sesi berakhir, izin bermain/media sesi ditutup. Rekap peserta hanya berisi hasilnya sendiri dan podium aman; host melihat rekap kelas. Membuka ulang riwayat tidak mengunduh seluruh soal/kunci private. Materi yang sudah dilihat peserta tidak dapat ditarik kembali dari ingatan atau salinannya.

## 5. Lifecycle, waktu, dan recovery

| Bagian | Kontrak MVP |
|---|---|
| Room | lobby → countdown → active → finished; cabang cancelled/expired; paused hanya untuk Live Quiz/Royale. |
| Ronde Live | answering → locked → revealed → transisi ronde berikutnya. Jawaban diterima satu kali saat answering dan sebelum deadline. Reveal menutup kesempatan mengubah jawaban. |
| Race | Countdown bersama; progres ronde per peserta; selesai ketika semua tuntas atau tenggat sesi tercapai. Tanpa jeda individual. |
| Kesiapan | Battle memerlukan dua pemain siap. Host Live memulai hanya setelah peserta ada. Penerimaan slot terakhir/transisi start memakai transaksi server. |
| Join | Pemain baru hanya saat lobby. Setelah mulai, akun yang sudah menjadi peserta dapat rejoin sebagai participant yang sama. |
| Identitas | Maksimal satu participant per akun per room; refresh dan tab kedua tidak menggandakan peserta, jawaban, atau hasil. |
| Jeda | Jeda host menyimpan sisa waktu; resume membuat deadline baru dari sisa tersebut. Ronde yang sudah timeout tidak hidup kembali. |
| Host terputus | Tidak membubarkan room atau menghitung skor lewat browser host. Ronde aktif tetap mengikuti deadline dan terkunci oleh server; host dapat kembali dan melanjutkan. Room paused kedaluwarsa setelah 15 menit; sesi aktif mempunyai TTL empat jam. |
| Battle terputus | Pemulihan maksimal 60 detik sejak heartbeat server terakhir. Selama itu timer pertandingan tetap berjalan. Lewat batas: satu pemain tersambung menang forfeit; jika keduanya pergi, pertandingan dibatalkan tanpa rating. |
| Kedaluwarsa | Lobby 30 menit; active maksimal empat jam; heartbeat aktif tidak memperpanjang TTL tanpa batas. Evaluasi deadline/TTL dilakukan saat request snapshot/command serta pembersihan terjadwal, bukan bergantung pada tab guru. |

Countdown baseline tiga detik. Timestamp UTC di server, tampilan manusia mengikuti WITA bila tanggal/jam perlu diperlihatkan. Host tidak dapat memberi pause sepihak pada Battle. Retry command memakai ID yang sama; payload berbeda untuk ID sama ditolak 409. Sequence lama memicu refresh, bukan menimpa snapshot baru.

## 6. Aturan skor yang dibekukan untuk implementasi

- Live Quiz/Battle kuis singkat: benar `1000 + floor(500 × remaining_ms / duration_ms)`, remaining dibatasi 0..duration; salah/tidak menjawab nol. Waktu menggunakan penerimaan server; delay jaringan tidak dikompensasi dari timestamp klien. Tampilkan aturan ini sebelum bermain.
- Tidak ada power-up pada MVP Battle, Live Quiz, atau Royale. Skor sama menghasilkan seri; kecepatan sudah memengaruhi poin, sehingga jangan menambah tie-breaker tersembunyi.
- Race memakai aturan Arcade yang disalin sebagai ruleset Race berversi: poin, bonus waktu, partial score, dan power-up dari versi sumber berlaku identik untuk seluruh peserta. Bukan satu leaderboard dengan Arcade solo. Pengacakan memakai seed pertandingan yang setara; aturan seed/penyajian tidak boleh membuka kunci pada respons.
- Royale: tiga nyawa, salah/timeout mengurangi satu nyawa tepat sekali. Pemain gugur boleh berlatih, tanpa skor kompetitif tambahan. Jika soal habis dengan beberapa survivor: nyawa lalu skor; identik berarti pemenang bersama. Bila semua gugur di ronde sama: skor kompetitif tertinggi menang, seri tetap diakui.
- Boss Raid opsional: jawaban benar memberi satu kontribusi damage yang tercatat tepat sekali. Besaran HP/target disesuaikan jumlah peserta sebelum countdown dan dibekukan bersama aturan sesi.
- Hasil room tidak memberi XP/rating global otomatis. Semua aturan baru diberi versi tersendiri; perubahan angka membutuhkan ruleset baru tanpa menghitung ulang hasil lama.

## 7. Kontrak API target F2, belum diimplementasikan

Namespace rencana: `/api/v1/utiplay/rooms`. Endpoint actual ditetapkan saat F2 dan tetap terpisah dari runtime game lama.

| Operasi | Kontrak |
|---|---|
| POST `/rooms` | Host, mode, pack ID + nomor versi, konfigurasi, command ID. Validasi akses/kompatibilitas; snapshot materi dibuat server. |
| POST `/rooms/join` | PIN, command ID; autentikasi, kapasitas, room lobby atau peserta lama. Mengembalikan room ID/peran tanpa seluruh konten. |
| GET `/rooms/{id}/snapshot?after_sequence=N` | Host/peserta saja; 204 jika tidak berubah. Response memuat server time, sequence, peran, fase, deadline, soal yang sedang boleh dilihat, dan progres yang aman. |
| POST `/rooms/{id}/commands` | Aksi host/peran yang diizinkan, command ID, expected sequence/round ID. Semua mutasi dan transisi atomik; replay tidak mengulang efek. |
| POST `/rooms/{id}/answers` | Participant, round ID, command ID, pilihan. Tidak menerima score/correct/nyawa buatan klien. Satu jawaban per ronde pada MVP. |
| GET `/rooms/{id}/results` | Hasil sesuai peran setelah selesai; idempotensi hasil mencegah duplikasi saat retry/timeout. |

Media private memakai endpoint scoped room dengan policy serupa. Gunakan 401 untuk belum login, 404 untuk resource yang tidak berhak dilihat, 422 untuk input invalid, 409 untuk konflik state/payload, dan 429 untuk limit. Jangan memasukkan kunci, solusi, full deck, bank jawaban, email, atau identitas sensitif dalam snapshot umum/podium. Detail pesan error tidak mengungkap isi paket private.

## 8. Skenario acceptance yang menjadi pegangan

| Fase | Skenario ujung ke ujung |
|---|---|
| 1 | Buka beranda HP → Arcade → Susun Kata → refresh → selesai → hasil → replay; Classroom Action tetap membuka URL lama; Cari Kata mandiri tetap terbuka. |
| 2 | Guru memilih paket private tiga tipe → PIN/QR → dua akun siswa masuk → semua ronde, jeda/rejoin, reveal → podium/rekap. Akun di luar room tetap ditolak. Ulangi dengan 30 peserta dan jawaban serentak untuk kapasitas. |
| 3A | Pembuat memilih paket → lawan lewat PIN → keduanya siap → semua soal → hasil/seri → rematch; tab ganda tidak mengambil slot; gangguan koneksi dan retry tidak mengubah fairness/hasil. |
| 3B | Paket sepuluh tipe → countdown bersama → peserta cepat/lambat berjalan sendiri → satu refresh → ranking sesi → semua selesai atau tenggat → hasil terpisah dari solo. |
| 4A/4B | Dua akun login → tantangan publik dibuat dan diterima satu lawan → hasil; room private/expired tidak muncul. Pada 4B, antrean kosong, pembatalan bersamaan, dan pencocokan dua pemain diverifikasi. |
| 5 | Tiga pemain dengan tiga nyawa → timeout/salah → eliminasi → pemain gugur tetap latihan → survivor/pemenang bersama; skenario semua gugur dan retry tidak memberi nyawa/skor ganda. |
| 6 opsional | Satu kelas join → jawaban benar menyumbang damage → retry kontribusi → boss kalah atau deadline → hasil kerja sama tanpa menambah hasil versus. |

## 9. Batas bukti dan langkah berikutnya

Kontrak Fase 0 telah ditetapkan dari source yang tersedia. Tidak ada endpoint room, perubahan database/API, pengujian 30 peserta, migrasi/deploy, atau smoke produksi yang diklaim oleh checkpoint ini. Infrastruktur live yang belum diuji menjadi gate F2, bukan alasan memasang dependensi realtime baru sekarang.

Langkah berikutnya: selesaikan pengelompokan dan browser acceptance Fase 1, lalu implementasikan F2 sebagai satu lingkup frontend/API sampai rekap. Saat F2, baca `AGENTS.md`, rules/skills backend yang berlaku, dan dokumentasi framework untuk versi terpasang sebelum menulis kode Laravel.
