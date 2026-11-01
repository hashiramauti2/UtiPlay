# Checkpoint — Arcade: streak, charge, dan bantuan

## Pembaruan 1 November 2026 — pembuatan audio Chirp 3 HD

Permintaan pengguna: membuat audio listening otomatis dari satu/dua kalimat di Studio, menyimpan MP3 di hosting UtiPlay, dan memakai rekaman yang sama untuk putaran ulang/siswa tanpa menghubungi TTS lagi. Tidak memakai Google Drive untuk alur audio ini.

- Editor Tebak Audio menambahkan teks, pilihan enam suara Chirp 3 HD (Kore/Charon, en-US/en-GB/id-ID), tombol Buat audio, sisa kuota, dan pesan penggunaan ulang. Permintaan hanya terjadi melalui klik. Metadata teks/suara dipulihkan saat membuka rekaman milik guru; transkrip tidak dimasukkan ke soal siswa.
- Backend menyimpan MP3 privat di `storage/app/private/arcade/audio/{user_id}/`, dengan aset terpisah dan referensi pada paket. Preview, run individual, pembahasan, dan Arcade Race memakai endpoint berizin. Audio baru tidak menimpa MP3 yang sudah dipakai versi terbit. Unggahan lama tetap kompatibel.
- Konfigurasi awal: 500 karakter/rekaman, 100.000 karakter/bulan aplikasi, 10.000/hari aplikasi, 5.000/hari akun, serta 12 permintaan pembuatan/menit akun. Penghitung memakai WITA dan pencadangan atomik database sebelum request Google, termasuk percobaan gagal. Teks+suara yang sama per akun memakai hasil tersimpan; permintaan bersamaan tidak melakukan sintesis kedua. Tidak ada retry otomatis Google dan file hilang tidak dibuat ulang diam-diam.
- Aktivasi: ikuti bagian **Audio Arcade dengan Chirp 3 HD** pada README repo UtiPlay-API. Jalankan migrasi baru, isi kunci hanya di `.env` hosting API, periksa `php artisan utiplay:tts-check --google`, lalu aktifkan `UTIPLAY_TTS_ENABLED=true` dan cache konfigurasi. Perintah pemeriksaan hanya membaca daftar suara. Backup harus menyertakan database dan folder audio privat.
- Bukti lokal: **130 tes API Arcade/Race/perintah pemeriksaan (1.801 assertion)**, **236 tes unit frontend**, serta **19 skenario browser** TTS/audio/penyimpanan Studio lulus. Satu skenario browser API HTTP nyata dilewati karena fixture terisolasi tidak tersedia; tes API memakai SQLite PHPUnit dan respons Google fake. Empat skenario TTS mencakup desktop/HP, reload tanpa membuat draf kotor, pemutaran, timeout client melewati 8 detik, penolakan kuota, dan unggahan manual saat TTS nonaktif. Build produksi, lint, typecheck aplikasi/E2E dan Pint lulus. Ini bukan bukti suara Chirp nyata atau kapasitas 100 siswa.
- Bukti visual: [Studio laptop](assets/viewport/tts-studio-laptop-20261101.png), [Studio HP](assets/viewport/tts-studio-phone-20261101.png). Rekaman pada bukti browser adalah MP3 fixture.
- Rilis: frontend `c702a5e` (termasuk matching `e6bd44c`) dan API `aef3bf3` sudah didorong ke `main`. Workflow API #48 sukses; Vercel sukses dan entry bundle produksi cocok dengan build lokal (`index-CnmvnUVo.js`), editor Chirp tersedia. Health API mengembalikan 200 dan endpoint TTS tanpa login mengembalikan 401. Seluruh suite API lokal lulus: **585 tes / 10.172 assertion**.
- Konfirmasi hosting dari terminal pengguna: migrasi karakter peserta dan audio selesai, cache dibersihkan, folder privat dapat ditulis. Setelah pembatasan IP disesuaikan dengan IP keluar hosting, `php artisan utiplay:tts-check --google` berhasil terhubung dan menemukan keenam suara Chirp 3 HD. Pemeriksaan ini hanya membaca daftar suara, tanpa membuat audio. Output terakhir masih menyatakan pembuatan audio belum aktif; langkah tersisa adalah `UTIPLAY_TTS_ENABLED=true`, `php artisan config:cache`, lalu uji satu rekaman melalui Studio dan pemutaran ulang. Sintesis Google nyata belum diuji. Kunci hanya berada di environment hosting.

