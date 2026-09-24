---
trigger: always_on
---

# Pick A Side Product and Implementation Contract

Apply this rule whenever a task mentions Pick A Side, the camera quiz, its launcher entry, or its future backend.

## Mandatory reading order

1. `PRD-PICK-A-SIDE-CAMERA-QUIZ.md`
2. `docs/pick-a-side/REPAIR-CHECKLIST.md`
3. Latest `docs/pick-a-side/REPAIR-R*-CHECKPOINT.md`
4. Relevant historical `docs/pick-a-side/PHASE-*-CHECKPOINT.md` only for evidence/context
5. Current `git status`, recent log, and relevant source/tests
6. For backend work, also read the UtiClass workspace rule `.agents/rules/utiplay-backend-contract.md` in `C:\laragon\www\UtiClass`.

If documents and code disagree, do not guess. Prefer current verified code for implementation facts, preserve the PRD product contract, and update the checkpoint or flag the conflict.

## Non-negotiable product contract

- Product name: **UtiPlay: Pick A Side**.
- Slug: `pick-a-side-camera-quiz`; protocol: `pick-a-side.v1`; future API prefix: `/api/utiplay/pick-a-side/`.
- It is the second UtiPlay game, not a replacement for Duel Rasi.
- One teacher Host uses a webcam/projector. Students use physical movement and no personal controller.
- Option A is always the left side of the screen and B is always the right side. Mirroring may transform only the video element; it must never swap answer semantics or overlays.
- The teacher is the MVP adjudicator for eliminations. Computer vision is optional Phase 8, never an implicit MVP dependency.
- The game must remain playable in No-Camera Mode.
- Do not add face recognition, biometric inference, recording, screenshots, audio capture, media upload, or persistent camera identifiers.
- Camera media stays local and ephemeral. Stop all media tracks on switch, finish, unmount, navigation/pagehide, and error recovery.
- The correct option must not leak before Reveal through client payloads, DOM, logs, accessibility text, or API responses.
- React DOM/CSS is the intended runtime. Do not import Phaser into the Pick A Side chunk.
- UtiClass remains authoritative for identity, authorization, content, live state, and reports. Do not create a second account system or a competing backend.
- Backend commands must be authorized, validated, and idempotent. Never trust client-supplied correctness or role claims.

## Current handoff state — verify before relying on it

- The first Pick A Side implementation has been merged to `main` in UtiPlay and UtiClass and is live as a limited production pilot.
- Audit baseline before Repair R0: UtiPlay `da454e4087169438c01a3207aa4a668977b6d0cf`; UtiClass `67b1770e1107dbaca135b4f7eb5e8c780ccaf378`; both matched `origin/main`.
- PRD v1.1 reopens Phase 4–7 acceptance. Historical checkpoint labels do not override the repair checklist.
- R0 is complete and documentation-only. R1 is the active implementation phase.
- P0 repair focus: server authority, full snapshot reconciliation, server-only Reveal, fresh sequence after Observation, and correct pause/timer behavior.
- The known UtiClass full-suite `ListeningLessonWorksheetTest` redirect mismatch is an unrelated baseline; do not fold it into Pick A Side work without explicit scope.
- No repair commit, push, deployment, or production mutation was performed at the R0 handoff.

## Required next sequence

1. Re-verify repository status, both branches, and current source before relying on the R0 snapshot.
2. Execute R1 only, closing PAS-R001 through PAS-R005 with regression tests.
3. Do not advance local online state after failed commands; reconcile all online state from server snapshots/responses.
4. Write `docs/pick-a-side/REPAIR-R1-CHECKPOINT.md` and update the repair/PRD checkboxes only after evidence passes.
5. Begin R2 only after all R1 exit criteria are satisfied.

## Browser/camera acceptance discipline

- Test allow, deny, unavailable-device, No-Camera fallback, mirror semantics, device switch where available, finish/unmount cleanup, and return to launcher.
- Verify A-left/B-right before and after mirror.
- Check projector-safe layout at both required viewport sizes, keyboard/focus visibility, countdown readability, and overlays.
- Inspect requests during a session. Any image/video/audio upload or unexpected media persistence is a release blocker.
- If the environment cannot expose a trustworthy camera or browser, record the exact limitation and leave acceptance unchecked.
- Production smoke must use an authenticated API-backed flow; `Demo Lokal` is not production lifecycle evidence.
