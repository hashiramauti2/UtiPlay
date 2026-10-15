# Pick A Side — MVP v1.1 Repair Checklist

**Versi:** 1.0

**Tanggal:** 23–24 September 2026

**Status:** R0–R2 complete; sebagian gate R3/R4 telah mendapat evidence baru 30 September 2026, tetapi keduanya belum complete

**Scope:** repair MVP pada `UtiPlay` frontend dan `UtiClass` backend

**Release posture:** production pilot terbatas; jangan perluas ke kelas online sebelum R4 GO

**Evidence refresh 30 September 2026:** frontend production cocok dengan asset build lokal; API health, credentialed CORS, secure cookie, guest 401, public library, CSP, dan `Permissions-Policy` sehat. Pemilik produk menyelesaikan login UtiClass, create/edit/publish soal Pick A Side, Survival sampai finish, dan report pada Chrome production tanpa Demo Lokal. Gate lokal terbaru: frontend 17 file/93 test + lint/typecheck/build; UtiPlay API 71 test/815 assertion + Pint; regression UtiClass/UtiPlay legacy 74 test/649 assertion. Evidence ini menutup sebagian R3/R4, bukan fake-camera E2E, seluruh device matrix, refresh/reconnect production, zero-media network capture, rollback drill, atau pilot kelas.

## 1. Tujuan dan Aturan Bukti

Checklist ini menutup selisih antara PRD, source yang telah merge, dan bukti produksi. Ini bukan rewrite game dan tidak mengubah kontrak inti: A kiri/B kanan, kamera lokal, No-Camera Mode, guru sebagai adjudicator, UtiClass sebagai otoritas, serta tanpa identitas atau media siswa.

Aturan kerja:

1. Kerjakan R0–R4 berurutan. Jangan memulai fase berikutnya sebelum checkpoint fase aktif menutup seluruh acceptance wajib.
2. Setiap fase menghasilkan `docs/pick-a-side/REPAIR-RN-CHECKPOINT.md` dengan commit awal/akhir kedua repo, file berubah, hasil test, evidence browser/device, risiko, dan status Git.
3. Checkbox hanya dicentang setelah evidence aktual dicatat. Keberadaan source, build hijau, push, atau deployment tidak dengan sendirinya membuktikan acceptance runtime.
4. Jangan mengubah production, database, secrets, branch, commit, push, atau deploy tanpa permintaan eksplisit pengguna.
5. Semua retry command memakai `command_id` yang tetap untuk satu intent pengguna; `expected_sequence` selalu berasal dari state server terbaru.
6. Frontend tidak boleh memajukan state otoritatif setelah command gagal. Hanya snapshot/response server yang boleh mengubah lifecycle online.
7. Browser/camera claim wajib berasal dari browser tepercaya. Simulasi DOM atau unit test harus disebut simulasi.
8. Production smoke harus terautentikasi dan memakai API nyata; mode `Demo Lokal` tidak boleh dihitung sebagai bukti online.

## 2. Baseline Audit 23 September 2026

### 2.1 Source dan produksi

- UtiPlay `main` dan `origin/main`: `da454e4087169438c01a3207aa4a668977b6d0cf`.
- UtiClass `main` dan `origin/main`: `67b1770e1107dbaca135b4f7eb5e8c780ccaf378`.
- Kedua working tree bersih sebelum dokumen R0 dibuat.
- `https://play.utiverse.app/` merespons HTTP 200.
- Endpoint packs tanpa sesi merespons 401 dan mengizinkan credentialed CORS dari `https://play.utiverse.app`.
- Bundle production Pick A Side cocok byte-for-byte dengan local production build: SHA-256 `5ea396d7152f8c5e87b11ac239761111e90558c1bd2d17322d68a2979bf49138`.
- Dokumen HTML `play.utiverse.app` yang diaudit belum mengirim `Permissions-Policy` atau CSP yang membuktikan policy kamera pada document origin.

### 2.2 Quality gates yang lulus saat audit

- UtiPlay lint, typecheck, build, dan 54/54 test frontend lulus.
- UtiClass Pick A Side: 17 test / 163 assertion lulus.
- Duel Rasi regression: 20 test / 188 assertion lulus.
- Full UtiClass: 201/202 test lulus; satu failure `ListeningLessonWorksheetTest` adalah baseline terpisah yang tidak disentuh repair ini.
- Laravel Pint belum lulus pada tiga file backend/routes terkait; wajib ditutup di R3.

