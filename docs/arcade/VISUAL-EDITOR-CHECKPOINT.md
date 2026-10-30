# Editor visual Arcade

30 Oktober 2026 WITA. Source editor frontend dipush ke `origin/main` sebagai **`05f1f99`** atas permintaan pengguna. Status Git frontend bersih sebelum pekerjaan Tournament berikutnya dimulai; deployment editor belum diverifikasi.

## Permintaan dan perilaku

- Pengguna meminta pengalaman editor Bank Soal/Tournament untuk Arcade, kemudian memberi referensi editor Kahoot dan popup tambah jenis soal. Pengguna menegaskan bahwa kunci PG sebaiknya dipilih langsung di kartu jawaban agar mudah terlihat.
- Editor fokus memakai seluruh ruang Studio. Toolbar atas memuat nama paket, navigasi Studio/daftar paket, status perubahan, Simpan, simpan ke akun, pratinjau, dan publikasi pada tahap Tinjau. Tab Informasi game → Soal → Tinjau & terbitkan dipertahankan.
- Desktop: kartu soal dan pencarian di kiri, satu kanvas aktif di tengah, properti di kanan. Setiap panel dapat digulir tanpa memperpanjang bingkai desktop. Tablet membuka properti lewat dialog; HP memakai gulir konten, toolbar Simpan melekat di atas, dan rel kartu soal di bawah.
- Popup **Tambah soal** menawarkan seluruh sepuluh jenis Arcade, dikelompokkan menjadi kuis dan puzzle. Batas 50 soal tetap berlaku untuk tambah dan gandakan. Pencarian mempertahankan nomor asli soal.
- Kuis PG/gambar/audio memakai kartu jawaban berwarna dengan pilihan kunci langsung. Lingkaran pilihan yang belum menjadi kunci kosong; kunci aktif mempunyai centang, bingkai, dan label **Jawaban benar**. Kunci tunggal, penggeseran indeks saat pilihan dihapus, serta penolakan ketika kunci yang terpilih dihapus tetap mengikuti kontrak yang sudah ada. Baris baru dalam isian opsi dinormalisasi menjadi spasi agar tidak dianggap opsi tambahan oleh format draf Arcade.
- Benar/Salah mempunyai dua kartu yang dapat dipilih sebagai kunci. Cari Kata, Memory, Matching, Susun Kata, Isian dan Pengelompokan memakai isian khusus masing-masing. Gambar dan audio tetap menggunakan jalur media Arcade; Tebak Gambar tetap diburamkan saat bermain.
- **Coba soal** menjalankan satu soal aktif menggunakan renderer/game latihan Arcade, termasuk mode waktunya. Soal lain yang belum lengkap tidak memblokir uji satu soal. Mode Per Babak mewarisi waktu babak aktif. **Pratinjau** di toolbar tetap mencoba seluruh paket. Kembali ke editor mempertahankan draf dan pilihan soal serta memulihkan fokus/posisi gulir.
- Perubahan paket, mata pelajaran, dan akses tetap disimpan secara eksplisit. Editor dikunci selama simpan/pemrosesan media; kegagalan simpan mempertahankan isian. Versi terbit, leaderboard, payload API, batas media, engine dan backend tidak diubah.

## Verifikasi

- **230 tes unit frontend lulus**; lint, TypeScript aplikasi (melalui build), TypeScript E2E, production build, dan `git diff --check` lulus. Build masih memberi peringatan lama ukuran chunk Phaser.
- **91 skenario Chrome unik lulus secara kumulatif**: editor/publikasi/lock simpan, delapan ukuran workspace visual, semua jenis Arcade, kunci kartu, media, pratinjau satu soal, waktu babak yang diwarisi, navigasi Studio, perlindungan draf serta putaran/game campuran. Pengulangan tahap akhir **46/46 lulus** setelah pemadatan layout kuis. Satu tes rekaman melalui API nyata dilewati karena fixture backend terisolasi tidak disediakan; tidak mengklaim penerimaan API/hosting produksi.
- Ukuran workspace yang diperiksa: 1440×900, 1366×768, 1280×600, 720×800, 390×844, 320×568, 568×320 dan 390×320. Bingkai desktop dan panel tetap di viewport; HP tidak melebar horizontal, tombol Simpan tetap terjangkau, dialog properti/palette dapat digunakan, dan tindakan tahap berikutnya bisa dicapai di atas rel soal bawah. Ukuran pendek mensimulasikan ruang terbatas; bukan keyboard/IME perangkat fisik.
- Data diuji setelah simpan dan reload: ID/urutan seluruh soal, kunci setelah penghapusan opsi, pembahasan, pasangan Memory, isian rumpang, kategori, gambar dan audio. Tambah/gandakan pada 50 soal ditolak UI. Menambah semua sepuluh tipe lalu menyimpan/memuat ulang, kegagalan simpan akun, publikasi revisi tersimpan, dan keluar saat respons create terlambat juga lulus.
- Skenario preview lama diperbarui untuk menekan konfirmasi kesiapan Sprint sebelum mengharapkan papan aktif; aturan persiapan/countdown Sprint tidak diubah.
- Bukti Chrome diperiksa visual: [desktop](evidence/2026-10-30/editor-desktop.png), [HP](evidence/2026-10-30/editor-mobile.png), [popup jenis soal](evidence/2026-10-30/editor-type-picker.png). QA memakai Chrome lokal/Playwright karena pratinjau browser bawaan tidak tersambung.

Perintah pemeriksaan utama: `npm test`, `npm run lint`, `npm run test:e2e:typecheck`, `npm run build`. Cakupan browser berasal dari `arcade-visual-editor`, `arcade-editor-workspace`, `arcade-studio-save`, `arcade`, `arcade-mixed`, `arcade-flow`, `arcade-audio`, `arcade-true-false`, serta skenario Arcade/navigasi pada `studio-editor-safety` dan `studio-workspace` di `e2e/`.

## Handoff

- Penerimaan Chrome lokal memakai API fixture/mock; ini bukan klaim deployment atau uji perangkat fisik. Tidak ada perubahan backend/migrasi atau penambahan kapasitas peserta pada pekerjaan ini.
- Arahan pengguna untuk sesi berikutnya: target minimal 100 peserta, pertanyaan tampil dahulu → 3–2–1 → pilihan jawaban, dan mode LCD/soal lengkap di HP yang dapat diganti saat live. Kebutuhan tersebut dicatat di [checkpoint Tournament](../game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md); bukan implementasi pada editor ini.
