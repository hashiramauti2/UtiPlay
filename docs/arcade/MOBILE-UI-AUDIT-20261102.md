# Audit tampilan HP seluruh tipe Arcade — 2 November 2026

Baseline source yang diperiksa: frontend `a1bf5e2`, dengan working tree bersih sebelum penambahan artefak audit. Audit ini mencakup **10 renderer Arcade**, bukan hanya delapan tipe lama. Pada tahap audit awal belum ada perubahan implementasi permainan. Tindak lanjut lokal dijelaskan di bawah; backend, push, dan deployment tidak termasuk perubahan ini.

## Tindak lanjut keputusan pengguna — batas susut 10px

Setelah audit, pengguna memilih batas minimum **10 CSS px** untuk teks tampilan Arcade. Implementasi lokal kini memakai batas itu pada prompt, pilihan jawaban, token, dan kategori yang menggunakan fitted text. Teks yang tidak muat pada 10px diganti kontrol baca yang jelas; panel menampilkan teks asli secara penuh. Jawaban/tindakan dapat dipilih dari panel dengan ID/indeks yang sama. Teks yang muat tetap tampil langsung, tanpa ellipsis baru.

Panel mengikuti konteks permainan: detail ditutup saat latihan dijeda/tersembunyi, timer kompetitif tetap terlihat, dan retry mempertahankan command yang sama. Kartu yang sedang disabled tetap dapat dibaca tanpa mengaktifkan aksi memilih. Hook yang dipakai Live Arena mempertahankan default lamanya; batas 10px diberikan secara eksplisit pada komponen Arcade.

Kolom input, textarea, select, dan contenteditable pada browser iOS mendapat guard font minimal **16px** melalui dukungan CSS WebKit. Ini terpisah dari teks soal/kartu 10px. UtiClass telah memiliki guard serupa dan tidak diubah. Zoom manual pengguna tetap tersedia; meta viewport tidak dibatasi.

Contoh setelah perubahan: [Pilihan Ganda](assets/mobile-audit-20261102/floor10-320x568-multiple-choice-maximum.png), [Tebak Audio](assets/mobile-audit-20261102/floor10-320x568-audio-quiz-maximum.png), [Tebak Gambar](assets/mobile-audit-20261102/floor10-390x844-image-quiz-maximum.png). [Pengukuran setelah perubahan](assets/mobile-audit-20261102/measurements-floor10.json): **120/120 kombinasi diperiksa, tanpa overflow container atau teks terlihat di bawah 10px**. Enam skenario matriks kini menyertakan assertion geometri, batas font, dan keberadaan kontrol baca sebagai fallback, serta semuanya lulus.

Quality gates setelah perubahan: **236 tes unit lulus**, build produksi, lint, typecheck aplikasi/E2E lulus. Lima tes tambahan pada WebKit Windows dengan viewport/touch mobile lulus: tiga kuis panjang pada 320×568, penutupan detail saat latihan tersembunyi, serta timer/retry jawaban online. WebKit Windows tidak mendukung kondisi `-webkit-touch-callout`, sehingga hasil itu menguji teks/dialog dan **tidak membuktikan guard zoom iOS pada perangkat fisik**. Uji fisik Safari/iPhone belum dilakukan. Batas jumlah karakter tidak diubah.

Regresi Chrome: 105 skenario diperiksa. Eksekusi awal memberi **102 lulus dan tiga gagal** pada assertion posisi kartu Pilihan Ganda. Selisih tepat 2px berasal dari animasi hover existing (`translateY(-2px)`), bukan posisi slot grid. Assertion diubah untuk mengukur `.mc-answer-slot` yang tetap, sebagaimana pengukuran grid gambar; **ketiga pengulangan lulus**. Jadi 105 skenario masing-masing memiliki bukti lulus, bukan satu eksekusi bersih 105/105. Regresi mencakup penyelesaian konten maksimum, seluruh matching empat/lima pasangan, detail gambar/blur, fullscreen, timer online, dan recovery.

Bagian di bawah merekam **baseline sebelum perbaikan**, termasuk font 6–9px yang ditemukan saat audit awal. Temuan ukuran gambar, efisiensi bank, dan target sentuh tidak otomatis dianggap selesai oleh perubahan batas font ini.

## Hasil utama

