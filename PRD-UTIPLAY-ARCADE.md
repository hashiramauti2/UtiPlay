# Rencana Produk — UtiPlay Arcade

**Arcade Asesmen, 6 Desember 2026.** Mode keempat untuk penilaian kelas memiliki [PRD, rancangan implementasi, dan kriteria penerimaan tersendiri](PRD-UTIPLAY-ARCADE-ASESMEN.md).

**Editor visual, 30 Oktober 2026:** adaptasi pola editor Bank Soal dan referensi Kahoot: kartu soal/pencarian di kiri, kanvas sesuai jenis game di tengah, properti di kanan, popup tambah sepuluh jenis permainan, dan penanda kunci langsung di kartu pilihan. Toolbar Simpan tetap terjangkau; HP memakai rel soal bawah dan dialog properti. Pratinjau dapat mencoba satu soal atau seluruh paket. Kontrak paket, batas 50 soal, media, dan versi terbit tetap mengikuti Arcade. Status dan bukti: [checkpoint editor visual](docs/arcade/VISUAL-EDITOR-CHECKPOINT.md).

**Perubahan aturan, 29 Oktober 2026:** publikasi baru memakai ketepatan lalu waktu aktif hingga milidetik; jika identik, rekor yang tercatat lebih dulu unggul. Sprint menampilkan robot, konfirmasi siap, dan hitung mundur sebelum timer dimulai. Versi/rekor lama tetap memakai kontraknya. Detail implementasi, migrasi, verifikasi lokal, dan syarat rilis: [checkpoint ketepatan/waktu/Sprint](docs/arcade/ACCURACY-TIME-SPRINT-CHECKPOINT.md). Aturan legacy di bawah tetap menjadi acuan versi lama.

**Status, diperbarui 19 Oktober 2026:** delapan tipe sudah tersedia dalam latihan dan putaran dengan skor server. Lobby, musik/efek asli legacy, draf akun, publikasi versi tetap, akses melalui tautan/publik/pribadi, pemulihan putaran, rekor terbaik, dan leaderboard sudah diimplementasikan serta diperiksa lokal. Streak/charge dan bantuan Cari Kata, Memory, Matching, serta 50:50 sudah diimplementasikan pada aturan baru. Rilis produksi, pilot siswa, impor konten lama, akses organisasi, bonus tanpa bantuan, dan AI Lab tetap terbuka. Checkpoint terbaru: `docs/arcade/MIXED-PRACTICE-CHECKPOINT.md`.

**Tanggal:** 18 Oktober 2026 (WITA).

**UX arena, 19 Oktober 2026:** [PRD Arena Bermain Satu Viewport](PRD-GAME-VIEWPORT-UX.md) sudah diterapkan secara lokal untuk delapan tipe latihan/kompetitif/preview Studio: HUD ringkas, stage berdasarkan lebar dan tinggi, menu/detail, pagination konten padat, dan fullscreen beserta fallback. Cari Kata mandiri dan Word Pull ikut disesuaikan; Pick A Side mempertahankan arena existing dengan tes regresi. [Checkpoint viewport](docs/arcade/VIEWPORT-CHECKPOINT.md) mencatat hasil pengujian dan acceptance yang masih terbuka. Emulasi Chrome lokal tidak menggantikan Safari/HP fisik/keyboard/zoom, push, deployment atau smoke produksi.

**Frontend:** `C:\laragon\www\UtiPlay` — React, Vite, TypeScript.

**Backend:** `C:\laragon\www\UtiPlay-API` — Laravel API yang sudah dipakai UtiPlay.

**Sasaran:** menghidupkan kembali pengalaman arcade mandiri dengan paket soal campuran, tekanan waktu yang menyenangkan, dan perebutan leaderboard.

## 1. Kebutuhan yang disampaikan pemilik produk

Siswa dahulu dapat memainkan paket buatan guru secara mandiri, saling menantang, mengulang permainan, dan berebut posisi leaderboard. Satu putaran dapat berisi beberapa soal dari jenis yang sama maupun campuran jenis permainan. Tiga soal Cari Kata berarti tiga papan berbeda yang tampil berurutan dalam satu putaran. Memory/flip card juga menjadi bagian yang disukai.

Untuk Cari Kata, pengalaman pentingnya adalah countdown, tambahan waktu ketika menemukan kata, dan nilai untuk kata yang sudah ditemukan walaupun waktu habis. Ketegangan timer serta kesempatan memperbaiki rekor merupakan bagian produk yang harus dipertahankan.

