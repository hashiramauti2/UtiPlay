# Phase 5 Checkpoint — Ketahanan, Aksesibilitas, dan Polish

Tanggal: 29 Agustus 2026  
Status: implementasi inti selesai; device/browser acceptance masih berjalan

## Perubahan utama

- Host membedakan state membuat match, memuat match dari URL, gagal memuat, dan reconnect. Snapshot lama tidak lagi tampil sebagai tombol membuat match baru.
- Controller memiliki state loading, guest, error, reconnect, expired, ended, dan reconnect/takeover oleh akun controller yang sama.
- Match yang melewati `expires_at` berubah authoritative menjadi `cancelled` saat snapshot berikutnya dan Host dapat membuat rematch.
- Snapshot membawa `last_resolution` hanya untuk ronde yang sudah resolved. Timeout kini dapat mengungkap jawaban ronde sebelumnya tanpa membocorkan answer key ronde aktif.
- Request frontend memiliki timeout delapan detik dan pesan network yang dapat ditindaklanjuti.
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
- `npm test -- --run` — 17 test lulus.
- Slow-request test membuktikan abort delapan detik menjadi `UTIPLAY_NETWORK_TIMEOUT`.
- Stable submission test membuktikan retry dapat memakai UUID yang sama.
- `npm run build` — lulus. Entry utama 262,78 kB (gzip 84,13 kB); Phaser tetap chunk terpisah 1.208,42 kB (gzip 332,40 kB).

## Checklist sementara

- Loading/error/expired/reconnect/takeover: implementasi dan tes backend selesai; verifikasi browser final belum dicentang.
- Slow network dan event duplication: tes otomatis lulus.
- Audio/mute/reduced-motion: implementasi selesai; interaksi browser final belum dicentang.
- Keyboard mobile: CSS dan semantics selesai; viewport 320 px + keyboard belum diverifikasi ulang.
- Cleanup canvas/listener/timer/audio: implementasi tersedia; lifecycle browser perlu diulang setelah tab dapat dikendalikan.
- Bundle: dianalisis dan Phaser tetap lazy chunk.
- Performance Host: build snapshot tersedia; runtime snapshot perangkat target belum dijalankan.
- Copy: audit source selesai.

## Batas saat ini

- Dev server aktif kembali pada port `5174`, tetapi kontrol browser menolak reload hostname khusus `utiplay.test`. Tidak dilakukan bypass atau pergantian surface.
- Checklist PRD Phase 5 tetap terbuka sampai Host dan controller diverifikasi pada viewport desktop 16:9, 390 px, serta 320 px dengan fokus input.
- Artwork prompt masih memakai fallback emoji sampai aset final tersedia.
- Belum ada commit atau push.

## Langkah berikutnya

1. Reload tab preview dari UI pengguna lalu ulangi browser QA Host dan controller.
2. Jalankan viewport matrix 1536×864, 390×844, dan 320×568; pastikan input/focus tetap dapat dijangkau.
3. Verifikasi mute, reduced-motion, reconnect banner, loading/error/expired, serta cleanup canvas pada route change.
4. Catat runtime performance snapshot lalu tentukan apakah seluruh checklist Phase 5 dapat ditutup.
