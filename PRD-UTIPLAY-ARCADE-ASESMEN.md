# PRD UtiPlay Arcade Asesmen

**Keputusan produk 6 Desember 2026 (WITA).** Dokumen ini menjadi acuan implementasi lintas repo `C:\laragon\www\UtiPlay` dan `C:\laragon\www\UtiPlay-API`. Fitur masih dalam rancangan. Bagian implementasi merinci desain yang diusulkan dan hal yang perlu dibuktikan sebelum pilot.

## 1. Tujuan dan keputusan

Guru dapat memberi asesmen berbentuk permainan kepada beberapa kelas sekaligus. Pengalaman Sprint sebelumnya menunjukkan bahwa siswa mengejar rekor lintas kelas, membaca pembahasan untuk percobaan berikutnya, dan mengejar waktu tercepat setelah memperoleh skor sempurna. Sebagian siswa memakai percobaan pertama untuk menebak. Asesmen perlu membuat semua percobaan berarti, memberi ruang belajar lewat pembahasan, membatasi peserta, dan menyediakan pemulihan untuk kendala jaringan.

| Bagian | Keputusan untuk versi pertama |
|---|---|
| Mode | **Asesmen** menjadi mode Arcade keempat di samping **Belajar**, **Sprint**, dan **Per Babak**. Gunakan kembali arena dan satu timer per percobaan dari Sprint. |
| Peserta | **Khusus kelas**. Guru memilih satu atau beberapa kelas, atau siswa tertentu, lewat roster resmi yang sudah dipakai Mystery Board. Siswa masuk lewat **UtiClass**. |
| Jadwal | Satu jadwal bersama untuk semua kelas terpilih. Guru dapat memberi susulan kepada siswa tertentu. |
| Soal | Satu set soal tetap untuk semua siswa dan percobaan. Guru bisa menyusun manual atau mengambil sekali dari Bank Soal saat menerbitkan. Susunan soal boleh diacak. |
| Kuota | Maksimal percobaan dapat diatur. Setelan pilot yang diusulkan **3 kesempatan** dan **30 soal**. Jumlah kesempatan boleh 5 atau sesuai kebutuhan guru. |
| Nilai | Skala **0–100** per percobaan. Nilai akhir adalah rata-rata semua percobaan sah yang dikerjakan. |
| Kompetisi | Satu **Papan Rekor** untuk kelas peserta. Rekor terbaik tiap siswa menentukan urutan. Jika nilai rekor sama, waktu aktif tercepat unggul. Waktu hanya memengaruhi rekor. |
| Pembahasan | Guru memilih: setelah jadwal utama dan seluruh susulan ditutup (default), setelah jatah percobaan tiap siswa habis, atau setelah semua peserta habis jatah. |
| Ketuntasan | Guru menetapkan **Nilai Ketuntasan**. Jika nilai akhir di bawah batas, guru dapat membuka satu kesempatan remedial dengan hasil terpisah. |
| Kendala teknis | Lanjutkan sesi yang sama jika masih berjalan. Guru dapat membatalkan percobaan terdampak, mengembalikan satu kuota, dan mencatat alasan. |

**Prioritas setelah pilot.** Tunda Easy/Medium/Hard sebagai pilihan tambahan, jadwal berbeda per kelas, soal setara yang berganti tiap kesempatan, komposisi 50% soal lama dan 50% soal baru, login siswa lewat Utiverse, dan pemulihan massal. Kebijakan pembahasan versi pertama memakai tiga pilihan: setelah jadwal tutup (default), setelah jatah percobaan siswa habis, dan setelah semua peserta habis jatah. Opsi "setelah setiap percobaan" tidak diekspos karena membuka kunci terlalu dini; data lama yang memakainya dinormalkan ke kebijakan jadwal tutup. Hard per siswa adalah opsi jatah habis; kebijakan semua peserta menunggu peserta terakhir atau jadwal tutup.

## 2. Alur guru

1. Di **Studio → Arcade → Buat paket**, pilih mode **Asesmen**. Tampilkan **Khusus kelas** sebagai akses bawaan mode dan sembunyikan pilihan akses umum dari formulir Asesmen.
2. Pilih kelas dan peserta. Tampilkan kelas, tahun ajaran, jumlah siswa yang dipilih, serta siswa yang belum punya pemetaan identitas. Guru dapat memeriksa daftar sebelum menerbitkan.
3. Pilih **Susun sendiri** atau **Bank Soal**. Masukkan jumlah soal, durasi, maksimum percobaan, jadwal buka/tutup, Nilai Ketuntasan, pilihan pembahasan, serta acak urutan soal bila diperlukan. Batas **75** hanya contoh dan guru menentukan nilainya.
4. Di tinjauan sebelum terbit, tampilkan set soal yang akan digunakan, daftar kelas, jadwal, durasi, batas nilai, kuota, dan waktu pembahasan. Preview guru memakai akun pemilik serta konteks latihan di luar nilai dan Papan Rekor.
5. Terbitkan paket, lalu bagikan tautan yang kembali ke halaman Asesmen setelah autentikasi UtiClass. Peserta juga menemukan paketnya di **Asesmen Saya**. Pratinjau tautan eksternal memakai judul generik.
6. Buka **Laporan Asesmen** untuk melihat seluruh roster, termasuk siswa yang belum mengerjakan. Tampilkan filter kelas, status, percobaan, tindakan pemulihan, dan tombol **Buka Remedial** pada siswa yang memenuhi syarat.