Guru menyiapkan dan menerbitkan konten terlebih dahulu. Setelah itu siswa dapat bermain tanpa guru harus membuka host, kamera, atau menunggu semua siswa berkumpul.

**Klarifikasi lingkungan dari pemilik produk:**

- Legacy Firebase masih live dan masih dipakai. Pernyataan ini berasal dari pengguna; audit belum menguji layanan live.
- Monorepo adalah pengembangan terakhir, saat ini sudah tidak live. Portal/auth memakai React/TSX dan Better Auth; engine UtiPlay tetap JavaScript.
- Legacy dan monorepo menjadi referensi perilaku, konten, serta aset. Target fitur baru berada pada pasangan repo UtiPlay/UtiPlay-API sekarang.
- Rencana ini tidak menjadwalkan penghentian legacy atau pemindahan layanan produksinya.

## 2. Bentuk pengalaman yang dituju

Nama kerja: **UtiPlay Arcade**. Pemain memilih paket, melihat jenis tantangan serta rekor, lalu memulai satu putaran sampai hasil akhir. Permainan ulang tersedia langsung dari hasil.

Lobby menampilkan katalog tantangan terbit, pencarian nama dan filter mata pelajaran, akses leaderboard sebelum bermain, serta paket latihan tanpa akun. Musik lobby dan permainan memakai kembali MP3 dari backup legacy atas persetujuan pemilik produk. Musik dimulai setelah interaksi pertama, mengikuti preferensi mute bersama, berhenti ketika tab disembunyikan, dan dibersihkan ketika keluar. Timer putaran kompetitif tetap berjalan saat tab disembunyikan.

Contoh paket yang dapat dibuat bertahap:

```text
Paket: Vocabulary Challenge
Mulai → Cari Kata 1 → Cari Kata 2 → Cari Kata 3
      → Memory → Pilihan Ganda → Pengelompokan
      → Hasil putaran → Posisi leaderboard → Main lagi
```

Setiap soal memiliki state, timer, dan hasil sendiri. Skor soal dijumlahkan menjadi skor putaran. Menyelesaikan satu papan berlanjut ke soal berikutnya; hasil akhir muncul setelah seluruh paket selesai.

Game kelas Word Pull dan Pick A Side tetap mempunyai alur serta aturan masing-masing. Cari Kata mandiri yang sekarang tetap tersedia sebagai permainan santai. Mesin papan dan interaksi yang sudah ada dapat dipakai kembali dalam Arcade.

## 3. Aturan awal yang diusulkan

Aturan berikut merupakan baseline dari sumber legacy yang diperiksa, untuk dipertahankan dan diuji kembali saat implementasi. Perubahan keseimbangan permainan harus dicatat melalui versi aturan.

| Bagian | Baseline dan perilaku yang dituju |
|---|---|
| Timer | Countdown per soal; waktu awal mengikuti pengaturan paket. Legacy memiliki default 30 detik. Nilai pilot dapat ditata per versi paket. |
| Cari Kata | Kata baru yang ditemukan menambah 10 detik, satu kali untuk kata tersebut. |
| Memory | Pasangan baru yang benar menambah 5 detik, satu kali untuk pasangan tersebut. |
| Matching | Pasangan baru yang benar menambah 3 detik, satu kali untuk pasangan tersebut. |
| Soal selesai | Baseline legacy: `100 + sisa_detik × 10`. Batas detik dan pembulatan ditetapkan bersama backend. |
| Waktu habis | Cari Kata, Memory, Matching, dan Pengelompokan memperoleh `floor(100 × bagian_benar / total_bagian)`. Soal selanjutnya tetap dapat dimainkan. |
| Rekap | Tampilkan skor tiap soal, bagian selesai, bonus waktu, dan skor akhir agar hasil dapat dipahami. |
| Putaran ulang | Konten mengikuti versi paket yang sama; susunan acak mengikuti aturan tipe dan seed yang tercatat. |

Pada versi awal, timer baru dimulai setelah instruksi singkat dan papan siap. Animasi transisi tidak menghabiskan waktu soal berikutnya. Kejadian pada batas waktu harus ditentukan server secara konsisten. Kata/pasangan yang diterima sebelum tenggat dapat menambah waktu; event terlambat tidak menghidupkan soal yang telah selesai. Aturan bonus pada item terakhir dan urutan perhitungan skor harus ditetapkan serta diuji sebelum leaderboard dibuka.

