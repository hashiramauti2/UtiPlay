# UtiPlay

Frontend/game hub mandiri untuk permainan interaktif. MVP pertama adalah **Duel Rasi: Word Pull**.

UtiPlay memiliki backend dan database sendiri. UtiClass tetap melayani akademik serta menjadi identity provider untuk guru/siswa. Studio dan kedua runtime production memakai API UtiPlay; legacy UtiClass masih dipertahankan untuk rollback sampai cutover diterima.

## Dokumen produk

- [AUDIT.md](AUDIT.md) — audit lintas game dan rencana pengembangan berprioritas (living plan; fokus Gelombang 1 Arcade: Memory anti-brute-force, kulit Papan Warna, kejelasan pemilihan mode, Live Tournament di beranda).
- [PRD UtiPlay Arcade Asesmen](PRD-UTIPLAY-ARCADE-ASESMEN.md) — mode keempat dengan roster UtiClass, set soal tetap, nilai 0–100, Papan Rekor lintas kelas, pembahasan, pemulihan, dan remedial. Berisi rancangan implementasi lintas repo dan skenario penerimaan.
- [PRD Papan Kuis Kejutan](PRD-UTIPLAY-PAPAN-KUIS-KEJUTAN.md) — draf permainan undi petak soal dengan mode Kelompok dan Duel, tingkat risiko, serta handoff untuk pilot proyektor.
- [PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md](PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md) — v1.4: Bank Soal 500 dengan editor visual desktop/HP, Live Tournament 54 individu, Google/UtiClass + PIN, lobby/proyektor, reveal dan hasil visual; guest/roster opsional, akses terjadwal, dan Misi Arcade tetap tercakup. Dasar Bank/Tournament sudah tersedia; kontrak UX baru belum seluruhnya dibuat. Fase/bukti ada di [checkpoint](docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md). Lomba 29 Oktober memakai Kahoot; UtiPlay dilanjutkan bertahap.
- `PRD-DUEL-RASI-WORD-PULL.md` — kontrak produk dan implementasi Duel Rasi.
- `PRD-PICK-A-SIDE-CAMERA-QUIZ.md` — kontrak lengkap game kamera **Pick A Side**, termasuk privasi, API, state machine, fase implementasi, pengujian, dan handoff.
- `PRD-UTIPLAY-ARCADE.md` — rancangan bertahap kuis campuran mandiri: soal berurutan, countdown, bonus waktu, nilai parsial, Memory, dan leaderboard.
- `PRD-GAME-VIEWPORT-UX.md` — kontrak dan checklist arena satu viewport untuk delapan tipe Arcade, fullscreen, HP/laptop, serta layar bermain game lain. Implementasi lokal, screenshot, hasil tes dan acceptance terbuka ada di `docs/arcade/VIEWPORT-CHECKPOINT.md`.
- `utiplay_standalone_editor_plan.md` — kontrak arsitektur platform mandiri, identitas, backend, migrasi Studio, dan cutover.
- `docs/platform/PHASE-0-CHECKPOINT.md` — inventory legacy dan keputusan deployment yang menutup Phase 0.

Audio listening Arcade juga mendukung **Buat suara dari teks (Chirp 3 HD)** melalui backend. Guru memilih suara, membuat rekaman sekali, lalu memakai ulang MP3 yang tersimpan di hosting. Kunci dan kuota dikelola backend. Konfigurasi, penyimpanan, dan bukti terbaru ada pada [checkpoint Arcade](docs/arcade/MIXED-PRACTICE-CHECKPOINT.md).

## Menjalankan lokal

UtiPlay menyediakan pemasangan PWA opsional melalui **Pasang UtiPlay** di beranda, cache aset publik, dan halaman koneksi terputus. Permainan live tetap memerlukan internet. [Perilaku cache, pembaruan aman, panduan pemasangan, dan validasi PWA](docs/pwa/README.md).

Persyaratan: Node.js 20+ dan npm.

```bash
npm install
npm run dev
```

Server memakai `http://127.0.0.1:5174` agar tidak bertabrakan dengan Vite UtiClass pada port 5173.

