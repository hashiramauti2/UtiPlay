# Pick A Side — Phase 1 Checkpoint

Tanggal: 22 September 2026  
Status: source implementation complete; live browser/camera acceptance open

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

- `npm run lint`: lulus setelah warning cleanup ref diperbaiki.
- `npm run typecheck`: lulus.
- `npm test -- --run`: **6 file, 28 test lulus**.
- `npm run build`: lulus.
- Lazy asset Pick A Side: JS sekitar **12.77 kB / 4.04 kB gzip**; CSS **6.20 kB / 1.91 kB gzip**.
- Phaser tetap menjadi chunk terpisah dan tidak menjadi dependency module Pick A Side.
- Browser automation lokal tidak dapat dipercaya oleh bridge yang tersedia, sehingga visual, permission prompt, webcam nyata, dan device switch **belum diklaim lulus**.

## Checklist acceptance fase

- [x] Launcher menampilkan dua game.
- [x] Launcher tidak meminta kamera.
- [x] Kamera hanya diminta oleh tombol guru pada source contract.
- [x] A kiri/B kanan dan mirror hanya video pada DOM/CSS contract.
- [x] Lima ronde mock dan No-Camera Mode tersedia.
- [x] Unit tests camera cleanup dan state machine lulus.
- [x] Frontend quality gates lulus.
- [ ] Permission prompt dan webcam nyata diverifikasi di browser tepercaya.
- [ ] Visual 1280×720/1366×768 diperiksa langsung.

## Batas klaim

- Ini vertical slice source lokal, belum terhubung backend Pick A Side.
- Tidak ada upload/rekaman pada source implementation; network audit browser nyata masih terbuka.
- Source vertical slice kemudian disimpan pada commit lokal `ca15806`; belum ada push atau deployment.
- Fase 1 belum ditandai complete pada PRD sampai dua acceptance browser di atas memiliki bukti.

## Langkah pertama fase berikutnya

Lakukan browser/device QA tepercaya untuk menutup Fase 1, lalu lanjutkan Fase 2 pada calibration, fullscreen, camera error/device switch, accessibility, dan network privacy audit.
