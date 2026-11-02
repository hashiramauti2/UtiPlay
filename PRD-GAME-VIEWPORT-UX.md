# PRD — Arena bermain satu viewport

**Tanggal:** 19 Oktober 2026, WITA. **Status:** implementasi lokal tersedia; varian konten dan lifecycle ditambahkan sebelum source push yang diizinkan pengguna. Hasil validasi dan acceptance perangkat dicatat di [checkpoint viewport](docs/arcade/VIEWPORT-CHECKPOINT.md). Deployment/live acceptance tetap terpisah dari source push.

**Pemilik kebutuhan:** pengguna UtiPlay. **Pelaksana berikutnya:** GPT Sol dengan reasoning extra high, sesuai pilihan pengguna.

**Prioritas:** seluruh delapan tipe Arcade dalam latihan, run kompetitif, dan preview Studio. Audit juga mencakup layar aktif game lain; tindak lanjutnya ada pada Fase 5.

## 0. Mulai di sini — handoff singkat

1. Baca dokumen ini, `docs/arcade/VIEWPORT-CHECKPOINT.md`, dan `PRD-UTIPLAY-ARCADE.md`. Checkpoint mixed practice menyimpan konteks aturan sebelumnya. Periksa `git status` dan instruksi repo yang berlaku sebelum mengedit.
2. Baseline audit frontend `f7c156a`, backend `e675737`; keduanya bersih sebelum dokumentasi ini dibuat. Verifikasi ulang karena SHA bukan asumsi keadaan saat melanjutkan.
3. **Fase aktif: verifikasi dan acceptance**, bukan mulai implementasi Fase 1 lagi. Shared arena, delapan renderer, preview Studio, Cari Kata mandiri, serta penyesuaian Word Pull sudah tersedia. Lihat checklist §7 dan hasil aktual di checkpoint.
4. Periksa pekerjaan yang masih terbuka: QA perangkat fisik/Safari/keyboard/zoom, lalu smoke produksi dan pilot siswa. Varian tambahan serta 401/timeout dengan detail terbuka sudah mempunyai tes khusus. Jangan menimpa implementasi yang sudah ada atau menganggap tes mock sebagai bukti produksi.
5. Ini pekerjaan tampilan dan interaksi penyajian. Pertahankan engine, RNG/seed, snapshot server, deadline, idempotensi, ruleset, izin akun, serta konten versi terbit.
6. Perbarui `docs/arcade/VIEWPORT-CHECKPOINT.md` setelah perubahan berikutnya: fase aktif, file berubah, bukti tes, ukuran layar, masalah terbuka, dan langkah berikutnya. Pisahkan implementasi, tes lokal, visual browser, perangkat fisik, push, dan deployment.
7. Dokumen ini memberi keputusan desain agar implementasi dapat dilanjutkan tanpa diskusi ulang untuk setiap detail rutin. Jika batas produk harus berubah, catat masalah konkretnya; jangan diam-diam memotong isi soal atau mengubah skor agar layout lolos.

## 1. Masalah dan sasaran

Pada screenshot pengguna, route `/?game=arcade&view=play&demo=mixed` sedang memainkan soal pertama Cari Kata. Navigasi situs, toolbar latihan, judul besar, skor, timer, dan kartu power-up mengambil ruang sebelum papan; baris bawah papan berada di luar area yang terlihat. Ada ruang horizontal yang dapat dipakai lebih baik. Menggulir saat mencari kata mengganggu permainan bertimer.

Hasil yang diminta: setelah mulai, layar terasa seperti arena game. Pemain melihat status penting, materi utama, dan kontrol permainan tanpa menggulir halaman pada laptop maupun HP. Penjelasan panjang dapat dibuka lewat ikon/overlay. Fullscreen boleh tersedia, tetapi bukan syarat agar layout normal bisa dimainkan.

**Definisi satu viewport:** ukuran area konten browser dalam CSS pixel, bukan resolusi monitor termasuk tab, address bar, bookmark bar, atau taskbar. Sasaran teknis memakai `100svh`/`100dvh` sesuai konteks; menambahkan `height:100dvh` pada wrapper saja tidak menyelesaikan isi yang terlalu tinggi.

**Bukan sasaran:** redesign landing/Studio keseluruhan, aturan skor baru, perubahan waktu/charge, leaderboard baru, migrasi backend, kamera otomatis, atau pengubahan game kelas menjadi game solo. Tidak menambah dependensi UI/engine hanya untuk layout.

## 2. Bukti audit dan cakupan layar

Audit awal memeriksa source baseline serta screenshot pengguna. Saat perencanaan, bootstrap Browser gagal dengan `privileged native pipe bridge is not available; browser-client is not trusted`. Implementasi kemudian diuji lewat Chrome lokal menggunakan suite Playwright repo, termasuk API HTTP dengan database uji terpisah. Itu bukan acceptance perangkat fisik atau produksi. Tabel akar masalah berikut menjelaskan baseline sebelum perubahan; bukti setelah perubahan ada di checkpoint.

### 2.1 Akar masalah yang ditemukan

