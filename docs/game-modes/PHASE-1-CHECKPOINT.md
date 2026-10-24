# Mode UtiPlay — Fase 1: pengelompokan dan penemuan game

Tanggal: 24 Oktober 2026 (WITA).

Status: implementasi dan verifikasi lokal selesai. Batch ini menutup Fase 0 dan Fase 1; Fase 2 belum dimulai. Belum commit/push/deploy, pengujian perangkat fisik, atau smoke produksi.

Acuan: [PRD mode](../../PRD-UTIPLAY-MODES-BATTLE-LIVE-ARENA.md), [kontrak Fase 0](PHASE-0-CHECKPOINT.md).

## Perubahan yang dapat dicoba

- Beranda menampilkan empat area: Arcade, Classroom Action, Battle, dan Live Arena. Dua area terakhir jelas berstatus belum tersedia dan tidak mempunyai tombol main/link yang menyesatkan.
- Arcade tetap menjadi kartu pertama dengan launch route yang sama. Classroom Action mengarahkan ke koleksi Word Pull dan Pick A Side yang mempertahankan URL/runtime lama.
- Kartu Susun Kata coming soon yang menduplikasi Arcade dihapus. Cari Kata dan Susun Kata ditemukan di dalam Arcade.
- Lobby Arcade mempunyai sepuluh pintasan latihan per jenis dan akses latihan campuran. Latihan ini memakai contoh bawaan dan tidak memerlukan akun; tidak membuat salinan paket private pengguna.
- Pintasan Cari Kata mandiri mempertahankan runtime, preferensi, akses paket, dan jalur lama tanpa migrasi diam-diam.
- Tautan latihan satu jenis, misalnya `/?game=arcade&view=play&demo=scramble`, bertahan setelah refresh. Replay tetap menggunakan paket latihan yang dipilih. Ganti paket ke campuran mengubah URL sehingga refresh tetap mengikuti pilihan baru.
- Link demo lama `audio` dan `truth` tetap mengikuti perilaku kompatibilitas sebelumnya: membuka latihan campuran. Nama tipe baru menggunakan `audio-quiz` dan `true-false`, sehingga tidak mengambil alih alias lama.
- Aturan skor, engine kompetitif, API, schema database, paket terbit, dan leaderboard tidak berubah.

## Source yang berubah

| File | Tujuan |
|---|---|
| `src/games/registry.ts` | Metadata mode eksplisit untuk runtime existing; planned mode tidak dimasukkan sebagai runtime baru. |
| `src/landing/LandingPage.tsx`, `landing.css` | Empat area produk, koleksi Classroom Action, label ketersediaan, dan layout responsif. |
| `src/games/arcade/content.ts` | Paket contoh satu tipe dan allowlist demo yang tetap menjaga alias lama. |
| `src/games/arcade/ArcadeGame.tsx` | Resolusi/URL latihan sesuai pilihan dan refresh/replay. |
| `src/games/arcade/ArcadeLobby.tsx`, `arcade-lobby.css` | Penemuan sepuluh tipe game, latihan campuran, dan pintasan Cari Kata mandiri. |
| `e2e/game-modes.spec.ts` | Alur mode, empat viewport, sepuluh pintasan, dan Susun Kata sampai hasil/replay. |
| `e2e/word-search.spec.ts` | Sesuaikan kontrak discovery Cari Kata ke pengelompokan baru, tetap menguji runtime lama. |

Repo API tetap bersih dan tidak diubah. Tidak ada dependency atau migrasi baru.

## Bukti pemeriksaan aktual

