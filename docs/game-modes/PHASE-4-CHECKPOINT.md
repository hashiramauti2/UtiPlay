# Fase 4A/4B — Battle publik dan pencarian lawan

Status: implementasi dan verifikasi fungsional lokal selesai. Evaluasi aktivitas, pilot, kapasitas hosting, dan penerimaan produksi tetap terbuka. Permintaan pengguna “kerjakan semuanya” mencakup implementasi antrean 4B; keputusan membuka layanan ke produksi tetap memerlukan evaluasi tersebut.

## Perilaku dan kontrak

- Akun aktif dapat memasang tantangan **terbuka** dari paket publik yang terbit. Lobby menampilkan nama pembuat, judul/materi, versi, jenis soal, jumlah soal, estimasi durasi, tingkat tantangan, dan aturan casual. Tidak menampilkan PIN, bank soal, kunci, atau email. Room private/unlisted, penuh, dibatalkan, kedaluwarsa, atau pembuat nonaktif tidak muncul.
- Tingkat Santai/Standar/Menantang adalah kesepakatan pemain, bukan tingkat kesulitan hasil penilaian sistem. Pilihan tidak mengubah skor atau isi soal.
- Penerimaan memesan tepat satu slot lawan dalam transaksi. Pemain yang sama dapat retry/rejoin. Request pembatalan dan penerimaan yang bertabrakan memiliki satu keputusan: batal lebih dulu menolak penerimaan; diterima lebih dulu menolak pembatalan sepihak. Kedua pemain tetap dapat meninggalkan lobby sebelum countdown; hasil cancelled tanpa rating.
- **Cari lawan otomatis** memasangkan FIFO untuk paket ID, versi, tingkat, dan `battle-public.v1` yang identik. Saat kosong, akun masuk room antrean satu pemain dan melihat status menunggu. Tidak ada bot atau lawan palsu, estimasi antrean palsu, ranked, atau fallback materi.
- Kandidat antrean harus sedang hadir (heartbeat dalam 15 detik), pembuat aktif, kapasitas satu. Antrean tidak masuk daftar tantangan terbuka dan tidak dapat dimasuki akun baru lewat PIN atau endpoint accept. Keanggotaan lama dapat pulih lewat URL/rejoin.
- Satu akun mempunyai maksimal satu Battle publik yang menunggu/berjalan. Pembuatan dan pencocokan mengunci akun serta paket; penerimaan mengunci akun dan room. Retry UUID/payload identik kembali ke room canonical, termasuk ketika akun kedua dipasangkan ke room akun pertama. Payload berbeda untuk UUID sama ditolak 409.
- Keduanya harus siap sebelum countdown. Kesiapan per pemain dapat dikirim dari sequence lobby yang sama, sehingga klik bersamaan tidak memaksa satu pihak mengulang; status lobby dan transisi countdown tetap atomik. Kontrol bersama lainnya tetap memerlukan sequence terbaru.
- Runtime, tiga tipe kuis singkat, skor, batas koneksi 60 detik, hasil seri, dan hak media mengikuti Battle 3A. Pembuat tidak mempunyai kontrol guru. Rematch menjadi room **private** untuk dua akun yang sama dan mempertahankan materi/aturan gameplay; tidak dipasang ulang ke lobby publik.
- Lobby memiliki TTL 30 menit. Listing terbuka mensyaratkan heartbeat pembuat dalam 60 detik agar tantangan yang ditinggalkan tidak terus ditawarkan. Polling lobby frontend satu request, sekitar 3 detik terlihat/10 detik tersembunyi, backoff sampai 15 detik.

## API dan data

- `GET /api/v1/utiplay/rooms/battle?pack=<id>&level=<easy|standard|hard>`: akun aktif; maksimal 40 tantangan tertua dan referensi room aktif milik akun agar dapat dilanjutkan. Ini bukan paginasi katalog soal.
- `GET /rooms/packs?mode=battle-public`: metadata paket publik yang terbit, tanpa grant Studio.
- `POST /rooms`: `mode=battle-public`, `capacity=2`, pack/version, `lobby_kind=open|queue`, `match_level=easy|standard|hard`, command UUID.
- `POST /rooms/{id}/accept`: command UUID, rate limiter join per akun/IP yang sudah ada; tidak memberikan snapshot sebelum menjadi anggota.
- Commands `ready`, `unready`, `leave`, `cancel`, `surrender` sesuai status/peran. Semua hasil memakai endpoint room yang sama. Cache response tetap `private, no-store`.
- Migrasi baru `2026_10_24_004546_add_public_and_class_modes_to_live_rooms.php` menambah kind/level, metadata publik terpisah, indeks query antrean, serta state mode kelas F5/F6. Tidak ada dependency realtime atau akun baru.

## Verifikasi dan batas bukti

PHPUnit meliputi discovery metadata aman, konten private/unlisted, auth/peran, stale/full/expired, heartbeat, filter, duplicate UUID, satu room publik per akun, FIFO/versi/tingkat, antrean kosong, readiness bersamaan, leave, limit join, cancel versus accept, hasil dan rematch.

Playwright memakai dua akun sintetis dan API nyata di SQLite terisolasi: membuat/menemukan/menerima tantangan sampai hasil dan rematch, antrean menunggu lalu cocok dengan akun kedua, refresh dan meninggalkan antrean, tiga penerimaan serentak, serta pembatalan versus penerimaan. Bukti akhir dan jumlah tes keseluruhan dicatat pada PRD.

Backend penuh pada source final: **318 tes / 4099 assertion**, termasuk delapan tes Public Battle dan delapan tes mode kelas. Frontend **201 unit tes**; build, typecheck aplikasi/E2E, lint, dan Pint lulus. Migrasi F4–6 lolos up → rollback satu migrasi → up pada file SQLite testing baru; database utama tidak dipakai. UI Battle publik diperiksa pada lebar 320/390/1440 dan mengikuti [checkpoint visual](VISUAL-CHECKPOINT.md).

Reproduksi: gunakan setup fixture terisolasi pada [Fase 2](PHASE-2-CHECKPOINT.md), lalu jalankan `npm run test:e2e -- e2e/multiplayer-modes.spec.ts` di frontend. Backend: `php artisan test --compact tests/Feature/PublicBattleTest.php tests/Feature/ClassroomModesTest.php`. File JSON token fixture tetap di storage testing yang diabaikan Git.

Tidak ada commit/push, migrasi database utama, atau deployment. Hasil transaksi pada SQLite/single PHP development server belum membuktikan locking InnoDB di hosting atau kapasitas trafik publik. Evaluasi kepadatan pemain, waktu tunggu, beberapa room, dan pilot tetap gate rilis 4B.
