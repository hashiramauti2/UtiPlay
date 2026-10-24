# Mode UtiPlay — Fase 2: Live Quiz private

Tanggal: 24 Oktober 2026 (WITA).

Status: implementasi frontend/API dan verifikasi lokal selesai sampai podium serta rekap. Produksi, perangkat fisik, pilot guru/siswa, dan kualifikasi kapasitas hosting belum selesai. Fase 3A belum dimulai. Source belum di-commit atau di-push.

Acuan: [PRD mode](../../PRD-UTIPLAY-MODES-BATTLE-LIVE-ARENA.md), [kontrak Fase 0](PHASE-0-CHECKPOINT.md). Checkpoint Fase 0/1 merekam keadaan sebelum fase ini; keterangan Live Arena belum tersedia pada checkpoint lama bukan status source terbaru.

## 1. Hasil yang dapat dicoba

- Beranda membuka Live Arena dan menyediakan **Masuk dengan PIN**. Battle tetap berstatus belum tersedia; Arcade Race/Royale dijelaskan sebagai tahap berikutnya.
- Guru dengan capability Studio memilih paket terbit miliknya, termasuk private, atau paket publik. Paket unlisted yang diketahui ID-nya dapat dibuka melalui parameter `pack`; private milik orang lain tetap tidak muncul/tidak dapat di-host.
- Host membuat room private, menampilkan PIN `L` + enam digit, tautan, QR, daftar peserta, dan batas peserta. Akun aktif masuk memakai PIN; akun/izin Studio existing tetap digunakan.
- Live Quiz mendukung Pilihan Ganda, Benar/Salah, dan Tebak Gambar. Paket dengan tipe lain ditandai belum kompatibel dan ditolak API tanpa melewati soal diam-diam.
- Host memulai countdown, menjeda/melanjutkan ronde, mengunci jawaban peserta, membuka pembahasan, berpindah soal, dan mengakhiri/membatalkan sesi. Peserta mengirim satu jawaban tiap ronde.
- Akhir sesi menampilkan ranking dengan seri yang tetap diakui. Host mendapat rekap kelas dan rincian per ronde; peserta hanya mendapat rincian jawabannya sendiri, ditambah ranking sesi yang aman.
- Refresh host/peserta memulihkan room dan identitas yang sama. Jika snapshot gagal, soal terakhir dipertahankan tetapi jawaban dikunci sampai koneksi pulih. Jalur login tetap terlihat bila sesi/koneksi bermasalah.
- Tindakan dengan respons terputus dapat dikirim ulang memakai command ID/payload semula tanpa memulai ulang sesi atau menambah poin. Konflik state memuat snapshot baru dan memerlukan tindakan baru yang sesuai.
- Arena aktif muat satu viewport pada ukuran uji. Soal/pilihan panjang memakai pengukuran teks; detail lengkap dapat dibaca lewat dialog. Rekap/lobby/detail boleh scroll.
- PIN/QR/controller Word Pull dan runtime Pick A Side/Cari Kata/Arcade tetap memakai jalur sebelumnya. Resolver baru hanya menerima PIN Live Arena; petunjuk Duel Rasi mengarahkan ke tautan/QR lama, tanpa menebak match dari PIN yang berbeda namespace.

## 2. Penyimpanan, akses, dan aturan

Migrasi baru di API: `database/migrations/2026_10_23_221002_create_live_room_tables.php`.

| Tabel | Fungsi |
|---|---|
| `live_rooms` | Host, PIN unik, ID versi Arcade, mode/ruleset tetap, snapshot soal terenkripsi, state ronde, sequence, deadline/jeda, kapasitas, serta TTL. |
| `live_participants` | Satu identitas per akun/room, skor, dan jawaban/hasil per ronde dalam JSON yang dibatasi ukuran paket. |
| `live_commands` | Command ID + actor + fingerprint; constraint mencegah efek mutasi yang sama diproses dua kali. |