### Sumber dan versi soal

- Simpan set final bersama versi terbit. Paket manual menyimpan versi soal seperti Arcade saat ini. Jika bank berisi 30 soal dan paket mengambil 30, ketigapuluhnya menjadi set tetap. Jika bank berisi lebih banyak, pilih jatah satu kali untuk draf tinjauan, lalu terbitkan tepat set yang ditinjau. Simpan versi sumber dan ID soalnya untuk penelusuran.
- Setelah diterbitkan, setiap percobaan sah, sesi lanjut, dan laporan memakai versi yang sama. Acak urutan saat sesi dibuat dan pertahankan urutan pada refresh. Gunakan bank privat serta materi yang belum dipublikasikan melalui latihan atau mode lain jika kerahasiaan diperlukan.
- Keputusan implementasi pilot adalah mulai dengan pilihan ganda dan benar/salah, termasuk pilihan ganda bergambar jika jalur media terlindungi. Tampilkan tipe yang didukung di editor dan validasi kembali di server. Penambahan puzzle dengan nilai parsial memerlukan aturan nilai tersendiri.
- Gunakan batas Arcade saat ini untuk jumlah soal per paket. Kode menerima sampai 50 soal per paket dan sampai 500 isi per Bank Soal. Angka tersebut berasal dari aturan validasi repo lokal.
- Lindungi set terbit, durasi, kuota dasar, aturan nilai, batas tuntas, dan kebijakan pembahasan dari perubahan yang memengaruhi hasil yang sudah mulai dicatat. Untuk pilot, buat draf duplikat bila perlu mengganti kebijakan setelah peserta mulai. Perpanjangan individual dan tindakan guru tercatat tersendiri.

## 3. Alur siswa

1. Siswa membuka **Asesmen Saya** atau tautan guru, lalu login lewat UtiClass. Halaman memperlihatkan jadwal, status akses, kuota, batas nilai, nilai sementara, dan status susulan atau remedial bila ada.
2. Sebelum timer dan kuota berjalan, tampilkan popup **Siap mulai Asesmen?**. Contoh awal dengan 30 soal adalah sebagai berikut.

   > **Siap mulai Asesmen?**  
   > Percobaan **1 dari 3** · **30 soal**  
   > Jawab dengan sungguh-sungguh sejak percobaan pertama. **Nilai akhir adalah rata-rata dari semua percobaan yang kamu kerjakan.**  
   > Kalau nilaimu **40**, lalu **100** dan **100**, nilai akhirnya **80**.  
   > Target ketuntasanmu **75**. Pembahasan dibuka setelah jadwal utama dan seluruh susulan ditutup.
   > Waktu hanya menentukan posisi di Papan Rekor.  
   > **Belum siap** · **Mulai percobaan 1**

3. Pada percobaan berikutnya tampilkan nilai sah sebelumnya dan rata-rata sementara yang dihitung server. Contoh setelah nilai pertama 80 adalah “Kalau percobaan kedua mendapat 100, rata-ratamu menjadi 90.” Sesuaikan nomor dan tanggal pembahasan dengan aturan paket yang aktif.
4. **Belum siap** menutup popup tanpa memakai kuota. **Mulai** memulai percobaan dan memakai satu kuota saat server mengizinkan soal pertama terbuka. Timer diterapkan di server. Jawaban diterima sekali per soal dan tersimpan saat server mengonfirmasi. Siswa dapat melanjutkan percobaan yang sama setelah refresh atau putus koneksi, selama tenggat belum habis.
5. Ringkasan setelah selesai menampilkan nilai percobaan, rata-rata sementara atau nilai akhir, sisa kesempatan, dan tombol pembahasan sesuai aturan paket. Tampilkan waktu dan posisi di Papan Rekor secara terpisah. Siswa yang memperoleh 100 masih dapat mencoba memperbaiki waktu selama kuotanya tersedia.

## 4. Nilai, status, rekor, dan pembahasan

### Nilai dan ketuntasan