| Sumber | Temuan | Implikasi desain |
|---|---|---|
| `src/ui/ui.css` | `.app-header-inner` minimal 76px; header sticky | Header situs cocok untuk eksplorasi, terlalu mahal saat bermain. Ganti dengan header arena pada state aktif. |
| `src/games/word-search/word-search.css` | `.ws-shell` sudah `height:100dvh` tetapi `overflow-y:auto`; `.ws-main` padding 28px/44px | Tinggi wrapper saat ini tidak menjamin isi muat. |
| File yang sama | `.ws-round-layout` kolom papan maksimal 560px + sidebar 300px, gap 24px; kartu padding 20px | Papan berdasarkan lebar, tidak dibatasi sisa tinggi. Ruang samping tidak menyelesaikan tumpukan vertikal. |
| `src/games/arcade/ArcadeGame.tsx` | Topline + heading + toolbar + progress + power-up + papan + feedback + instruksi; sidebar juga berisi instruksi | Instruksi berulang dan status terpencar. Efek pergantian phase memakai `scrollIntoView` ke heading. |
| `arcade-mode.css`, `ArcadePowerUps.tsx` | Panel bantuan punya paragraf aturan, detail, dan tombol; row bisa wrap | Saat tidak punya charge pun panel tetap mahal. Pindahkan aturan ke bantuan, sisakan status dan aksi ringkas. |
| `arcade-mode.css` | Memory di bawah 400px menjadi dua kolom dengan kartu minimal 110px | Maksimum 16 kartu berarti delapan baris, minimal 880px sebelum gap/HUD. Ini tidak bisa dituntaskan dengan mengecilkan judul saja. |
| `ArcadeChallenge.tsx` | Pilihan, prompt, gambar, bank kata, kalimat, dan kolom hasil memakai alur dokumen biasa | Setiap tipe perlu budget ruang dan strategi konten padat sendiri. |
| `ArcadeOnline.tsx`, `arcade-lobby.css` | Layout kompetitif berbeda: instruksi/power-up/daftar kata ditumpuk sebelum fieldset; papan maksimal 640px | Perbaikan latihan saja tidak memperbaiki run server. Harus berbagi komposisi arena. |
| `src/studio/ArcadeStudio.tsx` | Preview mengganti isi editor dengan `<ArcadeGame previewPack=…>`; embedded shell `height:auto` | Jangan membuat viewport 100dvh di dalam chrome Studio sehingga kembali meluap. |
| `e2e/arcade*.spec.ts` | Ada smoke delapan tipe, sentuh, bantuan, dan API; banyak pemeriksaan hanya overflow horizontal; helper Cari Kata memakai `scrollIntoViewIfNeeded` | Tes klik yang berhasil belum membuktikan semua kontrol terlihat sekaligus tanpa scroll. |

### 2.2 Matriks seluruh layar

| Layar/state | Perlakuan | Prioritas dan batas |
|---|---|---|
| Arcade `playing`: `demo=mixed`, `demo=words`, draf pribadi | Arena satu viewport | P0, seluruh tipe; draf hilang tetap error, tidak fallback ke contoh. |
| Arcade `run=…`, state `playing` | Arena sama, HUD mode Kejar Rekor | P0; timer server tetap berjalan; pending/retry tetap terlihat. |
| Preview Arcade Studio saat bermain | Arena memenuhi viewport melalui presentasi khusus preview | P0; kembali ke editor mempertahankan draf/posisi, preview tetap latihan. |
| Arcade `paused`, hasil per soal | Tetap dalam arena; CTA lanjut selalu terlihat | P0; detail jawaban boleh panel baca, tanpa mendorong CTA ke bawah. |
| Arcade ready/intro, lobby, detail paket, final result, leaderboard | Halaman biasa boleh scroll | P0 regresi; skor utama/Main lagi dekat bagian atas, rincian panjang di bawah. |
| Cari Kata mandiri `?game=cari-kata&view=play`, ronde aktif/jeda | Kandidat kuat arena satu viewport | P1/Fase 5; memakai CSS `.ws-*` yang sama sehingga harus dites bahkan sebelum migrasi shell. Setup/hasil panjang boleh scroll. |
| Word Pull host mock/online `?view=host[&online=1]`, countdown/active/wrong/victory | Pertahankan model arena, audit perbaikan tinggi pendek | P1/Fase 5. `.game-shell` sudah 100dvh, host sudah punya fullscreen. Canvas Phaser memakai FIT 960×360; resize tidak boleh membuat match baru. |
| Word Pull controller mock/online `?view=controller[&online=1&match=…]` | Area jawab satu viewport, termasuk keyboard virtual | P1/Fase 5. Input, submit, clue, cooldown/timer diprioritaskan; setup pilih tim/recovery boleh scroll jika perlu. |
| Pick A Side host `?game=pick-a-side-camera-quiz&view=host`, reading/thinking/answering/locked/revealed/skipped/resetting/paused | Pertahankan arena yang sudah ada, audit tinggi dan overlay | P1/Fase 5. `.pick-side-root` sudah 100dvh, fullscreen ada. Reading/thinking memang fokus teks; answering tetap fokus kamera/zona. |
| Pick A Side setup/kalibrasi/laporan | Setup/laporan boleh scroll; kalibrasi kamera + aksi utamanya harus terlihat | Audit regresi Fase 5; jangan menyamakan host kamera dengan controller HP solo. |
| Landing, login, akun, Studio editor/katalog | Tidak dipaksa satu viewport | Konten/form perlu scroll alami; tidak ikut global overflow lock baru. |

## 3. Keputusan produk yang menjadi kontrak

### 3.1 Pembagian arena

- Selama `playing`, `paused`, dan `round-result`, chrome navigasi situs diganti header arena ringkas. Tetap ada identitas UtiPlay kecil dan jalur keluar yang jelas.
- **Selalu terlihat:** nomor soal/total, mode latihan atau Kejar Rekor, timer, progres unit, skor, materi aktif, feedback, dan kontrol esensial tipe tersebut. Nama soal utuh dapat dibuka sebagai detail bila panjang; isi pertanyaan/jawaban tidak boleh hilang diam-diam.
- **Kontrol langsung:** pause/resume hanya untuk latihan, bantuan yang relevan, dan biaya bantuan. Keluar/menu terjangkau satu tap; sound/fullscreen/petunjuk boleh di menu pada HP sempit. Maksimal dua tap dari arena untuk fullscreen.
- **Pindah ke overlay:** cara bermain panjang, aturan streak/charge, rincian skor, keterangan mode, daftar item yang sudah selesai, serta pengaturan. Jangan menaruh semua itu sebagai kartu di atas papan.
- Streak dan charge tampil kecil dengan ikon + angka; `aria-label` tetap menjelaskan arti. Tindakan yang menghabiskan charge tetap berlabel singkat dan biaya terlihat, misalnya `Intip · 1⚡` atau `50:50 · 1⚡`.
- Pertahankan identitas warna navy/cyan/lime dan brand yang ada. Kedalaman cukup dari satu permukaan arena, kontras status, dan animasi feedback singkat. Hindari panel berlapis, judul raksasa, atau ornamen yang mengambil ruang bermain.

Sketsa komposisi, bukan ukuran final:

