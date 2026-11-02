# Checkpoint arena satu viewport

## Keputusan 2 November 2026 — susut sampai 10px, input iOS minimal 16px

Pengguna mempertahankan auto-fit teks Arcade dengan batas bawah 10 CSS px. Implementasi lokal pada prompt/pilihan/token/kategori menyediakan panel baca lengkap ketika teks tidak muat pada batas itu, dengan aksi memakai indeks asli dan status disabled yang tetap dihormati. Detail mengikuti jeda/phase dan menampilkan timer kompetitif. Form iOS memiliki guard font 16px yang terpisah; meta viewport/zoom manual tidak diubah. Batas karakter konten tidak diperketat. [Laporan, bukti, serta hasil validasi](MOBILE-UI-AUDIT-20261102.md) membedakan baseline audit dan perubahan ini. Produksi dan Safari/iPhone fisik belum diverifikasi.

## Audit 2 November 2026 — seluruh 10 tipe pada HP

[Laporan audit tampilan HP](MOBILE-UI-AUDIT-20261102.md) mencakup 120 kombinasi konten pendek/padat pada enam viewport Chrome lokal. Container yang diukur tetap muat, tetapi 23 kombinasi mempunyai teks fitted di bawah 12px. Temuan utama: pilihan kuis sangat kecil, area gambar menyusut, label kategori panjang, bank kata kurang efisien, dan beberapa target sentuh di bawah 44×44px. Ini temuan audit pada source `a1bf5e2`; implementasi game belum diubah. Lolos tes geometri terdahulu tetap tidak membuktikan keterbacaan konten panjang.

## Pembaruan 1 November 2026 — Matching sampai lima pasangan

Permintaan pengguna: empat atau lima pasangan seharusnya langsung terlihat dengan kartu yang mengecil mengikuti jumlah pasangan, tanpa harus memakai panah.

- Matching memakai baris minimum 44px dan maksimal lima baris per halaman. Kartu membagi tinggi arena yang tersedia secara merata. Kedua sisi memakai kebijakan ukuran yang sama, termasuk teks presentasi dari snapshot online.
- Teks panjang pada area matching selebar kurang dari 700px tetap mendapat baris minimum 104px dan pagination bila diperlukan untuk keterbacaan. Soal lama dengan enam sampai delapan pasangan tetap didukung; batas validator tidak berubah.
- Pada HP, padding, jarak teks dan ikon centang dipadatkan agar kartu yang selesai tetap terbaca tanpa memperkecil area sentuh di bawah 44px.
- Validasi akhir: **34/34 tes Chrome** pada `e2e/arcade-text-cards.spec.ts` lulus. Kasus empat/lima pasangan diperiksa sebelum dan sesudah jawaban pertama/terakhir pada 320×568, 390×844, 1280×600, 1366×650, dan 1920×880, dalam latihan dan online dengan mock API; teks minimal 12px, kartu seimbang, tanpa overflow dan tanpa panah. Tes juga memeriksa akses delapan pasangan serta regresi teks panjang dan pengelompokan.
- **235/235 tes unit**, build produksi, lint, typecheck aplikasi/E2E lulus. Bukti memakai browser lokal dan fixture, bukan acceptance perangkat fisik atau produksi.
- Contoh hasil: [laptop pendek, lima pasangan](assets/viewport/matching-five-laptop-20261101.png) dan [HP 320px, lima pasangan](assets/viewport/matching-five-phone-20261101.png).
- Status: implementasi dan validasi lokal selesai; penerapan produksi dan penerimaan perangkat fisik perlu diverifikasi terpisah. Perbaikan matching ini tidak mengubah backend atau ruleset.

## Baseline implementasi 19 Oktober 2026

19 Oktober 2026 (WITA). Implementasi dimulai setelah persetujuan pengguna “oke kerjakan kak”.

Kontrak: `PRD-GAME-VIEWPORT-UX.md`. Baseline frontend `f7c156a`, backend `e675737`. Dokumentasi PRD/README sebelumnya dipertahankan.

Fase aktif: review/source push dan acceptance perangkat/produksi. Implementasi lokal serta validasi varian selesai; source push diizinkan pengguna pada 19 Oktober 2026. Fase 5 mencakup Cari Kata mandiri dan Word Pull. Pick A Side mempertahankan arena existing dengan tes regresi. Acceptance perangkat/rilis tetap dibedakan dari pengujian lokal.

## Perubahan yang sudah tersedia