Mode latihan dapat dijeda. Dalam putaran kompetitif, countdown server tetap berjalan ketika tab disembunyikan atau koneksi terputus. Saat kembali, pemain menerima sisa waktu atau hasil timeout yang sebenarnya. Mode latihan dan kompetitif memakai status serta hasil yang jelas; hasil latihan tidak masuk leaderboard.

## 4. Leaderboard sebagai bagian inti

Rilis awal untuk dipakai siswa harus sudah mencakup alur akun → paket terbit → main mandiri → hasil tersimpan → leaderboard → main lagi. Prototype lokal boleh hadir lebih dahulu, dengan status latihan yang jelas.

- Ranking awal berdasarkan skor tertinggi setiap pemain pada satu versi paket dan versi aturan. Riwayat percobaan tetap dapat disimpan.
- Pemain boleh mengulang untuk memperbaiki rekor. Percobaan yang lebih rendah tidak menurunkan rekor terbaik.
- Skor sama mendapat peringkat sama pada baseline awal; waktu bonus sudah memengaruhi rumus skor.
- Satu leaderboard tidak menggabungkan paket, jumlah soal, atau aturan skor yang berbeda. Perubahan konten/timer pada paket terbit membuat versi baru.
- UI menunjukkan rekor pribadi, posisi pemain, dan jarak skor ke posisi di atasnya bila tersedia.
- Gunakan nama tampilan/avatar akun sesuai cakupan akses paket. Email, NISN, dan identitas sensitif tidak menjadi kolom leaderboard.
- Pakai akun dan sesi UtiPlay yang sudah ada. Hak membuat/menerbitkan konten mengikuti capability Studio; siswa/member dapat memainkan konten yang diizinkan.
- Publikasi Arcade membutuhkan jalur akses pemain sendiri. Paket Cari Kata saat ini bersifat pribadi milik pembuat dan tidak boleh otomatis dibuka ke siswa.

Skor akhir dihitung backend dari event permainan yang sah, waktu server, dan versi konten. Browser tidak mengirim skor akhir yang langsung dipercaya. Pengiriman ulang event/finish tidak boleh menggandakan poin. Untuk Cari Kata dan Memory, pemain memang menerima materi papan; validasi server tidak membuktikan permainan bebas bot atau bantuan eksternal.

## 5. Tahap pengembangan dan hasil yang harus terlihat

**Perubahan prioritas, 18 Oktober 2026:** pemilik produk meminta pilihan Memory, pilihan ganda, tebak gambar, susun kata, dan sort tabel seperti legacy. Runtime/editor latihan campuran pada tahap 3–4 dikerjakan sebelum backend tahap 2. Ini belum menutup acceptance publikasi, siswa nyata, skor server, atau leaderboard. Paket dan hasil tetap berlabel latihan lokal.

Tidak ada estimasi tanggal rilis sebelum satu tahap awal selesai dan diuji. Setiap tahap menghasilkan tambahan yang dapat dimainkan atau diverifikasi. Status selesai membutuhkan bukti sesuai cakupannya.

### Tahap 0 — Bekukan acuan perilaku dan siapkan paket contoh

- [x] Audit awal source legacy, monorepo, dua dump SQL, dan fondasi UtiPlay sekarang.
- [x] Catat koreksi pengguna tentang legacy live dan monorepo offline.
- [x] Buat matriks aturan awal dari source untuk latihan Cari Kata, termasuk bonus waktu, skor, partial score, pergantian soal, dan replay; lihat checkpoint tahap 1.
- [x] Siapkan paket contoh milik pengembang untuk tiga papan Cari Kata. Ekspor Firebase bukan syarat untuk mulai membangun dengan konten contoh baru.
- [ ] Rencanakan snapshot Firestore `quiz_packages`, media, dan progres yang relevan sebelum impor konten asli. Dua SQL yang diperiksa memuat skor, bukan bank soal.
- [x] Pisahkan aturan latihan yang dipertahankan dari perubahan usulan; catat aturan item terakhir, timeout, dan pembulatan skor di checkpoint tahap 1. Kontrak server kompetitif tetap mengikuti tahap 2.

**Bukti selesai:** satu skenario acuan yang dapat dibandingkan pada legacy dan implementasi baru, serta catatan asal konten. Snapshot konten asli tetap ditandai terbuka sampai benar-benar tersedia.