| Pemeriksaan | Hasil |
|---|---|
| `npm run lint` | Lulus, termasuk pemeriksaan ulang setelah perubahan terakhir. |
| `npm run typecheck` | Lulus. Build final juga menjalankan `tsc -b`. |
| `npm run test:e2e:typecheck` | Lulus setelah perbaikan penggunaan `Array.from` agar sesuai DOM lib konfigurasi E2E. |
| `npm test` | 28 file, 200 test lulus. |
| `npm run build` | Lulus pada source final; peringatan ukuran chunk Phaser existing tetap ada. |
| `e2e/game-modes.spec.ts` | Run akhir 15/15 lulus: viewport 320/390/768/1440, status planned, URL lama, sepuluh jenis, refresh/selesai/replay/ganti paket Susun Kata. |
| `e2e/arcade-practice.spec.ts`, `e2e/arcade-catalog.spec.ts` | 15/15 skenario lulus pada run gabungan: paket campuran, viewport, alias lama, katalog/filter/leaderboard/cover, dan launch Arcade. |
| `e2e/arcade-mixed.spec.ts`, `e2e/word-search.spec.ts`, `e2e/pick-a-side.spec.ts`, `e2e/word-pull-recovery.spec.ts` | Run akhir 38/38 lulus: putaran sepuluh tipe, editor, touch, standalone Cari Kata, launcher game kelas, fake-camera lifecycle, dan recovery tim Word Pull. |
| Pemeriksaan visual | Screenshot layout desktop 1440 dan pemeriksaan IAB lokal pada viewport panel: kartu mode serta layar latihan Susun Kata terbaca. |
| Diff | `git diff --check` lulus; file dokumentasi/E2E baru juga diperiksa untuk whitespace, conflict marker, dan tautan dokumen lokal. |

Total browser adalah 68 skenario unik yang telah lulus pada run terkait, bukan seluruh suite E2E repository. Pada run awal gabungan, satu test baru gagal karena selector mengharapkan tombol pemeriksaan Susun Kata yang memang tidak ada; susunan benar dinilai otomatis oleh game. Test disesuaikan, lalu seluruh spec baru lulus 15/15. Tidak ada kegagalan yang disembunyikan sebagai pass.

Perintah browser yang dijalankan:

```powershell
npm run test:e2e -- e2e/game-modes.spec.ts e2e/arcade-practice.spec.ts e2e/arcade-catalog.spec.ts
npm run test:e2e -- e2e/game-modes.spec.ts
npm run test:e2e -- e2e/arcade-mixed.spec.ts e2e/word-search.spec.ts e2e/pick-a-side.spec.ts e2e/word-pull-recovery.spec.ts
```

Browser otomatis menggunakan Chrome dan fixture/mock test existing. IAB lokal berhasil lewat jalur browser yang tersedia setelah koneksi skill browser awal gagal; bukan bukti auth/API produksi. Layanan akun/katalog pada konfigurasi lokal IAB tidak tersambung saat pemeriksaan, tetapi latihan tanpa akun tetap dapat dibuka dan diperiksa. Katalog/akses akun diverifikasi terpisah lewat fixture browser; ini tidak menggantikan smoke produksi.

## Acceptance Fase 1

- [x] Pengelompokan sesuai cara bermain dan status mode yang jujur.
- [x] Susun Kata dapat ditemukan, dibuka, diselesaikan, dan diulang di Arcade.
- [x] Latihan campuran dan satu jenis tersedia tanpa harus membuat paket terlebih dahulu.
- [x] URL Cari Kata mandiri, Word Pull, dan Pick A Side tetap bekerja pada pemeriksaan lokal.
- [x] Keterbacaan/overflow diperiksa pada ukuran HP, tablet, dan desktop; bukan klaim pengujian HP fisik.
- [x] Regresi lokal yang relevan dan quality gates di atas lulus.

## Batas rilis dan langkah berikutnya

Masih terbuka di tingkat rilis: HP fisik/Safari, deployment, live authentication/API, dan acceptance pengguna di produksi. Source belum di-commit atau di-push. Beranda tidak menampilkan Masuk dengan PIN room baru karena resolver dan runtime tersebut baru dibuat pada Fase 2.

Mulai berikutnya dari Fase 2: implementasikan room private Live Quiz sampai rekap dengan tiga tipe kuis singkat sesuai kontrak Fase 0. Kerjakan backend/frontend sebagai pasangan kompatibel, uji izin peserta/media private dan pemulihan koneksi, lalu buktikan kapasitas 30 peserta sebelum menawarkan batas tersebut. Jangan mengulang Fase 1 atau menganggap contract room di dokumentasi sebagai endpoint yang sudah tersedia.