- `GameViewport` menampilkan arena melalui portal, mengunci interaksi chrome situs/Studio di belakang, serta memulihkan fokus. Preview Studio dimulai di lapisan penuh sejak halaman siap, sehingga mulai/fullscreen tidak membuat ulang sesi.
- `ArcadePlayLayout` dipakai latihan dan snapshot online: HUD ringkas, papan berdasarkan lebar **dan** tinggi, menu/penjelasan, fullscreen native dengan fallback, jeda latihan, hasil soal serta CTA lanjut di dalam arena.
- Delapan renderer mempunyai area terbatas. Cari Kata mempertahankan papan utuh; Memory mempertahankan seluruh posisi kartu dan membuka detail hanya untuk muka yang sah terlihat; kuis/gambar mempertahankan label opsi dan blur; matching/bank kata/susunan/isian/item kategori padat memakai pagination dan detail baca.
- Pagination tetap memakai ID/indeks asli. Susunan panjang memiliki kontrol pindah posisi yang dapat dipakai antarhalaman. Tampilan detail ditutup ketika latihan dijeda/command sedang diproses; perubahan fase menutup menu soal lama.
- Fullscreen tidak mengubah seed, snapshot, charge, jawaban, atau timer. Dialog konfirmasi global tetap dapat tampil di atas arena fullscreen.
- Cari Kata mandiri memakai arena penuh dengan aturan waktu/hint lama. Word Pull host memakai hook fullscreen bersama; controller mengutamakan input/submit/clue/timer dan mengikuti visual viewport ketika keyboard mengubah area yang tersedia.
- Registry mencantumkan kemampuan fullscreen untuk Arcade, Cari Kata, dan Word Pull. Protocol/ruleset tidak diubah.
- Penambahan varian mencakup papan 10×10, Memory empat kartu/teks 80 karakter tanpa spasi, dua opsi panjang, dua pasangan, dua token panjang, 24 token dengan duplikasi, satu isian panjang, dan tiga kategori. Setiap fixture diperiksa oleh validator konten sebelum dipakai.
- Rail landscape Arcade diperlebar menjadi 200px agar skor panjang, timer dan target tetap muat. Ketika koneksi gagal, ikon membuka pesan lengkap dan tombol recovery mendapat prioritas; kontrol power-up kembali setelah recovery. Ruleset v1 tidak mendapat penjelasan charge v2 di menu.
- Detail hasil per soal memang boleh scroll **di dalam panel baca**. Shell arena dan tombol lanjut tetap berada di viewport; helper geometri membedakan review hasil dari papan aktif yang tidak boleh scroll.
- Target Cari Kata lebih dari delapan huruf memakai kolom lebih lebar, termasuk pada mode mandiri. Pagination samping hanya aktif ketika lebar item **dan** kontrol samping benar-benar muat; ini memperbaiki target 12 huruf dan sidebar mandiri pada laptop pendek.

## Bukti pengujian lokal

- 23 file / 161 tes unit lulus. Ekspektasi capability fullscreen pada tes registry disesuaikan dengan fitur yang tersedia.
- Lint, typecheck aplikasi/E2E, dan production build lulus. Peringatan ukuran chunk Phaser existing tetap ada.
- Putaran lokal nyata delapan tipe kompetitif, dua pemain/leaderboard, refresh, retry command dengan UUID yang sama, dan empat power-up lulus pada API HTTP port 8011 dan SQLite/akun uji terpisah. Mixed run kompetitif memakai assertion viewport 390×844 di antara aksi renderer; API source tetap bersih.
- Tes geometri mengukur overflow shell/stage/isi sebelum klik yang bisa auto-scroll. Delapan fixture biasa + delapan maksimum + sembilan varian pada 12 ukuran = **300 pemeriksaan renderer**. Ukuran: 320×568, 360×640, 390×844, 412×915, 568×320, 844×390, 768×1024, 1024×768, 1280×600, 1366×650, 1440×900, 1920×900.
- Native fullscreen, fallback unsupported, draft unsaved/scroll/fokus setelah preview, seluruh item maksimum sampai selesai, detail gambar tetap blur, serta detail Memory saat jeda sudah punya skenario otomatis.
- Rangkaian final Arcade **53 tes: 52 lulus, 1 gagal** pada jarak tombol isian 568×320 setelah rail diperlebar. Jarak tombol diperbaiki; pengulangan seluruh 25 fixture pada 568×320 lulus. Jadi semua 300 pemeriksaan renderer mempunyai hasil lulus, bukan klaim satu eksekusi bersih 53/53.
- Skenario tambahan target 12 huruf menilai Arcade **dan** Cari Kata mandiri di seluruh 12 ukuran: **24 pemeriksaan tambahan lulus** setelah perbaikan lebar kolom/pemilihan pagination. Total geometri **324 pemeriksaan**, dengan 54 skenario Arcade yang masing-masing mempunyai hasil lulus.
- Deadline API nyata dengan detail terbuka serta publish/dua pemain/leaderboard diulang dua kali: **4/4 lulus**, lalu lulus lagi pada rangkaian final. 401, timeout detail/menu, recovery v1/v2, fullscreen ditolak dan audio gagal mempunyai tes khusus yang lulus. Susun kata 24 token dengan duplikasi ikut dituntaskan.
- Sebelum penambahan varian, rangkaian 104 skenario memberi 101 lulus dan tiga kasus Arcade yang kemudian diperbaiki/diulang hingga lulus. Bukti regresi game lain/Studio dari rangkaian tersebut tetap dibedakan dari final 53 tes Arcade. Uji leaderboard pernah melewati batas tunggu heading 5 detik; akar intermitennya belum dipastikan dan timeout tes tidak dinaikkan.