**Ada masalah tampilan HP, terutama ketika konten panjang.** Pada contoh pendek, susunan umumnya rapi. Dalam matriks awal tidak ditemukan container arena yang melewati viewport atau overflow pada elemen yang diukur. Namun, **23 dari 120 kombinasi mempunyai teks fitted di bawah 12 CSS px**. Lolos geometri tidak membuktikan teks nyaman dibaca atau tombol cukup besar disentuh.

Prioritas perbaikan: keterbacaan pilihan pada Tebak Audio/Pilihan Ganda/Tebak Gambar, pembagian tinggi Tebak Gambar, lalu label kategori Pengelompokan. Susun Kata dan Melengkapi Kalimat juga perlu perbaikan pada konten padat.

![Tiga contoh masalah nyata](assets/mobile-audit-20261102/temuan-utama.png)

## Metode dan cakupan

- Chrome lokal, viewport CSS: **320×568, 360×640, 390×844, 412×915, 568×320, 844×390**. Dua ukuran terakhir memeriksa landscape.
- Sepuluh tipe × dua fixture × enam ukuran = **120 tangkapan dan pengukuran awal**. Fixture pendek berasal dari `PRACTICE_QUESTIONS`; fixture padat menggunakan prompt 500 karakter, empat pilihan 200 karakter, delapan pasangan 80 karakter/sisi, 24 token 80 karakter, delapan isian dengan 12 pengecoh, empat kategori dengan 24 item, dan papan 12×12. Fixture melewati `validateArcadePack`. Sebutan `maximum` pada nama artefak berarti fixture padat; tidak semua field mencapai batas maksimum validator.
- Renderer dibuka melalui draf latihan dengan mock sesi guru/API. Satu kartu Memory dibuka untuk memeriksa presentasi muka kartu. Konten diacak oleh engine; angka yang disimpan adalah hasil pada halaman/item yang terlihat saat tangkapan.
- Pengukuran memeriksa batas container, overflow, ukuran teks fitted, dan tombol di bawah 44×44 CSS px. Sel Cari Kata dikecualikan dari ambang tombol umum sesuai kontrak papan padat. Teks Memory memakai clamp dan detail tersendiri, sehingga tidak masuk statistik fitted text.
- Pengujian alur tambahan memakai suite repo: katalog, pemanasan, intro latihan/tantangan, persiapan Sprint, hasil/leaderboard, fullscreen, Memory saat resize/jeda, gambar gagal/blur, penyelesaian pagination, timeout, sesi berakhir, serta recovery koneksi. Hasil eksekusi dicatat di bagian validasi.
- Ini bukti lokal dengan fixture, bukan audit seluruh isi paket privat pengguna atau pengesahan produksi. Android/iPhone fisik, Safari, safe area perangkat nyata, zoom/text scaling, dan setiap kombinasi state × konten × browser belum diverifikasi.

## Ringkasan seluruh game

Angka berikut adalah **font terkecil yang terlihat pada fixture padat**, bukan font semua teks di game tersebut.

| Game | Contoh pendek | Padat: 320×568 | Padat: 390×844 | Temuan |
|---|---|---:|---:|---|
| Cari Kata | Rapi | — | — | Papan utuh dalam matriks; target panjang dapat menjadi banyak halaman. Tidak ditemukan kerusakan utama pada sampel. |
| Memory / Flip Card | Rapi | — | — | Semua posisi kartu tetap terlihat. Teks muka panjang dipotong dengan akses `Baca kartu terbuka`, sesuai desain. |
| Pilihan Ganda | Rapi | **8,4 px** | 12 px | Pertanyaan dan pilihan terlalu kecil di HP pendek; detail tersedia untuk soal, belum untuk setiap jawaban. |
| Tebak Gambar | Rapi | **6,9 px** | **9,2 px** | Gambar menjadi strip pendek dan teks panjang sangat kecil. |
| Susun Kata / Kalimat | Bisa dimainkan | **8,7 px** | 14,4 px | Token panjang mengecil; empat token pendek sudah dipaginasi di 320×568 ketika zona susunan masih kosong. |
| Menjodohkan | Rapi | 13,8 px | 17,3 px | Dua sisi seimbang, pagination konten panjang terlihat. Tidak ditemukan kerusakan utama pada sampel. |
| Melengkapi Kalimat | Rapi | **10,4 px** | **10,6 px** | Bank kata padat memakai kolom sempit, sementara panel kalimat menyisakan banyak ruang kosong. |
| Pengelompokan / Sort Tabel | Rapi | **7,3 px** | **9,1 px** | Kategori panjang sangat kecil; pada landscape 568×320 turun hingga **6 px**. |
| Benar atau Salah | Rapi | 11,9 px | 18,6 px | Relatif stabil; prompt 500 karakter sedikit di bawah 12 px pada HP terkecil, dengan akses baca pernyataan. |
| Tebak Audio | Rapi secara susunan | **6,7 px** | **11,2 px** | Prompt dan pilihan panjang sangat kecil. Pada 320×568, tinggi pilihan pendek pun sekitar **41 px**. |

