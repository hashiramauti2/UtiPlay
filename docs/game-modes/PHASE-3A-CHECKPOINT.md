# Fase 3A — Battle private 1v1

Status: implementasi dan verifikasi lokal selesai. Belum commit/push/deploy atau migrasi database utama.

- Anggota aktif dapat membuat tantangan dari paket publik, unlisted yang diketahui, atau private miliknya sesuai policy existing. Tidak memperoleh hak author Studio.
- Pembuat menjadi pemain pertama; hanya satu slot lawan. PIN `B` + enam digit, tautan, QR, identitas satu akun/satu slot, rejoin, dan lobby 30 menit.
- Keduanya harus siap. Countdown bersama 3 detik, durasi tiap soal sesuai versi beku, pembahasan otomatis 3 detik, lalu soal berikutnya. Pilihan Ganda, Benar/Salah, dan Tebak Gambar; tanpa power-up, jeda sepihak, XP, atau rating global.
- Skor benar 1000 + floor(500 × sisa/durasi). Deadline dan penerimaan server menentukan skor; hasil identik menjadi seri.
- Heartbeat adalah request snapshot/join/tindakan sah. Terputus 60 detik diberi pemulihan dengan timer tetap berjalan, lalu satu pemain yang masih hadir menang forfeit; keduanya pergi membatalkan pertandingan. Transisi dievaluasi pada request dan memakai deadline asli, sehingga polling terlambat tidak memperpanjang waktu.
- Rematch membuat satu room baru yang sama untuk kedua peminta, memakai versi/urutan/aturan beku. Kedua pemain perlu siap kembali. Sesi lama dan skor tidak ditimpa.
- Snapshot, media, dan hasil memerlukan membership. Jawaban ronde dan poinnya ditutup sampai pembahasan. Rekap jawaban hanya milik sendiri. Pembuat tidak memperoleh endpoint kontrol guru.

## Kontrak tambahan

- `GET /api/v1/utiplay/rooms/packs?mode=battle-private` menerima anggota aktif; default `live-quiz` tetap khusus host Studio.
- `POST /rooms`: `mode=battle-private`, `capacity=2`, pack/version dan command UUID; `ruleset=battle-private.v1`.
- Commands: `ready`, `unready`, `surrender`; `cancel` hanya pembuat saat lobby. Sequence dan retry ID berlaku seperti Live Quiz.
- `POST /rooms/{id}/rematch` dengan command UUID mengembalikan canonical successor. Retry maupun permintaan lawan tidak menggandakan room.
- Migrasi tambahan `2026_10_23_235544_add_battle_state_to_live_rooms.php`: outcome/rematch dan ready/heartbeat. Jalankan bersama migrasi fondasi Fase 2 di lingkungan tujuan.

## Bukti dan batas

- PHPUnit Battle + Live Quiz: 19 tes, 415 assertion saat penutupan awal. Meliputi tiga tipe sampai seri/rematch, akses private, kapasitas/duplikasi, readiness, stale/retry, deadline, forfeit/pemulihan, pembatalan, dan TTL.
- Playwright Battle + discovery: 19 tes lolos pada penutupan awal; dua akun nyata menyelesaikan tiga tipe sampai menang/kalah, refresh, rematch; viewport 320×568 dan 568×320. Uji tambahan tiga request join bersamaan lolos: tepat satu lawan diterima dan dua ditolak penuh (409). Setelah hardening deadline, tes Battle berjumlah delapan; backend keseluruhan 302 tes lolos dan tes target multiplayer 25 tes/650 assertion lolos.
- Frontend: 200 unit tes; typecheck aplikasi/E2E, lint dan Pint lolos. Snapshot HP diperiksa secara visual.
- Browser memakai API nyata pada SQLite terisolasi dan akun sintetis. Ini bukan bukti locking InnoDB, kapasitas hosting, pilot perangkat fisik, atau penerimaan produksi. Database utama tidak diubah.

Reproduksi: ikuti setup fixture pada checkpoint Fase 2, gunakan database testing baru dan `tests/Fixtures/live-browser.php`; set `LIVE_API_FIXTURE` ke JSON fixture lalu `npm run test:e2e -- e2e/battle.spec.ts`. Token fixture hanya di storage testing yang diabaikan Git.

Pembaruan batch 4–6: kesiapan/unready hanya mengubah flag milik pemain, sehingga kedua akun dapat memakai sequence lobby yang sama. Status lobby dan countdown tetap diputuskan atomik; kontrol bersama lain masih mensyaratkan sequence terbaru. Kedua pemain dapat memakai `leave` sebelum mulai, dengan hasil cancelled. Halaman Battle juga mengikuti [penyelarasan visual](VISUAL-CHECKPOINT.md) bersama mode baru lainnya.