Ronde aktif disimpan pada room; riwayat hasil ronde berada pada peserta. Tidak ada migrasi data atau penggabungan dengan tabel runtime/leaderboard lama. Gambar inline merujuk versi Arcade yang immutable dan diambil melalui endpoint media terotorisasi saat dibutuhkan, sehingga blob gambar tidak dibaca/dekripsi ulang pada setiap polling room.

Policy `LiveRoomPolicy` memeriksa akun aktif dan keanggotaan/peran. Host membutuhkan capability Studio; mengetahui PIN/room ID tidak memberi hak kontrol, akses Studio, atau akses katalog private. Endpoint snapshot dan media memakai `private, no-store`; snapshot tidak mengirim kunci sebelum reveal, jawaban orang lain, atau seluruh bank soal. Poin ronde berjalan juga belum ditampilkan sebelum reveal agar skor tidak menjadi petunjuk benar/salah.

Skor `live-quiz.v1`: benar 1.000 + bonus kecepatan sampai 500 dari waktu penerimaan server; salah/tidak menjawab nol. Tidak ada power-up, XP, atau rating global. Versi materi serta identitas mode/ruleset tersimpan di room. Perubahan ruleset berikutnya harus mempertahankan pemrosesan `live-quiz.v1` bagi sesi/hasil lama.

Semua mutasi room/slot/jawaban memakai transaksi dan lock room, ditambah constraint akun/room serta command. PIN mendapat retry jika insert bertabrakan. Snapshot mengevaluasi deadline/expiry sebelum memeriksa sequence; sequence yang sama menghasilkan 204. Batas polling/write/create/join memakai limiter akun; brute force join juga dibatasi per IP dengan kuota yang tidak menyatukan polling satu kelas.

TTL lobby 30 menit, sesi aktif empat jam, jeda maksimal 15 menit. Akun peserta lama dapat rejoin setelah mulai, sedangkan peserta baru ditolak. Host terputus tidak membubarkan sesi; deadline server tetap berjalan. Timeout mengunci ronde dan guru dapat melanjutkan saat kembali.

## 3. Kontrak API aktual

Prefix: `/api/v1/utiplay/rooms`; semua endpoint memerlukan akun existing melalui Sanctum.

| Endpoint | Peran dan keluaran |
|---|---|
| GET `/packs?pack=ID` | Host: metadata paket yang diizinkan, versi terbit, compatibility/unsupported types. Tanpa isi soal/kunci. |
| POST `/` | Host: `mode=live-quiz`, `pack_id`, `version`, `capacity`, `command_id`; menghasilkan snapshot lobby. |
| POST `/join` | Akun aktif: `pin`, `command_id`; keanggotaan idempoten berdasarkan akun/room. Input PIN menormalisasi huruf dan whitespace. |
| GET `/{room}/snapshot?after_sequence=N` | Host/peserta: snapshot yang difilter sesuai peran, atau 204 jika tidak berubah. |
| POST `/{room}/commands` | Host: `command_id`, `sequence`, `action`; start/pause/resume/lock/reveal/next/end/cancel. |
| POST `/{room}/answers` | Peserta: `command_id`, `round` nol-based, `choice` integer untuk pilihan atau boolean untuk Benar/Salah. Tidak menerima score/correct buatan klien. |
| GET `/{room}/image` | Host/peserta hanya selama soal gambar aktif/terkunci/reveal; konten inline versi tetap. Setelah sesi berakhir akses ditutup. URL eksternal/public assets tetap mengikuti sifat publik sumbernya. |
| GET `/{room}/results` | Sesi finished saja: ranking aman + rincian sesuai peran, tanpa seluruh materi private. |

API: controller `LiveRoomController`, service `LiveRoomService`, policy `LiveRoomPolicy`, model/factory `LiveRoom`, `LiveParticipant`, `LiveCommand`. Frontend: `src/services/live-api.ts`, `src/games/live-arena/`, adapter `readLive/writeLive` yang memakai transport CSRF/auth existing pada `play-api.ts`, serta wiring App/registry/landing.

## 4. Bukti pengujian aktual