## Temuan dan arah perbaikan

### P1 — Teks jawaban menyusut sampai sulit dibaca tanpa akses baca jawaban

Reproduksi: buka fixture padat Pilihan Ganda, Tebak Gambar, atau Tebak Audio pada 320×568. Font minimum masing-masing 8,4; 6,9; dan 6,7 px. Di landscape 568×320, pilihan masih dapat menyusut sekitar 7,5–8,2 px. Masalah Tebak Gambar tetap muncul pada HP 390×844 dan 412×915.

Penyebab: [`use-fit-text.ts`](../../src/games/arcade/use-fit-text.ts) mengizinkan pencarian ukuran turun hingga 6 px. [`ArcadeChoiceCard.tsx`](../../src/games/arcade/ArcadeChoiceCard.tsx) menampilkan seluruh teks dalam slot tetap tanpa detail jawaban. `Baca soal` yang sudah ada hanya membantu prompt. Tes lama banyak memeriksa teks muat; satu assertion Pilihan Ganda bahkan memakai ambang 8 px.

Arah perbaikan: tetapkan batas keterbacaan yang jelas, sesuaikan pembagian ruang/kolom, dan gunakan detail pilihan dengan aksi memilih yang jelas ketika konten tidak mungkin muat. Pertahankan label serta indeks jawaban, timer, dan status eliminasi 50:50. Mengubah batas font saja akan menimbulkan overflow baru. Hook ini juga dipakai Live Arena, sehingga perubahan global membutuhkan regresi area tersebut.

Bukti: [Pilihan Ganda](assets/mobile-audit-20261102/320x568-multiple-choice-maximum.png), [Tebak Audio](assets/mobile-audit-20261102/320x568-audio-quiz-maximum.png).

### P2 — Tebak Gambar kehilangan area pengamatan ketika teks panjang

Pada 390×844, prompt panjang dan empat jawaban panjang membuat gambar hanya menjadi strip horizontal pendek di bagian atas. Tombol petunjuk, prompt, jawaban, dan kotak bantuan mengambil sebagian besar tinggi. Ini mengganggu tugas mengenali gambar walaupun seluruh container masih muat di layar.

Penyebab ada pada pembagian baris `.iq-long-prompt` / `.iq-long-answers` dalam [`image-quiz.css`](../../src/games/arcade/image-quiz.css). Tes lama hanya mensyaratkan tinggi gambar lebih dari 24 px.

Arah perbaikan: beri budget gambar yang layak, hilangkan instruksi/dekorasi berulang terlebih dahulu, kemudian pindahkan bacaan panjang ke detail. Detail gambar harus tetap menjaga blur petunjuk.

Bukti: [Tebak Gambar 390×844](assets/mobile-audit-20261102/390x844-image-quiz-maximum.png).

### P2 — Label kategori Pengelompokan terlalu kecil pada nama panjang

Pada 568×320, empat nama kategori 80 karakter turun sampai **6 px**. Pada portrait 320×568 dan 390×844, label masih hanya 7,3–9,1 px. Tombol penghitung kategori tetap besar sementara area nama sempit.

Penyebab: target kategori pada [`arcade-play.css`](../../src/games/arcade/arcade-play.css) dibatasi tinggi 64 px dan berbagi lebar dengan penghitung; landscape menempatkan empat kategori dalam kolom vertikal. TextButton lalu mengecilkan teks agar muat.

Arah perbaikan: perbaiki pembagian lebar nama/penghitung, pertahankan ukuran teks minimum, dan beri akses nama lengkap yang lebih jelas. Kategori tetap harus terjangkau ketika item dipilih; tidak cukup menyembunyikan target kategori.

Bukti: [Pengelompokan landscape](assets/mobile-audit-20261102/568x320-grouping-maximum.png).

