# Gemini Context — UtiPlay

This repository uses Antigravity workspace rules as the authoritative AI working contract.

Before changing code, read:

- `@.agents/rules/00-delivery-contract.md`
- `@.agents/rules/10-pick-a-side-contract.md` when the task involves Pick A Side
- the relevant PRD and latest phase checkpoint
- current Git status and diff

For the current Pick A Side handoff, start with `@PRD-PICK-A-SIDE-CAMERA-QUIZ.md`, `@docs/pick-a-side/REPAIR-CHECKLIST.md`, and `@docs/pick-a-side/REPAIR-R0-CHECKPOINT.md`. The active phase is **R1 — Server-Authoritative Lifecycle dan Recovery**. Use the `/continue-pick-a-side` workspace workflow to resume safely.

The first implementation has already been merged to `main` and is live as a limited production pilot, but PRD v1.1 reopens Phase 4–7 acceptance until R1–R4 evidence is complete. Do not treat an old checkpoint, build, push, or deployment as proof of the reopened criteria. Do not touch unrelated user changes. Do not push or deploy without an explicit request.