Pembaruan ketepatan/waktu aktif, podium hingga milidetik, dan persiapan Sprint pada 29 Oktober 2026 dicatat di [checkpoint terbaru](ACCURACY-TIME-SPRINT-CHECKPOINT.md). Kontrak lama di dokumen ini tetap menjadi acuan versi sebelumnya.

Tanggal pembaruan: 22 Oktober 2026 (WITA).

Status: implementasi lokal tersedia pada UtiPlay dan UtiPlay-API. Delapan tipe dapat dimainkan dalam satu putaran yang waktu dan skornya diperiksa server. Streak/charge serta bantuan Cari Kata, Memory, Matching, dan 50:50 tersedia dalam latihan dan putaran berskor server. Ini belum merupakan rilis produksi atau acceptance siswa.

## Perbaikan audit — 22 Oktober 2026

Baseline frontend `6136246`, API `9f98cd8`; kedua repo pada `main` dan bersih sebelum perubahan. Perbaikan lokal ini tidak mengubah ruleset, skor, atau skema database.

- Seluruh kontrol editor Arcade dikunci ketika menyimpan/menerbitkan paket. Respons penyimpanan/publikasi setelah editor ditinggalkan diabaikan agar tidak membuka editor lama atau menimpa navigasi baru. Kegagalan simpan mempertahankan isi formulir.
- Pergantian dari contoh lain ke Arcade Campuran menyimpan `demo=mixed` pada URL; refresh tetap membuka latihan yang dipilih.
- Endpoint leaderboard memakai izin terpisah dari izin memulai permainan. Paket arsip dapat dibaca pembuat aktif serta pemain aktif yang pernah mempunyai run pada versi tersebut. Akun lain, tamu, versi/paket lain, dan akun nonaktif ditolak; visibility private tetap membatasi akses ke pemilik. Arsip tetap menolak putaran baru dan tidak muncul di katalog.
- Tes baru: `e2e/arcade-studio-save.spec.ts` untuk respons simpan tertunda, kegagalan, serta navigasi saat respons belum tiba; `e2e/arcade.spec.ts` untuk refresh semua contoh; API `ArcadeLeaderboardAccessTest.php` untuk hasil setelah arsip dan isolasi akses akun/versi/paket.
- `php vendor/phpunit/phpunit/phpunit tests/Feature/Api/Arcade` pada UtiPlay-API: **49 tes / 707 assertion lulus**, termasuk empat tes baru. `php vendor/bin/pint --dirty --format agent`: lulus.
- `npm test`: **25 file / 178 tes lulus**. `npm run lint`, `npm run typecheck`, `npm run test:e2e:typecheck`, `npm run build`, dan `git diff --check`: lulus. Warning chunk Phaser tetap ada.
- `npm run test:e2e -- e2e/arcade-catalog.spec.ts e2e/arcade-mixed.spec.ts e2e/arcade-results.spec.ts e2e/pick-a-side-online-recovery.spec.ts`: **37 tes Chrome lokal lulus**. Screenshot editor saat terkunci dan latihan campuran setelah refresh diperiksa terpisah pada suite regresi perbaikan.
- `npm run test:e2e -- e2e/arcade-studio-save.spec.ts e2e/pick-a-side.spec.ts e2e/arcade.spec.ts`: **27 tes Chrome lokal lulus**, termasuk sembilan skenario baru untuk penyimpanan, refresh, dan pembatalan kamera. Total kedua suite regresi: **64 skenario lulus**, tanpa skip.

