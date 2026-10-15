# Handoff Chat Baru — Pemisahan UtiPlay dari UtiClass

Tanggal evidence terakhir: **30 September 2026 (Asia/Makassar)**

## Prompt pembuka yang dapat ditempel ke chat baru

> Lanjutkan proyek pemisahan UtiPlay dari UtiClass. Baca terlebih dahulu `utiplay_standalone_editor_plan.md`, `docs/platform/HANDOFF-NEW-CHAT-2026-09-30.md`, checkpoint Phase 4–5, dan PRD game terkait. Jangan menganggap semua PRD selesai: source/runtime Phase 0–5 sudah hijau dan Pick A Side sudah lolos smoke production utama, tetapi Word Pull production browser smoke, refresh/reconnect dan device matrix, rollback/restore rehearsal, histori Pick A Side, Google/member/public moderation, cutover, serta decommission masih terbuka. Audit keadaan repo dan bukti terbaru sebelum mengubah kode. Jangan menghapus legacy UtiClass, commit, push, deploy, atau mengubah production tanpa instruksi eksplisit.

## 1. Tujuan produk yang sudah dikunci

- **UtiClass** fokus akademik dan menjadi penyedia identitas bagi guru/siswa melalui login UtiClass.
- **UtiPlay** memiliki backend, database, session, Library, Studio/editor, runtime game, dan report sendiri.
- Setelah callback UtiClass berhasil, browser memakai session UtiPlay; runtime tidak bergantung pada cookie/session UtiClass.
- Pengguna umum kelak dapat memakai Google atau akun member UtiPlay tanpa NIP/NISN.
- Backend UtiPlay tetap Laravel; frontend React/Vite di Vercel. Tidak ada kewajiban memindahkannya ke Cloudflare Workers.
- Schema/runtime Word Pull dan Pick A Side tetap game-specific; jangan digeneralisasi menjadi satu schema soal universal.
- Legacy UtiClass masih dipertahankan sebagai rollback sampai cutover dan retention gate disetujui.

## 2. Repository dan release saat evidence dibuat

| Repository | Path lokal | `main`/`origin/main` |
|---|---|---|
| Frontend UtiPlay | `C:\laragon\www\UtiPlay` | `9496292` |
| Backend UtiPlay API | `C:\laragon\www\UtiPlay-API` | `0e5ecdd` |
| UtiClass identity + legacy | `C:\laragon\www\UtiClass` | `d52d36a` |

Ketiga repo bersih dan sama dengan remote sebelum pembaruan dokumentasi pada handoff ini. Perubahan handoff/PRD saat ini hanya dokumentasi dan belum di-commit atau di-push.

## 3. Production topology dan bukti live

- Frontend: `https://play.utiverse.app`
- API: `https://api-play.utiverse.app`
- Identity provider: `https://class.utiverse.app`
- Frontend dan API health: **200**.
- HTML production memakai asset hash yang sama dengan build lokal: `index-BIzuOgBY.js` dan `index-BDcmbA7-.css`.
- Credentialed CORS/preflight dari `play.utiverse.app` ke API: **204**, origin tepat dan credentials aktif.
- Guest `GET /api/v1/auth/session`: **401** dengan envelope benar.
- Public library: **200** dan menampilkan pack publik.
- Cookie production: domain `.utiverse.app`, `Secure`, session `HttpOnly`, `SameSite=Lax`.
- Document header: `Permissions-Policy: camera=(self), microphone=()`.
- CSP membatasi origin dan mengizinkan `class.utiverse.app` serta `api-play.utiverse.app` untuk kebutuhan frontend.
- Exact backend commit belum diekspos oleh payload `/api/health`; health hanya mengembalikan versi `1.0`.

## 4. Smoke production yang dilakukan pemilik produk

Pada Chrome production/incognito, pemilik produk berhasil:

1. login menggunakan identitas UtiClass;
2. membuka UtiPlay Studio;
3. membuat serta menerbitkan paket/soal Pick A Side;
4. menjalankan mode Survival memakai backend online;
5. menyelesaikan lima ronde sampai finish;
6. melihat konfirmasi report tersimpan resmi di UtiPlay;
7. kembali ke Studio.

Ini menutup jalur produksi utama Pick A Side. Jangan memperluas bukti ini menjadi klaim bahwa Practice production, semua state refresh/reconnect, Word Pull, seluruh device/camera matrix, network privacy capture, atau pilot kelas juga sudah diuji.

## 5. Quality gate terbaru

### Frontend UtiPlay