```text
LAPTOP
┌ UtiPlay · mode · 2/8 · judul ringkas ───── suara bantuan fullscreen keluar ┐
│ waktu + progress waktu       skor · unit selesai · streak · charge       │
├───────────────────────────────────────────┬──────────────────────────────┤
│                                           │ konteks yang dibutuhkan:     │
│  papan / kartu / materi soal              │ kata target, prompt, atau    │
│  dihitung dari sisa lebar DAN tinggi       │ pilihan; sesuai tipe         │
│                                           │                              │
├───────────────────────────────────────────┴──────────────────────────────┤
│ feedback singkat                  bantuan langsung / aksi utama          │
└─────────────────────────────────────────────────────────────────────────┘

HP PORTRAIT
┌ keluar · 2/8 · mode                         menu ┐
│ waktu · progres · skor · charge                 │
│ judul/prompt atau target ringkas                │
│                                                │
│              ARENA UTAMA                       │
│                                                │
│ feedback                    bantuan / jeda     │
└──────────────────── safe area ──────────────────┘
```

Sidebar laptop hanya ada jika membantu tipe tersebut. Memory dapat memakai hampir seluruh lebar; tidak perlu kolom kosong berjudul Cara Main. Untuk gambar, manfaatkan dua kolom gambar dan jawaban. HP landscape memakai komposisi lebar dengan HUD tipis; jangan sekadar menumpuk layout portrait.

### 3.2 Tinggi, ruang dan keterbacaan

- Arena top-level memiliki tinggi definitif; grid/flex child memakai `min-height:0` dan `min-width:0`. Ukur ruang stage, jangan menghitung dari lebar window saja.
- Dasar kompatibilitas `height:100vh`, override `100svh`, lalu `100dvh` jika didukung untuk mengikuti ruang yang tersedia. Ukuran minimum yang harus lulus diuji ketika chrome browser terlihat. `svh` menjadi acuan aman; `dvh` memungkinkan memanfaatkan ruang tambahan. Keduanya tidak dihitung dua kali dengan tinggi header.
- Safe-area inset masuk ke padding dalam border-box, bukan menambah tinggi shell. Jaga gesture sistem dan tombol paling bawah.
- Laptop: padding luar 12–24px, gap 8–16px, header sekitar 48–56px. HP: padding 8–12px, gap 4–8px, header sekitar 44–48px. Ini budget awal; hasil pengukuran menentukan penyempurnaannya.
- Pada landscape sangat pendek (contoh 568×320), pindahkan HUD/menu/target ke rail samping sekitar 160–200px dan beri papan hampir seluruh tinggi viewport. Jangan mempertahankan header + footer portrait. Dengan padding vertikal total 16px, stage setinggi sekitar 304px masih dapat memuat papan 12×12 sekitar 288–296px. Rail target dapat dipaginasi; timer dan kontrol utama tetap terlihat.
- Body teks permainan normal 14–18px; prompt biasanya 16–22px. Keputusan pengguna 2 November 2026: teks pertanyaan, jawaban, dan token Arcade boleh menyusut adaptif sampai **10 CSS px**, tanpa ellipsis. Jika tetap tidak muat pada 10px, tampilkan akses baca lengkap; jawaban dapat dipilih dari panel baca dengan indeks aslinya. Batas ini berlaku untuk teks tampilan. Kolom ketik/form di iOS memakai font minimal **16px** untuk menghindari zoom saat fokus. Jangan memakai `transform:scale` atau `zoom` untuk menyusutkan seluruh arena.
- Tombol/menu/aksi utama minimal 44×44 CSS px. Grid huruf padat boleh sekitar 24px per sel pada layar 320px, dengan mode ketuk awal–akhir dan keyboard sebagai alternatif drag; uji akurasi nyata. Target 28–40px bila ruang tersedia. Ini keputusan geometri grid, bukan klaim semua sel memenuhi target 44px.
- Contoh budget 320×568: HUD/header sekitar 88px, target tray maksimal 64px, footer/feedback sekitar 64px, sisanya stage dan gap. Papan 12×12 sekitar 288–296px memerlukan gap sel/padding minimal. Semua angka harus diuji bersama safe area; jangan menambahkan masing-masing blok hingga totalnya melewati viewport.
- Resize/orientasi/fullscreen tidak mengubah seed, urutan kartu, jawaban, waktu, charge, atau identitas run. Selesaikan/cancel gesture sementara saat geometri berubah, tanpa mengirim jawaban tambahan.

### 3.3 Konten padat: batas jujur tanpa page scroll

Tidak mungkin menampilkan seluruh konten maksimum secara bersamaan di HP terkecil pada font yang nyaman. **Kontraknya seluruh permainan dapat diselesaikan dalam arena tanpa scroll halaman**, bukan semua teks maksimum harus selalu terlihat serentak.

Urutan adaptasi wajib: hilangkan dekorasi/instruksi berulang → ubah kolom sesuai lebar dan tinggi → rapatkan gap/padding → ubah jumlah kolom kartu → gunakan panel detail atau pagination dalam arena. Jangan memotong konten, menurunkan jumlah soal, atau menyembunyikan pilihan yang belum terjawab.

- Konten contoh dan konten biasa: papan, target yang diperlukan, dan aksi tampil tanpa scroll panel permainan.
- Konten maksimum: pagination eksplisit `1/3`, navigasi sebelumnya/berikutnya, dan sheet baca panjang diperbolehkan. Tidak ada carousel otomatis, swipe tersembunyi, atau scroll horizontal halaman. Urutan konten/ID tetap sama.
- Scroll di overlay detail teks diperbolehkan; tombol tutup, timer kompetitif, dan aksi yang terkait tetap terjangkau. Jangan memindahkan keseluruhan game ke panel `overflow:auto` lalu mengklaim viewport selesai.
- Detail tidak boleh membocorkan kartu tertutup/kunci jawaban. Membuka detail materi aktif tidak otomatis pause latihan; tetap mengikuti timer dan keadaan reveal yang berjalan. Membuka menu bantuan/pengaturan latihan boleh pause dengan papan tertutup, lihat §5.
- Zoom/browser text scaling 200%: prioritas akses seluruh isi, fokus, dan kontrol. Mode baca/reflow boleh memakai scroll terkontrol, tanpa hard clipping. Catat sebagai pengecualian aksesibilitas terhadap target tampilan default; jangan menonaktifkan zoom.
- Di luar matriks minimum (misalnya split screen sangat pendek), sediakan fallback yang tetap bisa diakses dan saran orientasi opsional. Jangan tampilkan larangan bermain yang menjadikan fullscreen/rotasi wajib.