Ini bukti lokal dengan fixture API browser dan SQLite PHPUnit, bukan login provider nyata atau koneksi browser ke API produksi. Perubahan masih di working tree; belum ada commit, push, deployment, atau migrasi produksi. Rincian pembatalan kamera Pick A Side ada pada `docs/pick-a-side/REPAIR-R3-CHECKPOINT.md`.

## Tahap 5 — aturan dan penyimpanan

- `arcade.practice.v3` dan `arcade.competitive.v2`: tiga **soal tuntas** berturut-turut memberi satu charge, maksimal tiga. Streak kembali nol setelah setiap kelompok tiga, termasuk ketika slot penuh. Salah/timeout pada hasil soal memutus streak tanpa menghapus charge. Kata/pasangan individual serta percobaan yang belum tepat tidak mengubah streak ant soal.
- Satu charge membuka petunjuk huruf awal Cari Kata, intip semua kartu Memory selama `1500 + 300 × jumlah_pasangan` ms, auto-link satu pasangan Matching, atau 50:50 Pilihan Ganda/Tebak Gambar. Tidak ada charge awal. Charge dan streak dibawa ke soal berikutnya, lalu direset pada run baru.
- Petunjuk kata tidak memberi skor/waktu; kata tetap harus ditemukan. Petunjuk berulang untuk kata aktif tidak memakai charge. Memory memblokir flip ketika intip dan memerlukan semua kartu tertutup sebelum intip; timer kompetitif tetap berjalan. Jeda latihan membekukan durasi intip.
- 50:50 hanya sekali per soal, menyisakan jawaban benar dan satu pengecoh, mempertahankan posisi opsi, serta menolak jawaban yang sudah dieliminasi. Soal dua opsi dan tipe tanpa bantuan tidak menghabiskan charge. Clue gambar dengan pengurangan 50 poin tetap terpisah.
- Auto-link memakai bonus normal +3 detik hanya untuk pasangan baru. State server, command UUID, dan penggunaan per soal/putaran mencegah retry menggandakan penggunaan atau bonus. Ringkasan menampilkan jumlah bantuan; bonus tanpa bantuan 500 poin belum diaktifkan.
- Versi terbit lama dan run aktif lama mempertahankan aturan v1. Terbitkan ulang paket untuk membuat versi v2 dengan leaderboard tersendiri, meskipun isi tidak berubah. Tidak memerlukan migrasi database tambahan.
- HUD menampilkan streak, charge, jenis bantuan, serta alasan tombol belum aktif. Kartu intip kembali tersembunyi pada jam tampilan meski refresh API terlambat. Cari Kata online juga menampilkan daftar target dengan status ditemukan.
- Dua aset legacy ditambahkan: `public/assets/audio/arcade/power-up.mp3` dan `streak-fire.mp3`. Keduanya mengikuti kontrol mute/visibility yang sama.

## Hasil tahap terbaru