- `npm run lint` — lulus
- `npm run typecheck` — lulus
- `npm test -- --run` — **17 file / 93 test lulus**
- `npm run build` — lulus; production API base `https://api-play.utiverse.app`
- Phaser tetap berada pada lazy chunk Word Pull dan tidak dimuat oleh Pick A Side.

### Backend UtiPlay API

- `php artisan test --compact` — **71 test / 815 assertion lulus**
- `vendor/bin/pint --test` — lulus
- Cakupan meliputi auth UtiClass/PKCE, Studio Pick A Side, runtime server-authoritative, Word Pull runtime/editor/media, rate limit, answer secrecy, report privacy, dan import legacy Word Pull.

### UtiClass/legacy regression

- Targeted identity + Word Pull + Pick A Side suite — **74 test / 649 assertion lulus**.
- Ini bukan klaim bahwa seluruh suite UtiClass dijalankan pada evidence refresh terakhir.

## 6. Status phase yang benar

### Sudah selesai secara source/automated

- Phase 0: kontrak, inventory, deployment decision.
- Phase 1: fondasi Laravel API UtiPlay.
- Phase 2: login UtiClass, PKCE/state/one-time code, JIT user/membership, session UtiPlay.
- Phase 3: Library dan Studio Pick A Side.
- Phase 4: runtime Pick A Side server-authoritative, idempotent command, timer, answer secrecy, report, retention.
- Phase 5: Word Pull runtime + Studio/editor/media di UtiPlay API.
- Frontend production sekarang memakai backend UtiPlay untuk kedua game.

### Masih terbuka

1. Smoke browser Word Pull production lengkap: Host + Aurora + Solar, PIN/QR, ready/start, wrong/cooldown, accepted, victory, report, refresh/reconnect, rematch.
2. Pick A Side production: Practice, refresh/reconnect/409 recovery, deny/no-camera/mirror matrix, Chrome/Edge + internal/USB camera, viewport/proyektor, serta network capture nol media upload.
3. Repo-native Playwright/fake-camera E2E.
4. Rollback endpoint rehearsal dan restore backup di environment aman.
5. Histori Word Pull: 5 match terimpor; 11 skip `host_subject_missing` sampai host login dan memperoleh subject.
6. Histori Pick A Side belum diimpor.
7. Phase 6: Google OIDC, register/login/password reset/verifikasi email, akun member umum, content report/moderation, account export/delete.
8. Phase 7: freeze write legacy UtiClass dan menjadikan UtiPlay satu-satunya source of truth.
9. Phase 8: arsip/decommission legacy setelah retention window dan persetujuan eksplisit.
10. Pilot kelas nyata serta keputusan GO/GO WITH FIXES/NO-GO.

## 7. Prioritas kerja yang disarankan

Urutan aman berikutnya:

1. tutup Word Pull production browser smoke;
2. tutup Pick A Side refresh/reconnect dan camera/device/privacy matrix;
3. tambah repo-native browser E2E bila environment memungkinkan;
4. lakukan rollback + restore rehearsal dan dokumentasikan hasilnya;
5. jalankan delta import Word Pull ketika subject host tersedia dan rancang import histori Pick A Side;
6. baru mulai Phase 6 Google/member/public moderation;
7. cutover UtiClass hanya setelah seluruh acceptance di atas diterima.

## 8. Concern UI yang sengaja ditunda

Studio saat ini menaruh game switcher `Pick A Side / Word Pull` pada topbar. Ini masih aman untuk dua game, tetapi tidak skalabel untuk puluhan game. Pemilik produk meminta fokus fungsional lebih dulu.

Saat nanti dikerjakan:

- topbar hanya menampilkan game aktif dan tombol **Ganti game**;
- daftar game berasal dari registry/config, bukan tab hard-coded;
- gunakan searchable dropdown, grid, atau sidebar/drawer;
- kategori/favorit/recent dapat ditambah jika jumlah game besar;
- jangan mengubahnya sebelum scope UI disetujui.

## 9. Batas keselamatan dan otorisasi

- Jangan menghapus route, tabel, controller, service, scheduler, atau UI UtiClass legacy sebelum cutover + backup/restore + rollback gate.
- Jangan menjalankan migration/destructive cleanup production tanpa instruksi eksplisit.
- Jangan menganggap push sama dengan deploy atau health 200 sama dengan full acceptance.
- Jangan memasukkan NIP/NISN atau data akademik ke database UtiPlay.
- Jangan auto-link akun hanya berdasarkan email; gunakan provider issuer + subject.
- Kamera Pick A Side harus tetap lokal: tanpa rekaman, frame capture, upload, biometrik, atau identitas siswa.
- Jangan mencentang pilot/device/rollback hanya dari unit test.

