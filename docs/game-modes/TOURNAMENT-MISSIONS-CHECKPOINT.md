# Checkpoint — Bank Soal, Tournament, Misi, dan Akses

Terakhir diperbarui: 30 Oktober 2026 (WITA).

## Arahan sesi berikutnya — kapasitas dan presentasi live, 30 Oktober 2026

- Pengguna melaporkan sesi Kahoot yang dipakainya terbatas 40 peserta sehingga 54 siswa dibagi menjadi dua sesi. Target lanjutan UtiPlay adalah **minimal 100 peserta dalam satu permainan**. Ini kebutuhan produk dan target pembuktian, belum kapasitas produksi yang terverifikasi.
- Referensi alur: tampilkan isi pertanyaan terlebih dahulu, hitung mundur 3–2–1, lalu buka pilihan dan fase menjawab. Finalkan waktu baca/persiapan, awal deadline server, kebijakan peserta terlambat/reconnect, dan kapan kunci boleh ditampilkan sebelum implementasi.
- Pilihan presentasi yang diminta: LCD menampilkan soal lengkap dan HP hanya tombol jawaban; untuk siswa yang kesulitan melihat LCD, host dapat beralih ke soal lengkap di HP **saat permainan sedang berlangsung**. Periksa dahulu baseline `projector/devices`; permintaan perubahan saat live harus diperlakukan sebagai kebutuhan tambahan sampai jalur kontrol host, broadcast, dan sinkronisasi peserta diperiksa.
- Lima screenshot Kahoot lanjutan memperjelas referensi: sesudah simpan tersedia tindakan coba demo/host/bagikan; demo memperlihatkan LCD dan HP berdampingan, mulai dari lobby/PIN, persiapan, pertanyaan tanpa opsi, lalu opsi LCD lengkap dan tombol simbol/warna di HP. Pertimbangkan simulator dua layar agar guru dapat menguji alur peserta sebelum acara. Ini referensi UX untuk sesi berikutnya, bukan permintaan memindahkan fitur host ke Arcade mandiri atau menambahkan mode lecture sekarang.
- Pengguna menyebut pekerjaan ini untuk **sesi berikutnya**. Giliran ini menuntaskan [editor visual Arcade](../arcade/VISUAL-EDITOR-CHECKPOINT.md), tanpa menaikkan konfigurasi peserta atau mengubah aturan live. Gate hosting/54–60 perangkat yang terdahulu tetap terbuka; target 100 memerlukan audit source/env aktual, pengujian bertahap, burst jawaban, reconnect, dan penerimaan hosting/perangkat sebelum dinyatakan didukung.

## Halaman gabung PIN bersama — 30 Oktober 2026

- Koreksi berdasarkan tangkapan layar produksi pengguna setelah rilis awal: form sekarang **di tengah pada desktop maupun HP**, lebar maksimal 380 px; judul satu baris maksimal 34 px, input 56 px, padding dan petunjuk lebih ringkas. Badge dekorasi mengambang dihapus. Konten benar-benar diperkecil agar kartu tidak perlu menggulir pada kondisi masuk normal; overflow tetap tersedia untuk formulir/pesan luar biasa agar kontrol tidak terpotong.
- Verifikasi koreksi: **39 skenario Chrome/API mock lulus**, lint, typecheck aplikasi/E2E dan build lulus. Pengukuran memeriksa tengah kartu, tinggi halaman, scroll kartu dan posisi tombol pada kondisi belum/sudah login, PIN kosong/L/T di 10 ukuran: tujuh ukuran awal ditambah 1536×703, 1280×585 dan 960×439 untuk ruang desktop yang menyempit saat konten browser diperbesar. [Desktop tengah](evidence/2026-10-30/join-page-centered-desktop.png), [HP tengah](evidence/2026-10-30/join-page-centered-mobile.png). Tidak mengulang suite unit karena koreksi hanya layout dan copy petunjuk; hasil 230 unit di bawah berasal dari implementasi awal.
- Permintaan pengguna: satu halaman gabung untuk Tournament, Battle private dan Live Arena, dengan nuansa fun seperti beranda dan tinggi **100dvh tanpa scroll halaman**. `/join` menggantikan popup beranda; huruf B/L/T menentukan mode. Memakai kembali latar dunia arcade desktop/HP, maskot dan identitas UtiPlay yang sudah ada.
- Tautan/QR host dan petunjuk di panggung mengarah ke `/join?pin=…`. Tautan lama `/?view=join&pin=…`, `/?game=…&view=join&pin=…` dan halaman masuk Tournament tetap dikenali. Halaman host, room aktif, Battle publik/pencarian otomatis dan controller Duel Rasi mempertahankan jalurnya.
- Tournament memeriksa capability dan PIN lalu membuka langkah identitas pada halaman yang sama, tanpa input PIN kedua. Guest memakai nama/kelas, roster memakai kode pribadi, akun Google memakai nama/kelas dan akun UtiClass memakai metadata sekolah. Konfirmasi takeover, penolakan data sekolah belum lengkap, status akun dan pemulihan kegagalan pemeriksaan akun tetap ditangani.
- Login chooser mempertahankan `/join?pin=…`. Tautan provider dikonversi ke alias root `/?…&view=join` yang sudah diterima whitelist API; callback membuka kembali `/join` dengan PIN yang sama. Tidak mengubah backend, migrasi, konfigurasi OAuth atau whitelist di hosting.
- Layout memakai visual viewport untuk ruang keyboard; dekorasi disederhanakan pada layar pendek. Tidak ada scroll halaman pada tujuh ukuran yang diuji: 320×568, 390×844, 768×1024, 1366×768, 1920×1080, 844×390 dan 390×320. Form panjang/pesan error tetap mempunyai overflow di dalam kartu agar kontrol bisa dicapai pada ruang ekstrem. [Desktop](evidence/2026-10-30/join-page-desktop.png), [HP](evidence/2026-10-30/join-page-mobile.png), [HP kecil](evidence/2026-10-30/join-page-small.png), [simulasi keyboard](evidence/2026-10-30/join-page-keyboard.png).
- Verifikasi: **230 unit frontend**, lint, typecheck aplikasi/E2E dan build lulus. **26 skenario Chrome dengan API mock lulus**, mencakup ukuran layar, join B/L, guest/roster/account Tournament, data UtiClass, takeover, PIN salah, layanan akun gagal, tautan lama serta link kedua provider/callback untuk B/L/T. Build masih memberi peringatan lama ukuran chunk Phaser. Tidak menjalankan suite API karena source backend tidak diubah.
- Rilis frontend awal **`7f774e8`**, dilanjutkan koreksi posisi/ukuran **`edcc766`**, dipush ke **`origin/main`**. Produksi `/join` kemudian merespons HTTP 200 dan menunjuk `index-0-z5r1Dh.js` serta `JoinPage-Diik9LSb.css`; aturan utama CSS terkonfirmasi memusatkan form (`justify-content:center`) dengan lebar konten 380 px. Ini pemeriksaan aset hosting, belum QA visual browser produksi. Login OAuth provider nyata dan keyboard HP fisik belum diuji untuk perubahan ini. Ini tidak menutup gate kapasitas 54/60 HP, F4 jadwal atau F5 Misi.

## Siklus bank lintas permainan v1.7 — 30 Oktober 2026