## 4. Spesifikasi delapan tipe Arcade

Batas berikut berasal dari `src/games/arcade/content.ts`, `src/games/word-search/engine.ts`, dan pengecekan read-only `UtiPlay-API/app/Services/ArcadeContent.php`. Layout wajib menghadapi konten yang sudah sah; bukan mengecilkan batas validator agar tes lolos.

| Tipe dan tekanan konten | Laptop | HP/tinggi pendek dan acceptance khusus |
|---|---|---|
| **Cari Kata** `word-search`: papan 8/10/12, 3 sampai ukuran papan kata pada validator frontend; backend menerima daftar sampai 12 | Papan persegi setinggi ruang stage; target di rail kanan, stats di HUD | Papan selalu utuh; target menjadi chip tray maksimal dua baris dengan halaman eksplisit bila padat. Kata belum ditemukan tetap dapat diakses, status ditemukan jelas. Tidak meletakkan power-up di atas papan sebagai kartu besar. |
| **Memory** `memory`: 2–8 pasangan = 4–16 kartu, teks tiap sisi sampai 80 karakter | Pilih jumlah kolom berdasarkan jumlah kartu dan rasio stage, misalnya 4×4 atau 8×2 pada landscape | Semua posisi kartu tetap terlihat. Hapus aturan dua kolom/min-height 110px yang memaksa delapan baris. Font dan bentuk kartu adaptif. Teks panjang kartu yang sedang terbuka punya panel baca; panel otomatis mengikuti penutupan/reveal, tidak menyimpan isi kartu tertutup. Jangan paginate posisi kartu atau auto-reflow setelah kartu matched. |
| **Pilihan Ganda** `multiple-choice`: prompt 500 karakter, 2–6 opsi | Prompt satu area, jawaban grid 2 kolom; label A–F stabil | Dua kolom jika teks singkat, satu kolom jika panjang. Prompt panjang di panel baca dengan konteks singkat tetap terlihat; opsi panjang punya akses baca penuh dan aksi pilih yang jelas. Jika perlu, halaman opsi tetap menampilkan indikator jumlah dan tidak mengubah urutan/huruf. 50:50 meninggalkan posisi/label pilihan tetap. |
| **Tebak Gambar** `image-quiz`: gambar + prompt + 2–6 opsi | Gambar dan opsi berdampingan, contain tanpa distorsi; clue dekat gambar | Budget gambar dari sisa tinggi, bukan `min-height:160px` + semua blok bertumpuk. Detail/zoom gambar wajib mempertahankan blur terkini; tidak membuka gambar asli untuk membocorkan jawaban. `Clue −50 poin` berbeda dari `50:50 · 1 charge`, biaya tetap jelas. |
| **Menjodohkan** `matching`: 2–8 pasangan, 80 karakter/sisi | Dua kolom seimbang, semua pasangan lazim terlihat; koneksi terpilih jelas | Dua sisi tetap bisa diakses tanpa scroll halaman. Untuk teks/banyak baris, masing-masing sisi boleh punya halaman, pilihan kiri bertahan ketika pindah halaman kanan. Teks terpilih ditampilkan ringkas + akses detail. Jangan paginate berdasarkan pasangan benar atau mengurutkan ulang agar jawaban terungkap. |
| **Susun Kata/Kalimat** `scramble`: 2–24 token (frontend sampai 160 karakter/token; backend 80) | Zona susunan dan bank memakai lebar, dapat berdampingan bila menguntungkan | Susunan dan bank punya budget sendiri; token panjang dibaca penuh dalam detail. Bank padat dipaginasi. Susunan panjang punya halaman bernomor dengan kontrol pindah token antarposisi/halaman serta kembalikan ke bank. Operasi mengirim indeks asli, termasuk token duplikat. Tidak menambah tombol submit jika engine sekarang mengevaluasi otomatis. |
| **Melengkapi Kalimat** `fill`: kalimat 800 karakter, 1–8 slot, hingga 12 pengecoh | Kalimat dan bank dipisah secara jelas, slot aktif ditandai | Panel kalimat dapat dibagi halaman berdasarkan konten, seluruh kalimat tersedia pada detail. Navigasi slot `Isian 3/8` menuju bagian yang relevan; bank tidak hilang ketika memilih slot. Pengecoh/ID bank tetap sesuai presentation server; koreksi isian tetap tersedia. |
| **Pengelompokan/Sort Tabel** `grouping`: 2–4 kategori, total sampai 24 item | Bank dan kategori memanfaatkan lebar, hasil tersusun ringkas | Kategori sebagai target 2×2 atau satu baris sesuai ruang; bank item punya halaman. Hasil setiap kategori menjadi hitungan + detail, bukan daftar yang terus memanjangkan layar. Item dipilih tetap jelas sampai ditaruh; nama kategori panjang dapat dibaca penuh. Semua kategori selalu terjangkau saat item dipilih. |

**Catatan validator:** pilihan frontend memakai helper string default 160 karakter; backend menyusun `max:80` bersama `max:200` pada `options.*`. Jangan mengasumsikan batas efektifnya 200 atau mengubah validator sebagai bagian refactor UI. Fixture API pakai konten yang benar-benar diterima server; fixture lokal juga menguji batas frontend. Perbedaan ini dicatat sebagai follow-up kontrak konten terpisah.

**Aturan ukur Cari Kata:** sisi papan = nilai minimum antara ruang lebar dan ruang tinggi stage. Sel = `(sisi − padding − gap × (jumlahSel−1)) / jumlahSel`. Tidak mengubah jumlah huruf, grid, atau placements. Lebar laptop yang besar tidak otomatis membesarkan papan melebihi tinggi tersedia.

**Aturan Memory:** hitung kandidat kolom 2–8, pilih ukuran kartu yang muat dalam lebar/tinggi serta jumlah kartu; pertahankan susunan row-major deck yang sama. Re-layout hanya karena geometri viewport, bukan setiap flip/tick. Bantuan intip harus memperlihatkan semua posisi kartu; panel detail tidak boleh memperpanjang masa intip.

## 5. State, overlay, fullscreen, dan navigasi

### 5.1 Perilaku overlay dan waktu