### 2.3 Batas bukti audit

- Audit browser live tidak diulang dengan sesi/camera tepercaya; probe produksi pada R0 hanya HTTP/read-only.
- Checkpoint Fase 6 mencatat simulasi pilot, bukan pilot kelas nyata.
- Checkpoint Fase 7 memakai flow Demo Lokal untuk bagian smoke UI; itu bukan bukti lifecycle online terautentikasi.

## 3. Defect Ledger

| ID | Prioritas | Area | Temuan | Fase penutup |
|---|---:|---|---|---|
| PAS-R001 | P0 | Authority | Command API gagal tetapi reducer/UI tetap dapat maju secara lokal | R1 |
| PAS-R002 | P0 | Recovery | Restore/poll menyimpan snapshot tanpa merekonsiliasi fase, ronde, timer, dan sequence reducer | R1 |
| PAS-R003 | P0 | Reveal | Jalur error Reveal dapat memakai jawaban lokal/mock alih-alih `correct_option` server | R1 |
| PAS-R004 | P0 | Concurrency | Observation diikuti Next dapat memakai sequence lama dan menghasilkan 409/desync | R1 |
| PAS-R005 | P1 | Lifecycle | Pause tidak membekukan timer UI secara benar dan kontrol Pause/Resume/Skip belum lengkap pada Host | R1 |
| PAS-R006 | P1 | API | Parameter route `{round}` tidak menjadi sumber validasi round target; payload mutation belum cukup ketat | R2 |
| PAS-R007 | P1 | Access | Akses packs dan rate limiting belum konsisten dengan kontrak role dan beban polling/command | R2 |
| PAS-R008 | P1 | Product | Setup mengunci mode ke Survival; Practice belum benar-benar dapat dipilih end-to-end | R2 |
| PAS-R009 | P1 | Report/privacy | Report belum lengkap dan free-text observation notes tidak memiliki kontrak penyimpanan yang aman | R2 |
| PAS-R010 | P1 | Evidence/release | Tidak ada repo-native Playwright fake-camera E2E, pilot nyata, smoke auth produksi, dan document-origin header proof | R3–R4 |

## 4. R0 — Audit dan Koreksi Dokumen

**Tujuan:** menjadikan status dokumen sesuai bukti aktual dan menetapkan satu urutan repair.

- [x] Audit source frontend/backend, tests, Git parity, dan endpoint produksi secara read-only.
- [x] Pisahkan fakta source parity dari bukti deployment/runtime.
- [x] Buka kembali acceptance Fase 4–7 yang belum memiliki bukti memadai.
- [x] Buat defect ledger PAS-R001–PAS-R010.
- [x] Selaraskan PRD, rule, workflow, dan handoff Antigravity ke R1.
- [x] Tandai checkpoint Fase 4–7 sebagai historis bila acceptance-nya dibuka kembali.
- [x] Buat `REPAIR-R0-CHECKPOINT.md`.
- [x] Pastikan R0 hanya mengubah dokumentasi.

**Exit:** dokumen tidak lagi menyatakan MVP final selesai, production disebut pilot terbatas, dan R1 menjadi satu-satunya fase aktif.

## 5. R1 — Server-Authoritative Lifecycle dan Recovery

**Tujuan:** satu sumber kebenaran untuk lifecycle online adalah state UtiClass; tidak ada fallback lokal yang dapat memalsukan keberhasilan command.

### 5.1 Frontend command path

- [x] Pisahkan runtime `online` dan `demo-local` secara eksplisit; fallback ke demo harus memerlukan tindakan sadar pengguna.
- [x] Semua command online menunggu response/snapshot server sebelum reducer berpindah fase.
- [x] Error 401/403/409/410/429/network ditampilkan dengan recovery action yang sesuai tanpa local transition.
- [x] Satu intent/retry menggunakan `command_id` stabil; intent baru membuat ID baru.
- [x] Disable/debounce mencegah double submit selama command in-flight tanpa merusak idempotency.
- [x] Reveal tidak memiliki fallback ke `mockPack`, cached answer, atau client answer key.
- [x] Correct option/explanation hanya dirender dari payload Reveal server.

### 5.2 Snapshot reconciliation

