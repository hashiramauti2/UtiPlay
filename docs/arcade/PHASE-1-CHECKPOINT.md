# UtiPlay Arcade — checkpoint tahap 1

Tanggal: 18 Oktober 2026 (WITA).

Status: implementasi latihan lokal tersedia. Tahap kompetitif, publikasi, dan leaderboard belum diimplementasikan. Legacy Firebase yang masih dipakai pengguna tidak diubah.

Dokumen ini menyimpan snapshot tahap pertama Cari Kata. Kelanjutan delapan tipe permainan dicatat di `MIXED-PRACTICE-CHECKPOINT.md`.

## Perilaku yang tersedia

- Katalog game dan menu Studio mempunyai entri UtiPlay Arcade.
- Paket contoh Jelajah Kata berisi tiga papan berbeda: alam, hewan, dan angkasa.
- Satu putaran melewati seluruh soal, menampilkan hasil tiap soal, dan menjumlahkan hasil akhir; replay memulai run baru.
- Countdown per soal, bonus 10 detik untuk setiap kata unik, partial score pada timeout, dan timer baru pada soal berikutnya.
- Mouse drag, ketuk dua ujung, touch, keyboard, jeda, serta auto-pause ketika tab disembunyikan.
- Editor Studio untuk menambah, menggandakan, mengurutkan, menghapus, menyimpan, dan mempratinjau soal Cari Kata.
- Draf tersimpan per ID akun pada browser tersebut. Pembukaan URL draf memerlukan akun dengan capability Studio; draf hilang/error tidak beralih ke paket contoh.
- Penyimpanan gagal mempertahankan formulir dan tetap memungkinkan preview. Perubahan editor serta keluar dari putaran aktif mempunyai pengaman navigasi.
- Semua hasil adalah latihan. Tidak ada penyimpanan skor akun, hadiah XP, publikasi paket, atau leaderboard pada tahap ini.

## Acuan legacy dan keputusan latihan v1

| Aturan | Acuan source legacy | Implementasi latihan v1 |
|---|---|---|
| Pemilihan soal berurutan | `game-core.js:555` | Runner terpisah dengan index soal; konten bertipe `word-search`. |
| Timer awal | `game-core.js:511` | Nilai soal, default contoh 30 detik; editor menerima bilangan bulat 10–300 detik. |
| Bonus kata | `game-engine.js:1137` | +10.000 ms sekali untuk kata baru; pilihan terbalik/duplikat tidak memberi bonus lagi. |
| Skor soal tuntas | `game-core.js:704` | `100 + floor(sisa_ms / 1000) × 10`. Bonus kata terakhir masuk sebelum perhitungan. |
| Nilai parsial | `game-core.js:781` | `floor(100 × kata_ditemukan / total_kata)`. Timeout tanpa kata memberi 0. |
| Batas waktu | Aturan tambahan waktu dan timeout legacy | Event pada atau sesudah deadline ditolak; pause tidak menyelamatkan soal yang sudah timeout. |
| Putaran ulang | Runner legacy dan kebutuhan pengguna | Run baru, hasil kosong, seed baru; semua papan disiapkan sebelum waktu dimulai. |

Path acuan legacy: `C:\Users\Admin\Desktop\PINDAHAN\legacy.utiverse.web.id\legacy.utiverse.web.id\assets\js\`.

Contoh pembanding teruji: papan pertama berisi tiga kata dan mulai dengan 30 detik. Jika ketiga kata selesai pada waktu simulasi yang sama, sisa waktu menjadi 60 detik dan skor 700. Papan kedua berisi empat kata; satu kata ditemukan lalu timeout memberi 25. Papan ketiga timeout tanpa kata memberi 0. Total putaran 725.

Ledger latihan mencatat urutan event, waktu, index soal, kata/koordinat temuan, seed papan, snapshot paket/revisi, serta versi aturan `arcade.practice.v1`. Data ini masih lokal dalam memori dan tidak merupakan validasi server atau hasil kompetitif. Backend tahap 2 harus membuat dan memvalidasi run tersendiri.

## Berkas utama

- `src/games/arcade/engine.ts`: model konten, validasi, seeded puzzle, transisi, timer, event, dan skor.
- `src/games/arcade/ArcadeGame.tsx`: latihan, pause, hasil, replay, dan pembukaan draf.
- `src/games/arcade/ArcadeBoard.tsx`: interaksi papan; generator/seleksi memakai mesin Cari Kata yang sudah ada.
- `src/games/arcade/drafts.ts`: penyimpanan lokal per akun, revisi, validasi, dan penghapusan.
- `src/studio/ArcadeStudio.tsx`: editor multi-soal serta preview.
- `src/test/arcade.test.ts`, `e2e/arcade.spec.ts`: aturan inti dan alur browser.

## Bukti verifikasi

- Unit: 21 file / 136 test lulus, termasuk 11 test engine/draf Arcade dan kontrak registry Arcade.
- Chrome lokal: 11 skenario Arcade lulus; termasuk putaran lengkap, partial score, replay, duplikat, pause/visibility, preview, data salah, storage penuh, guest/member, editor 320/390 px, dan touch pada viewport 390 px.
- Regresi Chrome Cari Kata dan editor lama: 24 skenario lulus.
- Screenshot lokal diperiksa: setup desktop, editor desktop, editor 320 px, serta permainan pada viewport ponsel.
- Koneksi browser bawaan aplikasi gagal; bukti browser di atas berasal dari runner Chrome lokal proyek dengan API fixture.
- Pada run awal, tiga tes Arcade gagal karena jam simulasi dibekukan sebelum lazy page selesai dimuat. Pengaturan tes diperbaiki agar jam dibekukan setelah layar siap; 11 tes Arcade kemudian lulus.
- Lint, typecheck aplikasi melalui build, typecheck E2E, production build, serta pemeriksaan whitespace lulus. Build tetap memberi warning ukuran chunk Phaser yang sudah ada.

## Batas dan kelanjutan

Belum ada bukti perangkat ponsel fisik, akun/backend nyata untuk alur Arcade, pilot siswa, source push, deployment, atau smoke production. Source tahap ini belum mengubah UtiPlay-API dan tidak memerlukan migrasi backend baru.

Snapshot Firestore soal asli, media, dan progres tetap pekerjaan terbuka sebelum impor konten lama. Paket contoh memakai konten baru yang ditulis di source; tidak ada data siswa atau dump SQL yang diimpor.

Tahap berikutnya adalah paket/versi terbit, akses bermain siswa, run serta tenggat server, finish/event idempoten, rekor pribadi, dan leaderboard per versi paket. Paket Cari Kata pribadi yang sekarang tetap mengikuti policy aslinya. Memory dan Pilihan Ganda mengikuti tahap 3.