### Tahap 1 — Cari Kata berurutan dengan timer Arcade

**Checkpoint:** implementasi latihan lokal dan pemeriksaan Chrome otomatis sudah tersedia. Editor menyimpan draf pada browser per akun; sinkronisasi backend mengikuti tahap 2. Pengujian perangkat fisik, pilot siswa, dan deployment masih terbuka.

- Bangun pengatur putaran: siap, membaca instruksi, bermain, hasil soal, soal berikutnya, hasil akhir.
- Satu paket minimal dapat berisi tiga soal Cari Kata dengan daftar kata/papan masing-masing.
- Gunakan kembali algoritme generator, seleksi mouse/touch/keyboard, dan audio yang relevan dari Cari Kata sekarang.
- Tambahkan countdown, bonus 10 detik per kata unik, partial score ketika timeout, dan penjumlahan hasil ant soal.
- Buat editor Arcade dasar untuk menambah, menggandakan, mengurutkan, dan menghapus soal Cari Kata; preview selalu menjadi latihan.
- Siapkan pencatatan event/waktu/versi sejak tahap ini supaya hasil dapat divalidasi backend pada tahap kompetitif.

**Bukti selesai:** pemain melewati tiga papan berbeda sampai hasil akhir; kata yang ditemukan dua kali tidak mendapat bonus ganda; timeout papan kedua tetap memberi nilai parsial dan melanjutkan papan ketiga. Uji di browser desktop dan ponsel. Tahap ini dapat dinilai sebagai prototype latihan, belum sebagai rilis kompetitif.

### Tahap 2 — Paket terbit, permainan mandiri, dan leaderboard

**Status lokal, 19 Oktober 2026:** jalur Studio → simpan ke akun → terbitkan → bagikan tautan/lobby → putaran mandiri → skor server → leaderboard sudah tersedia. Putaran campuran delapan tipe, dua akun pemain, refresh aktif, serta retry respons terputus sudah diperiksa melalui Chrome dan API lokal nyata dengan database serta akun uji terpisah. Migrasi Arcade sudah dijalankan pada SQLite lokal. Akses organisasi, MySQL/production, perangkat fisik, pilot, push, dan deployment belum dinyatakan selesai. XP belum diberikan.

- Tambahkan penyimpanan paket/versi, draft/terbit/arsip, serta akses paket sesuai akun/organisasi/publik yang diizinkan.
- Tambahkan run kompetitif, event tervalidasi, tenggat server, recovery, finish idempoten, rekor pribadi, dan leaderboard per versi.
- Guru membagikan tautan paket. Siswa membuka tautan, login bila diperlukan, lalu mulai sendiri tanpa sesi host.
- Permainan ulang menghasilkan run baru; pengiriman ulang request dari run yang sama tidak menambah hasil atau hadiah.
- Jangan memberi XP otomatis hanya karena sebuah request skor dikirim. Jika XP diaktifkan, atur first-clear/reward tersendiri dan buat idempoten.

**Bukti selesai:** dua akun siswa dapat bermain pada waktu berbeda dan saling melewati rekor pada paket tiga papan. Server menolak skor buatan, event duplikat, bonus kata berulang, dan akses paket yang tidak diizinkan. Uji refresh, jaringan putus, tab tersembunyi, dan perubahan versi paket. Setelah ini baru pilot siswa untuk menilai keseruan, keterbacaan timer, serta kewajaran skor.

### Tahap 3 — Memory dan Pilihan Ganda dalam putaran yang sama

**Status lokal:** kedua tipe mempunyai editor, renderer, validasi konten, timer/skor server, pergantian soal campuran, publikasi, dan rekor akun. Memory menyembunyikan teks kartu tertutup dari respons server; pilihan ganda tidak mengirim kunci sebelum hasil soal. Acceptance perangkat fisik/pilot/produksi tetap terbuka.

- Tambahkan Memory/flip card berpasangan, pengacakan, batas interaksi saat kartu diperiksa, bonus waktu, dan partial score.
- Tambahkan Pilihan Ganda sebagai tipe sederhana berikutnya, beserta editor dan hasilnya.
- Campurkan tipe dalam satu paket tanpa mengganti pengatur putaran atau membuat aplikasi tersendiri per tipe.