### P2 — Bank kata Isian dan Susun Kata kurang efisien memakai ruang

Melengkapi Kalimat pada 390×844 menampilkan bank tiga kolom; pilihan panjang turun hingga 10,6 px walaupun panel kalimat di atas berisi satu konteks pendek dan menyisakan ruang besar. Susun Kata dengan 24 token panjang turun hingga 8,7 px pada 320×568. Pada contoh biasa berisi empat kata, bank hanya memperlihatkan dua kata dan memakai dua halaman meskipun susunan masih kosong.

Penyebab: pembagian tinggi relatif tetap di [`arcade-play.css`](../../src/games/arcade/arcade-play.css), dan perhitungan kolom/baris [`PagedGrid`](../../src/games/arcade/ArenaContent.tsx) bergantung ukuran serta minimum tetap, belum pada kebutuhan baca setiap isi.

Arah perbaikan: adaptasikan alokasi ruang terhadap jumlah isian/kata yang tampil, kurangi kolom ketika kata panjang, dan sediakan bacaan token panjang bila tetap tidak muat. Pagination untuk konten maksimum memang diperbolehkan; temuan efisiensi empat kata ini merupakan penyempurnaan UX, bukan bukti game tidak bisa diselesaikan.

Bukti: [Bank isian 390×844](assets/mobile-audit-20261102/390x844-fill-maximum.png), [Susun empat kata 320×568](assets/mobile-audit-20261102/320x568-scramble-standard.png).

### P2 — Beberapa target sentuh kurang dari kontrak 44×44

- Pilihan Tebak Audio pada 320×568 sekitar 286×41 px, termasuk contoh pendek.
- `Baca soal` Pilihan Ganda pada HP pendek 24×24 px.
- `Baca soal` Tebak Audio pada portrait tingginya 24 px.
- Tombol kembali/menu Pilihan Ganda dan Benar/Salah lebarnya 36 px; Tebak Gambar juga 36 px pada HP paling sempit. Tingginya 44 px.

Ini kekurangan dibanding kontrak target sentuh dalam [`PRD-GAME-VIEWPORT-UX.md`](../../PRD-GAME-VIEWPORT-UX.md), bukan hasil pengukuran tingkat salah ketuk siswa. Perbaikannya harus mengalokasikan ruang 44×44 tanpa mengorbankan papan atau menutup teks.

## Validasi dan artefak

- Koleksi awal: **6/6 skenario capture selesai, 120 kombinasi**. Nol overflow/outside pada container terpilih; 23 kombinasi mempunyai fitted text di bawah 12 px. Angka hijau suite capture berarti koleksi berhasil, bukan seluruh desain sudah layak.
- `npm run test:e2e:typecheck`: lulus.
- Suite alur tambahan: **34/34 lulus** (2,3 menit). Mencakup enam skenario Audio pendek/panjang, katalog/pemanasan HP, intro latihan/tantangan, judul panjang, hasil/leaderboard, persiapan Sprint, penyelesaian token/isian/matching/kategori maksimum, fullscreen, Memory saat resize/jeda, blur/gambar gagal, timeout/detail/menu, sesi berakhir, recovery koneksi v1/v2, dan fullscreen/audio gagal. Suite ini memakai fixture; hasil lulus tidak meniadakan temuan keterbacaan.
- Pengukuran lengkap: [`measurements.json`](assets/mobile-audit-20261102/measurements.json). Screenshot mentah seluruh matriks tersedia pada folder lokal `test-results/mobile-audit-baseline`; enam contoh utama dan montage disimpan bersama dokumen ini.
- Collector: [`e2e/arcade-mobile-audit.spec.ts`](../../e2e/arcade-mobile-audit.spec.ts). Collector bersifat opt-in agar tidak menambah durasi pengujian rutin.

Jalankan ulang capture melalui PowerShell:

```powershell
$env:ARCADE_MOBILE_AUDIT = '1'
$env:ARCADE_AUDIT_OUTPUT = 'test-results/mobile-audit'
npx playwright test e2e/arcade-mobile-audit.spec.ts --output=test-results/mobile-audit-run --reporter=line
```

Tahap berikutnya adalah memeriksa penyesuaian layout yang masih tersisa dan menguji perangkat fisik. Implementasi tindak lanjut di atas masih lokal; perubahan tampilan produksi belum diverifikasi.