- Rumus versi pertama adalah `100 × jumlah jawaban benar / jumlah soal terbit`. Bobot tiap soal sama. Jawaban salah atau kosong memperoleh 0. Soal yang belum sempat dibuka tetap masuk penyebut ketika waktu habis. Bonus waktu, streak, petunjuk, dan power-up dinonaktifkan pada aturan Asesmen.
- Simpan jumlah benar dan jumlah soal. Hitung rata-rata secara presisi sebelum pembulatan akhir. Usulan tampilan dan perbandingan ketuntasan adalah satu angka desimal dengan pembulatan yang sama di API, UI, dan ekspor. Contoh 80, 100, dan 100 menjadi 93,3. Jika hanya memakai dua kesempatan, penyebut rata-rata adalah dua. Percobaan yang dipulihkan guru keluar dari perhitungan.
- Gunakan **Belum mengerjakan**, **Berjalan** dengan rata-rata sementara, **Tuntas**, **Belum Tuntas**, **Remedial tersedia**, dan **Tuntas lewat Remedial**. Nilai utama menjadi final setelah kuota sah habis dan seluruh percobaan utama terminal, atau jendela pengerjaan siswa berakhir dan sesi terakhir diselesaikan server. Siswa dengan nol percobaan sah tetap **Belum mengerjakan**.
- Catat nilai pertama, nilai per percobaan, rata-rata, batas tuntas, dan status. Nilai pertama membantu guru membaca kemampuan awal. Rata-rata menunjukkan hasil selama kesempatan yang dipakai.

### Papan Rekor

- Ambil satu percobaan utama sah dengan nilai terbaik per siswa, lalu waktu aktif terpendek. Gunakan waktu penyelesaian server sebagai pengurutan stabil jika keduanya sama. Rank lintas kelas pada paket dan versi yang sama.
- Preview guru, remedial, dan sesi yang dibatalkan guru dikeluarkan. Usulan pilot untuk rekor kecepatan adalah hanya memasukkan sesi yang mencapai soal terakhir, agar percobaan yang berakhir sebelum menyentuh semua soal tetap memperoleh nilai tetapi tidak menjadi rekor waktu selesai.
- Tampilkan hanya kepada peserta paket dan guru pemilik. Gunakan nama yang ditampilkan untuk kelas, label kelas, nilai terbaik, dan waktu. Peringkat tidak pernah menggunakan nilai remedial atau menjadi penyebut rata-rata.

### Pembahasan

- Selama percobaan berjalan, akui pengiriman dengan **Jawaban tersimpan**. Tampilkan progres dan waktu. Hasil satu percobaan, termasuk nilai dan jumlah benar, tersedia setelah percobaan berakhir.
- Setelah jadwal utama dan seluruh susulan ditutup, siswa dapat membuka kunci dan penjelasan. Sebelum waktu rilis, respons siswa menyembunyikan status benar per nomor serta indikator lain yang membocorkan jawaban.
- Gunakan waktu rilis bersama, paling cepat setelah tenggat utama dan seluruh susulan utama yang aktif berakhir. Jika ada susulan baru sebelum rilis, sesuaikan waktu buka. Begitu pembahasan dapat diakses, catat waktu rilis secara permanen. Setelah rilis, pemilik dapat memberi remedial dengan soal susulan. Usulan pilot adalah mencegah pembukaan kembali sesi utama dari set yang kuncinya sudah terbit dalam kebijakan ini.
- Pembahasan tetap harus diperiksa di server pada snapshot, hasil, dan route terpisah bila digunakan. Riwayat dan PWA mengikuti aturan yang sama. Gunakan `private, no-store` pada respons data peserta, hasil, media, dan pembahasan.

## 5. Pemulihan, susulan, dan remedial

| Tindakan | Dampak dan kondisi |
|---|---|
| **Lanjutkan percobaan** | Pakai ID sesi, urutan, dan jawaban yang sama. Timer tetap berjalan selama koneksi putus. Refresh dan kirim ulang perintah memakai identitas perintah yang sama. |
| **Batalkan percobaan & kembalikan 1 kuota** | Guru memilih satu sesi utama yang telah mengonsumsi kuota, termasuk sesi yang dinilai otomatis saat waktu habis karena gangguan teknis. Wajib alasan. Sesi tercatat sebagai dibatalkan, dikeluarkan dari kuota, rata-rata, dan rekor, lalu agregat dihitung ulang. Satu sesi hanya dapat mengembalikan satu kuota. |
| **Tambah 1 kesempatan** | Pengecualian per siswa jika guru memang ingin menambah jatah utama. Hasil sah sebelumnya tetap masuk rata-rata. Gunakan batas dasar paket sebagai pengaturan kelas dan catat perubahan individu. |
| **Buka susulan** | Guru memberi tenggat individual untuk memakai jatah utama yang tersedia. Susulan memperpanjang waktu akses, sedangkan pemulihan atau tambahan kesempatan mengubah kuota. Tampilkan dan catat kedua perubahan secara terpisah. |
| **Buka Remedial** | Untuk peserta dengan nilai utama final **Belum Tuntas**. Guru memilih set soal susulan yang setara atau terarah pada topik yang perlu diperbaiki dan menetapkan jadwal. Siswa mendapat satu kesempatan remedial yang muncul di **Asesmen Saya**. |