**Bukti selesai:** paket Cari Kata → Memory → Cari Kata → Pilihan Ganda dapat dibuat, diterbitkan, dimainkan siswa, dan menghasilkan satu rekor akhir. Timer, kartu terbuka, serta listener soal sebelumnya tidak tersisa di soal berikutnya.

### Tahap 4 — Tambahkan tipe lain satu per satu

**Status lokal:** Matching, Susun Kata/Kalimat, Melengkapi Kalimat, Pengelompokan/Sort Tabel, dan Tebak Gambar sudah tersedia bersama Cari Kata, Memory, dan Pilihan Ganda, termasuk pemeriksaan jawaban serta skor server. Renderer seluruh tipe diperiksa dalam satu putaran melalui API nyata. Acceptance pilot/deployment masih terbuka.

Urutan usulan: Matching → Susun Kata/Kalimat → Melengkapi Kalimat → Pengelompokan → Tebak Gambar Blur. Urutan dapat disesuaikan berdasarkan pilot siswa dan kesiapan konten.

Setiap tipe mempunyai satu lingkup lengkap: format data, editor/preview, renderer, validasi hasil backend, aturan waktu/skor, akses keyboard/touch, dan hasil yang masuk rekap putaran. Hindari menampilkan pilihan tipe yang belum dapat disimpan atau dimainkan.

**Bukti selesai per tipe:** dimainkan di antara dua tipe lain dalam satu paket, menyumbang skor yang benar, dan tidak mengubah skor versi paket lama. Pengelompokan memakai kategorinya sendiri; susun urutan kalimat memakai tipe terpisah.

### Tahap 5 — Streak, power-up, dan penyempurnaan rasa bermain

**Status lokal, 19 Oktober 2026:** streak/charge serta bantuan Cari Kata, intip Memory, auto-link Matching, dan 50:50 tersedia dalam latihan dan putaran server. Efek charge/bantuan memakai aset legacy. Aturan latihan `arcade.practice.v3` dan kompetitif `arcade.competitive.v2`; versi kompetitif lama mempertahankan aturan serta leaderboardnya. Terbitkan ulang paket untuk memperoleh versi aturan baru. Bonus tanpa bantuan dan acceptance pilot/produksi tetap terbuka.

- Streak menghitung **soal tuntas**, bukan setiap kata/pasangan. Tiga soal tuntas berturut-turut memberi satu charge, maksimal tiga; progres streak kembali nol juga ketika charge penuh. Salah pada hasil soal atau timeout memutus streak, sedangkan charge tersimpan sampai akhir putaran. Percobaan pasangan yang belum tepat tidak memutus streak ant soal.
- Bantuan memerlukan satu charge yang tersedia. Petunjuk Cari Kata hanya menandai huruf awal; tidak menyelesaikan kata atau memberi bonus waktu. Petunjuk berikutnya dapat dipakai setelah kata tersebut ditemukan.
- Intip Memory membuka semua kartu selama `1500 + 300 × jumlah_pasangan` milidetik. Kartu tidak dapat dipilih saat intip, dan intip hanya dimulai ketika tidak ada kartu terbuka. Timer soal tetap berjalan; jeda latihan membekukan durasi intip.
- 50:50 menyisakan jawaban benar dan satu pengecoh, sekali per soal Pilihan Ganda/Tebak Gambar. Soal yang sudah memiliki dua opsi tidak memakai charge. Posisi/huruf opsi tetap; opsi yang dieliminasi tidak dapat dijawab.
- Auto-link Matching menyelesaikan satu pasangan baru dengan bonus normal +3 detik, tepat sekali. Semua penggunaan bantuan tercatat per soal dan putaran; retry command yang sama tidak menambah penggunaan.

- Hidupkan kembali baseline streak tiga jawaban benar, charge maksimal tiga, serta bantuan sesuai tipe.
- Contoh bantuan: petunjuk awal kata, intip Memory, auto-link Matching, dan 50:50 Pilihan Ganda.
- Pertimbangkan bonus legacy 500 poin untuk menyelesaikan putaran tanpa power-up setelah keseimbangan diuji.
- Perbaiki audio, feedback kemenangan, transisi, reduced motion, dan ringkasan hasil berdasarkan pilot.

**Bukti selesai:** bantuan tidak memberi bonus dua kali, penggunaan bantuan tercatat backend, dan aturan baru memakai versi leaderboard baru. Duel/Battle Royale menjadi perluasan berikutnya setelah kompetisi lewat rekor mandiri stabil.