**UtiPlay Arcade — lobby dan kejar rekor:** buka `http://127.0.0.1:5174/?game=arcade&view=play` untuk memilih tantangan terbit, mencari/filter mata pelajaran, dan melihat leaderboard sebelum mulai. Akun aktif dapat bermain mandiri serta mengulang untuk memperbaiki rekor. Versi paket tetap, timer/skor/bonus diperiksa API, peringkat memakai rekor terbaik per pemain pada versi yang sama, dan refresh memulihkan putaran. Publikasi baru memakai nilai ketepatan, lalu waktu aktif hingga milidetik, lalu urutan pencatatan jika keduanya identik. Sprint menampilkan robot dan konfirmasi siap, lalu 3–2–1 sebelum timer dimulai. Terbitkan ulang paket lama untuk memakai aturan peringkat baru; lihat [checkpoint](docs/arcade/ACCURACY-TIME-SPRINT-CHECKPOINT.md). Timer kompetitif terus berjalan saat tab disembunyikan atau jaringan putus. Musik lobby, bermain, dan efek memakai MP3 legacy; mulai setelah interaksi pertama dan mengikuti tombol mute.

Di **Studio → UtiPlay Arcade**, akun berakses Studio membuat paket campuran, memilih tipe setiap soal, menggandakan/mengurutkan, dan melakukan preview latihan. **Simpan ke akun → Terbitkan tantangan** menyediakan tautan siswa. Pilih akses melalui tautan, lobby publik, atau pribadi. Mengedit draf tidak mengubah versi soal yang sudah terbit; menerbitkan perubahan isi membuat versi dan leaderboard baru. Draf browser sebelumnya tetap tersedia dan dapat disimpan ke akun. Draf/paket hilang tidak beralih diam-diam ke contoh. Paket contoh tetap tersedia tanpa akun melalui lobby, `&demo=mixed` (delapan tipe), atau `&demo=words` (tiga Cari Kata); hasil latihan tidak masuk leaderboard. Tebak Gambar menerima HTTPS atau unggahan PNG/JPG/WebP maksimal 750 KB; total paket akun maksimal 5 MB. Cari Kata +10 detik per kata, Memory +5 detik per pasangan, Matching +3 detik; keempat tipe progres termasuk Pengelompokan tetap memberi nilai parsial ketika timeout.

Backend memerlukan migrasi `2026_10_18_160915_create_arcade_tables.php` di repo UtiPlay-API. Skema dan tes SQLite lokal sudah diperiksa; migrasi/deployment produksi belum dilakukan. Checkpoint terbaru: `docs/arcade/MIXED-PRACTICE-CHECKPOINT.md`.

Editor Arcade memakai kartu soal di kiri, kanvas sesuai jenis game di tengah, dan properti di kanan. **Tambah soal** membuka pilihan sepuluh jenis permainan; kunci PG dipilih langsung melalui lingkaran centang di kartu jawaban. **Coba soal** menjalankan latihan satu soal, sedangkan **Pratinjau** mencoba seluruh paket. HP memakai daftar soal bawah dan dialog properti. Status serta bukti lokal: [checkpoint editor visual](docs/arcade/VISUAL-EDITOR-CHECKPOINT.md).

Vertical slice lokal:

- Host Arena: `http://127.0.0.1:5174/?view=host`
- Controller Aurora: `http://127.0.0.1:5174/?view=controller&team=aurora`
- Controller Solar: `http://127.0.0.1:5174/?view=controller&team=solar`
- Cari Kata (mandiri): `http://127.0.0.1:5174/?game=cari-kata&view=play`

Cari Kata menyediakan tiga tema, tiga tingkat kesulitan (8×8, 10×10, 12×12), dan daftar kata sendiri. Pilih kata dengan menyeret, mengetuk huruf awal/akhir, atau panah dan Enter; Esc membatalkan pilihan. Timer berhenti saat jeda atau tab tersembunyi dan saat semua kata ditemukan. Petunjuk menandai satu huruf awal. Mode tema siap main dan **Kata Pilihanku** dapat dimainkan tanpa login/API; pengaturannya disimpan di browser. Progres dan hasil ronde tidak disimpan ke akun.