Jika waktu pengerjaan habis, server menyelesaikan sesi berdasarkan jawaban yang sudah diterima dan nilai soal kosong 0. Siswa yang meninggalkan sesi dapat kembali sebelum tenggat. Setelah tenggat, hasil tetap tercatat kecuali guru memulihkan satu percobaan tertentu. Reset kuota massal ditunda.

Gunakan batas ketuntasan yang sama untuk remedial. Guru melihat nilai utama, nilai remedial, dan statusnya secara terpisah. Contoh **nilai Asesmen 60 · nilai Remedial 82 · Tuntas lewat Remedial** dengan ambang 75. Jika nilai remedial di bawah ambang atau jendela remedial berakhir sebelum siswa mengerjakan, status tetap **Belum Tuntas**. Nilai remedial berada di luar rata-rata maupun Papan Rekor utama. Guru juga dapat memulihkan sesi remedial yang terkendala untuk memberi kembali satu kesempatan remedial, memakai jejak alasan yang sama. Usulan implementasi pilot adalah satu penugasan remedial per peserta dengan percobaan ulang hanya untuk pemulihan sesi yang dibatalkan guru.

### Remedial mandiri untuk ujian di aplikasi lain

Di Studio, pilih mode **Asesmen**, lalu jenis paket **Remedial mandiri**. Guru memilih siswa secara individual dari kelas aktif dan mengisi nilai ujian asal di bawah ambang ketuntasan. Paket privat muncul di **Asesmen Saya** bagi siswa yang dipilih.

Setiap siswa mendapat maksimal tiga kesempatan. Izin memulai, penyimpanan jawaban, penutupan pembahasan, dan pemulihan mengikuti alur Asesmen. Nilai remedial memakai percobaan sah terakhir. Jika guru membatalkan satu percobaan, nilainya kembali ke percobaan sah terakhir yang tersisa. Rekap dan Excel menampilkan nilai ujian asal dan nilai remedial terakhir di kolom tersendiri. Paket ini tidak memiliki Papan Rekor.

## 6. Identitas dan akses lintas kelas

### Kontrak otorisasi

- Acu daftar peserta yang disalin dari roster resmi saat terbit. Simpan identitas sekolah dan siswa serta label kelas untuk kebutuhan audit. Perpindahan kelas di direktori sesudah terbit tetap menyisakan daftar peserta yang sama untuk paket tersebut.
- Sesi siswa versi pertama harus dibuat lewat autentikasi **UtiClass** yang tepercaya. Cocokkan status pengguna aktif, provider sesi `auth.provider`, issuer UtiClass, role siswa, dan identitas sekolah yang terpetakan ke baris peserta paket. Identitas yang kebetulan tertaut ke sesi Google/Utiverse belum cukup pada versi pertama. Otorisasi guru memakai akses Studio dan kepemilikan paket, dengan pratinjau khusus.
- Periksa otorisasi pada server untuk katalog Asesmen Saya, detail/tautan/short code, start, lanjut, snapshot, perintah, media per soal, riwayat, pembahasan, hasil, dan papan rekor. Endpoint publik maupun respons pratinjau tautan hanya memberi informasi generik untuk paket Asesmen. Pemanggil di luar roster memperoleh respons akses generik tanpa rincian paket.
- Keluarkan paket Asesmen dari katalog umum, Battle publik/privat, Live Quiz, Arcade Race, Battle Royale, Boss Raid, pembuatan room, join/start room, rematch, dan jalur sumber atau preview yang dapat diakses pemain. Terapkan penolakan di server memakai klasifikasi paket/versi, termasuk akses lewat ID langsung. Pastikan mode yang sudah pernah dipakai sumber live menggunakan paket baru saat diubah menjadi Asesmen.
- Pakai identitas peserta stabil sebagai kunci kuota, rekor, riwayat, dan remedial. Akun UtiPlay berguna untuk jejak autentikasi. Pergantian akun atau perangkat yang sah tidak membuat baris peserta atau kuota kedua.

### Pakai ulang roster Mystery Board

Guru Asesmen memakai jalur roster yang sama dengan Mystery Board. `UtiverseDirectoryService` menyinkronkan Direktori Utiverse ke UtiPlay-API. Frontend Mystery Board membaca kelas dan siswa dari `GET /api/v1/utiplay/directory/classes` dan `GET /api/v1/utiplay/directory/classes/{classroomExternalId}/students` melalui `playApi.readDirectory`. Pakai kembali endpoint, tipe data, dan validasi sekolah, tahun aktif, serta status siswa. Ikuti pola pemilih Mystery Board dan sesuaikan untuk beberapa kelas. [PRD Mystery Board](PRD-UTIPLAY-PAPAN-KUIS-KEJUTAN.md) · [Checkpoint roster Mystery Board](docs/mystery-board/PHASE-1-2-CHECKPOINT.md)