- [x] Sediakan satu mapper snapshot-server → state reducer yang mencakup match status, round index/id, sequence, expiry, pause state, result, dan finished state.
- [x] Mapper dipakai oleh create/restore/poll/command response/reconnect, bukan sekadar menyimpan object snapshot terpisah.
- [x] Refresh diverifikasi pada Setup, Ready, Answering, Locked, Revealed, Paused, dan Finished.
- [x] Polling dihentikan/diperlambat sesuai contract 204/terminal state dan tidak menimpa response command yang lebih baru.
- [x] Snapshot dengan sequence lebih tua diabaikan.
- [x] Conflict 409 memicu fetch snapshot terbaru dan memberi UI aman untuk retry intent.

### 5.3 Timer dan kontrol guru

- [x] Timer UI diturunkan dari `server_now`/`expires_at` dengan kompensasi clock offset, bukan countdown lokal bebas.
- [x] Pause membekukan sisa waktu server dan UI; Resume melanjutkan dari sisa yang sama.
- [x] Host menyediakan Pause, Resume, Skip, End, dan Next hanya pada state yang sah.
- [x] Skip tidak mengeliminasi, tidak membuka answer key secara salah, dan lanjut memakai sequence terbaru.
- [x] Observation response diperbarui ke sequence terbaru sebelum Next sehingga PAS-R004 tertutup.

### 5.4 Backend lifecycle

- [x] Transisi, expiry, pause/resume, skip, next, end, dan rematch tetap atomik dengan row lock.
- [x] Duplicate `command_id` mengembalikan hasil idempoten untuk intent yang sama dan menolak reuse lintas action/match.
- [x] State/presenter mengirim seluruh field yang dibutuhkan mapper tanpa membocorkan answer key sebelum Reveal.
- [x] Test concurrency/race mencakup duplicate command (double-submit equivalent), stable retry intent, stale sequence, observation→next, dan expiry sync race.

### 5.5 Acceptance R1

- [x] PAS-R001 sampai PAS-R005 memiliki regression test yang gagal sebelum fix dan lulus sesudah fix.
- [x] Component/integration test membuktikan tidak ada local transition setelah setiap kelas error API.
- [x] Multi-refresh E2E membuktikan state dan timer sama dengan server pada seluruh state wajib.
- [x] Disconnect/reconnect tidak mematikan camera feed lokal dan tidak memberi local override.
- [x] Lint, typecheck, frontend tests/build, backend targeted tests, dan Duel Rasi regression lulus.
- [x] `REPAIR-R1-CHECKPOINT.md` lengkap dan R2 belum dimulai sebelum seluruh item wajib lulus.

## 6. R2 — API Contract, Mode, Report, dan Security

**Tujuan:** menutup drift API/product serta memastikan data minimal dan authorization konsisten.

### 6.1 API dan authorization

- [x] Route `{round}` diverifikasi cocok dengan active round/match; mismatch menghasilkan error yang konsisten.
- [x] Validasi payload menggunakan request rules eksplisit untuk action, UUID command, sequence, count, dan batas numerik.
- [x] Mutasi hanya guru pemilik Host atau admin yang diizinkan; siswa tidak dapat membuka snapshot/answer/report privat.
- [x] Endpoint packs mengikuti keputusan role yang terdokumentasi dan diuji untuk teacher/admin/student/guest.
- [x] Rate limits dibedakan secara aman antara polling, read, dan mutation; 429 memiliki recovery contract.
- [x] API contract dan error envelope diperbarui di `PHASE-3-API-CONTRACT.md` atau dokumen versi repair.

### 6.2 Mode dan setup

- [x] UI menyediakan pilihan Survival dan Practice sebelum match dibuat.
- [x] Mode dikirim, divalidasi, dipersistenkan, dipresentasikan kembali, dan dipulihkan saat refresh.
- [x] Practice tidak melakukan eliminasi/survivor semantics yang hanya milik Survival.
- [x] Timer, question count, pack, camera/no-camera, dan mirror settings konsisten setelah restore/rematch.

### 6.3 Report dan minimal data