**Studio → Cari Kata** menyediakan editor paket pribadi untuk guru/admin: nama, deskripsi, mata pelajaran, kelas, kesulitan, dan 3–12 kata sesuai ukuran papan. **Simpan paket** menyimpan ke akun di API; **Mainkan paket** membuka daftar kata tersimpan lewat `?game=cari-kata&view=play&pack=<id>`. Paket pribadi hanya dapat dibuka oleh pembuatnya yang masih memiliki akses mengajar. Daftar kata dari paket pribadi tidak disalin ke preferensi browser. Jalur ini memerlukan API, login, dan migrasi `2026_10_16_164856_create_word_search_packs_table.php` pada UtiPlay-API. Perubahan frontend dan API perlu dirilis bersama.

Cari Kata juga memiliki musik instrumental yang dibuat langsung dengan Web Audio serta efek penemuan kata dan kemenangan. Suara mulai setelah pemain menekan **Mulai mencari**, berhenti saat jeda/tab tersembunyi, dan dibersihkan ketika keluar dari game. Tombol **Suara aktif/mati** tersedia di pengaturan dan permainan; preferensinya mengikuti pengaturan suara bersama UtiPlay di browser. Audio tidak mengambil lagu atau file dari layanan eksternal.

Mode online (Fase 4–5, memakai sesi UtiPlay lewat login UtiClass):

- Host online: `http://127.0.0.1:5174/?view=host&online=1`
- Controller online: URL join berisi `match`, `team`, dan PIN yang ditampilkan Host/QR.

Buka ketiganya pada tab berbeda dengan origin yang sama (`127.0.0.1`) agar mock state tersinkron melalui browser storage.

Validasi kualitas:

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run test:e2e:typecheck
npm run build
```

E2E memakai Google Chrome yang terpasang, menjalankan Vite otomatis pada `127.0.0.1:5174`, dan memakai fake camera untuk kontrak browser lokal. Cakupan meliputi latihan Pick A Side, recovery online/409/retry/report dengan API fixture, dan pemulihan controller Word Pull. `test:e2e:typecheck` memeriksa tipe seluruh spesifikasi browser dan konfigurasi runner. Hasil fixture tidak menggantikan pengujian backend live, kamera/perangkat fisik, atau smoke production.

## Konvensi environment

### Login Utiverse dan UtiClass

Tautan UtiPlay dari MABA dapat membawa `sso=1&sso_subject=<UUID pusat>` setelah jembatan MABA → Utiverse membuat sesi pusat yang benar. Frontend menghapus penanda dari URL kembali dan meneruskan subject yang diminta ke API. Sesi pemain yang berbeda memerlukan logout eksplisit; subject hanya batas pencocokan, dan autentikasi tetap melalui token OIDC. Rilis API dengan validasi `expected_subject` sebelum mengaktifkan jembatan. Google opsional dan akses Studio tidak berubah. Panduan aktivasi berada di backend pusat `docs/SSO-DEPLOYMENT.md`.

Halaman `/?view=login` menyediakan dua pilihan ikon resmi yang sejajar: **Utiverse** dan **UtiClass**, dengan nama aksesibel, tooltip/fokus keyboard, serta status provider. Tombol Google langsung tidak ditampilkan; Google tersedia setelah memilih Utiverse. Logo disalin dari aset resmi repo akun pusat (favicon Utiverse dan ikon aplikasi UtiClass), total 12.951 byte. Konteks tujuan permainan/PIN tetap dipertahankan. Login publik melalui Utiverse tidak memberi akses Studio atau keanggotaan sekolah.

Sebelum merilis frontend ini, integrasi Utiverse pada API harus aktif (`UTIVERSE_SSO_ENABLED=true`, client dan allowlist `google_identity` pusat sudah tersedia). Jika API menyatakan Utiverse tidak aktif, pilihan tetap tampil dalam keadaan nonaktif; kegagalan pemeriksaan status tetap menyediakan tautan untuk mencoba login. Endpoint Google lama dipertahankan di API untuk kompatibilitas/rollback, bukan sebagai pilihan tambahan di halaman login. Akun Google lama tetap dipetakan berdasarkan ID Google terverifikasi melalui pusat; ID dan riwayat lokal tidak diganti.

Google Client ID/Secret hanya diisi pada environment **UtiPlay API**, bukan `VITE_*`, browser storage, atau source frontend. Production callback: `https://api-utiplay.utiverse.app/auth/google/callback`. Petunjuk lengkap ada di `C:\laragon\www\UtiPlay-API\README.md`, bagian Phase 6A. Frontend dan API perlu dirilis bersama; halaman masuk mendeteksi availability melalui `/api/v1/auth/providers`.

