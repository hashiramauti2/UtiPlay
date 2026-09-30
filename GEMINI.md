# Gemini Context — UtiPlay

This repository uses Antigravity workspace rules as the authoritative AI working contract.

Before changing code, read:

- `@.agents/rules/00-delivery-contract.md`
- `@utiplay_standalone_editor_plan.md` for platform, identity, backend, Studio, or migration work
- `@.agents/rules/10-pick-a-side-contract.md` when the task involves Pick A Side
- the relevant PRD and latest phase checkpoint
- current Git status and diff

For the current Pick A Side handoff, start with `@PRD-PICK-A-SIDE-CAMERA-QUIZ.md`, `@docs/pick-a-side/REPAIR-CHECKLIST.md`, and `@docs/pick-a-side/REPAIR-R2-CHECKPOINT.md`. The active phase is **R3 — Automated E2E dan Quality Hardening**. Use the `/continue-pick-a-side` workspace workflow to resume safely.

The platform architecture decision dated 28 September 2026 supersedes the old instruction to keep UtiClass as the permanent UtiPlay backend. New permanent platform capability belongs in the standalone UtiPlay API; the UtiClass implementation remains the live legacy source until the relevant subsystem passes migration and cutover gates.

The first game implementations are live as limited production pilots, but existing repair and acceptance evidence remains required. Do not treat an old checkpoint, build, push, or deployment as proof of reopened criteria. Do not touch unrelated user changes. Do not push or deploy without an explicit request.