| Kejadian | Latihan/preview | Kompetitif |
|---|---|---|
| Pause atau buka menu petunjuk/pengaturan | Bekukan melalui engine pause, tutupi materi/papan; tutup overlay lalu tampilkan Lanjut bermain | Tidak ada pause. Tampilkan timer yang tetap berjalan dan keterangan singkat; overlay tidak menghalangi pemulihan hasil timeout. |
| Baca detail soal/opsi/kartu yang sedang terbuka, pindah halaman konten | Timer berjalan; hanya presentasi berubah | Timer server berjalan; hanya presentasi berubah. |
| Mute atau fullscreen | Tidak mengubah phase/timer | Tidak mengirim command game. |
| Tab tersembunyi | Pertahankan perilaku jeda latihan yang sudah ada; resume eksplisit | Deadline server tetap berlaku, refresh snapshot saat kembali. |
| Timeout/hasil diterima saat detail terbuka | Tutup detail yang stale, tampilkan hasil soal | Tutup/rekonsiliasi detail memakai snapshot terbaru, tidak menghidupkan input lagi. |
| Round result | CTA Lanjut selalu ada; detail hasil tidak mendorongnya keluar | `next` tetap command sah/idempoten; tidak ada autostart karena animasi atau menutup overlay. |

Gunakan dialog/sheet yang accessible: nama, fokus awal, focus trap bila modal, Escape/tutup, restore focus ke pemicu, background inert, dan tidak ada modal bertumpuk tanpa alasan. Screen reader tetap mendapat instruksi dari elemen `aria-describedby` yang ada. Jika node instruksi dipindah/unmount, perbaiki referensinya. Pengumuman timer jangan setiap 100ms.

Pada baseline, `ArcadeChallenge` bisa unmount saat pause. Implementasi arena sekarang mempertahankan renderer dan menyembunyikan input saat jeda; detail yang tak boleh terlihat ditutup. Perubahan berikutnya tidak boleh menambahkan remount saat fullscreen/resize/menu sehingga pilihan sementara hilang. Pisahkan presentasi layout dari lifetime engine/renderer; jangan gunakan key berdasarkan viewport atau fullscreen.

### 5.2 Fullscreen

- Tambahkan hook shared, misalnya `src/games/shared/use-game-fullscreen.ts`, yang mengembalikan supported/active/pending/error dan toggle. Namanya usulan implementasi, bukan file yang sudah ada.
- Panggil dari gesture pengguna. Status berasal dari `document.fullscreenElement` dan `fullscreenchange`, tangani rejection/fullscreenerror. Jangan menampilkan status aktif hanya berdasarkan toggle React.
- Untuk aplikasi ini target awal yang disarankan adalah `document.documentElement`, dengan layout arena tetap dimiliki komponen. Ini menjaga dialog global `UiProvider`/portal tetap satu subtree fullscreen. Jangan fullscreen hanya papan lalu kehilangan tombol keluar atau modal konfirmasi.
- Fullscreen native tidak selalu tersedia/diizinkan pada semua browser HP. Fallback tetap arena viewport biasa; beri pesan ringkas, jangan memalsukan status native fullscreen atau meminta instalasi PWA sebagai syarat bermain.
- Uji keluar via tombol, Escape/gesture OS, tab switch, rotasi, serta kegagalan request. Keluar fullscreen tidak keluar run. Navigasi keluar arena membersihkan mode fullscreen yang dimulai arena itu; tidak memaksa keluar fullscreen milik alur lain.
- Jangan auto-request fullscreen saat mount/start/refresh. Jangan mengunci orientasi. Fullscreen tidak membuat checkpoint hasil, tidak restart audio, dan tidak mereset game.

### 5.3 Keluar dan preview Studio

- Pertahankan konfirmasi keluar latihan dan beforeunload yang sudah ada. Jangan menumpuk konfirmasi arena dengan dirty guard Studio.
- Tombol Keluar saat kompetitif menjelaskan bahwa waktu run tetap berjalan dan progres mengikuti snapshot server. Batalkan keluar tetap pada run yang sama; konfirmasi kembali ke konteks paket/lobby. Jangan menghapus run.
- Preview Studio memakai layer arena di level aplikasi/portal (atau layout presentasi khusus) yang benar-benar memenuhi viewport. **Pindahkan render preview ke sana sejak awal sesi, jangan remount saat mulai/fullscreen.** Editor/draft tetap dipertahankan; chrome di belakang inert dan tidak bisa discroll/fokus saat preview aktif.
- Kembali dari preview memulihkan editor, scroll/fokus yang masuk akal, dan draf belum disimpan. Tidak membuka draft pribadi di tab publik atau menyimpannya ke storage lain demi fullscreen.
- Layar akhir boleh kembali ke layout scroll dengan chrome situs; rekap 20 soal/leaderboard tidak perlu dipaksa satu layar. Hindari scroll restore yang membuat replay mulai di tengah arena.

## 6. Rencana teknis dan kontrak yang dipertahankan

### 6.1 Komponen dan kepemilikan state

Usulan file baru (boleh disesuaikan tanpa mengubah kontrak):

- `src/games/shared/GameViewport.tsx` + CSS: batas viewport, safe area, slot header/stage/footer, mode embedded/presentasi.
- `src/games/shared/use-game-fullscreen.ts`: perilaku native fullscreen saja.
- `src/games/arcade/ArcadePlayLayout.tsx`: komposisi HUD/stage/context/detail yang dipakai latihan dan online.
- `src/games/arcade/ArcadeHelpDialog.tsx`: petunjuk/pengaturan, tanpa state skor.
- `src/games/arcade/arcade-play.css`: aturan khusus arena yang scoped; tidak mengganti `.ws-*` secara global.
- Helper layout/pagination kecil hanya bila perlu; jangan membuat framework generic untuk seluruh game sebelum kebutuhan delapan renderer terbukti.

`ArcadeSession` tetap pemilik reducer lokal. `ArcadeOnline` tetap pemilik snapshot/pending/clock/send. Shared layout menerima slot/props presentasional dan callback; tidak memindahkan deadline menjadi state CSS atau timer lokal baru.

`ArcadeChallenge` tetap menerima `presentation` untuk online. Jangan menyimpulkan pasangan/kunci dari bentuk question placeholder. Pengelompokan memakai `presentation.groupItems`, matching memakai `matchingRight`, fill memakai `fillBank`; closed Memory tetap tidak memuat teks tersembunyi.

### 6.2 Peta perubahan