## 10. Dokumen dan file utama

- `utiplay_standalone_editor_plan.md` — kontrak arsitektur dan roadmap lintas platform.
- `PRD-PICK-A-SIDE-CAMERA-QUIZ.md` — gameplay, kamera, state machine, dan acceptance Pick A Side.
- `PRD-DUEL-RASI-WORD-PULL.md` — gameplay dan acceptance Word Pull.
- `docs/platform/PHASE-4-CHECKPOINT.md` — migrasi runtime Pick A Side.
- `docs/platform/PHASE-5-CHECKPOINT.md` — Word Pull runtime/editor dan import legacy.
- `docs/pick-a-side/REPAIR-CHECKLIST.md` — remaining E2E/device/release/pilot gates.
- `src/studio/StudioPage.tsx` — game switcher Studio yang kelak perlu diskalakan.
- `src/services/play-api.ts`, `src/services/pick-a-side-api.ts`, `src/services/utiplay-api.ts` — client API baru.
- `C:\laragon\www\UtiPlay-API\routes\api.php` — endpoint UtiPlay mandiri.
- `C:\laragon\www\UtiClass\app\Http\Controllers\Api\UtiplayIdentityController.php` — identity provider UtiClass.

## 11. Instruksi awal untuk agen berikutnya

1. Baca dokumen handoff ini dan tiga PRD di atas.
2. Jalankan `git status --short` dan bandingkan `HEAD`/`origin/main` pada ketiga repo.
3. Jangan mengandalkan angka test pada handoff bila repo sudah berubah; jalankan ulang gate yang relevan.
4. Jika diminta audit, jangan mengedit. Jika diminta lanjut implementasi, kerjakan satu gate terdekat dan dokumentasikan evidence.
5. Pertahankan pemisahan klaim: source, automated test, local browser, production, physical device, pilot kelas, dan rollback adalah bukti yang berbeda.

## 12. Kelanjutan sesi setelah handoff

- Browser interaktif berhasil tersambung melalui integrasi alternatif; status koneksi awal yang gagal bukan berarti in-app browser tidak bisa diuji.
- Word Pull production mencapai lobby + Aurora Ready; refresh Host berhasil. Defect controller QR setelah reload dan form yang hilang saat reconnect diperbaiki lokal; tujuh regresi recovery/keanggotaan Playwright lulus. Solar masih memerlukan akun kedua; victory/report/rematch belum dibuktikan.
- Pick A Side **Practice online tanpa kamera selesai 5/5 ronde sampai finish dan laporan tersimpan resmi**; refresh pada ronde locked dan report finished memulihkan match yang sama. Ada timeout jaringan yang perlu ditelusuri; seluruh state/device/privacy matrix belum selesai.
- Fondasi repo-native Playwright tersedia: empat tes Pick A Side lokal + tujuh recovery/keanggotaan Word Pull, **11 test lulus** pada full run terbaru; unit 17 file/93 test serta lint/typecheck/build/diff check lulus. Belum ada commit/push/deploy.
- Working tree tidak lagi hanya dokumentasi: terdapat runner/E2E, dev dependency, dan perbaikan controller. Perubahan handoff/PRD sebelumnya tetap dipertahankan.
- Detail terbaru: `PRODUCTION-SMOKE-2026-09-30.md` dan `../pick-a-side/REPAIR-R3-CHECKPOINT.md`. Prioritas penerimaan tidak berubah.

### Kelanjutan berikutnya: R3 recovery fixture

- Host production diperiksa lagi: Aurora Ready, Solar masih kosong, Start disabled. Belum ada kemenangan/report Word Pull production.
- Ditambah tujuh tes browser Pick A Side untuk locked/paused/finished refresh, conflict 409, network failure/idempotent retry, stale snapshot, rematch, dan report outage. Total candidate terbaru **18 E2E + 93 unit test lulus**, termasuk typecheck E2E/aplikasi, lint, build, dan diff check.
- Ditemukan dan diperbaiki lokal bug report outage saat refresh finished: error report tidak lagi dianggap kegagalan restore match dan tidak menghapus UUID dari URL. Backend tidak berubah; fix belum dideploy.
- Semua tujuh tes tambahan memakai API fixture lokal. Auth/bootstrap serta lifecycle backend live, production timeout, kamera/device/privacy matrix, dan full Word Pull smoke tetap terbuka.