## Cakupan dan batas bukti

| Area | Bukti | Batas |
|---|---|---|
| Arcade latihan | 25 fixture pada 12 viewport: papan 8/10/12, Memory 4/6/16, opsi 2/4/6, kategori 2/3/4, teks tanpa spasi, isian tunggal/padat dan token duplikat. Matching/fill/24 token/24 item dituntaskan pada 320×568 | Semua kombinasi state × ukuran × browser belum diuji; matriks mencakup keadaan awal, aksi/state lanjutan memakai subset terarah |
| Arcade kompetitif | API nyata, mixed run pada 390×844, dua akun dan rekor bersama, power-up/refresh/retry; 401, timeout pada detail/menu, recovery v1/v2 dan skor besar diuji dengan mock. Deadline API nyata 10 detik menutup detail sampai hasil tersimpan pada 320×568 | API lokal memakai SQLite, bukan bukti produksi/MySQL. Satu hasil tunggu leaderboard pernah intermiten; dua pengulangan tambahan publish/leaderboard lulus tanpa menaikkan timeout |
| Preview Studio | Draft unsaved, viewport penuh, keluar dengan konfirmasi, restore editor/scroll/fokus | Bukan bukti perangkat fisik |
| Cari Kata mandiri | Papan maksimum pada empat ukuran, lalu target 12 huruf di seluruh 12 ukuran; suite bermain, sentuh, keyboard, hint, reset, audio dan Studio | Safari/real touch belum diuji |
| Word Pull | Mock host/controller pada 320×568, 390×844, 568×320, 1366×650; controller juga 390×320; suite recovery host/controller online | Tinggi 390×320 mensimulasikan ruang kecil, bukan keyboard fisik. Geometri seluruh fase online belum diterima |
| Pick A Side | Lima fase aktif pada 390×844, 1024×600, 1366×650; suite no-camera, fake camera, denial dan recovery | Source arena tidak diubah. Seluruh fase/fullscreen pada perangkat fisik masih perlu acceptance |

## Screenshot setelah perubahan

Screenshot berikut berasal dari Chrome lokal, bukan perangkat fisik atau produksi. Isi soal diacak oleh engine; gambar fixture maksimum hanya membuktikan presentasi pada saat ditangkap.

| Contoh | Bukti |
|---|---|
| Cari Kata laptop 1366×650 | [Papan utuh dan HUD](assets/viewport/viewport-1366-alam.png) |
| Pengelompokan laptop 1366×650 | [Bank item dan kategori](assets/viewport/viewport-1366-groups.png) |
| Cari Kata HP 390×844 | [Papan maksimum](assets/viewport/viewport-390-word-max.png) |
| Memory HP 390×844 | [Seluruh 16 kartu](assets/viewport/viewport-390-memory-max.png) |
| Tebak Gambar HP 390×844 | [Gambar, clue dan opsi panjang](assets/viewport/viewport-390-image-max.png) |
| Pengelompokan HP 320×568 | [24 item dan empat kategori](assets/viewport/viewport-320-group-max.png) |
| Pengelompokan HP 390×844 | [Bank item dengan pagination](assets/viewport/viewport-390-group-max.png) |
| Arcade landscape ketika koneksi gagal | [Papan utuh, skor panjang dan recovery](assets/viewport/viewport-network-landscape.png) |
| Cari Kata mandiri landscape 568×320 | [Rail dan papan maksimum](assets/viewport/solo-568.png) |
| Word Pull controller 390×320 | [Input di area pendek](assets/viewport/controller-390-320.png) |
| Pick A Side 1024×600 | [Fase reveal](assets/viewport/pick-side-1024.png) |

## Menjalankan ulang

