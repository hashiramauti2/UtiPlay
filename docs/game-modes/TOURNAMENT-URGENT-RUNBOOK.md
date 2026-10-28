# Runbook milestone lomba Sumpah Pemuda

Pembaruan: 28 Oktober 2026 WITA. Target acara besok menurut pengguna; jam mulai belum pasti. **54 siswa menjawab sendiri**, 18 kelas × 3 perwakilan. Siswa menggunakan **internet masing-masing**, sehingga mulai manual, pemulihan koneksi, dan gladi seluler diprioritaskan.

Status: panduan implementasi awal guest/roster v1.3. **Pengguna memilih Kahoot untuk lomba 29 Oktober 2026; tidak ada tenggat rilis mendesak UtiPlay untuk acara itu.** PRD v1.4 menetapkan login Google/UtiClass + satu PIN, editor visual, reveal per soal dan hasil bar; fitur tersebut belum seluruhnya dibuat. Audit susulan melihat flag produksi aktif, tanpa membuktikan penerimaan 54 HP. Ikuti [checkpoint](TOURNAMENT-MISSIONS-CHECKPOINT.md) dan [PRD penuh](../../PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md) untuk status/target terbaru; distribusi kode pada langkah di bawah adalah opsi source awal, bukan kewajiban rancangan baru.

## Baseline akun + PIN (F2 lokal, belum rilis)

- Acara baru memilih **Akun Google / UtiClass + PIN** setelah API mengonfirmasi `account_join=true`. Pilihan kode roster tetap opsional. Siswa login lalu memakai satu PIN bersama; UtiClass otomatis nama/kelas, Google mengisi keduanya tanpa NISN.
- Profil sekolah dikirim provider saat login. Untuk data lama/tidak lengkap, perbarui kelas di UtiClass dan login ulang, atau gunakan Google. Profil participant dibekukan saat join; perubahan profil berikutnya tidak mengganti hasil acara lama.
- Refresh browser mempertahankan slot. Pindah perangkat: login akun yang sama, masukkan PIN, konfirmasi **Lanjutkan di perangkat ini dan tutup sesi lama**. Skor tetap; cookie perangkat lama ditolak. Peserta yang dicabut tidak dapat memakai takeover untuk masuk kembali.
- Provider UtiClass harus membawa klaim `student`; deploy API dan jalankan migrasi `2026_10_28_045408_add_account_identity_to_tournament_participants.php` sesuai prosedur backup, kemudian frontend. Workflow FTP tidak menjalankan migrasi. Tanpa migrasi, pembuatan acara akun ditolak dan opsi UI dinonaktifkan.
- Pemeriksaan kandidat: login nyata Google/UtiClass, nama/kelas aktual, refresh, pindah perangkat, pencabutan, 54 nama di proyektor, dan cookie HTTPS pada HP. Bukti UI mock serta API lokal tidak menggantikan acceptance ini. F3 reveal/bar hasil masih pekerjaan berikutnya.

## Alur source awal yang sudah dibuat (guest/roster)

1. Masuk dengan akun guru/pengelola yang mempunyai akses Studio. Buka **Bank Soal → Unduh Template Excel**. Bank Soal adalah resource terpisah dari paket Arcade lama.
2. Konversi Word/PDF ke template melalui alat pilihan pengguna. Isi sheet `Soal`; pertahankan pertanyaan, opsi, kunci, dan nama gambar. Periksa dengan sumber asli. UtiPlay belum mengekstrak Word/PDF/OCR secara langsung.
3. Unggah `.xlsx` atau CSV UTF-8, pilih sheet `Soal`, tentukan kesulitan/topik/waktu bawaan bila kosong, dan periksa validasi serta pratinjau. Sheet `Contoh` tidak digabung otomatis. Baris yang hanya memiliki nomor/waktu/tipe diabaikan.
4. Jika ada gambar, isi kolom `gambar` dengan nama file, lalu pilih file gambar terpisah sekaligus. Format PNG/JPG/WebP, maksimal 750.000 byte/gambar, 4096 px per sisi, total referensi bank 25 MB. Gambar PG tampil jelas. Gambar embedded Excel dan gambar dalam opsi belum didukung.
5. Masukkan ke draf editor. Periksa seluruh 150 soal; simpan draf ke akun, tandai peninjauan, lalu terbitkan versi bank. Mengubah draf sesudahnya tidak mengubah versi yang sedang dipakai sebuah lomba.
6. Pilih **Buat Live Tournament**. Untuk lomba resmi gunakan **Kode peserta terdaftar**. Tempel dua kolom nama/kelas dari Excel atau `Nama | Kelas`, 54 baris, maksimal tiga per kelas. Buat kode dan simpan CSV di perangkat panitia; bagikan setiap kode hanya kepada siswa terkait. Server menyimpan hash kode, sehingga file kode asli tidak dapat diunduh ulang dari server.
7. Tetapkan soal per babak, jumlah babak utama bila dibatasi, cadangan seri, dan aturan penilaian sebelum membuat lobby. Tanpa cadangan, 150 soal pada 20/babak menjadi **7 × 20 + 10**. Cadangan mengurangi kumpulan soal utama. Soal dalam babak teralokasi tidak kembali ke pool walaupun acara dihentikan di tengah babak.
8. Bagikan PIN/QR/tautan. Siswa tidak perlu akun; mereka memasukkan PIN dan kode masing-masing. Periksa nama, kelas, kehadiran dan tombol **Saya siap**. Mulai ketika panitia siap; mulai dengan peserta belum lengkap memerlukan alasan.
9. Panitia memandu hitung mundur, kunci jawaban, soal berikutnya, dan undian babak berikutnya. Soal yang sama muncul untuk semua siswa. Benar +100, salah/kosong 0; tidak ada bonus kecepatan. Jawaban pertama yang diterima server bersifat final.
10. Gunakan **Buka layar proyektor** untuk tampilan baca saja. Tampilan ini tidak memuat daftar kode, kunci, atau kontrol panitia. Jangan memproyeksikan editor bank atau file kode peserta.
11. Akhir pertandingan menghasilkan **hasil sementara**. Periksa peringkat, sanggah, dan CSV (nama/kelas, benar/salah/kosong, pembatalan, skor utama/seri, status peserta, revisi). Sahkan hasil final setelah panitia memeriksa. Simpan setiap CSV yang disahkan sebelum membuka amandemen.

