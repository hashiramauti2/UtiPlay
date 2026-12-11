# Arcade: ketepatan, waktu aktif, dan persiapan Sprint

29 Oktober 2026 WITA. Implementasi di UtiPlay dan UtiPlay-API. Bukti di bawah merupakan verifikasi lokal; deployment dan penerimaan produksi belum diverifikasi.

## Aturan peringkat

- Publikasi baru memakai `arcade.competitive.v6`: soal tuntas 100 poin; salah nol; timeout pada Cari Kata/Memory/Matching/Pengelompokan tetap mendapat `floor(100 × bagian tuntas / total bagian)`. Setiap soal berbobot sama. Tidak ada bonus kecepatan dalam poin atau pengurangan poin clue gambar pada v6. Bantuan/charge dan tambahan anggaran waktu tetap tersedia.
- Rekor per akun dipilih dari satu percobaan: poin tertinggi, lalu total waktu aktif terkecil, lalu urutan pencatatan paling awal. Tidak mengambil waktu dari percobaan dengan nilai lebih rendah.
- Peringkat memakai urutan yang sama. Jika nilai dan waktu sampai milidetik identik, rekor yang lebih dulu tercatat unggul. `finish_order` dialokasikan server saat finis di bawah lock versi dan diberi unique constraint per versi. Retry tidak menerbitkan nomor baru. Peringkat v6 tunggal, termasuk posisi pribadi di luar 50 entri teratas. ID/nama/urutan bergabung tidak menjadi aturan seri.
- Waktu berasal dari selisih timestamp server saat setiap soal aktif, dijumlahkan sebagai integer milidetik. Persiapan, hitung mundur, jeda hasil 700 ms, pembahasan, dan jeda ant babak dikecualikan. Anggaran Sprint tetap berjalan saat transisi; ini berbeda dari waktu aktif untuk peringkat. Timeout hanya menghitung sampai deadline; soal yang dilewati karena anggaran habis tidak menggandakan durasi.
- Tab tersembunyi, refresh, dan koneksi terputus tidak menjeda soal kompetitif. Waktu server mencakup latensi saat soal aktif; ini bukan pengukuran waktu berpikir yang bebas pengaruh jaringan/perangkat.
- Podium, baris peringkat, rekor pribadi, dan hasil menampilkan waktu. Format `95,327 detik` selalu mempertahankan tiga angka milidetik. Badge HP kecil; bagian milidetik lebih kecil/redup. Aturan ditampilkan pada halaman peluncuran, informasi, dialog siap Sprint, dan leaderboard.

## Persiapan Sprint

- Mainkan membuat run `ready`, lalu menampilkan robot UtiPlay yang sudah tersedia di `/assets/landing/arcade-loading-mascot.webp` dengan “Are you ready?”, “Yes, aku siap!”, dan “Belum siap”.
- Setelah konfirmasi, angka 3–2–1 tampil masing-masing satu detik. Perintah mulai baru dikirim setelah selesai. Sebelum itu belum ada deadline server. Tidak perlu membuat aset baru.
- Batal, Escape, dan tutup dialog membatalkan countdown. Pindah tab saat countdown mengembalikan konfirmasi kesiapan. Run tersimpan tetap bisa dibuka ulang. Run yang sudah aktif langsung dilanjutkan tanpa countdown baru atau reset deadline.
- Berlaku pada peluncuran awal, replay, pemulihan ready run, dan latihan/pratinjau Sprint. Mode Belajar/Per Babak mempertahankan alur mulai sebelumnya. Latihan lokal tetap berlabel latihan, memakai skor praktik yang sudah ada, dan tidak masuk leaderboard v6.
- Dialog memakai modal/fokus keyboard yang sudah ada dan menghormati reduced motion. Kegagalan start tetap memakai retry command idempotent.

## Versi dan rilis

- Versi terbit serta putaran lama mempertahankan aturan dan leaderboardnya. Terbitkan ulang lewat Studio untuk membuat versi v6 meskipun isi sama. Tidak mengubah rekor lama, menyatukan leaderboard, atau menerbitkan ulang paket pengguna secara massal.
- Race v1 tetap memakai kontrak poin kecepatannya. Saat menyalin bank dari versi solo v6, adapter Race memakai engine legacy v3; perubahan ini tidak mengubah ranking Race, Live Tournament, Battle, atau Live Quiz.
- Dua migrasi tambahan pada `arcade_runs`: `2026_10_28_155417_add_active_ms_to_arcade_runs_table.php` dan `2026_10_28_160635_add_finish_order_to_arcade_runs_table.php`. Kolom nullable mempertahankan data lama. Keduanya sudah diterapkan pada SQLite pengembangan lokal.
- Rilis backend beserta kedua migrasi sebelum frontend. Setelah deployment, uji browser ke API nyata, lalu terbitkan ulang paket yang ingin memakai aturan baru. Belum ada bukti penerimaan live/HP fisik.

## Verifikasi

- API Arcade + Race: 98 tes / 1.579 assertion lulus, mencakup presisi 1 ms, ketepatan sebelum kecepatan, waktu dari percobaan yang sama, urutan rekor pada seri persis, rank di luar 50, idle/review/timeout, retry, versi lama, akses akun, serta kontrak Race.
- Seed Arcade Spreadsheet/Sumpah Pemuda/COC: 57 tes / 3.382 assertion lulus.
- Frontend: 219 unit test lulus; build, lint, TypeScript frontend/E2E lulus.
- Chrome lokal: 23 skenario Sprint/podium/peluncuran/flow/soal campuran lulus. Pemeriksaan akhir badge HP 390×844 juga lulus setelah ukuran huruf dan penempatan badge dirapikan. Viewport 320×568, 390×844, 1440×900, dan 568×320; screenshot robot dan podium diperiksa. Suite browser memakai respons API fixture; verifikasi logika server terpisah melalui PHPUnit.

Screenshot lokal di `test-results/arcade-sprint-ready-*.png` dan `test-results/arcade-time-podium-*.png` dapat dibuat ulang melalui `e2e/arcade-sprint-ready.spec.ts`.

## Sprint Jumat Berhadiah

- Guru mengaktifkan hadiah di **Akses & jadwal** pada draf Sprint dan memilih tanggal Jumat. Setelah terbit, satu versi lomba berjalan pada 13.00–22.00 WITA dengan satu percobaan resmi per akun siswa NISN. Buat atau duplikasi draf untuk lomba Jumat berikutnya.
- API memfinalkan hingga tiga pemenang dari putaran yang selesai sebelum tenggat. Peringkat memakai skor, waktu aktif, lalu urutan finis. Pembahasan dibuka saat jadwal tutup.
- Dari **Tinjau**, pemilik paket menyimpan tautan DANA Kaget setelah lomba ditutup. Tautan disimpan terenkripsi dan hanya dikirim ke akun pemenang dengan sesi login sekolah. Klaim diproses di DANA.
- Implementasi lokal memerlukan migrasi API `2026_12_11_080000_add_friday_prize_to_arcade_packs.php` saat rilis. Uji API mencakup tenggat hingga milidetik, peringkat, dan hak akses tautan. Uji Chrome memakai fixture API. Klaim dengan tautan nyata belum diuji.