- Permintaan pengguna: 100/150 soal dapat dimainkan 30 soal acak per permainan, melanjutkan soal lain sampai habis, lalu memulai siklus baru. Bank produksi **Bank SOAL COC** terkonfirmasi berisi 150 soal versi 1; kontennya tidak diubah atau dipakai untuk QA.
- UI baru mengaktifkan pilihan siklus secara bawaan setelah capability `bank_cycles=true`; client/acara lama tetap independen. Bawaan satu babak per permainan. Jumlah soal per babak tampil di pengaturan utama; status versi/siklus/sisa dan tautan main lagi dari bank yang sama tersedia.
- Pool tersimpan per versi terbit dalam `question_bank_cycles`. Draf tidak meresetnya; versi terbit baru mempunyai siklus sendiri. Bank 100 → 30/30/30/10; bank 150 → 5×30. Tidak mengulang soal untuk memenuhi sisa babak terakhir. Siklus berikutnya dibuat setelah pool habis dan permainan aktif sebelumnya selesai.
- Membuka lobby tidak mengurangi pool. Saat babak dimulai seluruh soal babak dialokasikan; mengakhiri permainan lebih awal tidak mengembalikannya. Siklus memakai cadangan 0; mode independen tetap mendukung cadangan seri. Belum ada reset manual sebelum habis. Riwayat dan hasil lama dipertahankan.
- Lock/transaksi dan unique `(question_bank_cycle_id, question_id)` mencegah dua lobby mengambil soal sama. Lobby lama tidak mengambil soal dari siklus baru. Pool/ID masa depan tidak dikirim ke peserta. Migrasi tambahan `2026_10_29_214746_create_question_bank_cycles_table.php`; capability memeriksa tabel dan kedua kolom relasi.
- Validasi lokal: **521 tes API / 9616 assertions**, Pint, **223 unit frontend**, lint, typecheck aplikasi/E2E dan build lulus. **13 skenario browser** lulus, termasuk tiga permainan 2/2/1 dari bank 5, reload hasil dan pembukaan siklus 2. API juga menguji 100 soal 30/30/30/10 sampai seluruh soal dimainkan, lobby berimpitan, idempotensi, versi, otorisasi dan mode lama.
- Rilis: API **`47ce608`** dipush; [workflow #40](https://github.com/hashiramauti2/api-utiplay/actions/runs/40963075523) **Success**, termasuk deployment FTP dan health. Frontend **`66bf651`**, dilanjutkan **`63ee08d`** untuk mempertahankan jumlah soal pada tautan main lagi, dipush dan tampilan produksi terverifikasi. Perubahan terakhir lulus lint/build/typecheck E2E dan pengulangan skenario siklus yang sama.
- Sebelum migrasi, backup SQL **2.910.263 byte** dan arsip lima file kode lama disimpan privat di `storage/app/private/backups/` pada API hosting. Tidak mengunduh/menaruh backup atau credential di Git. Migrasi khusus siklus berhasil **79,11 ms** lewat terminal cPanel pengguna; capability produksi kemudian `bank_cycles=true`. Migrasi sebelumnya (akun/panggung/Arcade) juga berstatus Ran.
- **Smoke siklus produksi lulus melalui dua profil Chrome pengguna:** bank QA pribadi tiga soal dibuat/diterbitkan lewat UI; dua permainan memainkan **2 + 1 soal yang berbeda**, menghasilkan **200 + 100 poin**, seluruhnya benar dan tanpa jawaban kosong. Reload peserta mempertahankan satu slot; reload laporan mempertahankan rincian dan sisa bank. Tautan main lagi mempertahankan jumlah 2. Permainan berikutnya otomatis membuka **siklus 2 dengan 3/3 soal**; lobby QA ditutup tanpa mulai dan pool tetap 3. [Hasil pertama](evidence/2026-10-30/cycle-production-first-result.png), [bank habis](evidence/2026-10-30/cycle-production-exhausted.png), [siap reset](evidence/2026-10-30/cycle-production-ready-reset.png), [siklus kedua](evidence/2026-10-30/cycle-production-second-lobby.png).
- Transport hosting teramati: WebSocket ke host proyek Supabase, handshake **HTTP 101** dan delapan broadcast `changed` pada tangkapan siklus kedua, tanpa event terpotong. Dua sampel POST jawaban produksi **229 ms** (smoke awal) dan **429 ms** (soal terakhir siklus). Ini **bukan p95, benchmark beban, 54 HP, atau dua room aktif bersamaan**. [Metrik tanpa token](evidence/2026-10-30/cycle-production-metrics.json), [smoke awal](evidence/2026-10-30/hosting-baseline-result.png), [browser lokal](evidence/2026-10-30/cycle-local-browser.png).
- Handoff browser: **Bank SOAL COC versi 1, 150 soal** ditampilkan dengan **30 soal/babak**, siklus aktif, bawaan satu babak/permainan; belum membuat room dari bank COC. Status **0/150 terundi, 150 tersisa**, sehingga QA tidak memakai jatah bank tersebut. [Pengaturan produksi](evidence/2026-10-30/cycle-production-coc-150.png). Untuk lanjut sesudah hasil, gunakan tautan main lagi agar bank dan jumlah soal tetap terpilih.
- Gate kapasitas 54/60 HP, dua room, F4 jadwal dan F5 Misi tetap terbuka. Browser pada komputer yang sama bukan gladi perangkat fisik.

## Ringkasan milestone sebelumnya

Ringkasan v1.6 sebelum penambahan siklus di atas. **Pengguna memakai Kahoot untuk lomba 29 Oktober 2026. UtiPlay dilanjutkan bertahap tanpa mengejar acara tersebut.** Lima penyempurnaan editor v1.6 tersedia dan diuji: pemulihan draf, tautan validasi, layout ringkas, pratinjau bersama renderer live, dan pengaturan massal. Bank 500 soal diuji lewat API lokal nyata; pilot 10 konteks browser ke Supabase nyata mempertahankan semua jawaban. Realtime Supabase aktif pada API hosting dengan smoke produksi satu peserta/satu soal; kapasitas cPanel/54–60 perangkat belum dibuktikan. Lihat milestone editor dan Supabase di bawah. [Runbook source awal](TOURNAMENT-URGENT-RUNBOOK.md).

PRD utama: [PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS](../../PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md).

## Editor Tournament v1.6 — 29 Oktober 2026

- Penyempurnaan viewport atas permintaan berikutnya: desktop/tablet di atas 700 px membatasi seluruh bingkai ke `100dvh`. Header/sumber tetap, daftar soal, kanvas+tinjau dan properti mempunyai area gulir masing-masing. Bagian tinjau/publish dipindah ke panel tengah agar tidak memperpanjang halaman; tombol header tetap mengarah ke sana. Soal panjang/gambar masih bisa digulir tanpa mengecilkan isi secara paksa. HP mempertahankan gulir halaman dan penanganan keyboard sebelumnya.
- Verifikasi viewport: **20 skenario browser editor lulus** (16 regresi + empat batas viewport), lint, typecheck aplikasi/E2E dan build lulus. Pada 1366×768, 1920×880, 1280×600 dan 720×800, main tidak menggulir, panel tidak keluar viewport, tombol Simpan tetap terlihat dan tinjau/publish terjangkau. [Laptop](evidence/2026-10-29/viewport-1366-768.png), [desktop](evidence/2026-10-29/viewport-1920-880.png), [layar pendek](evidence/2026-10-29/viewport-1280-600.png), [tablet](evidence/2026-10-29/viewport-720-800.png).
- Otorisasi pengguna: **“kerjakan semuanya”** setelah lima usulan penyempurnaan editor dan pilot bertahap. Ini bukan pengaktifan Misi/jadwal atau deklarasi siap 54 HP.
- Pemulihan otomatis setelah 600 ms dan saat halaman ditutup/disembunyikan: salinan lokal mencakup isian belum lengkap, akun/bank terpisah, batas 500 soal/3 juta karakter dan retensi 14 hari. Pemulihan meminta pilihan; revisi server berbeda diberi peringatan/konfirmasi. Perubahan dari tab lain menghentikan penulisan otomatis sampai pengguna memilih. Keberhasilan simpan akun membersihkan salinan yang sudah diakui; storage penuh tetap mengizinkan simpan akun. Ini **bukan autosave akun** atau sinkronisasi antarperangkat.
- Validasi terstruktur mempertahankan kontrak API/Excel; klik pesan memilih soal dan fokus ke kolom tepat, termasuk properti pada HP. Kesalahan ditampilkan bertahap 20 tanpa memotong data. Pratinjau ditutup ketika pengguna memilih masalah yang akan diperbaiki.
- Layout ilustrasi kosong diperkecil; pengaturan bank/impor/massal dilipat. Navigasi 320/390/768/1440 px dan viewport pendek tetap diuji. [Desktop](evidence/2026-10-29/editor-desktop.png), [HP](evidence/2026-10-29/editor-mobile.png).
- `TournamentQuestion` diekstrak tanpa mengubah aturan runtime; editor dan panggung memakai renderer yang sama. Pratinjau proyektor, HP lengkap dan HP tombol LCD membekukan timer dan tidak mengirim jawaban atau membuat sesi. [Proyektor](evidence/2026-10-29/editor-preview-projector.png), [HP](evidence/2026-10-29/editor-preview-phone.png).
- Pengaturan massal waktu/topik/kesulitan mendukung pilihan individual, semua, dan hasil pencarian. Kolom kosong mempertahankan nilai lama; isi, ID dan kunci tidak berubah. Pembatalan terakhir mengembalikan array sebelum tindakan dengan konfirmasi, termasuk setelah simpan; perubahan balik tetap perlu disimpan dan versi terbit tidak ditimpa. [Bukti massal](evidence/2026-10-29/editor-bulk-settings.png), [pemulihan](evidence/2026-10-29/editor-recovery.png).
- Validasi kumulatif: **223 unit frontend**, lint, typecheck aplikasi/E2E dan build lulus. **28 skenario browser unik lulus**: 16 editor, satu authoring 500 dengan API nyata, tiga transport Supabase termasuk pilot 10 browser, empat panggung dan empat Tournament terdahulu. Empat lebar layar memakai simulasi; bukan keyboard/IME HP fisik. Suite PHP tidak dijalankan ulang karena source backend tidak berubah.
- Bank 500: baca dari API/SQLite, edit soal ke-500, salinan lokal, simpan, publish dan baca ulang semua ID/kunci/konten lulus. Operasi otomatis pada komputer pengembangan: muat awal **14.861 ms** (termasuk startup modul Vite), fill soal **303 ms**, simpan **2.191 ms**. Ini satu pengamatan, bukan p95 atau benchmark produksi. [Metrik](evidence/2026-10-29/editor-500-metrics.json), [layar](evidence/2026-10-29/editor-500-projector.png).
- Pilot 10: sepuluh konteks Chrome terpisah, API PHP satu worker/SQLite lokal, Supabase nyata, satu soal. Semua jawaban/skor dan satu slot setelah reload benar; seluruh join privat dan peserta menerima broadcast. Selama lobby diam 6,5 detik, tiap peserta melakukan **0 snapshot**. Burst jawaban **960–4431 ms** (p95 sampel 4431 ms) masih belum memenuhi sasaran ≤1000 ms pada lingkungan ini; jangan menyatakan kapasitas cPanel lolos. [Metrik](evidence/2026-10-29/ten-browser-metrics.json), [hasil](evidence/2026-10-29/ten-browser-results.png).
- Masih terbuka: HP fisik/keyboard, penerimaan login provider nyata, kapasitas/pemakaian Free pada hosting kandidat, 54/60 perangkat dan dua room aktif, serta roadmap F3 penuh/F4/F5. Tidak ada perubahan paket Supabase atau credential pada milestone editor ini.
- Rilis: frontend **`58e3dbb`** dipush ke `origin/main`. Domain produksi memuat bundle baru dengan pemulihan/massal; bank produksi 150 soal dibuka lewat akun yang sudah login dan tiga pilihan pratinjau tampil. Verifikasi ini tidak mengubah atau menyimpan isi bank. [Bukti produksi](evidence/2026-10-29/editor-production-preview.png). Tidak memerlukan migrasi API atau perubahan `.env` tambahan.

## Milestone awal migrasi Supabase Realtime

- Instruksi 28 Oktober: commit/push pekerjaan yang tertinggal, kemudian mulai migrasi live game. Baseline panggung v1.5 sudah dipush ke `main`: frontend `31b01bc`, API `888057d`. UtiClass dan SIAPIN sudah bersih/sinkron. Ini memperbarui catatan "belum dipush" pada milestone panggung historis di bawah.
- Proyek **utiplay-live**, ref `jwrbqohvydzsolqtrxnw`, organisasi UtiVerse `thuiaviebhofjazczuzy`, region `ap-southeast-1`. Paket **Free** dikonfirmasi lewat connector. Tidak mengaktifkan paket atau add-on berbayar. Realtime diaktifkan dan **Allow public access = off**; batas paket tetap 200 koneksi dan 100 event/detik, bukan hasil pengukuran kapasitas game.
- Implementasi awal mencakup **Tournament, Live Quiz, Battle private/public**. Middleware API menerbitkan invalidation sequence melalui REST Supabase setelah respons. Laravel tetap sumber otoritas login, bank, sesi guest/account, jawaban, deadline, skor dan laporan. Tidak memindahkan seluruh backend/database ke Supabase.
- Token room berumur lima menit, scope channel/peran ditetapkan server setelah otorisasi dan pemeriksaan nonce peserta. Host/proyektor membaca channel umum + channel progres guru; peserta hanya channel umum. RLS hanya memberi SELECT broadcast, tanpa izin client mengirim. Payload broadcast hanya sequence; setiap refresh tetap melewati serializer/otorisasi API.
- Channel umum dipakai untuk pergantian fase. Progres jawaban kelas dikirim hanya ke guru dan dibatasi; join/readiness lobby digabung dengan pengiriman pembaruan terakhir. Battle dua pemain menerima tindakan langsung. Snapshot peserta saat realtime sehat menjadi heartbeat 15 detik, host/proyektor 3 detik; refresh tambahan pada notifikasi, tenggat, kembali online/visible. Polling sebelumnya menjadi fallback bila konfigurasi/token/socket tidak tersedia. Timer/skor tetap mengikuti jam server.
- Konfigurasi **API saja**: `UTIPLAY_REALTIME_ENABLED`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET`, opsional `SUPABASE_JWT_KEY_ID`. Flag bawaan `false`; gunakan cache persisten (database/file). Signing sekarang HS256 yang masih diterima proyek; perubahan/revokasi signing key harus dikoordinasikan dengan API. Secret dan signing key tidak pernah masuk `VITE_*` atau Git.
- SQL sumber: `C:\laragon\www\UtiPlay-API\database\utiplay-realtime.sql`. Migrasi Supabase `utiplay_private_realtime_channels` dan `restrict_internal_rls_trigger_execution` sudah diterapkan. Fungsi event trigger automatic RLS tidak dapat dieksekusi anon/authenticated lewat RPC. Security advisors Supabase terakhir kosong.
- Konfigurasi uji privat disimpan **ignored** di `C:\laragon\www\UtiPlay-API\storage\framework\testing\supabase-live.local.json`. Launcher: `tests/Fixtures/start-tournament-browser.ps1 -OpcodeCache -Realtime`; tambah `-LiveRooms` untuk fixture port 8012. Default launcher tanpa `-Realtime` tetap nonaktif. Jangan menyalin file credential ke dokumentasi/chat/commit.
- Bukti: **507 tes API/9470 assertions**, sembilan tes realtime/39 assertions, **219 unit frontend**, lint, typecheck aplikasi/E2E dan build lulus. Lima skenario browser unik lulus dengan API SQLite lokal dan Supabase sungguhan: channel sendiri diterima/channel lain ditolak dan pengiriman client ditolak; Tournament sampai hasil; Live Quiz tiga tipe/pause/reload/rekap; Battle tiga tipe/rematch; fallback saat snapshot terputus. Pada uji lobby diam 6,5 detik, peserta melakukan maksimal satu GET snapshot. Uji pertama Battle sempat berhenti pada pemuatan ulang halaman; pengulangan terpisah dengan batas tes yang sama lulus, tanpa melonggarkan timeout. Bukti reveal: `evidence/2026-10-28/supabase-live-reveal.png`.
- Aktivasi hosting 28 Oktober malam: pengguna menyimpan konfigurasi `.env` lewat SSH karena lisensi panel kedaluwarsa, menjalankan `optimize:clear`, lalu melaporkan `LiveRealtimeService::configured() = true`. Endpoint produksi room uji mengembalikan `enabled=true` dan dua topic host. Kunci tidak dicatat dalam bukti.
- Perbaikan produksi `92bc16e`: CSP Vercel dan Apache sebelumnya memblokir WebSocket Supabase. `connect-src` sekarang mengizinkan HTTPS/WSS **hanya** host proyek `jwrbqohvydzsolqtrxnw.supabase.co`. Empat tes konfigurasi keamanan dan build lulus; header produksi terverifikasi. Tab lama perlu memuat ulang dokumen tanpa cache sebelum aturan baru berlaku. [Kontrak browser `connect-src`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src).
- **Pilot produksi lulus**, room `01M61J29GSQAQM43EDQCJQCCMH` bertajuk Uji koneksi Supabase, satu peserta dan satu soal: jawaban tersimpan, laporan 1 benar/0 salah/0 kosong dan pengesahan hasil final berhasil. CDP mengamati satu handshake WebSocket HTTP 101, dua topic diterima dengan kedua join `private=true`, lalu dua broadcast `changed` dari API hosting saat pengesahan. [Bukti layar](evidence/2026-10-28/supabase-production-final.png), [metrik tanpa token](evidence/2026-10-28/supabase-production-transport.json).
- Batas bukti: pilot ini belum menguji 54/60 perangkat, dua room bersamaan, atau penerimaan produksi Live Quiz/Battle. Berikutnya pilot beberapa perangkat, pengukuran beban API/pemakaian Free, lalu perluasan mode. Konfigurasi rahasia sempat terlihat pada screenshot pengguna; rotasi kredensial tersebut belum dilakukan dan harus dikoordinasikan agar environment API/integrasi terkait tetap cocok.
- **Belum dimigrasikan:** Arcade Race, Battle Royale, Boss Raid, Word Pull, Pick a Side dan lobby pencarian Battle publik. Endpoint kredensial mempertahankan transport lama untuk tiga mode kelas yang belum dimigrasikan. Misi dan akses terjadwal tetap bagian roadmap penuh.

## Posisi pekerjaan sekarang

- Prioritas transport sekarang adalah milestone Supabase di atas. Catatan gate lama tetap bukti historis; tidak melarang pengembangan bertahap. Push source bukan aktivasi konfigurasi realtime di hosting.

- Prioritas terbaru: **editor v1.6 teruji → pilot hosting/perangkat → perluasan runtime**. Pratinjau proyektor, pemulihan draf dan authoring 500 desktop kini diuji pada milestone di atas. F1 penuh belum ditutup: penerimaan HP fisik serta integrasi bank lintas mode masih terbuka. Tidak ada instruksi mempercepat aktivasi untuk lomba 29 Oktober.
- **Source awal tersedia dan teruji:** Bank Soal, impor Excel/gambar, guest/roster, timer/undian/skor dan laporan. Saat audit sebelum perubahan editor, controller hanya menerima `guest/roster`; peserta belum ditautkan ke akun; kelas/NISN belum dikirim dalam login UtiClass; kunci ditahan sampai akhir. Penambahan editor tidak menyelesaikan bagian runtime tersebut.
- Audit endpoint produksi 28 Oktober 2026: health HTTP 200, provider `google=true/uticlass=true`, capabilities `enabled=true`, kapasitas konfigurasi 60, bank limit 500. Ini memperbarui catatan flag mati pada rilis awal di bawah; tidak membuktikan seluruh migrasi/backup, alur akun, UX, atau kapasitas 54 HP sudah diterima. Tidak ada migrasi/aktivasi dilakukan oleh audit ini.
- Tes Tournament saat audit susulan: **12 lulus / 128 assertions**. Seed kisi-kisi Arcade 150 soal dalam enam paket dipush di API `9ec11f2ccaa8c117f941ca0531b85d3526c11a08`; suite API saat push **485 lulus / 9336 assertions**. Paket Arcade bukan implementasi account join/reveal Tournament. Pengguna menyatakan seed sudah dijalankan di cPanel; penerimaan isi produksi tidak diuji ulang dalam audit.
- Push source kedua repo diizinkan pengguna pada 28 Oktober 2026. Implementasi frontend `0839517bf3c8f4bd4620af6286c73e6168196851` dan API `191ab89ae0ab48483422013f11475400b61e3c0f` sudah cocok dengan remote. Catatan ini diperbarui lewat commit dokumentasi sesudah rilis source. Workflow API pada `main` otomatis deploy FTP tetapi tidak bermigrasi. Periksa status CI/deploy terpisah dari source parity; jangan mengaktifkan Tournament atau menyatakan siap lomba hanya karena push berhasil.
- Rencana penuh tetap meliputi peserta tanpa akun, Tournament acak tanpa pengulangan, akses terkunci/terjadwal, dan Misi Arcade. Selesai Tournament bukan selesai seluruh roadmap.

## Kebutuhan pengguna yang sudah jelas

1. Ibu waka kesiswaan menyiapkan **150 soal** untuk lomba Sumpah Pemuda.
2. Ada **18 kelas**, masing-masing mengirim **3 perwakilan siswa**: total **54 peserta**.
3. **54 siswa menjawab sendiri**, dengan peringkat individual. Kelas asal dicatat untuk roster/rekap. Formatnya bukan 18 tim.
4. Seluruh ide harus tercatat agar dapat dilanjutkan saat pindah chat, termasuk Misi sesudah Tournament.
5. Bahan soal sudah ada dalam Word/PDF. Pengguna memilih konversi melalui AI di luar aplikasi mengikuti template resmi, lalu mengimpor Excel ke UtiPlay; guru perlu tombol unduh template dari aplikasi untuk penggunaan berikutnya.
6. Pada klarifikasi 28 Oktober, siswa memakai **internet masing-masing**. Jam mulai belum pasti karena rundown dapat molor: panitia memulai secara manual; gladi harus mencakup seluler lambat/putus.
7. Keputusan terbaru v1.5: **PIN → nama dan kelas tanpa akun menjadi bawaan**. Guru dapat mengaktifkan Wajib login di editor bank, berlaku pada versi terbit untuk acara baru. UtiClass otomatis nama/kelas; Google manual tanpa NISN/linking. Roster/kode tetap pilihan lanjutan.
8. Lobby guru/proyektor menampilkan nama/kelas seluruh peserta dan hitungan seperti **54/54**. Panitia memeriksa wakil kelas serta dapat mengeluarkan peserta keliru.
9. Guru memegang kendali dari satu panggung: Mulai → jawab → otomatis tutup/reveal setelah semua menjawab atau tenggat → statistik A–D/kunci/pembahasan → guru tekan Next. Mode LCD memakai HP tombol A–D; tanpa LCD menampilkan isi lengkap di HP. Waktu soal manual baru 20 detik, dapat diatur 10–300 detik per soal; bukan batas keras 20 detik. Hasil dan riwayat bank dapat dibuka kembali; musik/animasi juara ditunda.
10. Nuansa UtiPlay wajib pada panggung proyektor dan editor. Referensi desktop: daftar soal kiri, kanvas tengah, properti kanan. Referensi HP: Simpan di atas, kanvas soal, rel mini soal di bawah; nyaman ketika keyboard terbuka.
11. Pengguna memilih Kahoot untuk acara 29 Oktober. Tidak ada target rilis UtiPlay yang dijanjikan untuk acara itu; Misi dan jadwal tetap bagian roadmap penuh.

## Target dan kemampuan sekarang

| Hal | Source lokal sekarang | Bukti / batas |
|---|---|---|
| Soal | Resource baru maksimal 500; paket Arcade lama tetap 50 | API 150/500 dan penolakan 501 teruji. 150 `.xlsx` melalui browser lulus. Pengukuran authoring 500 di perangkat nyata masih terbuka. |
| Konten acara | Template/tombol unduh, `.xlsx`/CSV, preview dan validasi tersedia | PDF aktual 150 soal sudah diberikan dan digunakan pada seed Arcade; Bank Soal tetap terpisah. Word/PDF/OCR native masih backlog. |
| Gambar PG | Ilustrasi jelas, unggah manual/batch dengan pemetaan nama file, private media | PNG/JPG/WebP 750 KB, 4096 px/sisi, 25 MB/bank, 100 MB staged/akun. Tidak mengubah Tebak Gambar lama. |
| Babak | Pool acak disimpan, ledger unik, undian dan kontrol server | 150 → 7×20+10 tanpa pengulangan lulus tes API. Cadangan seri terpisah dan mengurangi pool utama. |
| Peserta live | Jalur Tournament target konfigurasi 60; produksi `enabled=true` saat audit susulan | Uji lama 54/60 sesi HTTP tanpa kehilangan jawaban; gate latency lokal belum lolos dan 54 HP belum dibuktikan. Batas room lama tetap default 30. |
| Guest | Join tanpa akun, roster-code, sesi+nonce, kesiapan, rejoin/recovery | Browser kode peserta dan sesi biasa lulus. Pemulihan lintas perangkat khusus roster; peringkat/rekap mempertahankan siswa yang menunggu pemulihan. |
| Akun siswa | Baseline F2 lokal: akun + PIN, metadata sekolah, satu slot/akun dan konfirmasi pindah perangkat | Google nama/kelas manual tanpa NISN/linking. UtiClass otomatis dari profil login terakhir. Migrasi/API/frontend dan provider UtiClass belum dirilis bersama; acceptance login nyata tetap terbuka. |
| Editor visual | v1.6: pemulihan, validasi bertaut, layout ringkas, preview live dan pengaturan massal | Impor 150/gambar/publish dan authoring 500 dengan API nyata lokal lulus. Keyboard/IME HP fisik dan kapasitas hosting masih terbuka. |
| Hasil | Skor +100/0, seri terpisah, koreksi global, final/amend, CSV | Jawaban asli dan log tindakan tersimpan. Arsip otomatis per revisi/UI audit lengkap belum dibuat. |
| Reveal/proyektor/hasil visual | Panggung satu halaman, LCD/HP, reveal otomatis, bar A–D dan laporan dasar v1.5 teruji lokal | Laptop 1366×768 menampilkan 24 avatar/nama/kelas dan Lainnya untuk seluruh 54 peserta sintetis. Peringkat statis dan rincian pribadi tersedia; musik/animasi ditunda. Acceptance hosting/54 HP tetap terbuka. |
| Misi dan jadwal | Belum dibuat | F4, F5A, F5B tetap wajib pada roadmap penuh. |

Angka konfigurasi bukan hasil acceptance hosting. Flag produksi aktif saat audit susulan; kontrak v1.5 baru terimplementasi sebagian secara lokal dan bank belum terhubung ke seluruh mode Arcade lama.

## Pelacak fase

| Fase | Status | Bukti / next action |
|---|---|---|
| Dokumentasi awal | PRD dan checkpoint disusun | Dokumen utama, indeks README/PRD terkait, penunjuk AGENTS kedua repo. |
| F0 kontrak | Baseline teknis dibuat; operasional/retensi belum lengkap | Schema/constraint, serialization, version/idempotency, sesi, kuota, timer server dan fixture tersedia. Tata tertib, retensi/pembersihan, hosting dan konten asli perlu finalisasi. |
| F1 Bank Soal 500/editor | Penyempurnaan v1.6 dan authoring 500 teruji; F1 penuh tetap terbuka | Pemulihan, navigasi validasi, preview bersama renderer live dan pengaturan massal tersedia. Terbuka: keyboard HP fisik, benchmark hosting dan integrasi bank lintas mode. |
| F2 akun/guest/roster/akses manual | Baseline tersedia; migrasi API produksi terkonfirmasi | UtiClass otomatis, Google manual; satu slot/akun, refresh, takeover dan penolakan sesi lama teruji lokal. Terbuka: penerimaan login nyata kedua provider, rilis provider UtiClass yang cocok, HP dan kelas aktual. |
| F3 Live Tournament | Panggung/reveal/hasil dan siklus lintas permainan tersedia; smoke produksi terbatas lulus | Milestone v1.7 di atas. Latihan, arsip revisi, UI audit, incident flow dan penerimaan skala hosting/perangkat tetap terbuka. |
| F4 akses terjadwal | Belum dimulai | UTC/WITA, syarat gabungan, konten terkunci, batas masuk/selesai. Tetap wajib setelah milestone Tournament. |
| F5A Misi kuis | Belum dimulai | Threshold, progres akun/versi, attempts/retry, rekap; 16/20 membuka tahap 80%. |
| F5B Misi tipe Arcade lain | Belum dimulai | Rasio unit per soal, media, partials, bantuan dimatikan; matriks tipe lengkap. |
| F6 acceptance/rilis | Rilis/migrasi/backup dan smoke terbatas lulus; kapasitas belum lolos | Bukti v1.7 di atas. Masih terbuka: hosting kandidat 30 menit aktif, 54/60 peserta, dua room dan gladi 54 HP seluler. |

## Kontrak baseline dan pekerjaan tersisa

- [x] Baca aturan/source kedua repo, pisahkan Bank dan Tournament dari kontrak mode lama.
- [x] Buat schema/constraint, endpoint role-safe, versi bank private, idempotency dan serializer tanpa kunci masa depan.
- [x] Terapkan credential roster/guest, timer/skor server, undian ledger dan laporan individual.
- [x] Buat fixture sintetis, tes batas bank, 54 individu dan uji protokol 54/60 sesi; tetap bedakan dengan perangkat/hosting.
- [x] Terapkan jalur Excel/PG ilustrasi dari PRD 1.2; template Petunjuk sudah mengikuti UI aktual.
- [ ] EDITOR-01/02/03: editor visual desktop/HP, pratinjau, keyboard/touch, regresi impor/gambar/save/publish.
- [ ] JOIN-05/06/07: akun UtiClass otomatis, Google nama/kelas manual, satu PIN, identitas/slot/sesi stabil.
- [ ] LIVE-03 dan DISPLAY-01/02: reveal per soal, bar A-D, next oleh host, lobby/proyektor 54 peserta.
- [ ] REPORT-02/03: bar benar/salah/kosong, persentase sah termasuk void/tie, tinjauan pribadi dan seluruh peserta.
- [ ] Lengkapi retensi, latihan khusus, arsip per revisi, UI audit dan incident flow; tetapkan ruang lingkup rilis minimum secara eksplisit.
- [ ] Uji latency pada worker/database hosting kandidat; jangan melonggarkan sasaran supaya benchmark lokal terlihat lulus.
- [ ] Gladi di lokasi dengan 54 HP dan koneksi seluler; siapkan rundown, kunci/soal asli, roster serta cadangan.
- [x] Izin pengguna dan push source frontend/API dalam kondisi default nonaktif.
- [ ] Tutup acceptance rilis penuh: backup/deploy/migrasi dan smoke terbatas kini terverifikasi, tetapi gate hosting/gladi 54/60 masih terbuka.

## Keputusan operasional yang masih dibutuhkan

- Jam/tempat dan durasi lomba belum pasti. Internet masing-masing siswa sudah dikonfirmasi; mulai manual diprioritaskan.
- PDF aktual 150 PG sudah tersedia. Jumlah babak, waktu/soal, jumlah cadangan dan juara UtiPlay tetap pengaturan acara; konversi mengikuti template dan ditinjau guru.
- Jalur bawaan terbaru guest + PIN/nama/kelas; wajib akun mengikuti bank dan roster opsional. Baseline takeover akun memerlukan konfirmasi, merotasi nonce dan mempertahankan skor. Data sekolah tidak lengkap menolak join akun sekolah serta memberi petunjuk perbarui/login ulang atau Google; validasi alur login nyata tetap terbuka.
- Verifikasi environment/hosting yang akan dipakai. Default 30 bukan bukti jumlah maksimal atau kapasitas terukur.
- Tata tertib final, pemakaian proyektor, jendela sanggah, serta pembagian cadangan untuk gangguan/seri. Rekomendasi nilai belum merupakan persetujuan panitia.

## Bukti milestone implementasi — 28 Oktober 2026

### Panggung live sederhana v1.5 — catatan implementasi sebelum baseline push

- Pengguna meminta satu panggung host: PIN kecil di atas, avatar/nama/kelas, Mulai/Next selalu terjangkau; administrasi melalui panel. Laptop 1366×768 menampilkan 24 kartu dan +30 lainnya membuka seluruh 54. Layar 1920×1080 dapat memuat 54 kartu. Satu laptop cukup; tayangan baca saja terpisah tetap opsional.
- Sesi baru memakai `presentation.display_mode=projector/devices`. Projector: HP hanya menerima tombol A–D; devices: isi soal/pilihan lengkap. Server menutup dan membuka reveal agregat/kunci/pembahasan setelah tenggat atau semua peserta sah pada soal tersebut menjawab. Next tetap host, termasuk peralihan babak. Skor +100/0 dan ledger tanpa pengulangan dipertahankan.
- Koreksi pengguna: **20 detik hanya bawaan soal manual baru, bukan batas maksimal**. Editor 10–300 detik (hingga 5 menit); runtime mengikuti durasi tiap soal tanpa pemotongan. Soal 120 detik diuji dengan jam server dan 180 detik disimpan/diterbitkan lewat editor HP.
- Wajib login disimpan pada draf dan versi terbit bank, ditegakkan server saat membuat acara; perubahan draf tidak mengubah policy sesi. Guest menjadi bawaan; kuota kelas default 60, bisa diatur menjadi 3 melalui pengaturan lanjutan. Kapasitas 54 menolak peserta baru ke-55; rejoin peserta lama tidak mengambil slot. Kapasitas bukan verifikasi identitas siswa.
- Riwayat & laporan tersedia pada kartu bank dengan pagination, waktu WITA, versi, jumlah peserta dan status hasil. Guru bisa membuka kembali sesi, melihat bar benar/salah/kosong serta rincian jawaban tiap peserta dan CSV. Peserta hanya mendapat rincian miliknya. Musik/animasi juara ditunda pengguna; peringkat atas saat ini statis.
- Migrasi baru `2026_10_28_105718_add_live_presentation_settings_to_question_banks_and_tournaments.php` menambah policy bank dan JSON presentation acara. Capability `presentation=true` mensyaratkan schema baru; frontend menolak membuat panggung baru sebelum tersedia. Rilis perlu API + migrasi sebelum frontend. Acara lama dengan presentation null mempertahankan alurnya. Belum ada push/deploy atau migrasi produksi pada milestone ini.
- Verifikasi: **498 tes API / 9431 assertions**, Pint, **214 unit frontend**, lint, typecheck aplikasi/E2E dan build lulus; peringatan chunk Phaser lama tetap ada. **20 skenario browser unik** lulus lintas suite: delapan editor, empat akun, empat Tournament lama/roster, empat panggung baru. Empat panggung memakai API/SQLite testing nyata untuk host+dua HP sampai hasil/reload dan akses laporan dari kartu bank, tanpa LCD, editor HP 180 detik/wajib akun; lobby 54 memakai data sintetis.
- Bukti: [lobby laptop](evidence/2026-10-28/live-stage-lobby-laptop.png), [soal/host satu layar](evidence/2026-10-28/live-stage-question-laptop.png), [reveal/Next](evidence/2026-10-28/live-stage-reveal-laptop.png), [HP A–D](evidence/2026-10-28/live-stage-phone-controller.png). Belum membuktikan 54 HP seluler, beban MySQL/hosting, provider login nyata atau proyektor fisik. F3 penuh/F6 tetap terbuka; F4/F5 belum dibuat.


### F2 baseline akun + PIN dan lobby — lokal

- Permintaan: push perubahan editor terlebih dahulu, kemudian lanjut fase berikutnya. Push editor selesai pada `4e05585`; pekerjaan F2 sesudah commit tersebut masih lokal di frontend, API dan UtiClass.
- Acara baru memakai `account` secara default setelah capability `account_join` tersedia. Google mengisi nama/kelas tanpa NISN; identitas siswa UtiClass memakai nama/kelas yang disahkan provider, mengabaikan metadata manual. Guest/roster lama dipertahankan.
- UtiClass menambahkan klaim minimal `student` untuk siswa aktif dari `synced_students.class_id` terkini; tidak mengirim NISN. API memvalidasi dan menyimpan klaim di identitas, kemudian mengirimkannya pada sesi pribadi. Data mengikuti login terakhir: perubahan kelas memerlukan login ulang. Akun sekolah lama yang belum menerima klaim ditolak join sampai login ulang/data dilengkapi; Google tetap tersedia.
- Migrasi API baru `2026_10_28_045408_add_account_identity_to_tournament_participants.php`: FK nullable dan unique event/user. Jangan menyamakan nama/kelas dengan identitas akun; dua akun dengan nama sama tetap terpisah. Kuota kelas, kapasitas dan penutupan pendaftaran tetap berlaku.
- Refresh browser mempertahankan satu slot. Perangkat kedua harus mengonfirmasi takeover, merotasi nonce dan mencatat rejoin; skor/jawaban dipertahankan dan browser lama kehilangan akses. Akun dicabut tidak bisa masuk kembali. Host tidak dapat menjadi peserta acaranya sendiri.
- Lobby host/proyektor memuat nama/kelas, jumlah masuk/siap dan indikasi koneksi. Payload proyektor tidak menyertakan email, user ID, hash sesi/kode atau kunci. Grid desktop disiapkan untuk 54 nama; nama panjang tetap boleh membungkus dan layar kecil memakai scroll.
- QA frontend: lint, typecheck aplikasi/E2E, 214 unit test dan build lulus (peringatan lama chunk Phaser tetap ada). 16 skenario Playwright unik lulus: delapan editor, empat akun/proyektor dengan API mock, empat Tournament dengan API/SQLite terisolasi. Satu tes guest sempat timeout pada permintaan PIN saat suite berjalan bersamaan; pengulangan terarah lulus sampai hasil final, tanpa menaikkan timeout atau mengubah kontrak runtime. Penyebab timeout belum diprofilkan.
- [Bukti proyektor 54 peserta](evidence/2026-10-28/account-lobby-54-projector.png): semua kartu sintetis masuk pada 1920×1080. Empat tes akun mencakup Google manual, UtiClass otomatis, profil tidak lengkap, login mempertahankan PIN dan konfirmasi takeover. API terarah 65 tes/532 assertions serta provider UtiClass 11 tes/66 assertions lulus. Suite penuh API setelah pembaruan kontrak respons sesi: 492 tes/9370 assertions lulus; Pint lulus. Ini bukan bukti login provider nyata, 54 HP bersamaan atau kapasitas hosting. JOIN-05/06/07 dan DISPLAY-01/02 penuh tetap terbuka sampai acceptance nyata.
- Rilis berikut: provider UtiClass, API dan migrasi, lalu frontend; pastikan `account_join=true`, login ulang siswa dan smoke pada lingkungan kandidat. Capability menjaga frontend tidak membuat acara akun sebelum kolom tersedia. Tidak ada migrasi/deploy/aktivasi produksi pada milestone ini.
- Berikutnya F3: fase reveal yang terpisah setelah lock, bar pilihan A-D/kunci/pembahasan, host next, podium dan hasil benar/salah/kosong. F4, F5A/F5B serta gate F6 tetap terbuka.

### Editor visual dasar v1.4 — lokal

- Source: `src/studio/QuestionBankWorkspace.tsx`, integrasi `QuestionBankStudio.tsx`/`StudioPage.tsx`, gaya `question-bank.css`, normalisasi bersama pada `question-bank-import.ts`.
- Desktop memakai daftar soal, kanvas dan properti; HP memakai rel bawah, jump soal, tombol Simpan sticky dan properti yang dapat dibuka. Pilihan A-D berwarna, kunci melalui centang/dropdown, pratinjau tanpa membuat run, duplikasi dengan ID baru, urut dan hapus dengan konfirmasi. Data 500 memakai daftar awal 50 dan satu form aktif.
- **12 Playwright lulus:** delapan tes editor dengan API mock (edit/save/publish, kegagalan simpan, preview, duplikasi/urut/hapus, PG dua pilihan, batas 500, lebar 320/390/768/1440 dan viewport pendek), ditambah empat tes Tournament lama menggunakan API/SQLite testing terpisah, termasuk impor 150 `.xlsx`, gambar batch/manual yang termuat, save/publish, runtime host+dua siswa, proyektor dan roster.
- **214 unit test**, lint, typecheck aplikasi/E2E dan build produksi lulus. Build tetap memberi peringatan chunk Phaser besar yang sudah ada. Tidak ada perubahan schema/API produksi atau fitur login peserta/reveal pada milestone editor.
- Pemeriksaan visual: [desktop](evidence/2026-10-28/bank-editor-v1-4-desktop.png), [HP 390 px](evidence/2026-10-28/bank-editor-v1-4-mobile.png). Fokus kolom diuji terhadap header/rel bawah pada viewport 460 px tinggi; ini simulasi ruang layar mengecil, **belum pengujian keyboard virtual/IME pada HP fisik**. Navigasi 500 memakai mock, bukan benchmark authoring 500 pada perangkat nyata.
- Editor/PRD dipush ke `main` pada `4e05585cdb6d95673a9bad6bf209da73a0c44fe9`; SHA lokal/remote cocok. Deployment commit ini belum diverifikasi. Checkbox F1 penuh dan EDITOR-01/02/03 tetap terbuka sampai bagian kontrak yang belum diuji/diimplementasikan diselesaikan. F2, F3, F4, F5A/F5B dan F6 tidak ditandai selesai.

### Bukti milestone awal v1.3

Bagian berikut adalah bukti milestone awal v1.3; status aktif serta kontrak v1.4 berada di atas. Bukti tes jalur guest/roster bukan bukti join akun atau UX proyektor/editor baru.

- Frontend: lint, typecheck aplikasi/E2E, 214 unit test, dan build produksi lulus. Build masih memberi peringatan chunk Phaser besar yang sudah ada.
- API: suite penuh terbaru **464 lulus / 6992 assertions**. Tes Tournament terarah **12 lulus / 128 assertions**. Formatter Pint lulus.
- Browser nyata dengan API/SQLite terisolasi: empat tes baru lulus (impor 150 `.xlsx`, gambar batch+manual yang benar-benar termuat, simpan/publish; dua siswa tanpa akun, pause/offline/refresh/final/CSV; proyektor aman; roster/kode lewat UI). Satu tes tambahan PIN `T` dari landing lulus tanpa pengalihan login. Layar 390×844 dan 844×390 tidak membuat halaman bermain melewati viewport. Pengujian gabungan sebelumnya 29 lulus, 29 dilewati karena fixture lama tidak diaktifkan; bagian yang dilewati **bukan** bukti regresi browser seluruh mode lama. Invariants mode lama tercakup suite API. Launcher fixture PowerShell sudah dijalankan dan empat tes diulang menggunakan metadata yang dibuat launcher.
- Media API: akses sebelum soal, gambar berbeda, sesi lain, dan setelah acara ditolak; gambar current hanya tersedia bagi sesi yang berhak. Nested route binding yang memicu 500 sudah diperbaiki. Perubahan kesiapan tidak lagi membatalkan kontrol guru (`control_sequence` terpisah).
- Rekap mempertahankan peserta yang telah menjawab tetapi belum rejoin setelah rotasi kode; roster yang tidak pernah hadir tidak dihitung sebagai pemain. CSV membedakan akses dicabut dan menetralisir formula spreadsheet pada nama/kelas.
- Uji protokol **lokal singkat** 54/60 sesi, satu IP, dua babak dan cache database persisten: tidak ada error HTTP/hilang jawaban/skor salah. Dengan OPCache, p95 jawaban 54 = **1826 ms**, 60 = **2801 ms**. Setelah mengurangi serialisasi daftar peserta saat menjawab, 54 = **1682 ms**; p95 transisi = **1285 ms**. **Gate p95 jawaban ≤1000 ms gagal.** Jangan menjalankan ulang tanpa perubahan/perluasan bukti yang beralasan.
- Raw metrics: [54 awal OPCache](evidence/2026-10-28/capacity-local-54-opcache.json), [60 OPCache](evidence/2026-10-28/capacity-local-60-opcache.json), [54 optimasi](evidence/2026-10-28/capacity-local-54-optimized.json). Windows PHP 8.4.21 single-worker + SQLite, cache database; bukan hosting MySQL atau 54 HP. Tanpa OPCache, p95 jawaban 54 mencapai 11686 ms. Tes berlangsung singkat; polling berkelanjutan dilakukan setelah dua babak, belum 30 menit aktif atau dua room. CPU/memori/query detail belum diprofilkan; mesin juga menjalankan alat pengembangan.
- `read-excel-file` dipin **9.2.0** dengan pemeriksaan ZIP/formula/media dan batas ukuran tambahan. Distribusi 9.3.x yang dicoba gagal pada workbook tanpa shared strings; 9.2.0 dan browser impor aktual lulus. Rujukan bug upstream: [issue 124](https://github.com/catamphetamine/read-excel-file/issues/124). `fflate` dipin 0.8.3. Audit npm masih melaporkan enam temuan pada tooling yang sudah ada; upgrade tooling lintas scope belum dilakukan.
- Template format 1.0 diperbarui dengan artifact tool; tiga sheet dan struktur/validasi diverifikasi ulang memakai pembaca XLSX independen. Salinan docs/public identik; Petunjuk dirender dan diperiksa. Belum diuji melalui Excel native.
- Bukti visual: [editor Bank Soal](evidence/2026-10-28/bank-desktop.png), [preview impor](evidence/2026-10-28/import-preview.png), [pertanyaan portrait](evidence/2026-10-28/question-portrait.png), [pertanyaan landscape](evidence/2026-10-28/question-landscape.png). Pemeriksaan 43 tautan lokal dokumen dan `git diff --check` lulus; empat tautan gambar tambahan mengarah ke salinan bukti yang tersimpan.
- Status implementasi saat pengujian: source lokal, dua migrasi pada fixture testing; flag default mati. Setelah pengguna mengizinkan push, source dikirim seperti catatan rilis di bawah. Migrasi produksi, aktivasi, dan gladi tetap belum dilakukan. Lanjutkan dari [runbook](TOURNAMENT-URGENT-RUNBOOK.md), lalu F4/F5 tetap terbuka.

## Rilis source — 28 Oktober 2026

### Push akun Tournament dan riwayat Arcade

- Otorisasi pengguna: **“push semua repo kak”**. Seluruh perubahan sesi ini dikirim ke `origin/main` pada tiga repository.
- UtiClass: `f3ff9bb3ad6f1bc991ca36831b1e7a7f1cf5fe44`, klaim nama/kelas siswa untuk login UtiPlay.
- API: `28069908711f22395846dadc4788aabaee6c2ff7`, peserta akun + PIN, takeover dan roster proyektor; termasuk migrasi `2026_10_28_045408_add_account_identity_to_tournament_participants.php`.
- Frontend: Tournament `ad4b964`, dilanjutkan riwayat Arcade `f2344bde9aeda4b2dac698ad83be3fc309c2f4b8`. Catatan rilis ini dikirim sebagai commit dokumentasi berikutnya.
- SHA implementasi lokal/remote ketiga repo cocok dan worktree bersih setelah push implementasi. CI/deploy terbaru belum diperiksa. Tidak ada perintah migrasi/seed atau perubahan environment produksi pada langkah push ini.
- Produksi perlu migrasi API melalui cPanel dan provider UtiClass terbaru; periksa `account_join=true`, login ulang dan smoke sesuai runbook. F2 acceptance nyata, F3 reveal/hasil, F4/F5 dan gate F6 tetap terbuka. Catatan “lokal” di milestone sebelumnya merekam status sebelum push ini.

### Rilis baseline awal

- Otorisasi: pengguna menjawab **“push kak”** atas usulan mengirim frontend/API dengan Tournament tetap nonaktif.
- API: `191ab89ae0ab48483422013f11475400b61e3c0f`, `feat(tournament): add private question banks and hosted competition runtime`; push `origin/main` dan kesamaan SHA lokal/remote terverifikasi, worktree API bersih.
- Frontend: `0839517bf3c8f4bd4620af6286c73e6168196851`, `feat(tournament): add Excel question bank studio and live arena`, mencakup source teruji, template resmi, PRD/checkpoint/runbook, dan bukti lokal. Push `origin/main`, SHA lokal/remote, dan worktree bersih sudah terverifikasi sebelum pembaruan dokumentasi ini.
- [Workflow API untuk commit ini](https://github.com/hashiramauti2/api-utiplay/actions/runs/40609652229) **completed / success**, termasuk tes, deploy FTP, dan health check. Pemeriksaan langsung `GET https://api-utiplay.utiverse.app/api/health` juga mengembalikan `status=ok`.
- [Deployment Vercel frontend implementasi](https://vercel.com/hashiramauti2s-projects/uti-play/9YcY5qAjg55vUzs6LNcoUoXRvQZi) **success**, environment Production, untuk commit `0839517`. URL deployment otomatis dilindungi login Vercel; smoke memakai domain produksi `https://play.utiverse.app` (HTTP 200, root aplikasi UtiPlay terdeteksi). File `/templates/template-impor-soal-utiplay-v1.xlsx` pada domain produksi HTTP 200 dan SHA-256 sama dengan template lokal.
- Pemeriksaan langsung `GET /api/v1/utiplay/tournaments/capabilities` di API produksi mengonfirmasi **`enabled=false`**, target kapasitas konfigurasi 60, bank limit 500. Angka itu tidak membuktikan kapasitas lomba atau migrasi sudah dijalankan.
- Default `UTIPLAY_TOURNAMENT_ENABLED=false`; tidak ada perubahan `.env` produksi atau eksekusi migrasi produksi pada langkah push. Source push dan workflow deploy tidak membuktikan kesiapan lomba 54 HP.

Bagian riwayat berikut mencatat kondisi pada revisi dokumen sebelumnya; status aktif berada di atas.

## Penyempurnaan PRD 1.2 — 28 Oktober 2026

- Kebutuhan editor diperjelas berdasarkan bahan Word/PDF yang telah tersedia dan pilihan pengguna untuk mengonversi lewat AI ke Excel.
- F1 memprioritaskan **Unduh Template Excel → Impor Excel → validasi/preview → commit draf**. Unduh tersedia dari Studio sebelum ada bank, editor soal, serta wizard. Importer Word/PDF/OCR di aplikasi tetap backlog.
- Kontrak format template 1.0 mempunyai 14 kolom, kunci A–D/BS, sheet Soal yang dipilih secara eksplisit, baris persiapan kosong, pengaturan metadata massal, revisi/idempotency, batas 500, dan aturan replace draf.
- PG baru menerima ilustrasi gambar opsional yang jelas; batch gambar dipetakan lewat nama file. Tebak Gambar lama dengan blur/clue tidak diganti diam-diam.
- File persiapan [template-impor-soal-utiplay-v1.xlsx](templates/template-impor-soal-utiplay-v1.xlsx) dibuat: 150 baris input kosong, contoh terpisah, petunjuk, pilihan kunci/kesulitan/tipe, validasi waktu dan penanda wajib kosong. Ini belum implementasi tombol unduh atau importer aplikasi.
- Acceptance IMPORT-01/02/03, IMAGE-01, TEMPLATE-01, dan SOURCE-01 ditambahkan; belum dijalankan sebagai tes fitur aplikasi.
- QA file template lulus: 3 sheet, 14 header, 150 baris soal kosong, 4 validasi, 2 conditional format, freeze pane C2, tidak ada formula aktif, dan salinan repository identik. Empat render mencakup semua sheet dan seluruh kolom contoh; tampilan diperiksa secara visual. File dibuka ulang dengan pembaca XLSX independen; belum diuji melalui Microsoft Excel native atau importer aplikasi.
- QA dokumentasi v1.2 lulus: 5 dokumen, 35 tautan lokal valid, whitespace/encoding, cakupan Excel/gambar dan keberlanjutan roadmap, serta `git diff --check`. Status runtime, kapasitas, database dan deployment tetap belum berubah; belum commit/push.

## Penyempurnaan PRD 1.1 — 28 Oktober 2026

Pengguna meminta penilaian dan tambahan penting untuk kebutuhan lomba. Tambahan dirangkai ke fase yang sudah ada, tanpa mengganti 54 peserta individual atau menghilangkan Misi:

- Peninjauan soal/kunci/kisi-kisi oleh guru dan konfirmasi per versi bank.
- Tata tertib/rundown dibekukan sebelum mulai; scoring berbasis ketepatan dan kebijakan seri diperjelas.
- Check-in serta kesiapan 18 kelas × 3 siswa, pemeriksaan perangkat, dan simulasi 3–5 soal contoh yang terpisah dari 150 soal resmi.
- Pemantauan panitia dan layar proyektor baca saja jika digunakan; kunci/credential/distribusi jawaban aktif tidak ditampilkan.
- Prosedur gangguan individu/luas, pengganti dari soal belum terpakai, dan bukti penerimaan server; tidak mengklaim dukungan menjawab offline.
- Sanggah, koreksi kunci/pembatalan menyeluruh, hasil sementara/final, dan amandemen berversi dengan audit.
- Acceptance REVIEW/READY/PRACTICE/DISPLAY/INCIDENT/FINAL ditambahkan; belum dijalankan sebagai tes fitur.

Keputusan teknis/operasional dibekukan F0; authoring di F1, kesiapan di F2, alur Tournament dan hasil di F3, serta gladi di F6. Semua tetap belum diimplementasikan.

Verifikasi revisi 1.1 lulus: 5 dokumen Markdown, 33 tautan lokal valid, kebersihan whitespace/encoding, kelengkapan bagian/acceptance baru, dan keberlanjutan skenario 54 siswa serta F5A/F5B. `git diff --check` frontend lulus. Perubahan revisi ini hanya pada PRD dan checkpoint, belum commit/push; tidak ada tes fitur, uji beban, atau deployment yang diklaim.

## Verifikasi dokumentasi awal

- Pemeriksaan dokumentasi lokal lulus: 5 dokumen frontend, 33 tautan Markdown lokal valid, tidak ada trailing whitespace atau karakter pengganti encoding. `git diff --check` kedua repo lulus; Git hanya memberi pemberitahuan normalisasi LF/CRLF pada dua dokumen lama.
- Angka kapasitas, empat kebutuhan, fase Misi, dan koreksi 18 kelas × 3 peserta individual telah dicocokkan pada PRD, tracker, dan penunjuk repository.
- Tidak ada tes runtime/beban, migrasi, atau verifikasi produksi dalam pekerjaan PRD ini.
- Status akhir dokumentasi awal: perubahan tersimpan lokal pada kedua repo, belum commit/push. Dokumen lokal belum merupakan salinan remote; belum ada perubahan runtime/API/config/migration.

## Format pembaruan milestone

Setiap kelanjutan menambahkan tanggal, permintaan pengguna, fase, perubahan file/kontrak, hasil tes, commit jika ada, kapasitas yang benar-benar diukur, status deployment/migration/pilot, keterbatasan, serta next action. Hindari menyalin angka tes lama sebagai bukti build baru.

Checklist penutupan penuh:

- [ ] Empat kebutuhan produk mempunyai implementasi dan acceptance.
- [ ] F4 dan F5A/F5B tidak hilang setelah rilis lomba pertama.
- [ ] Data/paket/hasil/tautan mode lama tetap aman.
- [ ] Status lokal, remote, migrasi, deployment, dan gladi dibedakan.
- [ ] Fase aktif dan langkah berikutnya cukup jelas bagi chat baru.

## Prompt untuk melanjutkan di chat baru

> Lanjutkan roadmap UtiPlay dari `PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md` dan `docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md`. Baca status aktual dan source kedua repo dahulu. Skenario Sumpah Pemuda: bank 150 soal, 18 kelas × 3 perwakilan = 54 siswa yang menjawab sendiri. Target bank baru 500, kebutuhan live 54 dan uji 60; belum berarti kapasitas itu aktif/terbukti. Kerjakan sesuai fase yang saya minta dan perbarui checkpoint. Roadmap penuh juga mencakup guest, penguncian/jadwal, dan Misi Arcade sesudah Tournament.
