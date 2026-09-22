# Pick A Side — Phase 0 Checkpoint

Tanggal: 22 September 2026  
Status: complete dengan satu regression baseline UtiClass terpisah

## Tujuan fase

Merekonsiliasi backend UtiPlay yang sebelumnya tertinggal dengan `UtiClass/main` terbaru, membuat branch kerja terisolasi, dan memastikan fondasi Duel Rasi tetap dapat diuji sebelum Pick A Side menambah API baru.

## Repo dan branch

- UtiPlay awal: `main` pada `9db3038`.
- UtiPlay kerja: `codex/pick-a-side-camera-quiz`.
- UtiClass awal: `main` pada `91fcb65`.
- UtiClass kerja: `codex/utiplay-platform-reconcile`.
- Merge rekonsiliasi lokal: `14b2c69` (`merge: reconcile utiplay backend with current main`).
- Branch `feature/utiplay-backend` diintegrasikan dengan merge `--no-ff`; branch historis tidak ditulis ulang.
- Perubahan lokal lama `src/styles/app.css` pada UtiPlay tetap tidak disentuh dan tidak boleh ikut stage/commit Pick A Side.

## Implementasi

- Backend UtiPlay existing kini tersedia di atas UtiClass main terbaru.
- Route session, packs, create/join/ready/lifecycle/snapshot/attempt/report terdaftar.
- Tidak ada migration atau API Pick A Side yang dibuat pada Fase 0.
- MySQL Laragon lokal sempat tidak berjalan; proses test yang menunggu dihentikan, lalu MySQL lokal dinyalakan dan test diulang pada database `utiverse_testing`.

## Pengujian aktual

- `php artisan route:list --path=utiplay --json`: route UtiPlay terdaftar.
- `php artisan test tests/Feature/UtiplayApiTest.php`: **20 test, 188 assertion lulus**.
- UtiPlay frontend baseline: lint, typecheck, **22 test**, dan build lulus sebelum implementasi Pick A Side.
- `composer test`: **185 test, 184 lulus, 1 gagal, 2058 assertion**.
- Failure yang sama tetap gagal saat dijalankan terisolasi:
  `ListeningLessonWorksheetTest::test_teacher_uploads_and_replaces_listening_audio_with_safe_transcript_rules` mengharapkan redirect `/materials`, sedangkan aplikasi mengembalikan `/materials/{id}`.
- Merge UtiPlay tidak mengubah controller maupun test Listening Lesson tersebut. Failure dicatat sebagai baseline UtiClass terpisah dan tidak diperbaiki dalam scope Pick A Side.

## Checklist acceptance fase

- [x] Branch kedua repo terisolasi.
- [x] Backend UtiPlay lama berada di atas UtiClass main terbaru.
- [x] Targeted UtiPlay backend lulus.
- [x] UtiPlay frontend baseline lulus.
- [x] Full UtiClass regression dijalankan dan failure baseline non-UtiPlay didokumentasikan.
- [x] Belum ada migration Pick A Side.
- [x] Perubahan lokal `src/styles/app.css` tidak disentuh.

## Batas klaim

- Rekonsiliasi dan test hanya lokal.
- Branch belum dipush.
- Tidak ada deployment atau migration production.
- Failure Listening Lesson tetap terbuka di luar scope.

## Langkah pertama fase berikutnya

Daftarkan Pick A Side sebagai game kedua, pertahankan URL Word Pull lama, lalu bangun vertical slice lokal dengan No-Camera Mode dan lifecycle kamera yang aman.

