# Pick A Side — Repair R1 Checkpoint

**Tanggal:** 23–24 September 2026

**Status:** complete — seluruh acceptance R1 lulus; R2 aktif

**Fase:** R1 — Server-Authoritative Lifecycle dan Recovery (ditutup; R2 aktif)

## Tujuan dan Defect

R1 memperbaiki PAS-R001 sampai PAS-R005:

- online command tidak boleh memajukan UI bila server gagal;
- create/restore/poll/command/reconnect memakai satu mapper snapshot server;
- Reveal hanya memakai answer key server;
- Observation→Next memakai sequence response Observation terbaru;
- Pause membekukan timer, Resume memulihkan sisa waktu, dan Host memiliki Pause/Resume/Skip.

## Repo dan Baseline

- UtiPlay awal: `main` = `origin/main` = `da454e4087169438c01a3207aa4a668977b6d0cf`.
- UtiClass awal: `main` = `origin/main` = `67b1770e1107dbaca135b4f7eb5e8c780ccaf378`.
- Perubahan dokumentasi R0 sudah ada dan sengaja dipertahankan dalam working tree UtiPlay.
- Tidak ada perubahan awal lain pada UtiClass.
- Belum ada commit, push, deploy, migration production, atau mutasi production.

## Implementasi Frontend UtiPlay

- Menambahkan `online-runtime.ts` sebagai mapper tunggal snapshot → reducer, penghitung timer server, filter stale sequence, registry command ID stabil, dan authoritative command runner.
- Memperluas state dengan `paused`/`skipped` dan `pausedPhase`.
- Menghapus fallback answer key `mockPack` dari semua snapshot online.
- Semua handler online kini menunggu snapshot server; error tidak memanggil local transition.
- 409 mengambil snapshot terbaru dan menampilkan instruksi aman untuk retry.
- Demo Lokal hanya aktif setelah pilihan eksplisit; kegagalan create tidak lagi otomatis berpindah ke demo.
- Observation diselesaikan dan snapshot-nya diterapkan sebelum Next/End membaca sequence.
- Timer online diturunkan dari `server_now`, `expires_at`, dan `paused_remaining_seconds`.
- Menambahkan kontrol Pause, Resume, Skip, serta aktivasi ulang kamera/No-Camera setelah refresh.
- Memperbaiki link login agar menuju origin UtiClass yang benar, menukar one-time handoff sebelum restore/packs, dan menghapus token handoff dari URL setelah dibaca.
- Menambahkan state reconnect yang mempertahankan kamera lokal, mengunci seluruh command lifecycle selama koneksi putus, lalu membuka kontrol kembali setelah snapshot server pulih.
- Menambahkan regression suite `pick-a-side-online-runtime.test.ts` untuk mapper state, answer-key isolation, timer, stale snapshot, stable command ID, serta error 0/401/403/409/410/429.

File runtime frontend:

- `src/games/pick-a-side/PickASideHost.tsx`
- `src/games/pick-a-side/online-runtime.ts`
- `src/games/pick-a-side/state-machine.ts`
- `src/games/pick-a-side/types.ts`
- `src/services/pick-a-side-api.ts`
- `src/test/pick-a-side-online-runtime.test.ts`

## Implementasi Backend UtiClass

- Presenter menambahkan `server_now` dan `paused_remaining_seconds` tanpa mengubah answer-key gate.
- Migration lokal menambahkan `paused_remaining_seconds` nullable pada ronde.
- Pause menyimpan sisa detik dan menghapus expiry aktif; sync tidak memajukan round ketika match paused.
- Resume membuat expiry baru dari sisa waktu yang disimpan.
- Idempotency lookup dipindah ke transaksi setelah match row lock.
- Reuse satu command ID untuk action atau match berbeda ditolak dengan `COMMAND_ID_REUSED` 409.
- Test mencakup idempotent retry, cross-action/cross-match reuse, freeze/resume timer, expiry sync, dan lifecycle Observation→Next.

File backend:

- `app/Http/Controllers/Api/UtiplaySideMatchController.php`
- `app/Models/UtiplaySideRound.php`
- `app/Services/UtiplaySideMatchService.php`
- `app/Services/UtiplaySidePresenter.php`
- `database/migrations/2026_09_23_000001_add_pause_state_to_utiplay_side_rounds.php`
- `tests/Feature/UtiplaySideLifecycleTest.php`

## Pengujian Aktual

- `npm run lint`: lulus.
- `npm run typecheck`: lulus.
- `npm test -- --run`: **12 file, 61 test lulus**.
- `npm run build`: lulus; Pick A Side chunk 41.64 kB / 11.58 kB gzip.
- `php artisan test tests/Feature/UtiplaySideLifecycleTest.php tests/Feature/UtiplaySideApiTest.php tests/Feature/UtiplayApiTest.php`: **39 test, 373 assertion lulus**.
- Pint pada seluruh file backend R1: lulus.
- `git diff --check` kedua repo: lulus setelah implementasi dan pembaruan checkpoint.

## Browser dan Camera Evidence

Acceptance dijalankan pada browser in-app tepercaya terhadap frontend `http://localhost:5174` dan API lokal UtiClass `http://localhost:8001`, dengan akun Host UtiClass dan match nyata di database development.

- Handoff login resmi berhasil ditukar menjadi sesi, token langsung dibersihkan dari URL, dan bank soal resmi `English IX Quick Review` tampil.
- Refresh nyata lulus pada Setup, Ready, Answering, Locked, Revealed, Paused, dan Finished. Pada Answering 15 detik, soal yang sama pulih dan timer server berubah dari 15 menjadi 11 setelah reload, bukan kembali ke nilai awal.
- Pause bertahan setelah reload; Resume kembali ke state Revealed yang sama. Locked, Revealed, dan laporan Finished juga pulih dari snapshot server.
- Skip dari Answering menampilkan `LEWAT`, pesan tanpa eliminasi, dan hanya menyediakan `Lanjut Tanpa Eliminasi`.
- Simulasi jaringan offline dilakukan saat Locked dengan kamera aktif. Banner reconnect muncul, Pause/Skip/End/Reveal terkunci, dan inspeksi browser membuktikan track kamera tetap `live`, tidak muted, enabled, dengan video 1280×720.
- Setelah jaringan dipulihkan, polling snapshot menghapus banner reconnect, kontrol kembali aktif, dan track kamera masih `live` tanpa local lifecycle override.
- Kontrol Pause/Resume/Skip dan layout alert/toolbar terbaca serta dapat dioperasikan pada browser terautentikasi.

Sesi UtiClass sempat kedaluwarsa selama jeda QA dan browser bridge sempat gagal memuat kebijakan request-header. Keduanya dipulihkan lalu gate terkait diulang; kegagalan infrastruktur sementara tersebut tidak dihitung sebagai bukti aplikasi.

## Acceptance R1

- [x] PAS-R001: command error tidak memajukan state lokal.
- [x] PAS-R002: snapshot server merekonsiliasi reducer dan stale snapshot ditolak.
- [x] PAS-R003: Reveal tidak memakai local/mock answer.
- [x] PAS-R004: Observation response menjadi sumber sequence untuk Next.
- [x] PAS-R005: pause/resume timer server dan kontrol Host diimplementasikan serta diuji otomatis.
- [x] Frontend/backend targeted gates dan Duel Rasi regression lulus.
- [x] Multi-refresh browser E2E lulus pada seluruh state wajib.
- [x] Disconnect/reconnect browser membuktikan camera feed lokal tetap hidup tanpa local override.
- [x] R1 ditutup dan R2 diaktifkan.

## Git dan Deployment

- UtiPlay dan UtiClass masih pada `main`; perubahan belum di-commit.
- Migration baru sudah dijalankan pada database development lokal pada 24 September 2026; database production belum dimigrasikan.
- Tidak ada push atau deployment.

## Keputusan Lanjutan

R1 ditutup. R2 menjadi fase aktif berikutnya untuk kontrak API, mode/setup, laporan, validasi, authorization, rate limit, dan security headers. Bukti lokal ini tidak menyatakan deployment atau kesiapan production; production migration, authenticated smoke, dan pilot kelas tetap berada pada gate R4.