| File kini | Tindakan |
|---|---|
| `ArcadeGame.tsx` | Pisahkan ready/final dari active arena; ganti heading/topline berulang dengan props shared layout; hilangkan scroll otomatis saat aktif; pertahankan reducer/nav/audio. |
| `ArcadeOnline.tsx` | Gunakan layout yang sama, status jaringan ringkas yang dapat diperluas; fieldset busy/pending tetap memblokir input tanpa menghilangkan feedback/retry/login. |
| `ArcadeChallenge.tsx` | Adapter layout tiap tipe; mungkin pecah renderer bila diperlukan; ID, command, urutan, selected state tetap stabil. |
| `ArcadeBoard.tsx` | Tetap papan mouse/touch/keyboard; tambahkan sizing wrapper/atribut uji dan pembatalan gesture saat resize bila perlu. |
| `ArcadePowerUps.tsx` | HUD compact + detail terpisah; disabled reason tetap dapat dibaca lewat kontrol info yang tidak disabled. |
| `arcade-mode.css`, `arcade-lobby.css` | Hentikan aturan tinggi/min-size lama khusus active arena; lobby/ready/editor tetap memiliki layout scroll. |
| `ArcadeStudio.tsx`, layout Studio terkait | Presentasi preview penuh dan restore editor tanpa kehilangan draf. |
| `src/ui/Icon.tsx`, `UiProvider.tsx`, `ui.css` | Gunakan ikon/dialog existing; ubah shared UI hanya jika perlu untuk aksesibilitas/fullscreen, dengan tes regresi. |
| `WordSearchGame.tsx`, `WordPull*`, `PickASideHost.tsx` + stylesheet | Fase 5 berdasarkan audit state, scope CSS terpisah. Tidak transplant layout Arcade ke host kamera/canvas. |

### 6.3 Invarian wajib

- Tidak mengubah `arcade.practice.v3`, `arcade.competitive.v2`, atau dukungan ruleset lama. Versi lama tanpa power-up tetap bisa dimainkan tanpa panel besar yang menjelaskan ketiadaan fitur.
- Streak tiga soal tuntas, maksimum tiga charge, bonus +10/+5/+3 detik, masa intip, 50:50, dan penalti clue gambar tetap sesuai engine/server.
- Resize/menu/pagination tidak mengirim `start`, `next`, `challenge`, atau penggunaan charge. Command hanya pada tindakan game yang dimaksud pengguna; retry memakai ID yang sama.
- Skor/deadline server tetap authoritative; tidak ada fake pause online, local optimistic score yang dipercaya, atau reveal kunci untuk menolong layout.
- Legacy/organisasi/izin tetap sesuai implementasi: guest/member tidak mendapat akses author, draf pribadi tidak dipublikasikan, session/login/Google/UtiClass tidak diubah.
- Pertahankan mute preference, autoplay policy, cleanup listener/audio, reduced motion, dan feedback status yang tidak hanya mengandalkan warna.
- Tidak ada migrasi backend yang dibutuhkan untuk target ini. Jika ditemukan bug backend terpisah, catat dan tentukan scope sebelum mengubah kontraknya.

## 7. Fase pengerjaan dan gerbang selesai

### Fase 0 — Audit dan kontrak (dokumen ini)

- [x] Petakan delapan tipe, jalur latihan/online/preview, state aktif, dan game lain.
- [x] Identifikasi penyebab layout berdasarkan source/screenshot dan batas konten.
- [x] Tetapkan perilaku viewport, konten padat, fullscreen, dan handoff.
- [x] Catat batas baseline: screenshot sebelum perubahan berasal dari pengguna. Tidak ada pengukuran browser lokal sebelum perubahan karena koneksi browser awal gagal; jangan membuat bukti historis pengganti.

### Fase 1 — Fondasi arena dan satu contoh utuh

- [x] Ukur shell/stage/isi sesudah implementasi; screenshot laptop 1366×650 dan HP 390×844 tersedia. Perbandingan sebelum memakai screenshot pengguna, tanpa klaim ukuran baseline lokal.
- [x] Implementasi GameViewport/shared layout, pemisahan chrome, safe area, HUD, help/menu, fullscreen beserta fallback.
- [x] Terapkan pada Cari Kata latihan **dan** online; preview Studio mendapat presentasi penuh.
- [x] Test start → bermain → pause/help → hasil soal → next → final → replay → exit; papan tetap sama saat fullscreen/resize.
- [x] Papan Cari Kata biasa dan maksimum 12×12 beserta aksi terlihat sebelum klik yang dapat auto-scroll, pada matriks viewport lokal.
- [x] Papan 10×10 ikut seluruh matriks; target 12 huruf Arcade dan Cari Kata mandiri diperiksa di seluruh 12 ukuran.

**Gerbang:** masalah screenshot pengguna selesai pada route contoh dan dua jalur lain, dengan bukti visual/ukuran. Belum berarti delapan tipe selesai.

### Fase 2 — Semua renderer standar

- [x] Memory adaptif dan semua posisi kartu terlihat, termasuk 16 kartu.
- [x] Pilihan Ganda serta Tebak Gambar adaptif, clue/50:50 tetap jelas.
- [x] Matching dua sisi, Susun Kata, Isian, dan Pengelompokan sesuai §4.
- [x] Delapan tipe latihan biasa/maksimum di matriks lokal dan mixed run API nyata pada 390×844; tes fungsional desktop dipertahankan. Jangan mengartikan ini sebagai run penuh setiap tipe/state pada setiap perangkat.
- [x] Instruksi panjang pindah ke menu/detail; stage memakai sisa tinggi dan lebar sesuai tipe.

**Gerbang:** delapan tipe konten biasa, bukan hanya renderer pertama atau screenshot statis.

### Fase 3 — Konten maksimum dan lifecycle