### Tahap 6 — AI Lab sebagai jalur lanjutan

Gunakan akun, katalog, dan fondasi hasil UtiPlay yang sama, dengan kontrak speaking/listening tersendiri. Pindahkan per level: latihan listening/TTS → speaking berbasis transkrip → evaluasi AI dan progres level. Panggilan layanan AI serta pengelolaan key berada di backend.

**Bukti selesai:** level, nyawa, replay, feedback, progres, dan biaya pemanggilan dapat diverifikasi. UI menjelaskan kemampuan penilaian sebenarnya: pemeriksaan transkrip tidak diberi label pengukuran pelafalan audio. AI Lab tidak menjadi prasyarat untuk menikmati Arcade campuran.

## 6. Batas implementasi dan pemakaian ulang

Usulan modul frontend: `src/games/arcade/` untuk pengatur putaran, tipe konten, komponen setiap permainan, dan hasil. Integrasikan melalui registry game serta Studio yang sudah ada. Pakai shared UI, login, brand, audio preference, dan reduced-motion yang tersedia.

Usulan domain backend: paket Arcade, versi paket terbit, soal bertipe, run, event/progres soal, serta rekor terbaik. Nama tabel/endpoint final ditetapkan saat tahap terkait dimulai. Versi terbit harus menjadi snapshot yang tetap dapat dipakai run yang sudah dimulai.

Gunakan tipe eksplisit untuk soal Arcade dan payload khusus setiap jenis. Format tag legacy seperti `[CARI]`, `[MEMORY]`, dan delimiter dipetakan oleh importer. Skema Arcade tidak menggantikan skema game Word Pull/Pick A Side.

Kode JavaScript lama menyediakan algoritme dan contoh perilaku yang dapat dipindahkan sedikit demi sedikit. Pemisahan DOM/global state, cleanup timer/listener/audio, dan akses data dikerjakan per tipe. Hindari menyalin seluruh engine global ke satu komponen React besar.

## 7. Verifikasi dan checkpoint

- Unit/integration: timer dan bonus pada batas waktu, partial score, transisi, validasi event, idempotensi, akses konten, dan ranking per versi.
- Browser lokal: paket lengkap dengan pengulangan tipe serta campuran tipe; mouse, touch, keyboard; refresh/reconnect; tidak ada timer/audio dari soal lama yang bocor.
- Pilot siswa: apakah siswa dapat mulai sendiri, memahami pergantian soal, merasakan tantangan timer, dan terdorong mengulang untuk memperbaiki rekor.
- Deployment/migrasi serta smoke production dicatat terpisah dari hasil source, build, fixture, dan tes lokal.
- Checkpoint mencatat fase, file/repo terkait, bukti yang sudah ada, gap terbuka, dan tahap berikutnya. Jangan mencentang perilaku yang belum diuji.

## 8. Referensi sumber lokal

- `src/games/registry.ts` — game saat ini.
- `src/games/word-search/engine.ts` — generator dan pemeriksaan seleksi papan yang dapat dipakai kembali.
- `src/games/word-search/WordSearchGame.tsx` — mode santai saat ini menghitung waktu berlalu serta auto-pause; timer kompetitif Arcade membutuhkan aturan tersendiri.
- `src/studio/WordSearchStudio.tsx`, `src/auth/studio-access.ts`, dan `src/services/play-api.ts` — editor pribadi, capability, dan sesi saat ini.
- `C:\laragon\www\UtiPlay-API\app\Policies\WordSearchPackPolicy.php` — akses paket pribadi yang harus tetap dihormati.
- `C:\Users\Admin\Desktop\PINDAHAN\legacy.utiverse.web.id\legacy.utiverse.web.id\assets\js\game-core.js` — dispatcher soal, skor, timeout/partial, streak, bonus, dan replay legacy.
- `C:\Users\Admin\Desktop\PINDAHAN\legacy.utiverse.web.id\legacy.utiverse.web.id\assets\js\game-engine.js` — algoritme permainan serta tambahan waktu per kata/pasangan.
- `C:\laragon\www\utiverse-monorepo\apps\uti-play\assets\js\` — pengembangan terakhir; migrasi auth/data dan perubahan UI diperiksa sebelum dipakai kembali.
- `utiplay_standalone_editor_plan.md` — kontrak akun, backend, dan otoritas server UtiPlay sekarang.