- Halaman Arcade membuka lobby: katalog tantangan terbit, pencarian nama dan filter mata pelajaran di server, pagination, detail tantangan, leaderboard sebelum bermain, dan latihan tanpa akun.
- Delapan MP3 asli dipakai kembali dari backup legacy atas persetujuan pengguna: bgm-lobby, bgm-play, correct, wrong, click, start, beep, dan win. Musik menunggu interaksi pertama, mengikuti mute bersama, berganti sesuai layar, berhenti di tab tersembunyi, dan dibersihkan saat keluar. Chrome memeriksa playback MP3, pergantian track, dan mute; kualitas suara perangkat fisik belum diperiksa.
- Studio mempertahankan draf browser lama. Simpan ke akun menyalin paket ke backend; draf akun dapat diedit, dipratinjau, diterbitkan, dibagikan, dan diarsipkan. Formulir tetap tersedia ketika simpan gagal. Penyimpanan memakai revisi untuk menolak penimpaan perubahan dari tab/perangkat lain.
- Pilihan akses: pribadi pemilik, melalui tautan, atau lobby publik. Gate Studio tetap wajib di API; member bisa bermain tetapi tidak menulis paket. Paket tidak tersedia tidak beralih ke contoh.
- Versi terbit menyimpan snapshot isi dan aturan. Perubahan isi atau ruleset yang diterbitkan membuat versi baru; publikasi isi dan ruleset yang sama tidak menggandakan versi. Draf yang diedit tidak mengubah soal aktif atau leaderboard versi lama.
- Server memeriksa koordinat Cari Kata, flip Memory, pilihan, matching, susunan, isian, dan kategori. Kunci pilihan, kartu tertutup, urutan benar, serta tujuan kategori tidak dikirim sebagai kunci ke browser selama soal berlangsung.
- Rumus skor/bonus/partial tetap sama pada aturan latihan v3, termasuk bonus unit terakhir sebelum skor. Waktu server terus berjalan saat tab disembunyikan atau jaringan putus; latihan masih dapat dijeda.
- Run tercatat pada URL dan tersimpan di server; refresh/login akun pemilik memulihkannya. Run belum tuntas kedaluwarsa setelah 24 jam dan tidak diperingkatkan.
- Command UUID dan sequence, row lock, fingerprint retry, serta transaksi melindungi pengiriman ulang. Respons terputus dapat dikirim ulang dengan command yang sama. Server menolak angka skor/waktu dari client dan mencegah satu kartu dihitung sebagai pasangan melalui variasi tipe angka.
- Rekor memakai MAX skor tiap akun pada satu versi; percobaan lebih rendah tidak menurunkan rekor. Skor sama mendapat peringkat sama. Top 50 dan posisi/selisih rekor pribadi tersedia tanpa email/NISN/ID internal. XP belum diberikan.
- CSP gambar Vercel dan Apache diselaraskan untuk URL gambar HTTPS yang didukung editor. Kebijakan script, koneksi API, kamera, dan audio tetap dibatasi seperti sebelumnya.

## Penyimpanan dan berkas

Frontend: modul lobby, online run, audio, leaderboard di src/games/arcade; typed client src/services/arcade-api.ts memakai CSRF dan timeout client yang ada. ArcadeCloudList dan editor Studio menyediakan penyimpanan/publikasi akun.

Backend: ArcadePack/ArcadeVersion/ArcadeRun/ArcadeCommand, policy/request/resource/controllers dan layanan ArcadeContent/ArcadeEngine/ArcadePublishing/ArcadeRunService. Rute berada pada /api/v1/utiplay/arcade. Migrasi 2026_10_18_160915_create_arcade_tables.php menambah empat tabel Arcade; sudah dijalankan pada SQLite lokal setelah menyalin backup database lokal ke storage/app. Tidak ada migrasi produksi.

Gambar unggahan tetap menjadi data gambar tervalidasi pada JSON paket; batas 750 KB per gambar, total 5 MB per paket. Daftar paket akun tidak memuat data soal/gambar, dan katalog memakai ringkasan versi terbit. Akses organisasi dan pemindahan media ke storage terpisah belum tersedia.

## Bukti verifikasi terbaru