- [x] Fixture maksimum setiap tipe, teks/judul panjang, skor 999.999.999, charge kosong/tersedia dan bantuan diuji pada skenario lokal.
- [x] Pagination/detail, ID asli dan akses seluruh item padat; Memory hanya memperlihatkan detail muka yang sudah boleh terlihat, gambar detail mempertahankan blur.
- [x] Resize/orientasi viewport, native fullscreen masuk/keluar, fallback unsupported, sentuh Cari Kata, dan gambar gagal mempunyai tes otomatis.
- [x] Penolakan fullscreen dan audio gagal diuji dengan mock kegagalan platform; pesan/status benar dan papan tetap dapat dimainkan.
- [ ] Zoom 200%, text scaling, native fullscreen ditolak oleh browser nyata, audit keyboard menyeluruh, serta sentuh perangkat fisik belum ditutup.
- [x] Busy/error/retry/refresh dan hasil timeout lokal diperiksa; command retry tetap memakai UUID yang sama. Timer tetap tampil pada detail kompetitif.
- [x] 401 mempertahankan tautan masuk tanpa mengulang jawaban; snapshot timeout menutup detail/menu. Deadline server nyata 10 detik dengan detail terbuka juga diperiksa pada 320×568, sampai hasil tersimpan.
- [x] Gangguan koneksi pada v1/v2 diuji sebelum/sesudah recovery di landscape pendek dengan skor sembilan digit. Pada kondisi ini status detail tersedia lewat ikon dan kontrol reconnect diprioritaskan; power-up kembali tampil setelah koneksi pulih.
- [x] Studio preview dengan draf unsaved: editor, scroll dan fokus dipulihkan setelah keluar.

**Gerbang:** semua isi yang sah tetap dapat dimainkan/ditinjau, tidak ada clipping sebagai jalan pintas.

### Fase 4 — Verifikasi Arcade dan checkpoint rilis

- [x] Quality checks aplikasi/unit/build dan suite browser lokal dijalankan; rincian hasil serta pengulangan kasus gagal dicatat di checkpoint.
- [x] Geometri 25 fixture biasa/maksimum/varian mencakup 12 viewport, ditambah 24 pemeriksaan target kata panjang Arcade/mandiri. Aksi/state lanjutan memakai subset terarah yang disebut di checkpoint.
- [ ] Acceptance perangkat/browser dan seluruh kombinasi state tidak ditutup berdasarkan matriks keadaan awal; lihat batas bukti checkpoint.
- [x] Regresi Cari Kata mandiri/Studio/lobby dan delapan tipe API nyata diperiksa dengan fixture aktif, bukan skipped.
- [x] Acceptance perangkat fisik dibedakan dari Chrome lokal dan dicatat sebagai terbuka.
- [x] Perbarui checkpoint, PRD ini, dan status PRD utama dengan bukti serta batasnya.

**Gerbang:** Arcade siap direview. Source push/deployment hanya dilakukan saat diminta; produksi tetap perlu smoke terpisah.

### Fase 5 — Layar bermain lain

- [x] Cari Kata mandiri: arena utuh, target/pause/reset/hint; setup dan hasil tetap boleh scroll. Papan maksimum diperiksa di empat ukuran.
- [x] Word Pull host mock/online memakai hook fullscreen bersama dan CSS tinggi pendek; geometri mock diperiksa, suite recovery online dipertahankan. Tidak ada perubahan engine/protokol.
- [x] Word Pull controller mock/online memakai visualViewport dan prioritas input+submit+clue+timer; geometri mock sampai 390×320 diperiksa.
- [ ] Keyboard HP fisik dan semua fase host/controller online perlu acceptance perangkat; resize desktop bukan bukti keyboard nyata.
- [x] Pick A Side mempertahankan source arena existing. Reading/thinking/answering/locked/revealed diperiksa pada tiga ukuran; suite kamera palsu/no-camera/recovery mencakup regresi fungsional.
- [ ] Fullscreen, seluruh fase kamera dan safe area pada Safari/perangkat fisik belum diterima.
- [x] Layar yang memenuhi tanpa edit (Pick A Side) dicatat; landing/login/editor/setup/lobby/final tidak dipaksa satu viewport.

**Gerbang:** matriks §2.2 lengkap dengan hasil terverifikasi atau gap spesifik. Aturan kamera/privacy/protocol/match tidak ikut berubah.

## 8. Matriks QA dan definisi selesai

### 8.1 Ukuran dan perangkat

| Target | CSS viewport wajib | Alasan |
|---|---|---|
| Laptop pendek | 1280×600, 1366×650 | Browser chrome/taskbar sering mengurangi tinggi; jangan hanya uji resolusi monitor. |
| Desktop | 1280×720, 1440×900, 1920×900 | Layout normal dan lebar; stage tidak terjebak kolom 560px dengan ruang kosong berlebihan. |
| HP portrait | 320×568, 360×640, 390×844, 412×915 | Dari layar kecil hingga umum; Chrome Android, dan Safari iPhone bila tersedia. |
| HP landscape | 568×320, 844×390 | Tinggi pendek membutuhkan HUD/rail khusus; pada 568×320 papan besar memakai hampir seluruh tinggi stage di satu sisi. |
| Tablet | 768×1024, 1024×768 | Breakpoint tengah dan transisi sidebar. |

Ukuran di atas target tampilan default. Uji keyboard virtual secara fisik untuk controller Word Pull; perubahan viewport oleh keyboard tidak cukup disimpulkan dari emulasi desktop. Pada landscape pendek, gunakan rail §3.2 agar papan utuh dan sel tetap terjangkau. Jika safe area/perangkat nyata membuat geometri ini gagal, catat sebagai acceptance gap yang harus diperbaiki, bukan menandai lulus karena clipping, fullscreen wajib, atau mengecilkan seluruh aplikasi.

Semua delapan tipe: satu fixture biasa dan satu maksimum. Tambahkan word search setiap tingkat; Memory 4/6/16 kartu; pilihan 2/4/6 opsi; grouping 2/4 kategori dan 24 item; fill 8 slot+12 pengecoh; scramble 24 token, termasuk token duplikat. Verifikasi state awal/parsial/selesai/bantuan/pending dan teks panjang tanpa spasi.

### 8.2 Assertion yang menangkap masalah sebenarnya