## Gangguan dan seri

- Koneksi siswa putus: layar mempertahankan soal terakhir dan menonaktifkan jawaban sampai tersambung. Jawaban resmi hanya yang diterima server sebelum batas waktu. Tidak ada kiriman jawaban offline yang dihitung mundur.
- Refresh pada browser/perangkat yang sama memakai identitas sesi yang sama. Jangan hapus cookie atau gunakan mode privat baru ketika lomba berjalan.
- Pindah perangkat: panitia membuka **Pulihkan perangkat**, memasukkan kode baru, lalu membagikannya langsung ke siswa. Kode/sesi lama dicabut; skor dan jawaban sebelumnya tetap ada. Gunakan roster untuk pemulihan ini. Guest dengan nama bebas tidak mempunyai pemulihan lintas perangkat pada milestone ini.
- Gangguan luas: panitia dapat menjeda bersama. Setelah diputuskan lanjut, timer melanjutkan sisa waktu. Pembatalan satu soal berlaku untuk semua peserta dengan alasan; tidak ada perubahan skor manual per siswa.
- Seri: pilih seluruh kelompok siswa yang memiliki skor utama dan skor seri sama. Gunakan satu soal cadangan per tindakan pemecah seri; skor seri dipisah dari skor utama. Jika cadangan habis dan hasil masih seri, keputusan lanjutan memerlukan panitia; aplikasi tidak memilih juara secara acak.
- Koreksi kunci setelah pertandingan menghitung ulang seluruh peserta dari jawaban asli. Hasil final harus dibuka melalui amandemen beralasan sebelum dikoreksi. Log tindakan dan jawaban asli disimpan; arsip hasil otomatis per revisi dan UI riwayat audit lengkap masih pekerjaan berikutnya.
- Sesi event: lobby berlaku dua hari; saat mulai masa aktif enam jam; selesai memperpanjang akses peserta satu hari. Cookie browser tetap mengikuti `SESSION_LIFETIME` server dan harus valid. Host tetap dapat membaca laporan dengan akunnya. Belum ada tugas hapus retensi otomatis; siapkan kebijakan/backup sebelum pemakaian berulang.

## Source, konfigurasi dan rilis

Frontend baru: `src/studio/QuestionBankStudio.tsx`, `src/studio/question-bank-import.ts`, `src/games/live-arena/TournamentPage.tsx`, `src/services/tournament-api.ts`.

API baru: controller Bank/Tournament, `QuestionBankService`, `TournamentService`, model Bank/Event/Participant/Round/Command dan dua migrasi tambahan:

- `2026_10_27_231840_create_tournament_bank_and_event_tables.php`
- `2026_10_27_235106_add_control_sequence_to_tournament_events.php`

Paket Arcade maksimum 50 soal dan konfigurasi room lama tidak diubah. Bank baru maksimal 500; kapasitas konfigurasi Tournament 60 adalah **target**, belum kapasitas hosting yang disahkan. Feature flag `UTIPLAY_TOURNAMENT_ENABLED=false` secara default; menambah angka kapasitas saja tidak melewati gate.

Push frontend/API yang kompatibel telah diizinkan pengguna dengan fitur tetap nonaktif. Workflow API `main` melakukan deploy FTP dan tes, **tidak menjalankan migrasi database**. Sebelum mengubah database/aktivasi produksi, verifikasi deployment dan backup database/media/config. Jalankan migrasi tambahan melalui akses operasional hosting yang sah, pastikan private storage serta key enkripsi yang sama tetap tersedia, lalu refresh config/cache sesuai praktik hosting. Jangan menjalankan rollback tabel Tournament setelah ada data lomba.

