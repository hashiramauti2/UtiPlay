# Antigravity Handoff — UtiPlay: Pick A Side

## Cara membuka proyek

1. Buka `C:\laragon\www\UtiPlay` di Antigravity IDE.
2. Tambahkan `C:\laragon\www\UtiClass` sebagai folder kedua pada project/workspace yang sama saat mengerjakan backend.
3. Buka **Customizations → Rules** dan pastikan workspace rules dari `.agents/rules/` aktif. Jadikan kedua rule UtiPlay **Always On** bila Antigravity meminta mode aktivasi.
4. Mulai percakapan baru dan jalankan `/continue-pick-a-side`.

Prompt cadangan jika workflow belum muncul:

> Lanjutkan Pick A Side memakai GEMINI.md, semua workspace rules, PRD, dan checkpoint terbaru. Verifikasi Git state di UtiPlay dan UtiClass, kerjakan hanya fase aktif, jangan sentuh perubahan user yang tidak terkait, jangan push/deploy, dan jangan mengklaim browser/camera QA tanpa bukti nyata.

## File kendali

- `GEMINI.md`: konteks ringkas untuk Gemini dan kompatibilitas klien Gemini lain.
- `.agents/rules/00-delivery-contract.md`: pola kerja, keselamatan Git, bukti, dan quality gates.
- `.agents/rules/10-pick-a-side-contract.md`: kontrak produk dan urutan fase Pick A Side.
- `.agents/workflows/continue-pick-a-side.md`: slash workflow untuk melanjutkan pekerjaan.
- `PRD-PICK-A-SIDE-CAMERA-QUIZ.md`: sumber kebenaran produk dan implementasi.
- `docs/pick-a-side/REPAIR-CHECKLIST.md`: defect ledger dan acceptance gate R0–R4.
- `docs/pick-a-side/REPAIR-R0-CHECKPOINT.md`: baseline audit pascamerge dan batas bukti.
- `docs/pick-a-side/PHASE-*-CHECKPOINT.md`: bukti aktual per fase.

## Batas handoff saat ini

Implementasi awal sudah merge ke `main` dan live sebagai pilot production terbatas. PRD v1.1 membuka kembali acceptance Fase 4–7; **R1 — Server-Authoritative Lifecycle dan Recovery** adalah satu-satunya fase aktif. Tutup PAS-R001–PAS-R005 terlebih dahulu dan tulis `REPAIR-R1-CHECKPOINT.md`; jangan melompat ke R2. Build, unit test, push, atau deployment tidak menggantikan bukti auth online, visual, camera, device, network privacy, dan pilot kelas nyata.

## Referensi resmi Google

- Antigravity Rules and Workflows: https://antigravity.google/docs/rules-workflows?tab=ide
- Google Codelab — Getting Started with Antigravity IDE: https://codelabs.developers.google.com/getting-started-agy-ide
- Gemini Code Assist context files: https://docs.cloud.google.com/gemini/docs/codeassist/use-agentic-chat-pair-programmer