Di Mystery Board proyektor, guru memilih siswa dan menjalankan permainan dari sesi guru. ID direktori menandai anggota tim. Di Asesmen, setiap siswa masuk sendiri, sehingga server juga perlu memastikan akun UtiClass yang sedang aktif cocok dengan salah satu siswa dalam roster terbit.

### Cocokkan sesi UtiClass dengan peserta

UtiPlay-API sudah menerima profil UtiClass dengan `student.id`, `class_id`, serta subjek autentikasi `sub`. Kode UtiClass membentuk `student.id` dari ID lokal `SyncedStudent`. Sementara itu, roster UtiPlay memakai `DirectoryStudent.external_id` dari direktori pusat. Perlakukan keduanya sebagai ID dari sistem berbeda dan cocokkan melalui pemetaan otoritatif.

1. Periksa cakupan `utiverse_directory_mappings` di UtiClass. Tabel itu menyimpan hubungan `school_id`, `kind`, `central_id`, dan `local_id`. Jika pemetaan tersedia, usulkan claim opsional berisi sekolah dan ID direktori pusat dari baris siswa resmi pada respons autentikasi. Validasi claim tersebut di UtiPlay-API untuk issuer tepercaya. Pertahankan format claim yang sudah dipakai aplikasi lain.
2. Verifikasi pemetaan satu-ke-satu memakai fixture sintetis dan periksa kelengkapan roster pilot dengan akses yang berlaku. Jika claim baru diperlukan, perubahan opsional yang kompatibel melibatkan repo UtiClass. Tangani siswa yang pemetaannya belum tersedia melalui sumber pemetaan resmi UtiClass dengan cakupan issuer dan sekolah yang sama. Pemilihan kelas tetap melalui Direktori Utiverse seperti Mystery Board.
3. Tandai baris tanpa pemetaan unik agar guru/admin dapat menyelesaikannya sebelum siswa mengerjakan. Nama, email, kelas, NIS, dan NISN hanya dapat membantu tampilan atau operator mengenali kasus. Bukti akses menggunakan claim resmi dan pemetaan otoritatif. Uji login nyata yang terotorisasi pada pilot sebelum mengandalkan roster untuk ujian kelas.

Rujukan UtiClass ada di `app/Http/Controllers/Api/UtiplayIdentityController.php` dan `app/Services/UtiverseDirectorySync.php`. Di UtiPlay-API, baca validator claim pada `app/Http/Controllers/Auth/UtiClassAuthenticationController.php` dan sumber roster pada `app/Http/Controllers/Api/V1/DirectoryRosterController.php`.

## 7. Rancangan implementasi

Nama tabel tambahan, properti, dan endpoint di bawah adalah usulan kontrak. Gunakan konvensi repo untuk detail penamaan dan pertahankan kompatibilitas API lama.

### Penyimpanan dan transaksi

| Data | Rancangan |
|---|---|
| `arcade_packs` dan `arcade_versions` | Tambahkan mode `assessment` sebagai pilihan resmi di `flow.mode` serta konfigurasi asesmen yang mudah difilter di query. Simpan aturan nilai baru, set soal, dan konfigurasi terbit pada versi. Gunakan batas/jadwal paket yang sudah ada sebagai pengaturan awal. Pakai penandaan eksplisit untuk mode Asesmen dan akses terdaftar. Simpan pembahasan sebagai `after_attempt` atau `after_all_windows_close`. |
| Tabel baru `arcade_assessment_participants` | Satu baris per versi asesmen dan siswa resmi. Simpan ID publik peserta, cakupan provider/sekolah, ID siswa stabil, snapshot label nama dan kelas, status akses, jatah tambahan dan tenggat susulan bila ada. Simpan referensi versi soal remedial, jendela, serta penugasan yang diberikan guru. Constraint unik pada versi asesmen dan identitas siswa di lingkup sekolah/issuer. |
| `arcade_runs` | Kaitkan sesi asesmen ke peserta dengan FK nullable untuk kompatibilitas sesi lama. Bedakan sesi utama dan remedial, simpan set/urutan soal yang diotorisasi, hitungan benar/total, status finalisasi, dan jejak pembatalan yang dapat memakai kolom pembebasan yang ada. Tetapkan satu nomor urut stabil per peserta dan jenis sesi untuk audit, termasuk sesi dibatalkan. Tinjau konsekuensi penghapusan akun agar rekap resmi bertahan. |
| `arcade_commands` dan agregat rekap | Pakai mekanisme idempotensi perintah/sequence. Hitung nilai, status, dan leaderboard dari sesi yang sah. Simpan hitungan mentah atau gunakan nilai fixed-precision agar pengurutan dan perhitungan konsisten. |