- Unit frontend terbaru: 23 file / 161 test lulus, termasuk 14 tes baru streak/power-up.
- API tahap 5: 22 test Arcade / 483 assertion lulus (10 test baru). Cakupan baru mencakup streak/cap/reset, charge tersimpan, semua bantuan, timeout, retry, kartu tersembunyi setelah intip, penolakan opsi yang dieliminasi, serta kompatibilitas v1 dan pemisahan publikasi/leaderboard v2. Hasil suite penuh sebelum tahap 5 adalah 198 test / 1.733 assertion; suite API lain tidak dinyatakan diperiksa ulang pada tahap ini.
- Chrome lokal terbaru: 50 skenario lulus. Termasuk empat skenario dengan API HTTP nyata pada port 8011 dan SQLite/akun uji terpisah: guru menyimpan/menerbitkan serta dua pemain mencatat peringkat; respons command terputus dan retry; satu putaran kompetitif lengkap delapan tipe; sembilan soal mengisi charge lalu bantuan Memory/Cari Kata/Matching/50:50 sampai rekap dengan empat penggunaan dan refresh setelah intip. Skenario latihan baru juga memeriksa empat bantuan, huruf petunjuk, dua pilihan tersisa, pilihan Matching setelah auto-link, dan HUD tanpa overflow pada 320 px. Regresi mencakup fixture UI, playback aset audio nyata, viewport 320/390 px, dan Cari Kata/editor.
- Fixture API browser berada di UtiPlay-API/tests/Fixtures/arcade-browser.php. Hanya berjalan dengan APP_ENV=testing dan SQLite khusus di storage/framework/testing/arcade-browser-*.sqlite; tidak menulis akun produksi. HTTP QA memakai PHP server langsung dan sesi file agar cookie/CSRF bertahan; otorisasi memakai bearer akun uji. Ini belum membuktikan login provider live.
- Browser bawaan aplikasi tidak dapat tersambung. Screenshot dan interaksi berasal dari runner Chrome proyek. Screenshot lobby desktop, nama leaderboard panjang pada 320 px, dan hasil putaran API nyata diperiksa.
- Lint, typecheck aplikasi/E2E, build produksi, Pint, dan diff-check lulus. Build masih menampilkan warning ukuran chunk Phaser yang sudah ada.

## Pekerjaan berikutnya

Impor bank soal/media Firebase memerlukan snapshot terpisah; dua SQL lama bukan sumber bank soal. Akses organisasi, storage media terpisah, pilot siswa, HP fisik, MySQL/production, deployment dan smoke produksi tetap terbuka. Uji keseimbangan bonus tanpa bantuan, penyempurnaan berdasarkan pilot, dan AI Lab belum dikerjakan. Legacy Firebase live tidak diubah.

---

## Snapshot latihan campuran — 18 Oktober 2026

Bagian berikut adalah catatan historis sebelum backend tahap 2 tersedia.

Tanggal: 18 Oktober 2026 (WITA).

Status: runtime dan editor delapan tipe sudah diimplementasikan pada frontend. Backend kompetitif, publikasi siswa, leaderboard, impor konten Firebase, dan deployment belum dilakukan.

## Prioritas produk

Pemilik produk meminta agar Arcade dapat membuat berbagai jenis permainan seperti versi lama. Editor/runtime campuran diprioritaskan sebelum tahap backend/leaderboard. Rencana produk sudah diperbarui; fase publikasi dan validasi server tetap terbuka.

Satu paket menerima 1–20 soal. Jenis yang sama dapat diulang, diselingi jenis lain, digandakan, dan diurutkan. Skor akhir menggabungkan hasil seluruh soal. Paket contoh utama sekarang berisi delapan permainan; contoh Jelajah Kata tiga papan tetap tersedia dan draf tahap pertama tetap kompatibel.

## Tipe dan aturan latihan

