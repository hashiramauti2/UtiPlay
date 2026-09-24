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
- `docs/pick-a-side/REPAIR-R2-CHECKPOINT.md`: checkpoint repair terbaru dan handoff ke R3.
- `docs/pick-a-side/PHASE-*-CHECKPOINT.md`: bukti aktual per fase.

## Batas handoff saat ini

Repair R0–R2 sudah selesai. Commit UtiPlay `bc4e754` dan UtiClass `f641ef4` sudah berada di `origin/main`, dan frontend/backend source serta document security headers terdeteksi live. **R3 — Automated E2E dan Quality Hardening** adalah satu-satunya fase aktif. Production migration dan smoke terautentikasi tetap gate terpisah R4; build, push, atau deployment tidak menggantikan bukti auth online, visual, camera, device, network privacy, dan pilot kelas nyata.

## Referensi resmi Google

- Antigravity Rules and Workflows: https://antigravity.google/docs/rules-workflows?tab=ide
- Google Codelab — Getting Started with Antigravity IDE: https://codelabs.developers.google.com/getting-started-agy-ide
- Gemini Code Assist context files: https://docs.cloud.google.com/gemini/docs/codeassist/use-agentic-chat-pair-programmer