- Selaraskan urutan lock untuk publish, start, finalisasi, pemulihan, dan remedial. Saat mulai, kunci baris peserta, periksa akses/jam/versi/jatah, gunakan kembali sesi `ready` bila ada, dan pastikan maksimal satu sesi aktif untuk peserta. Saat popup ditutup sebelum server membuka soal pertama, sesi `ready` yang kosong dapat dipakai ulang. Jangan kirim soal ketika masih `ready`.
- Tetapkan deadline server saat mulai dari durasi dan jendela akses siswa. Tetapkan ujung efektif sebagai yang lebih awal dari timer percobaan atau tutup akses yang sah. Gunakan finalisasi idempoten pada permintaan yang menemukan deadline lewat dan pekerjaan terjadwal agar laporan final juga lengkap ketika siswa menutup halaman.
- Pengulangan request dan mutasi oleh dua perangkat atau guru harus menghasilkan satu sesi, skor, pemulihan, atau penugasan saja. Gunakan request ID untuk start dan tindakan guru yang dapat diulang. Catat guru, waktu, alasan, dan sesi untuk pemulihan. Hindari reset hitungan yang menghapus jejak percobaan.
- Bentuk remedial sebagai sesi `remedial` milik peserta pada asesmen utama dengan versi soal susulan privat yang diotorisasi guru. Tautkan versi tersebut sekali saat penugasan agar siswa mendapatkan set konsisten pada refresh. Hindari membagikan set remedial lewat katalog atau game lain.

### API dan integrasi backend

| Permukaan | Tugas implementasi |
|---|---|
| Studio | Perluas validasi paket, resource, dan publish Asesmen. Gunakan baca roster Mystery Board yang sudah tersedia untuk pemilihan peserta. Tambahkan ringkasan pemetaan, preview set tetap, serta validasi format soal, konfigurasi, dan ownership bank. Terbitkan versi dan roster secara atomik. |
| Runtime | Usulan katalog baru `GET /api/v1/utiplay/arcade/assessments` untuk Asesmen Saya. Gunakan kembali endpoint Arcade `catalog/{pack}`, `runs`, dan `commands` jika penerapan polisi mode dapat dipastikan. Hasil siswa mencakup akses, kuota, jadwal, aturan pembahasan, skor, dan status. |
| Hasil | Buat satu presenter terotorisasi yang membedakan peserta dan guru, status sebelum mulai, ringkasan, pembahasan, serta akses media. Periksa jalur gambar/audio langsung dan data opsi/kunci pada payload, bukan hanya tampilan React. |
| Laporan | Perluas laporan dan ekspor guru untuk roster dan sesi Asesmen. Pisahkan mutasi peserta Asesmen dari override Arcade lama jika kontrak lama memakai ID akun. Rute yang diusulkan adalah detail laporan paket → peserta → `remedial` atau `extension`, serta laporan paket → sesi → `restore-attempt`. |
| Live dan share | Pusatkan kelayakan mode pada policy/service dan terapkan ke daftar sumber, create/join/start/rematch, lookup ID, laporan yang dipublikasikan, serta `api/arcade-preview.ts`. Gunakan cover generik untuk share eksternal jika cover asli publik atau memuat materi kelas. |

**Titik masuk UtiPlay-API.** Mulai dari `routes/api.php`, `app/Policies/ArcadePackPolicy.php`, `ArcadeAccessService`, `ArcadePublishing`, `ArcadeBankSources`, `ArcadeRunService`, `ArcadeEngine`, `ArcadeRanking`, `ArcadeReportService`, `LiveRoomService`, `DirectoryRosterController`, dan `UtiClassAuthenticationController`. Pembebasan Arcade saat ini menolak sesi berstatus selesai. Tambahkan pengecualian terkontrol untuk Asesmen dengan alasan dan jejak audit, agar guru bisa memulihkan sesi yang sudah ditutup otomatis.

### Integrasi frontend

- Perbarui `src/games/arcade/content.ts`, `src/studio/ArcadeFlowFields.tsx`, `ArcadeEditorWorkspace.tsx`, `ArcadeStudio.tsx`, serta editor akses untuk mode keempat. Sediakan pemilih kelas/siswa, set soal tetap, batas ketuntasan, serta durasi dan kuota.
- Perluas `src/services/arcade-api.ts` untuk tipe akses, nilai, remedial, dan respons konflik. Ikuti typed contract dari API. Sediakan **Asesmen Saya**, tautan login UtiClass dengan tujuan kembali yang tervalidasi, serta status paket saat jadwal belum mulai, terkunci, atau ditutup.
- Pakai ulang dialog siap, countdown, dan arena pada `ArcadeSprintReady.tsx` dan `ArcadeOnline.tsx`. Pastikan tidak ada cabang `mode === 'sprint'` yang melewatkan aturan Asesmen untuk timer, finalisasi, atau tampilan review. Tampilkan peringatan nilai dan pembahasan sebelum start, serta tombol lanjut yang mengutamakan sesi berjalan.
- Perluas `ArcadeReports.tsx` dan `arcade-report-excel.ts` untuk nilai pertama, nilai per percobaan, rata-rata resmi, ambang, ketuntasan, kuota, jadwal, remedial, serta pemulihan dan alasannya. Tampilkan skor resmi skala 0–100 dan klik detail siswa dari roster.