- [x] Report memuat mode, waktu mulai/selesai, durasi, total/revealed/skipped, dan agregat observasi yang konsisten.
- [x] Report tidak memuat nama, ID siswa, media, biometric, submitted answer individual, atau device identifier persisten.
- [x] Free-text `notes` **tidak disimpan** dalam database/API repair MVP; catatan kualitatif pilot tetap pada lembar observasi offline anonim.
- [x] Kolom/response notes legacy dihapus atau dinonaktifkan melalui migration/backward-compatible path yang aman.
- [x] Empty/partial observation tidak merusak report dan tidak dianggap submission siswa.
- [x] Authorization report diuji untuk owner/admin/non-owner/student/guest.

### 6.4 Security headers

- [x] `Permissions-Policy: camera=(self), microphone=()` diterapkan pada document response `play.utiverse.app`, bukan hanya API UtiClass.
- [x] CSP document mengizinkan kebutuhan app/camera tanpa membuka origin yang tidak perlu pada local candidate.
- [x] CORS, credentialed session, CSRF/session bootstrap, secure cookie, dan trusted origins diuji dari local candidate origin.
- [x] Konfigurasi deployment header disimpan di repo/infra source yang benar serta memiliki evidence response aktual dari Apache lokal dan document response production.

### 6.5 Acceptance R2

- [x] PAS-R006 sampai PAS-R009 tertutup dengan test dan contract evidence.
- [x] Survival dan Practice lulus flow online end-to-end pada local candidate.
- [x] Report snapshot cocok dengan state match dan lulus privacy assertion.
- [x] Role matrix, route-round mismatch, validation bounds, rate limit, dan header tests lulus.
- [x] Tidak ada migration destructive tanpa backup/rollback plan.
- [x] `REPAIR-R2-CHECKPOINT.md` lengkap.

## 7. R3 — Automated E2E dan Quality Hardening

**Tujuan:** mengganti klaim simulasi dengan automated/browser/device evidence yang dapat diulang.

### 7.1 Repo-native automation

Evidence parsial terbaru: runner memiliki **18 browser test lulus**, termasuk 7 recovery Pick A Side API fixture (refresh, 409, network retry, stale snapshot, rematch/report outage), serta typecheck E2E. Detail di `REPAIR-R3-CHECKPOINT.md`. Item full online/device/privacy di bawah tetap terbuka karena fixture bukan backend live atau perangkat fisik.

- [x] Tambahkan Playwright config dan script yang dapat dijalankan dari repository. Evidence awal ada di `REPAIR-R3-CHECKPOINT.md`; cakupan browser/device lainnya tetap terbuka.
- [ ] Fake-camera E2E mencakup allow, deny, unavailable, No-Camera, mirror, switch bila didukung, finish/unmount cleanup, dan kembali ke launcher.
- [ ] Online E2E mencakup auth bootstrap/test harness yang aman, create, ready, start, lock, reveal, observation, next, pause/resume, skip, end, report, refresh, reconnect, dan conflict recovery.
- [ ] E2E membuktikan request log tidak berisi image/video/audio/blob upload.
- [ ] E2E membuktikan Pick A Side chunk tidak memuat Phaser dan launcher/Duel Rasi tetap dapat dibuka.

### 7.2 Backend dan regression

- [x] Tambahkan feature/concurrency tests untuk seluruh defect R1–R2 pada backend UtiPlay mandiri.
- [x] Jalankan Pick A Side targeted tests dan Duel Rasi regression.
- [ ] Jalankan full UtiClass suite; baseline unrelated dicatat terpisah bila masih ada.
- [ ] Jalankan Laravel Pint pada seluruh file repair dan selesaikan tiga temuan baseline terkait.
- [x] Jalankan frontend lint, typecheck, seluruh tests, dan production build.

### 7.3 Manual browser/device matrix

- [ ] Chrome + internal camera.
- [ ] Chrome + USB camera bila tersedia.
- [ ] Edge + internal camera.
- [ ] Edge + USB camera bila tersedia.
- [ ] 1024×600, 1280×720, 1366×768, dan 1920×1080 tanpa overflow yang memutus kontrol.
- [ ] Keyboard/focus, ARIA/status announcement, contrast/non-color cues, mute, dan reduced motion.
- [ ] Sepuluh siklus camera start/stop/switch/finish tanpa track atau memory leak material.
- [ ] Pertanyaan, opsi, timer, dan overlay terbaca pada proyektor target.

### 7.4 Acceptance R3