| Tipe | Isi editor dan mekanik | Waktu/skor |
|---|---|---|
| Cari Kata | Daftar kata serta ukuran/difficulty papan; seleksi seret, ketuk, keyboard. | +10 detik per kata unik; nilai parsial saat timeout. |
| Memory / Flip Card | 2–8 pasangan teks, kartu diacak dan dibalik dua-dua; pasangan salah ditutup kembali. | +5 detik per pasangan unik; klik ketiga diblokir selama dua kartu salah terlihat; nilai parsial saat timeout. |
| Pilihan Ganda | Pertanyaan, 2–6 pilihan berbeda, kunci jawaban; tampilan pilihan diacak. | Satu jawaban; benar mendapat skor waktu, salah mengakhiri soal dengan 0 dan memperlihatkan kunci. |
| Tebak Gambar | Gambar blur, pertanyaan, pilihan dan kunci, deskripsi gambar; URL HTTPS atau unggahan PNG/JPG/WebP. | Clue sekali per soal mengurangi blur dan 50 poin hasil akhir, minimal 0; kunci/gambar jelas ditampilkan setelah soal. |
| Menjodohkan | 2–8 pasangan; sisi kiri dipilih lalu sisi kanan; pasangan benar dikunci. | +3 detik per pasangan baru; pasangan salah dapat diperbaiki; nilai parsial saat timeout. |
| Susun Kata / Kalimat | Kalimat benar 2–24 token; bank diacak, token dipindahkan ke susunan. | Selesai saat susunan benar; dapat dikoreksi; token yang sama boleh muncul lebih dari sekali dengan indeks tersendiri. Timeout belum tuntas memberi 0. |
| Melengkapi Kalimat | Tandai jawaban dengan `*bintang*`, tambah pengecoh; pilih slot lalu kata atau seret kata. | Semua slot harus benar untuk tuntas. Isi sementara bertahan selama pause. Timeout belum tuntas memberi 0. |
| Pengelompokan / Sort Tabel | 2–4 kategori, total maksimal 24 item; pindahkan ke kolom melalui drag atau ketuk item lalu kategori. | Item salah tetap di bank, item benar terkunci; nilai parsial berdasarkan item benar. Tidak ada bonus waktu per item. |

Skor tuntas tetap `100 + floor(sisa_ms / 1000) × 10`, termasuk bonus unit terakhir sebelum perhitungan. Partial score empat tipe progres memakai `floor(100 × benar / total)`. Deadline diperiksa sebelum input diproses. Double click, pilihan ulang pasangan/kata, hint berulang, dan input setelah timeout tidak menggandakan poin.

Aturan latihan versi `arcade.practice.v2`. Clue dibatasi hasil soal minimal 0; ini adalah keputusan latihan baru, berbeda dari pengurangan skor global pada legacy. Streak/power-up penuh tetap tahap berikutnya.

## Implementasi dan batas penyimpanan

- `src/games/arcade/content.ts`: union soal, label/instruksi, validasi tiap tipe, dua paket contoh.
- `src/games/arcade/engine.ts`: seeded board/deck/order, interaksi tiap tipe, bonus, timeout/partial, pause, transisi dan hasil.
- `src/games/arcade/ArcadeChallenge.tsx`: tampilan kartu, kuis gambar/pilihan, pasangan, susunan, isian, dan tabel. Generator/interaksi huruf memakai modul Cari Kata yang sudah ada.
- `src/studio/arcade-draft.ts` dan `ArcadeQuestionFields.tsx`: konversi draf tiap tipe dan formulir yang sesuai. ID pasangan/kategori yang tidak berubah dipertahankan saat simpan ulang.
- `src/studio/ArcadeStudio.tsx`: tambah/ubah jenis, paket contoh campuran, urutan, duplikasi, simpan, dan preview.
- Draf tetap pada storage browser per akun. Unggahan maksimal 750 KB per gambar; quota browser dapat membatasi jumlah paket bergambar. Jika simpan gagal, formulir tetap tersedia untuk preview.
- Akun tanpa capability Studio tidak mendapat editor atau draf milik pembuat. Draf tidak tersedia tidak beralih ke contoh secara diam-diam.
- Progress/run/hasil masih dalam memori. Replay membuat run baru. Ledger ini belum membuktikan skor server atau kompetisi yang adil.
- Native drag mempunyai alternatif tombol/ketuk dan keyboard. Pada layar 320 px, Memory memakai dua kolom; tabel kategori membungkus tanpa scroll horizontal.

## Verifikasi