## 8. Urutan pengerjaan dan penerimaan

1. **Validasi identitas.** Mulai dari endpoint roster Mystery Board yang sudah tersedia. Buktikan kecocokan roster itu dengan login UtiClass, termasuk siswa yang belum pernah login UtiPlay. Buat fixture satu sekolah dengan minimal dua kelas terpilih dan satu kelas di luar roster.
2. **Fondasi backend.** Buat migrasi aditif, validasi mode dan aturan baru, set tetap, publish roster, dan otorisasi di seluruh jalur baca/main/Live/share. Kirim kontrak API yang tetap kompatibel dengan build lama.
3. **Percobaan dan nilai.** Implementasikan start/resume/timeout, nilai 0–100 berdasarkan ketepatan, rata-rata, status, rilis pembahasan berdasarkan jadwal, dan Papan Rekor. Pastikan seluruh jalur server menerapkan aturan yang sama.
4. **Alur guru dan siswa.** Sambungkan Studio, Asesmen Saya, popup, hasil, rekap dan ekspor, pemulihan, susulan, serta remedial. Pastikan guru dapat melihat siswa yang belum bermain, dan siswa menggunakan tautan yang sama sesudah login ulang.
5. **Uji lokal lalu pilot.** Jalankan migrasi pada salinan yang sesuai, tes backend relevan, build/typecheck dan tes frontend. Uji dua kelas serentak pada ponsel dan koneksi sekolah sebelum mengandalkan fitur untuk jadwal resmi. Terapkan migrasi kompatibel dan backend sebelum mengaktifkan opsi di frontend. Rilis produksi merupakan tahap tersendiri.

| Skenario penerimaan | Hasil yang harus dibuktikan |
|---|---|
| Roster dan login | Siswa dari dua kelas terpilih dapat menemukan paket dan berbagi rekor. Siswa UtiClass dari luar daftar, akun Google/Utiverse, dan tamu gagal memakai tautan/ID yang sama. ID UtiClass lokal yang kebetulan sama dengan ID direktori lain tidak memberi akses. |
| Jalur alternatif | Asesmen tersembunyi dari katalog umum dan tidak dapat dipakai untuk Battle privat/publik, Live, Race, atau rematch. Tautan pratinjau eksternal tidak membawa isi, gambar soal, atau kunci. |
| Set tetap | Manual 30 dan Bank Soal yang diambil 30 menghasilkan set terbit yang tetap lintas siswa dan percobaan. Source bank berubah setelah publish, tetapi soal terbit dan hasil terdahulu tetap konsisten. |
| Popup dan kuota | **Belum siap** tidak memakai jatah, dan soal pertama belum ada di payload. Klik Mulai dua kali atau dari dua perangkat tetap memakai satu jatah. Kuota 3 dan 5 bekerja sesuai konfigurasi dan percobaan melebihi batas ditolak. |
| Koneksi | Putus, refresh, atau kirim ulang melanjutkan sesi yang sama. Jawaban tersimpan tetap ada. Pada timeout, soal kosong bernilai 0. Guru yang memulihkan sesi mengembalikan tepat satu kesempatan dan menghapus kontribusi sesi itu dari rata-rata serta rekor. |
| Nilai dan peringkat | 40, 100, 100 menghasilkan 80. Dua nilai 80 dan 100 menghasilkan 90. Siswa dengan nilai terbaik sama diurutkan berdasarkan waktu. Nol percobaan berbeda dari percobaan bernilai 0. |
| Nilai dan pembahasan | Pengiriman jawaban menampilkan konfirmasi yang sama untuk benar dan salah. Nilai dan jumlah benar menjadi terlihat setelah percobaan berakhir. Kunci dan hasil per soal tetap terkunci sampai susulan terakhir berakhir. Peserta yang hanya memakai satu kesempatan tetap dapat membaca pembahasan saat rilis bersama. |
| Remedial | Ambang 75 dan nilai utama 60 memberi akses tombol remedial di laporan. Hasil remedial 82 menjadi **Tuntas lewat Remedial**, sementara nilai utama tetap 60. Remedial di bawah 75 tetap **Belum Tuntas**. |
| Kompatibilitas | Belajar/Sprint/Per Babak, paket publik/pribadi/tautan, penggunaan Bank Soal biasa, media, laporan lama, dan Battle/Live dari paket biasa lulus tes regresi. |