- [ ] PAS-R010 bagian automation/device tertutup.
- [ ] Semua automated gate hijau atau baseline unrelated dijelaskan dengan reproduksi.
- [ ] Setiap device/browser claim memiliki tanggal, perangkat, browser version, hasil, dan evidence.
- [ ] Tidak ada P0/P1 terbuka; P2 harus memiliki owner dan keputusan eksplisit.
- [ ] `REPAIR-R3-CHECKPOINT.md` lengkap dan menghasilkan release candidate yang dapat diidentifikasi.

## 8. R4 — Release, Production Smoke, dan Pilot Nyata

**Tujuan:** membuktikan pasangan frontend/backend candidate bekerja di production dengan auth nyata sebelum GO kelas online.

### 8.1 Release preparation

- [ ] Catat commit SHA frontend/backend candidate dan pastikan working tree bersih.
- [ ] Review diff release, migration, scheduler, config, secrets dependency, backup, rollback, dan health checks.
- [ ] Jalankan seluruh gate R3 pada commit candidate final.
- [ ] Deployment hanya dilakukan setelah permintaan eksplisit pengguna.

### 8.2 Production verification terautentikasi

- [ ] Source-to-production parity dibuktikan untuk kedua repo.
- [x] Login/session UtiClass dari UtiPlay berhasil tanpa Demo Lokal.
- [x] Packs/create dan lifecycle utama Survival berhasil; restore/seluruh state recovery production masih terbuka.
- [ ] Survival dan Practice berhasil di production (Survival sudah terbukti; Practice belum).
- [ ] Refresh/reconnect/409 recovery/timer/pause/skip berhasil.
- [x] Report dapat dibuka dan cocok dengan match pada smoke manual pemilik produk.
- [ ] Camera allow/deny/no-camera/mirror/cleanup berhasil pada HTTPS production (alur camera sampai cleanup finish terbukti; deny/no-camera/mirror matrix belum).
- [ ] Network audit membuktikan nol media/biometric upload.
- [x] Document response membuktikan Permissions-Policy/CSP yang benar.
- [ ] Duel Rasi dan flow inti UtiClass yang relevan tidak regresi.
- [ ] Rollback drill/readiness dan scheduler prune diverifikasi.

### 8.3 Pilot kelas nyata

- [ ] Pilot memakai persetujuan dan protokol keselamatan sekolah.
- [ ] Satu guru, 6–20 siswa, satu laptop/proyektor, 10 soal, target sesi 8–12 menit.
- [ ] Catatan anonim/offline; tidak ada nama siswa atau free-text personal di API.
- [ ] Ukur setup time, pemahaman A/B, salah arah mirror, keterbacaan, timer, interruption, error, dan safety incident.
- [ ] Bandingkan hasil dengan target PRD Bagian 5.2.
- [ ] Catat tuning yang benar-benar berasal dari pilot.
- [ ] Semua no-go defect diperbaiki dan diuji ulang.
- [ ] Keputusan final `GO`, `GO WITH FIXES`, atau `NO-GO` ditandatangani di checkpoint.

### 8.4 Definition of Done R4

- [ ] Tidak ada P0/P1 terbuka.
- [ ] Seluruh acceptance PRD Bagian 23 dicentang berdasarkan bukti baru.
- [ ] Production smoke terautentikasi lulus pada frontend/backend SHA yang dicatat.
- [ ] Pilot kelas nyata menghasilkan GO, atau GO WITH FIXES setelah seluruh fix wajib ditutup.
- [ ] `REPAIR-R4-CHECKPOINT.md` lengkap.
- [ ] PRD status diperbarui menjadi MVP v1.1 selesai hanya setelah semua item di atas benar.

## 9. Format Minimum Checkpoint Repair

Setiap checkpoint R1–R4 wajib mencantumkan:

1. tujuan dan defect ID yang ditutup;
2. commit awal/akhir, branch, dan status Git kedua repo;
3. file/migration/config yang berubah;
4. perubahan kontrak API atau product decision;
5. perintah test beserta angka hasil;
6. browser/device/origin yang benar-benar diuji;
7. evidence negatif untuk media upload dan answer-key leak;
8. risiko/open item tanpa menyamarkannya sebagai selesai;
9. deployment/production action yang dilakukan atau secara eksplisit tidak dilakukan;
10. satu fase berikutnya yang boleh aktif.