- Unit terbaru: 22 file / 147 test lulus. Sebelas test campuran mencakup delapan tipe dalam satu run, round trip editor, Memory mismatch/bonus/partial, pilihan salah/terlambat, hint, matching, token duplikat, pause isian, sort salah/partial, dan validasi konten.
- Browser Chrome lokal: 41 skenario lulus, mencakup satu putaran delapan tipe melalui kontrol yang terlihat, penyimpanan/reload semua tipe serta unggahan, koreksi/drag/ketuk/keyboard, Memory/tabel mobile 320 px, serta regresi Cari Kata dan editornya. Screenshot Memory/tabel pada desktop dan ponsel serta setup campuran diperiksa.
- Pada pemeriksaan awal ditemukan lebar intrinsik kartu Memory yang keluar viewport 320 px. Lebar kartu dan grid mobile diperbaiki, kemudian skenario diulang.
- Browser bawaan aplikasi belum dapat tersambung; bukti interaksi/screenshot berasal dari runner Chrome lokal dengan API fixture. Ini bukan bukti ponsel fisik atau akun/backend live.
- Lint, typecheck aplikasi/E2E, production build, dan pemeriksaan whitespace lulus. Warning chunk Phaser yang sudah ada tetap muncul; build berhasil.

## Pekerjaan terbuka

Backend paket/versi, publikasi dan akses siswa, run dengan waktu serta skor server, leaderboard, XP idempoten, impor bank soal/media Firebase, pengujian akun nyata, perangkat fisik, pilot siswa, source push, deployment, dan smoke production tetap terbuka. Legacy Firebase live tidak dimodifikasi.


## 28 Oktober 2026 — akses riwayat dan pembahasan lebih terlihat (lokal)

- Umpan balik pengguna: tombol Riwayat belajar terlewat dan tampilan terasa tidak satu nuansa dengan Arcade; pengguna mengira hasil/pembahasan hilang setelah membuka paket lagi.
- Kartu Riwayat belajar kini menonjol di atas katalog, halaman paket dan hasil, dengan petunjuk membuka ulang skor/jawaban/pembahasan. Layar stage pendek memakai tombol ungu berlabel di header; kartu besar disembunyikan agar hasil tetap satu viewport. Tombol pembahasan hasil memakai warna cyan.
- Halaman riwayat memakai hero dengan artwork controller UtiPlay yang sudah ada, ringkasan berwarna, ikon mode/status, kartu putaran, CTA pembahasan ungu dan keterangan poin/kunci. Filter, pagination, akun, status dan pembukaan run tersimpan mengikuti kontrak sebelumnya; tidak ada perubahan API/seed/skor.
- QA: 38 skenario browser unik terkait katalog/riwayat/hasil lulus (37 pada suite dan satu pengulangan terarah). Termasuk buka ulang Sprint setelah reload, soal salah/kunci/pembahasan, putaran belum selesai tanpa membocorkan kunci, filter/login/error dan hasil pada 320×568, 390×844, 1440×900, 1920×880, 1536×704 serta 568×320. Fixture browser memakai API mock, bukan acceptance akun produksi/HP fisik.
- Tes pemulihan posisi katalog kini mengukur posisi saat aktivasi klik: browser dapat menggulir/fokus sebelum klik. Assertion posisi/fokus tetap dipertahankan; runtime pemulihan gulir tidak diubah.
- Tes lama beranda `Arcade leads the landing grid...` gagal pada selector kartu pertama/tautan `Mainkan Arcade`; dikecualikan dari pengulangan terarah dan tidak dianggap lulus. Perubahan beranda di luar cakupan ini.
- Typecheck aplikasi/E2E, lint dan build lulus. Peringatan chunk Phaser besar tetap ada. Source perubahan ini lokal, belum commit/push/deploy; perubahan Tournament F2 yang sedang lokal tetap terpisah dan belum dirilis.

Pembaruan rilis 28 Oktober 2026: pengguna mengizinkan **“push semua repo kak”**. Perbaikan riwayat dipush ke frontend `origin/main` pada `f2344bde9aeda4b2dac698ad83be3fc309c2f4b8`; SHA lokal/remote cocok. Tournament frontend `ad4b964`, API `2806990` dan UtiClass `f3ff9bb` ikut dipush. Deployment/CI terbaru belum diverifikasi dan migrasi produksi belum dijalankan pada langkah ini.