Gate lokal 1 Oktober 2026: **18 file / 103 unit test**, **25 Playwright test**, lint, typecheck aplikasi/E2E, build, dan diff check lulus. Tujuh skenario Google/member browser memakai API fixture, sementara signature/claims/provisioning/provider failures diuji di suite backend. Login Google nyata di browser dan production belum diuji, menunggu konfigurasi OAuth serta release.

Salin `.env.example` menjadi `.env.local` bila membutuhkan konfigurasi lokal. Nilai yang diawali `VITE_` tersedia di frontend melalui `import.meta.env`.

- `VITE_PLAY_API_BASE_URL`: base URL backend UtiPlay (lokal `http://127.0.0.1:8010`, produksi `https://api-utiplay.utiverse.app`). Semua request game dan Studio memakai variabel ini.
- `.env.production` menetapkan nilai produksi untuk `vite build` (mode `production`, termasuk build Vercel). Environment Vercel dengan nama yang sama menimpa file ini, dan build produksi akan gagal bila nilainya kosong atau menunjuk `localhost` — kesalahan yang sebelumnya membuat badge status akun menampilkan "Layanan akun belum tersedia".
- `VITE_UTICLASS_URL` (opsional): hanya dipakai `vite.config.ts` untuk proxy dev `/api` ke backend legacy UtiClass saat rehearsal rollback; tidak dibaca kode aplikasi. Default lokal `http://uticlass.test`.

Kontrak endpoint lama dicatat di `docs/PHASE-3-API-CONTRACT.md`. Kontrak target dan urutan migrasi berada di `utiplay_standalone_editor_plan.md`.

## Arsitektur awal

Transport Supabase Realtime privat tersedia sebagai opsi untuk Tournament, Live Quiz dan Battle. Laravel tetap memeriksa akses, jawaban, timer dan skor; WebSocket hanya membawa sequence perubahan. Ketika koneksi realtime sehat, peserta melakukan heartbeat snapshot 15 detik dan guru 3 detik, ditambah refresh saat perubahan/tenggat; jika tidak tersedia, interval polling sebelumnya dipakai. Konfigurasi server dan status rilis dicatat pada [checkpoint](docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md#milestone-awal-migrasi-supabase-realtime). Tidak ada secret Supabase di frontend.

`src/games/registry.ts` adalah registry game. Setiap game mendaftarkan metadata, capability, versi protokol, dan loader dinamis. Engine game tidak dimuat oleh shell sebelum game terkait dibuka. Dependensi 3D sengaja belum dipasang pada MVP.

Phaser hanya dimuat ketika Host Arena Word Pull dibuka, termasuk arena online. Fase 4 memakai conditional snapshot polling satu detik (`204` saat tidak berubah) sebagai transport pilot MVP dan telah diverifikasi pada tiga browser context terautentikasi. Broadcast/WebSocket tetap menjadi opsi setelah kebutuhan skala pilot diukur.

Hardening Fase 5 menambahkan loading/error/reconnect/expired states, timeout request, safe idempotent retry, online mute/audio cleanup, reduced-motion, dan layout controller yang aman untuk viewport/keyboard ponsel. Bukti berjalan dicatat di `docs/PHASE-5-CHECKPOINT.md`.