| Pemeriksaan | Hasil |
|---|---|
| `php artisan test --compact --filter=LiveRoomTest` | 12 tes/235 assertion lulus setelah perubahan metadata mode/ruleset dan media. |
| `php artisan test --compact` | Source final: 289 tes/3.200 assertion lulus. |
| `php vendor/bin/pint --dirty --format agent` | Lulus setelah format diperbaiki. |
| `npm test` | 28 file/200 unit test frontend lulus. |
| `npm run lint`, `npm run typecheck`, `npm run test:e2e:typecheck`, `npm run build` | Lulus; build final juga menjalankan TypeScript. Peringatan chunk Phaser existing tetap ada. |
| `e2e/live-arena.spec.ts` | Run final 11/11 lulus dengan fixture SQLite/server lokal terpisah: tujuh alur browser memakai API nyata, satu simulasi HTTP 30 peserta, dua kasus layout snapshot panjang, dan satu jalur guest. |
| Regresi `game-modes`, `arcade-catalog`, `arcade-stage`, `pick-a-side` | 40 skenario unik sudah lulus: 38 pada run gabungan, lalu seluruh spec stage 6/6 lulus setelah menghapus CTA tambahan yang membuat launch Arcade melampaui viewport kecil. |
| Diff dan dokumentasi | `git diff --check`, whitespace/conflict marker file baru, serta tautan dokumen lokal diperiksa. |

Kasus Live mencakup paket private tiga jenis sampai rekap dua siswa, pause/resume, reload peserta dan host, gambar scoped, respons command hilang lalu retry, putus polling lalu reconnect, viewport 320×568/390×844/568×320/1440×900, serta soal panjang/enam opsi untuk host dan peserta. API tests juga memeriksa peran, private milik orang lain, akun nonaktif, satu slot per akun, room penuh/late join, stale command, kunci tidak bocor, jawaban duplikat/palsu, batas timeout, immutable snapshot, expiry/cancel, serta hasil terpisah dari Arcade solo.

Run awal browser menemukan konfigurasi fixture session array yang membuat CSRF tidak bertahan antarpermintaan. Lingkungan pengujian diperbaiki menjadi session file/cookie localhost yang sesuai; CSRF produksi tidak dimatikan. Satu test reload juga diperbaiki agar menunggu server mengakui jawaban sebelum memuat ulang. Semua kasus lulus pada run final. Tombol hosting tidak ditambahkan ke layar launch Arcade yang padat; host memilih paket dari Live Arena.

### Simulasi 30 peserta

Lingkungan: SQLite testing terisolasi, PHP development server lokal port 8012, 30 akun uji, join dan jawaban dikirim paralel melalui HTTP.

- Join sampai countdown selesai: 10.849 ms.
- Batch jawaban sampai akhir pemeriksaan hasil: 7.039 ms.
- P95 respons jawaban: 6.215 ms.
- Error: 0; 30 jawaban diterima; hasil konsisten; laporan peserta hanya satu record miliknya sendiri.

Ini membuktikan correctness pada simulasi tersebut, **bukan** kapasitas/latensi produksi. Server development memproses request bergantian; belum menguji lock/contention InnoDB, worker web hosting, perangkat/jaringan kelas, beberapa room bersamaan, atau beban polling satu kelas dalam waktu panjang. Angka ini belum layak dijadikan janji kapasitas kelas produksi.

## 5. Reproduksi lokal yang terisolasi

Tes unit/API memakai database testing yang sudah dikonfigurasi repo. Fixture browser `tests/Fixtures/live-browser.php` menolak berjalan kecuali APP_ENV testing, SQLite, dan nama file di bawah `storage/framework/testing/live-browser-`.

Contoh menyiapkan **file baru**, dari repo API pada shell khusus pengujian:

```powershell
$env:APP_ENV='testing'
$env:DB_CONNECTION='sqlite'
$env:DB_URL=''
$env:DB_DATABASE=Join-Path (Get-Location) ('storage/framework/testing/live-browser-' + [guid]::NewGuid().ToString('N') + '.sqlite')
$env:CACHE_STORE='array'
$env:SESSION_DRIVER='file'
$env:SESSION_DOMAIN='null'
$env:SESSION_SECURE_COOKIE='false'
New-Item -ItemType Directory -Path storage/framework/testing -Force | Out-Null
New-Item -ItemType File -Path $env:DB_DATABASE | Out-Null
php tests/Fixtures/live-browser.php storage/framework/testing/live-browser-fixture.json
php artisan serve --host=127.0.0.1 --port=8012 --no-reload
```

Jangan menaruh bearer token fixture dalam source/checkpoint; JSON hasil fixture tetap di storage yang diabaikan Git. Nilai token tidak perlu ditampilkan. Di shell frontend:

```powershell
$env:LIVE_API_FIXTURE='C:\laragon\www\UtiPlay-API\storage\framework\testing\live-browser-fixture.json'
npm run test:e2e -- e2e/live-arena.spec.ts
npm run test:e2e -- e2e/game-modes.spec.ts e2e/arcade-stage.spec.ts e2e/arcade-catalog.spec.ts e2e/pick-a-side.spec.ts
```

Variabel di atas hanya untuk shell pengujian; tidak mengubah `.env`, APP_KEY, atau konfigurasi produksi. Tutup helper server sesudah pengujian. Migrasi baru hanya dijalankan pada database testing/memory dan fixture terisolasi selama batch ini, bukan database aplikasi utama atau produksi.

## 6. Checklist dan gate rilis

- [x] Host dan dua peserta dapat menyelesaikan satu sesi private tiga tipe sampai rekap lewat API nyata.
- [x] PIN/tautan/QR, identitas peserta, refresh host/siswa, retry, dan recovery lokal diperiksa.
- [x] Kunci serta media private dibatasi sesuai membership/fase; hasil mengikuti peran.
- [x] Waktu/skor/transisi/duplikasi diputuskan server; skor solo tidak tercampur.
- [x] Layout dan jalur lama yang relevan lulus regresi lokal.
- [x] Simulasi correctness 30 peserta HTTP lokal memiliki hasil/latensi yang tercatat.
- [ ] Kualifikasi kapasitas hosting, beban polling berkelanjutan, multi-room, dan InnoDB.
- [ ] HP fisik/Safari/jaringan kelas dan pilot guru/siswa.
- [ ] Migrasi pada lingkungan tujuan, deploy frontend/API yang kompatibel, dan smoke login/join/media/rekap live.
- [ ] Verifikasi cron hosting menjalankan scheduler sesuai kebutuhan expiry; tidak diperlukan WebSocket/daemon baru.

Konfigurasi batas peserta API: `UTIPLAY_LIVE_CAPACITY`, default 30. Untuk rilis awal, batasi sesuai hasil pengujian hosting; frontend mempunyai input batas peserta sehingga host dapat memilih nilai lebih rendah. Jangan menganggap default sebagai sertifikasi kapasitas.

Perintah baru `utiplay:live-expire` menandai room yang kedaluwarsa tanpa menghapus hasil. Scheduler mendaftarkannya setiap lima menit dengan overlap lock. Request snapshot/join/command tetap mengevaluasi deadline/TTL meskipun cron belum berjalan, sehingga browser host bukan pemilik clock. Rollback migrasi menjatuhkan tiga tabel beserta hasilnya; tidak dijalankan pada batch ini dan jangan dipakai pada data produksi tanpa rencana pemulihan.

## 7. Langkah berikutnya

Mulai Fase 3A, Battle private 1v1, dari kontrak room, policy, idempotensi, dan transport yang sudah tersedia. Tambahkan aturan dua pemain/readiness/disconnect/forfeit sebagai scope baru; jangan menganggap Live Quiz saat ini sudah menyediakan Battle. Pertahankan aturan `live-quiz.v1`, media scoped, data/tautan game lama, serta pemisahan bukti source, lokal, pilot, push, dan produksi.
