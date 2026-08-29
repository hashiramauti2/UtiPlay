# Phase 4 Checkpoint — Online Lobby dan Lifecycle Match

Tanggal: 29 Agustus 2026  
Status: selesai untuk pilot MVP lokal

## Perubahan utama

- PIN enam digit dibuat server-side dan tidak pernah diterima dari client sebagai sumber kebenaran.
- Host online memiliki lobby, QR join, daftar dua slot tim, ready state, countdown, pause, resume, end, dan rematch.
- Controller online bergabung dengan `match + team + pin`, menampilkan status tim, prompt, input jawaban, cooldown, dan feedback hasil.
- Lifecycle match authoritative berada di `UtiplayMatchService`; snapshot melakukan sinkronisasi countdown, round start, timeout, dan rotasi ronde.
- Claim jawaban benar memakai transaction, row lock, conditional update, dan idempotent `submission_id`.
- Frontend memakai conditional snapshot polling satu detik sebagai transport pilot MVP. Respons `204`, `Cache-Control: no-store`, sequence guard, dan limiter terpisah menjaga payload serta aksi pengguna tetap terkendali; WebSocket/broadcast ditunda sampai kebutuhan skala pilot membuktikannya perlu.
- Error pada create, lifecycle action, ready, dan submit ditampilkan ke UI tanpa unhandled promise.
- Hook online mempertahankan snapshot terakhir saat error jaringan sementara, mengabaikan respons polling yang stale, dan memicu refresh saat tab kembali terlihat atau koneksi online lagi.
- Bootstrap session diselesaikan sebelum polling dan auto-join dimulai. Ini mencegah request guest pada React Strict Mode menimpa cookie hasil one-time handoff.
- Saat snapshot sedang dipulihkan, controller menonaktifkan submit agar jawaban tidak dikirim berdasarkan ronde stale.
- Perubahan yang terlihat oleh client (join, ready, pause, round activation, cooldown, dan lifecycle match) menaikkan `match.sequence`; polling conditional dapat menerima `204 No Content` ketika belum ada perubahan.
- Host online kini merender prompt, Phaser Arena, pull position, dan victory dari snapshot server; controller menampilkan arah serta progres Word Star yang sama.
- Refresh controller memulihkan kepemilikan slot dari snapshot tanpa meminta PIN ulang. Bootstrap sesi Host dan hook match berbagi satu promise sehingga one-time handoff tidak ditukar dua kali.
- Aset prompt starter yang masih berstatus placeholder mendapat fallback emoji agar gambar yang belum tersedia tidak tampil rusak.

## File penting

- `src/games/word-pull/WordPullOnlineHost.tsx`
- `src/games/word-pull/WordPullOnlineController.tsx`
- `src/games/word-pull/use-online-match.ts`
- `src/games/word-pull/MatchQrCode.tsx`
- `src/services/utiplay-api.ts`
- `app/Services/UtiplayMatchService.php`
- `app/Http/Controllers/Api/UtiplayMatchController.php`
- `tests/Feature/UtiplayApiTest.php`
- `C:\laragon\www\UtiClass\tools\utiplay-local-e2e-smoke.php`

## Pengujian yang benar-benar dijalankan

Backend UtiClass:

- `php artisan migrate --force` — tiga migration UtiPlay berhasil pada database lokal, batch 30.
- `php artisan db:seed --class=UtiplayStarterPackSeeder --force` — 1 pack, 20 prompt, 0 match baru.
- `php artisan test --filter=UtiplayApiTest` — 16 test, 158 assertion lulus, termasuk 35 snapshot poll yang tidak menghabiskan limiter Ready.
- Regresi `CoreFlowsTest + QuizFlowTest + LiveArenaCompatibilityTest + TeamQuestDomainTest` — 31 test, 299 assertion lulus.
- Pint scoped pada file UtiPlay — lulus.
- `php tools/utiplay-local-e2e-smoke.php` — live local API flow lulus: Host membuat match, Aurora/Solar join + Ready, Solar wrong, Aurora correct tiga ronde, pause/resume, victory, dan rematch.

Frontend UtiPlay:

- `npm run lint` — lulus.
- `npm run typecheck` — lulus.
- `npm test -- --run` — 15 test lulus.
- `npm run build` — lulus; warning chunk Phaser sekitar 1,21 MB (gzip 332 KB) tetap dicatat.

Browser E2E lokal:

- Tiga browser context terpisah memakai session UtiClass Host, Aurora, dan Solar pada match `b8c4e402-5075-4f27-a4d1-c1107e83db3e`.
- PIN/QR join mengisi dua slot; Aurora dan Solar menekan Ready, lalu Host memulai countdown hingga semua layar memasuki ronde aktif.
- Solar mengirim jawaban salah dan menerima cooldown dua detik. Aurora kemudian menghasilkan lima accepted pull; posisi authoritative tampil konsisten `1/5 → 2/5 → 3/5 → 4/5 → 5/5` pada Host dan kedua controller.
- Host menampilkan Phaser Arena `VICTORY`; Aurora melihat `Tim kamu menang`, Solar melihat `Tim lawan menang`, dan ketiganya menunjukkan Word Star menuju Aurora `5/5`.
- Pause dan resume dari Host terlihat sebagai `PAUSED` lalu `LIVE` pada controller. Refresh controller memulihkan tim serta hasil finished tanpa PIN; refresh Host memulihkan lobby match dari URL.
- Rematch membuat match baru `34d544b2-b88a-4a80-831d-513ac9e5f631` dan kembali ke lobby kosong dengan PIN/QR baru.
- Saat browser QA, ditemukan lalu diperbaiki empat defect aktual: limiter snapshot bercampur dengan Ready, double exchange handoff, reconnect controller tanpa PIN, dan `crypto.randomUUID()` yang tidak tersedia pada salah satu browser.

## Checklist Fase 4

Seluruh checklist Fase 4 pada PRD dicentang berdasarkan kombinasi E2E tiga browser, API concurrency/idempotency test, reconnect test, dan live local API harness.

## Risiko dan batas setelah checkpoint

- Migration UtiPlay dan seeder starter sudah dijalankan pada database lokal `utiverse` (batch 30): 1 pack dan 20 prompt; 1 match demo kemudian dibuat untuk E2E.
- Simulasi offline/online belum menjadi test browser otomatis; refresh dan reconnect terautentikasi sudah dibuktikan manual.
- Conditional polling satu detik dipilih untuk pilot MVP lokal. Kapasitas dan latensi harus diukur pada pilot kelas sebelum memutuskan migrasi ke broadcast/WebSocket.
- URL gambar starter masih placeholder opaque dengan status lisensi `placeholder_pending_original_art`.
- Satu match demo yang sudah berjalan diberi window ronde 300 detik khusus selama instrumentasi browser; default produk tetap 20 detik dan sudah diuji pada API/harness.
- Satu refresh Host sempat menerima `500 MissingAppKey` dari Apache lokal; retry berikutnya dan pemeriksaan endpoint langsung kembali normal. Kejadian tidak terulang, tetapi konfigurasi Laragon/environment perlu dipantau pada hardening Fase 5.
- Belum ada commit atau push.

## Langkah berikutnya

1. Masuk Fase 5: loading/error/expired/takeover, slow-network, accessibility, audio, dan reduced-motion.
2. Tambahkan browser automation repeatable untuk tiga context ketika infrastruktur test session tersedia.
3. Ganti placeholder prompt dengan artwork berlisensi/final dan ukur conditional polling pada pilot kelas.
