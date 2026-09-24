---
description: Continue Pick A Side from the latest verified phase checkpoint without touching unrelated changes or skipping acceptance gates.
---

# Continue Pick A Side Safely

Continue the Pick A Side implementation from the latest verified checkpoint.

1. Read `GEMINI.md`, all applicable files in `.agents/rules/`, `PRD-PICK-A-SIDE-CAMERA-QUIZ.md`, `docs/pick-a-side/REPAIR-CHECKLIST.md`, and the latest `docs/pick-a-side/REPAIR-R*-CHECKPOINT.md`. Use historical Phase checkpoints only as supporting evidence.
2. Inspect `git status --short --branch`, recent commits, and relevant diffs in both `C:\laragon\www\UtiPlay` and `C:\laragon\www\UtiClass`.
3. State the active phase and its still-open acceptance criteria. Do not skip ahead.
4. Preserve all unrelated/user-owned changes, especially UtiPlay `src/styles/app.css`.
5. Implement or verify only the smallest coherent work needed to complete the active phase.
6. Run the relevant tests and quality gates. Use a trusted browser for any visual, camera, network, or device claim.
7. Update the active Repair checkpoint, repair checklist, and PRD checklist with exact evidence and explicit remaining limits.
8. Review the final diff for unrelated files. Do not push, deploy, or mutate production unless the user explicitly requests it.
9. Report outcome, validation results, Git state, open risks, and the single next recommended phase.