Quality gates: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e:typecheck`, `npm run build`, `git diff --check`.

Untuk rangkaian Arcade (kini 54 skenario, termasuk varian kata panjang), siapkan API fixture sesuai bagian berikut, lalu:

```powershell
$env:ARCADE_API_FIXTURE = Join-Path $env:TEMP 'utiplay-arcade-viewport-20261019.json'
npm run test:e2e -- e2e/arcade.spec.ts e2e/arcade-mixed.spec.ts e2e/arcade-online.spec.ts e2e/arcade-powerups.spec.ts e2e/arcade-viewport.spec.ts
```

File token temp adalah artefak pengujian lokal, bukan konfigurasi yang disertakan di repo. Buat ulang melalui fixture API bila file/proses sebelumnya sudah dibersihkan. Jangan menyalin token ke dokumen/commit.

Regresi game lain yang sudah diperiksa sebelum varian: `runtime-viewport.spec.ts`, `word-search.spec.ts`, `word-search-studio.spec.ts`, `word-pull-recovery.spec.ts`, `pick-a-side.spec.ts`, dan `pick-a-side-online-recovery.spec.ts`. Jalankan kembali jika area tersebut berubah.

## Lingkungan API uji

Backend source tetap tanpa perubahan. Fixture memakai SQLite `storage/framework/testing/arcade-browser-viewport-20261019.sqlite`, `APP_ENV=testing`, `DB_CONNECTION=sqlite`, cache/session array, queue sync, dan `SANCTUM_STATEFUL_DOMAINS=testing.invalid` untuk jalur bearer fixture. File token berada di folder temp, tidak dimasukkan repo dan tidak dicetak. Konfigurasi itu hanya milik proses pengujian, bukan `.env` aplikasi/produksi.

## Acceptance yang harus tetap dibedakan

Browser in-app sebelumnya tidak tersambung; bukti interaksi/screenshot berasal dari Chrome lokal melalui suite repo. Emulasi viewport bukan perangkat fisik. Safari/iPhone, keyboard HP fisik, zoom/browser text scaling, pilot siswa, deployment, dan smoke produksi belum diterima. Source push diizinkan pengguna pada 19 Oktober 2026 dan diperiksa terpisah melalui Git. Baseline visual sebelum perubahan berasal dari screenshot pengguna; tidak dibuat klaim screenshot lokal lama yang tidak pernah diambil.

## Langkah kelanjutan

1. Reproduksi jika kegagalan tunggu leaderboard muncul lagi; kumpulkan durasi respons dan urutan navigasi, jangan menambah timeout tanpa memahami sebabnya.
2. Varian konten dan lifecycle tambahan sudah mempunyai skenario khusus. Jika kegagalan baru muncul, tambahkan reproduksi sesuai konten/perangkatnya, tanpa menganggap matriks awal membuktikan semua kombinasi state dan browser.
3. Uji Android/iPhone/Safari, keyboard Word Pull, zoom 200%/text scaling, safe area dan gesture fullscreen. Catat ukuran area konten sebenarnya serta hasilnya.
4. Commit/push hanya scope viewport yang sudah diizinkan. Sesudah deployment selesai, jalankan smoke produksi terpisah dan pilot siswa. Tidak ada migrasi/backend baru dalam perubahan viewport ini.

## Urutan coba di production

Setelah deployment commit viewport terkonfirmasi, buka `/?game=arcade&view=play&demo=mixed` di laptop dan HP. Mainkan delapan tipe dengan fullscreen mati dahulu, lalu coba fullscreen/keluar fullscreen dan rotasi. Periksa papan utuh, timer, bantuan dan tombol lanjut; buka detail panjang tanpa kehilangan pilihan. Coba satu paket kompetitif serta preview Studio dengan perubahan belum disimpan. Untuk Word Pull, buka keyboard HP saat menjawab dan pastikan input/submit/clue/timer tetap terjangkau. Catat browser, ukuran area konten dan game/state jika masih terpotong.

## Verifikasi sebelum push — 2 November 2026

Perubahan batas font 10px, kontrol baca lengkap, dan guard input iOS diperiksa ulang sebelum publikasi source:

- `npm test`: 236 tes unit lulus.
- `npm run lint`, `npm run build`, dan `npm run test:e2e:typecheck`: lulus.
- `npm run test:e2e -- e2e/arcade-font-floor.spec.ts`: 12/12 lulus di Chrome lokal, mencakup portrait/landscape, pilihan asli dari detail, kategori disabled, jeda latihan, dan retry command online.
- Pengujian lokal tidak membuktikan penerimaan pada iPhone/Android fisik. Status deployment dan aset domain produksi diperiksa terpisah setelah push.