Gunakan `tests/Feature/Api/Arcade/ArcadeAccessTest.php`, `ArcadeFlowTest.php`, `ArcadeBankSourcesTest.php`, `ArcadeReportTest.php`, `tests/Feature/LiveRoomTest.php`, serta `DirectoryRosterTest.php` sebagai rujukan fixture. Di frontend, gunakan `e2e/arcade-sprint-ready.spec.ts`, `arcade-bank-sources.spec.ts`, `arcade-sync.spec.ts`, dan `arcade-reports.spec.ts` untuk pola pengujian. Tambahkan skenario Asesmen yang berbeda dari alur lama, terutama kesetaraan identitas, balapan kuota, dan kerahasiaan pembahasan.

Contoh pemeriksaan regresi dari root repo masing-masing.

```powershell
# UtiPlay-API
php artisan test --no-interaction --compact --filter 'Arcade|LiveRoom|DirectoryRoster|UtiClassAuthentication'
php vendor/bin/pint --dirty --format agent

# UtiPlay
npm run build
npm run lint
npm test
npm run test:e2e:typecheck
npm run test:e2e -- e2e/arcade-sprint-ready.spec.ts e2e/arcade-bank-sources.spec.ts e2e/arcade-sync.spec.ts e2e/arcade-reports.spec.ts
```

### Handoff untuk implementor berikutnya

Baca PRD ini bersama [PRD Arcade](PRD-UTIPLAY-ARCADE.md), [PRD Bank Soal dan akses](PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md), serta aturan repo pada `AGENTS.md`. Kerjakan frontend dan backend dengan kontrak yang sama. Mulai dari bukti pemetaan roster, lalu ikuti urutan pengerjaan dan catat pilihan desain yang berubah. Laporkan migrasi, tes aktual, hasil pilot, dan status rilis secara terpisah.

### Perbaikan umpan balik siswa pada 11 Desember 2026

Layar Asesmen mengonfirmasi setiap jawaban dengan pesan yang sama. Nilai dan jumlah benar tersedia setelah percobaan berakhir. Saat itu pembahasan ditahan sampai jadwal tutup terakhir, dan paket perlu memiliki jadwal tutup utama sebelum pembahasan dapat dirilis. Kebijakan ini dilonggarkan pada 12 Desember 2026.

- `php vendor/bin/phpunit tests/Feature/Api/Arcade` meluluskan 183 tes. `php vendor/bin/pint --dirty --format agent` lulus.
- `npm run lint`, `npm run typecheck`, `npm run test:e2e:typecheck`, dan `npm run build` lulus. `npm test` meluluskan 308 tes.
- `npm run test:e2e -- e2e/arcade-assessments.spec.ts e2e/arcade-assessment-preview.spec.ts e2e/arcade-history.spec.ts` meluluskan 33 dari 34 skenario pada putaran awal. Skenario progres Monitor yang awalnya gagal lulus setelah data progres dan pencari elemen tabel diperbaiki. Jalankan ulang dengan `npm run test:e2e -- e2e/arcade-assessments.spec.ts --grep 'actual assessment question'`.
- Perubahan diverifikasi secara lokal. Verifikasi produksi dan perangkat siswa menunggu rilis.

### Kebijakan pembahasan pada 12 Desember 2026

Guru memilih kapan pembahasan dibuka melalui editor Asesmen:

- **Setelah jadwal utama & semua susulan ditutup** — default dan perilaku sebelumnya. Paket wajib memiliki jadwal tutup.
- **Setelah jatah percobaan siswa habis** — tiap siswa membuka pembahasan sendiri begitu seluruh kesempatannya terpakai; siswa yang belum habis tetap terkunci.
- **Setelah semua peserta habis jatah** — pembahasan terbuka setelah peserta terakhir menghabiskan jatah, atau saat jadwal tutup, mana yang lebih dulu.

Rilis per siswa disimpan pada `arcade_assessment_participants.discussion_released_at` agar tidak terkunci lagi jika guru menambah kesempatan setelahnya. Opsi `after_attempt` lama dinormalkan ke kebijakan jadwal tutup. Konsekuensi yang diterima: siswa yang selesai lebih dulu dapat membocorkan pembahasan kepada teman yang belum selesai; guru memilih kebijakan ini secara sadar.

Selama percobaan Asesmen berjalan, browser siswa sengaja tidak menerima status benar/salah per soal. Karena itu Monitor Kelas menghitung jumlah benar, salah, waktu habis, dan skor langsung dari state run di server, lalu menandainya sebagai progres server. Guru tetap melihat perkembangan tiap jawaban tanpa membocorkan kunci ke akun siswa.