- Tambahkan `e2e/arcade-viewport.spec.ts` dengan fixtures deterministik serta atribut uji stage/HUD/aksi bila dibutuhkan. Gunakan pengujian geometri sebelum klik/Tab yang bisa melakukan auto-scroll.
- Check `document` **dan** scroll owner (`.ws-shell`, shell arena, parent Studio). `body` sudah overflow hidden sehingga document scroll saja dapat memberi false pass.
- Pada arena aktif: `scrollWidth <= clientWidth + 1`, `scrollHeight <= clientHeight + 1` untuk shell, stage, dan container utama yang tidak sengaja scroll. Cek bounding rect konten penting berada dalam safe viewport serta tidak di-cover footer/header/dialog tak sengaja.
- Papan Cari Kata: semua baris/kolom terlihat, bukan hanya sel yang hendak diklik. Memory: semua posisi kartu terlihat dan hit target tidak tumpang tindih. Pada pagination, semua item dapat dijangkau dan tidak terlewat/duplikat; detail mengembalikan fokus/seleksi dengan benar.
- Pointer/mouse/touch dari sel/kartu tepi, keyboard panah/Enter/Escape, pilihan di halaman terakhir, mengoreksi susunan/slot, timeout ketika overlay terbuka.
- `scrollIntoViewIfNeeded` tidak boleh dipakai untuk membuat assertion viewport lulus. Existing smoke yang auto-scroll boleh tetap menjadi tes fungsional, tetapi bukan bukti satu layar.
- Pada hasil per soal, Lanjut selalu berada di viewport. Pada final/leaderboard, scroll memang diperbolehkan dan semua hasil/nama tetap terbaca.
- Native fullscreen yang tidak bisa dibuktikan di runner dicatat sebagai manual gap; mock hanya membuktikan fallback/state hook.
- Simpan screenshot subset representatif: 8 tipe pada 1366×650 dan 390×844, worst case 320×568 dan landscape, plus preview/online/error. Tidak perlu mengoleksi puluhan screenshot identik tanpa menemukan risiko baru.

### 8.3 Perintah validasi implementasi

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e:typecheck
npm run test:e2e -- e2e/arcade-viewport.spec.ts e2e/arcade.spec.ts e2e/arcade-mixed.spec.ts e2e/arcade-powerups.spec.ts e2e/arcade-online.spec.ts
git diff --check
```

Sesuaikan command dengan file baru yang benar-benar dibuat. `playwright.config.ts` memakai Chrome, base URL `http://127.0.0.1:5174`, worker satu. Online real API tests bergantung pada `ARCADE_API_FIXTURE` dan `E2E_PLAY_API_BASE_URL` (default API 8010). Baca checkpoint/fixture existing sebelum menyiapkan database uji; jangan memakai akun/data produksi. Hasil `skipped` bukan server acceptance.

Jika Fase 5 mengubah game lain/shared CSS, jalankan suite relevan `word-search.spec.ts`, `word-pull-recovery.spec.ts`, `pick-a-side.spec.ts`, `pick-a-side-online-recovery.spec.ts`, dan smoke Studio yang tersentuh. Tes backend hanya perlu diperluas bila kontrak/logika backend ikut berubah; target PRD ini tidak memerlukannya.

## 9. Risiko yang harus ditutup implementasi

| Risiko | Pencegahan/bukti |
|---|---|
| `overflow:hidden` menyembunyikan tombol lalu tes document lolos | Geometri actual children + keyboard traversal + screenshot; tidak hanya scrollWidth document. |
| Layout latihan bagus tetapi kompetitif/preview masih panjang | Shared layout, tiga jalur memiliki acceptance terpisah. |
| Panel detail membocorkan Memory/gambar/kunci | Ikuti visibilitas engine/presentation; tes overlay ketika reveal berakhir dan ketika phase berubah. |
| Konten padat dipaginasi tetapi input menjadi ambigu | Urutan dan ID stabil, selected item persisten, indikator halaman, cara baca penuh, test submit item terakhir. |
| Fullscreen menutup dialog global/keluar | Target subtree yang benar dan tes dialog/exit/restore focus dalam native fullscreen. |
| Resize mereset state atau salah pointer hit test | Parent lifetime stabil, ref viewport terpisah, cancel gesture, tes orientasi di tengah permainan. |
| Banner jaringan baru membuat board terpotong | Status ringkas dalam budget HUD, detail/retry terjangkau; feedback tidak mengganti skor atau timer server. |
| Compact layout mengorbankan aksesibilitas | Batas ukuran, focus ring, label ikon, contrast, reduced motion, zoom/reflow dan real touch. |
| Klaim siap produksi hanya dari build | Catat bukti lokal/browser/device/push/deploy secara terpisah. |

## 10. Sumber teknis dan prompt kelanjutan

Referensi browser diperiksa 19 Oktober 2026:

- [MDN CSS length](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length): `svh` berdasarkan viewport kecil, `dvh` mengikuti viewport dinamis. Pemilihan kombinasi dan budget arena dalam PRD ini adalah keputusan desain UtiPlay.
- [MDN requestFullscreen](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen): membutuhkan interaksi pengguna, promise dapat gagal, status fullscreen perlu mengikuti event browser.
- [MDN Viewport concepts](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/CSSOM_view/Viewport_concepts): visual viewport dapat mengecil karena zoom/keyboard; uji keyboard terpisah dari ukuran layout viewport.

Prompt yang dapat ditempel ke agent berikutnya:

> Lanjutkan acceptance `PRD-GAME-VIEWPORT-UX.md` di repo UtiPlay. Baca `docs/arcade/VIEWPORT-CHECKPOINT.md`, quick start dan checklist terbuka; cek git status terbaru. Implementasi arena delapan tipe latihan/kompetitif/preview serta Cari Kata mandiri/Word Pull sudah tersedia: jangan mulai ulang Fase 1. Varian konten, 401, recovery v1/v2 dan deadline dengan overlay terbuka sudah mempunyai tes lokal. Lengkapi zoom/keyboard, perangkat fisik dan Safari jika tersedia, lalu smoke produksi. Perbaiki kegagalan yang ditemukan dengan mempertahankan server authority, ruleset, data pribadi dan mekanik. Perbarui checkpoint dengan hasil aktual, bedakan emulasi/mock dari server/perangkat nyata. Pengguna sudah mengizinkan source push perubahan viewport pada 19 Oktober 2026; jangan menganggapnya izin migrasi/deployment baru.

**Catatan implementasi:** kode arena/fullscreen/detail/pagination dan tes viewport sudah ditambahkan. Checkpoint menyimpan bukti lokal dan acceptance yang terbuka. Baseline sebelum perubahan tetap screenshot pengguna; status commit/push mengikuti Git rilis viewport, sementara deployment dan smoke produksi memerlukan bukti terpisah.
