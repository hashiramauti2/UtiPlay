# Phase 5 Checkpoint — Ketahanan, Aksesibilitas, dan Polish

Tanggal: 29 Agustus 2026  
Status: selesai; siap masuk Fase 6

## Perubahan utama

- Host membedakan state membuat match, memuat match dari URL, gagal memuat, dan reconnect. Snapshot lama tidak lagi tampil sebagai tombol membuat match baru.
- Controller memiliki state loading, guest, error, reconnect, expired, ended, dan reconnect/takeover oleh akun controller yang sama.
- Match yang melewati `expires_at` berubah authoritative menjadi `cancelled` saat snapshot berikutnya dan Host dapat membuat rematch.
- Snapshot membawa `last_resolution` hanya untuk ronde yang sudah resolved. Timeout kini dapat mengungkap jawaban ronde sebelumnya tanpa membocorkan answer key ronde aktif.
- Request frontend memiliki timeout delapan detik dan pesan network yang dapat ditindaklanjuti.
- Polling mempertahankan status `ready` pada satu kegagalan sementara, baru menampilkan reconnect setelah dua kegagalan berturut-turut, dan memakai backoff eksponensial hingga delapan detik.
- Submit controller dikunci selama request. Retry network memakai `submission_id` yang sama sehingga respons hilang tidak menggandakan pull.
- Audio mute tersedia pada Host dan controller online. Semua `AudioContext` ditutup setelah cue selesai atau saat komponen unmount.
- Reduced-motion tetap menonaktifkan animasi CSS dan tween Phaser.
- Controller memakai tinggi viewport dinamis, vertical scrolling, safe-area bottom padding, input 16 px, dan `enterKeyHint=send` untuk mengurangi gangguan keyboard ponsel.
- Copy guru tetap Bahasa Indonesia; istilah gameplay pendek seperti `Word Star`, `Ready`, `Live`, dan `Picture to English Word` dipertahankan konsisten.

## Pengujian yang dijalankan

Backend UtiClass:

- `php artisan test --filter=UtiplayApiTest` — 18 test, 170 assertion lulus.
- Test baru mencakup expiry menjadi cancelled, timeout resolution, rejoin/takeover akun yang sama, penolakan takeover akun berbeda, limiter polling, concurrency, dan idempotency.
- Regresi `CoreFlowsTest + QuizFlowTest + LiveArenaCompatibilityTest + TeamQuestDomainTest` — 31 test, 299 assertion lulus.
- Pint scoped — lulus.

Frontend UtiPlay:

- `npm run lint` — lulus.
- `npm run typecheck` — lulus.
- `npm test -- --run` — 21 test lulus.
- Empat test reconnect policy membuktikan satu kegagalan tidak memunculkan alarm palsu, kegagalan berulang memunculkan reconnect, backoff dibatasi delapan detik, dan error authorization tidak diperlakukan sebagai gangguan jaringan.
- Slow-request test membuktikan abort delapan detik menjadi `UTIPLAY_NETWORK_TIMEOUT`.
- Stable submission test membuktikan retry dapat memakai UUID yang sama.
- `npm run build` — lulus. Entry utama 271,20 kB (gzip 86,66 kB); Phaser tetap chunk terpisah 1.208,42 kB (gzip 332,40 kB).

Browser checkpoint gabungan:

- Host 1536×864 mengisi tepat satu viewport tanpa overflow horizontal/vertikal dan hanya memiliki satu canvas Phaser.
- Controller 390×844 dan 320×568 tidak memiliki overflow horizontal; vertical scroll pada layar pendek tetap tersedia.
- Pada 320×568, input dapat diklik dan difokuskan, otomatis berada di area terlihat (`top 259`, `bottom 309`), serta tetap memakai font 16 px.
- Siklus Host → Controller → Host menghasilkan canvas `1 → 0 → 1`, sehingga canvas tidak menumpuk saat route berubah.
- Tombol mute dapat diubah melalui browser. Reduced-motion dan cleanup audio tetap dilindungi oleh implementasi serta tes otomatis.
- Host tetap ter-render stabil selama perpindahan viewport dan route. Sandbox browser tidak menyediakan API frame-timing, sehingga tidak dicatat angka FPS buatan; validasi perangkat kelas nyata diteruskan sebagai pilot Fase 6.

## Checklist akhir

- Loading/error/expired/reconnect/takeover: selesai dan dilindungi tes API/client.
- Slow network dan event duplication: tes otomatis lulus.
- Audio/mute/reduced-motion: selesai; mute juga diverifikasi lewat browser.
- Keyboard mobile: input 16 px dapat dijangkau dan difokuskan pada viewport 320×568.
- Cleanup canvas/listener/timer/audio: selesai; lifecycle canvas browser `1 → 0 → 1`.
- Bundle: dianalisis dan Phaser tetap lazy chunk.
- Performance Host: render viewport target stabil tanpa overflow atau canvas ganda; uji perangkat kelas nyata masuk pilot Fase 6.
- Copy: audit source selesai.

## Batas saat ini

- `APP_URL` lokal UtiClass sudah diselaraskan ke `http://uticlass.test`; frontend URL dan allowlist origin lokal juga sudah eksplisit serta config cache dibersihkan.
- Health check terminal membuktikan `/up` HTTP 200, proxy UtiPlay mencapai session endpoint UtiClass, dan CORS credentialed origin sesuai. Live API smoke menyelesaikan wrong, accepted, victory, dan rematch.
- Sesuai Mode Hemat Token, browser hanya dipakai pada satu checkpoint gabungan setelah seluruh verifikasi terminal selesai.
- Koneksi browser pertama gagal, tetapi runtime browser lokal kedua berhasil menyelesaikan matriks 1536×864, 390×844, dan 320×568 tanpa loop verifikasi berulang.
- Acceptance browser Fase 5 ditutup berdasarkan matriks viewport, fokus input, interaksi mute, dan lifecycle canvas di atas. Jaringan serta perangkat kelas nyata tetap menjadi ruang lingkup pilot Fase 6.
- Artwork prompt masih memakai fallback emoji sampai aset final tersedia.
- Handoff Git Fase 5 disetujui pemilik produk; commit dan push dilakukan setelah checkpoint ini dirapikan.

## Langkah berikutnya

1. Commit dan push perubahan Fase 5 setelah pemilik produk menyetujui handoff Git.
2. Mulai Fase 6 dengan konten pilot, laporan minimum, dan uji kelas pada jaringan serta perangkat nyata.
3. Catat disconnect nyata selama pilot agar transport polling dapat dievaluasi berdasarkan data, bukan dugaan.
