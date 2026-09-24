# Pick A Side — Repair R0 Checkpoint

**Tanggal:** 23 September 2026

**Status:** complete — documentation and evidence correction only

**Fase berikutnya:** R1 — Server-Authoritative Lifecycle dan Recovery

## Tujuan

Mengaudit hasil implementasi yang telah merge ke `main` dan tersedia di production, membedakan keberadaan source/deployment dari acceptance runtime, lalu menetapkan repair plan yang dapat dieksekusi berurutan tanpa mengubah kode pada R0.

## Baseline Repo

- UtiPlay: `main` = `origin/main` = `da454e4087169438c01a3207aa4a668977b6d0cf` sebelum dokumen R0.
- UtiClass: `main` = `origin/main` = `67b1770e1107dbaca135b4f7eb5e8c780ccaf378`.
- Kedua working tree bersih sebelum perubahan dokumentasi R0.
- R0 tidak membuat branch, commit, push, deployment, migration, atau perubahan database.

## Hasil Audit yang Menentukan Repair

1. Runtime online belum sepenuhnya server-authoritative karena jalur error command masih dapat memajukan state lokal.
2. Restore/poll belum merekonsiliasi seluruh reducer state, ronde, timer, dan sequence.
3. Reveal memiliki jalur fallback lokal; answer truth wajib hanya dari server.
4. Observation→Next berisiko memakai sequence lama dan menghasilkan conflict/desync.
5. Pause/timer serta kontrol Pause/Resume/Skip belum memenuhi kontrak Host.
6. API route-round validation, mutation validation, packs access, dan rate limit perlu diselaraskan.
7. Practice belum selectable end-to-end dan report belum memenuhi seluruh kontrak minimum.
8. Browser/device evidence, Playwright fake-camera, pilot kelas nyata, dan smoke production terautentikasi belum lengkap.
9. Permissions-Policy pada response API bukan bukti policy kamera untuk document `play.utiverse.app`.

Defect lengkap dicatat sebagai PAS-R001–PAS-R010 di `REPAIR-CHECKLIST.md`.

## Evidence Audit

- UtiPlay: lint, typecheck, build, dan 54/54 tests lulus.
- Pick A Side backend: 17 tests / 163 assertions lulus.
- Duel Rasi regression: 20 tests / 188 assertions lulus.
- Full UtiClass: 201/202 lulus; satu `ListeningLessonWorksheetTest` redirect mismatch tetap baseline unrelated.
- Laravel Pint menemukan tiga file backend/routes terkait yang perlu dirapikan pada R3.
- Production frontend HTTP 200; packs API tanpa sesi HTTP 401 dengan credentialed CORS yang sesuai.
- Bundle live cocok byte-for-byte dengan local build: SHA-256 `5ea396d7152f8c5e87b11ac239761111e90558c1bd2d17322d68a2979bf49138`.
- Tidak ada browser/camera live claim baru pada R0; probe produksi hanya HTTP/read-only.

## Dokumen yang Diselaraskan

- `PRD-PICK-A-SIDE-CAMERA-QUIZ.md` menjadi PRD v1.1 Repair Release.
- `docs/pick-a-side/REPAIR-CHECKLIST.md` menjadi ledger dan acceptance gate R0–R4.
- `GEMINI.md`, `.agents/rules/10-pick-a-side-contract.md`, `.agents/workflows/continue-pick-a-side.md`, dan `docs/ANTIGRAVITY-HANDOFF.md` diarahkan ke R1.
- Checkpoint historis Fase 4–7 diberi catatan bahwa sebagian acceptance dibuka kembali oleh PRD v1.1.

## Perubahan Kontrak Repair

- Production saat ini disebut **pilot terbatas**, bukan MVP final kelas online.
- Fase 4–7 dibuka kembali hanya pada acceptance yang kekurangan bukti atau berkonflik dengan source aktual.
- Free-text observation notes tidak disimpan pada repair MVP; catatan kualitatif pilot dipertahankan secara offline dan anonim.
- R1 adalah satu-satunya fase implementasi aktif setelah R0.

## Acceptance R0

- [x] Audit source, test, Git parity, dan HTTP production dicatat.
- [x] Selisih bukti diterjemahkan menjadi defect ledger.
- [x] PRD dan acceptance yang relevan dikoreksi.
- [x] R0–R4 memiliki scope dan exit criteria eksplisit.
- [x] Handoff agent diarahkan ke fase aktif yang sama.
- [x] R0 hanya menyentuh dokumentasi.
- [x] Tidak ada commit, push, deploy, atau mutasi production.

## Risiko Tersisa

Seluruh PAS-R001–PAS-R010 masih terbuka setelah R0. Prioritas pertama adalah PAS-R001–PAS-R005 pada R1; production tidak boleh dipromosikan ke penggunaan kelas online sebelum R4 menghasilkan GO.
