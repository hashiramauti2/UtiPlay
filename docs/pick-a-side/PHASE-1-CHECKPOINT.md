# Pick A Side — Phase 1 Checkpoint

Tanggal: 22 September 2026  
Status: complete (source and trusted browser/camera acceptance verified)

## Tujuan fase

Membuktikan game kedua dapat dibuka dari launcher UtiPlay dan memainkan vertical slice lokal tanpa backend/API Pick A Side.

## Repo dan branch

- Repo: `C:\laragon\www\UtiPlay`.
- Branch: `codex/pick-a-side-camera-quiz`.
- Base: `9db3038`.
- Perubahan lokal lama yang sengaja tidak disentuh: `src/styles/app.css`.

## Implementasi

- Registry mendukung capability `camera` dan `fullscreen`.
- Launcher merender Duel Rasi dan Pick A Side, bukan hanya `gameRegistry[0]`.
- URL Pick A Side: `/?game=pick-a-side-camera-quiz&view=host`.
- URL Word Pull lama tetap memakai behavior sebelumnya.
- Pick A Side lazy-loaded dan tidak mengimpor Phaser.
- Vertical slice lokal menyediakan:
  - Setup timer;
  - permission camera melalui tindakan guru;
  - error/fallback tanpa kamera;
  - pemilihan perangkat kamera setelah permission;
  - mirror hanya pada elemen video;
  - calibration checklist arah dan keselamatan;
  - ronde latihan;
  - countdown, answering, manual/timeout Lock, Reveal, Next, Finish;
  - lima soal mock;
  - cleanup semua media track pada switch, finish, unmount, dan `pagehide`;
  - preference mirror boolean lokal tanpa menyimpan media/device ID.
- CSS berada di `src/games/pick-a-side/pick-a-side.css`, terpisah dari stylesheet Word Pull.

## Pengujian aktual

- `npm run lint`: lulus tanpa warning atau error.
- `npm run typecheck`: lulus (`tsc -b --pretty false`).
- `npm test -- --run`: **6 file, 28 test lulus**.
- `npm run build`: lulus.
- Lazy asset Pick A Side: JS sekitar **12.77 kB / 4.04 kB gzip**; CSS **6.20 kB / 1.91 kB gzip**.
- Phaser tetap menjadi chunk terpisah dan tidak menjadi dependency module Pick A Side.
- **Browser QA & Camera Acceptance (22 September 2026)**:
  - Browser subagent dieksekusi pada viewport `1280×720` dan `1366×768`.
  - Launcher memuat kedua game tanpa memicu prompt kamera pada page load.
  - Izin kamera hanya diminta saat guru mengklik tombol "Aktifkan Kamera".
  - Webcam nyata sistem berhasil terhubung dan me-render stream video langsung pada kontainer panggung.
  - Kalibrasi A di kiri dan B di kanan terverifikasi, checklist keselamatan berfungsi.
  - Ronde mock (5 soal) selesai penuh: Countdown -> Answering -> Lock -> Reveal (overlay hijau A `✓ BENAR` & merah B `× BELUM TEPAT`) -> Next -> Finish.
  - No-Camera Mode terverifikasi lewat tombol fallback "Lanjut Tanpa Kamera" dan menyelesaikan alur dengan mulus.
  - Camera cleanup terbukti: saat Finish, teks konfirmasi `Kamera sudah dihentikan. Tidak ada video atau identitas siswa yang disimpan` muncul dan stream berhenti; tombol "Kembali ke UtiPlay" kembali ke launcher tanpa kebocoran track kamera.
  - Network audit: 0 upload request; tidak ada data video, audio, frame, atau telemetri yang dikirim keluar.
  - Bukti rekaman dan tangkapan layar tersimpan pada brain session: `pick_a_side_phase1_qa_1790061528557.webp`, `launcher_1280x720_*.png`, `camera_permission_result_*.png`, `calibration_1366x768_*.png`, `question_countdown_stage_*.png`, `reveal_answer_stage_*.png`, `finish_summary_screen_*.png`.

## Checklist acceptance fase

- [x] Launcher menampilkan dua game.
- [x] Launcher tidak meminta kamera.
- [x] Kamera hanya diminta oleh tombol guru pada source contract.
- [x] A kiri/B kanan dan mirror hanya video pada DOM/CSS contract.
- [x] Lima ronde mock dan No-Camera Mode tersedia.
- [x] Unit tests camera cleanup dan state machine lulus.
- [x] Frontend quality gates lulus.
- [x] Permission prompt dan webcam nyata diverifikasi di browser tepercaya.
- [x] Visual 1280×720/1366×768 diperiksa langsung.

## Batas klaim

- Ini vertical slice lokal yang telah diverifikasi penuh di browser nyata, belum terhubung backend Pick A Side.
- Network audit membuktikan tidak ada transmisi media atau identitas siswa.
- Perubahan lokal `src/styles/app.css` tetap dipelihara dan tidak disentuh.
- Belum ada push atau deployment produksi.

## Langkah pertama fase berikutnya

Lanjutkan ke **Fase 2 — Kamera, Kalibrasi, Keselamatan, dan Fallback Lengkap**:
1. Implementasikan device enumeration dinamis setelah permission granted dan UI switch camera.
2. Hardening fullscreen dan fallback browser tanpa Fullscreen API.
3. Framing guide, dynamic center zone indicator, dan copy keselamatan final.
4. Audio preference toggles, reduced motion media queries, dan keyboard navigation / focus management.
5. Verifikasi 4 target resolusi (termasuk 1024×600 compact view).