Aktifkan flag hanya setelah schema terpasang dan uji lingkungan kandidat lolos. Pastikan frontend origin termasuk konfigurasi CORS/Sanctum stateful; cookie lintas subdomain/HTTPS berfungsi pada HP nyata. Tutup fitur kembali dengan flag jika smoke gagal; hasil dan bank jangan dihapus. Endpoint `GET /api/v1/utiplay/tournaments/capabilities` adalah pemeriksaan ketersediaan, bukan bukti kapasitas.

## Verifikasi yang dapat diulang

Di frontend:

```powershell
npm run lint
npm run typecheck
npm run test:e2e:typecheck
npm test
npm run build
```

Di API (gunakan konfigurasi PHPUnit testing yang terisolasi):

```powershell
php vendor/bin/pint --dirty --format agent
php artisan test --compact
```

Fixture browser berada di API `tests/Fixtures/tournament-browser.php`. Jalankan hanya dengan `APP_ENV=testing`, SQLite di `storage/framework/testing/tournament-browser-*.sqlite`, serta file output kredensial di folder testing yang diabaikan Git. Script menolak database lain, menjalankan migrasi tambahan, dan membuat akun/bank sintetis. Jangan jalankan tes PHPUnit dalam shell yang masih mengarahkan `DB_DATABASE` ke fixture browser: refresh database tes akan menghapus fixture tersebut.

Launcher fixture yang dapat diulang tersedia di API. Jalankan di terminal khusus; script mengembalikan environment shell ketika server dihentikan:

```powershell
powershell -NoProfile -File tests/Fixtures/start-tournament-browser.ps1 -OpcodeCache
```

Server fixture memakai `127.0.0.1:8014`, sesi file, cookie khusus `tournament_test_session`, flag aktif, Sanctum stateful origin `127.0.0.1:5174`, dan cache database persisten di SQLite fixture. Vite tes memakai `127.0.0.1:5174`; tes mengalihkan API default ke fixture dan memakai token guru hanya dalam harness. Konfigurasi ini bukan URL preview untuk akun produksi. Pengukuran awal milestone menggunakan nama fixture `tournament-browser-20261028`; launcher berikutnya menggunakan `tournament-browser-local`.

```powershell
$env:TOURNAMENT_API_FIXTURE='C:/laragon/www/UtiPlay-API/storage/framework/testing/tournament-browser-local.json'
npx playwright test e2e/tournament.spec.ts --output=test-results/tournament-final

# Uji protokol beban lokal, opt-in. Default 54 lalu 60 sesi, masing-masing 30 menit.
$env:TOURNAMENT_CAPACITY_TEST='1'
$env:TOURNAMENT_COUNTS='54,60'
$env:TOURNAMENT_POLL_SECONDS='1800'
npx playwright test e2e/tournament-capacity.spec.ts --output=test-results/tournament-capacity
```

Harness beban menilai dua babak, burst jawaban, konsistensi skor, rejoin, polling bersama satu IP dan ambang latency. Polling panjang saat ini dilakukan **sesudah dua babak selesai**; ini belum pengganti uji aktif 30 menit, dua room sekaligus, MySQL/worker hosting, atau gladi 54 HP. Jangan menyatakan semua gate PRD lulus berdasarkan harness ini saja.

## Gate yang masih terbuka sebelum lomba

1. Konversi dan tinjau **150 soal asli** bersama ibu waka; uji gambar dan kunci terhadap sumber. File asli belum diberikan dalam chat ini.
2. Isi roster nyata 54 siswa dan amankan file kode panitia; tetapkan jumlah babak, waktu, cadangan, juara, serta prosedur gangguan/sanggah.
3. Ukur hosting kandidat: 54 lalu 60 sesi, dua babak aktif dan polling 30 menit, dua room total 60; sasaran p95 jawaban ≤1 detik, perubahan soal ≤2,5 detik, error <1%, tanpa salah skor/hilang jawaban. Uji lokal single-worker belum memenuhi latency jawaban.
4. Gladi dengan HP/jaringan seluler yang benar-benar dipakai, host/proyektor dan panitia. Ukur koneksi lambat, refresh dan pindah perangkat. Jam mulai manual karena rundown dapat molor.
5. Source push telah diizinkan dan dijalankan dalam kondisi fitur nonaktif. Verifikasi deployment, backup, migrasi tambahan, aktivasi bertahap dan smoke produksi masih merupakan gate terpisah.

Roadmap setelah milestone lomba tetap mencakup jadwal akses (F4), Misi kuis (F5A), dan Misi tipe Arcade lain (F5B). Bank ini belum otomatis dapat dipakai seluruh mode Arcade lama.
