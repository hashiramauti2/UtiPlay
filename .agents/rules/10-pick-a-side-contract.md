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
- Current production remains UtiClass-authoritative until the Pick A Side subsystem passes migration and cutover gates. The approved target is the standalone UtiPlay backend described in `utiplay_standalone_editor_plan.md`; do not add new permanent platform capability to UtiClass, and do not remove the legacy path before parity and rollback acceptance.
- Backend commands must be authorized, validated, and idempotent. Never trust client-supplied correctness or role claims.

## Current handoff state — verify before relying on it

- The first Pick A Side implementation has been merged to `main` in UtiPlay and UtiClass and is live as a limited production pilot.
- Audit baseline before Repair R0: UtiPlay `da454e4087169438c01a3207aa4a668977b6d0cf`; UtiClass `67b1770e1107dbaca135b4f7eb5e8c780ccaf378`; both matched `origin/main`.
- PRD v1.1 reopens Phase 4–7 acceptance. Historical checkpoint labels do not override the repair checklist.
- R0–R2 are complete. R3 is the active implementation phase.
- R3 focus: repo-native E2E, full regression, browser/device/privacy/accessibility evidence, and an identifiable release candidate.
- The known UtiClass full-suite `ListeningLessonWorksheetTest` redirect mismatch is an unrelated baseline; do not fold it into Pick A Side work without explicit scope.
- Repair commits UtiPlay `bc4e754` and UtiClass `f641ef4` were pushed to `origin/main`; frontend/backend source and document headers were observed live, while production migration and authenticated smoke remain separate R4 gates.

## Required next sequence

1. Re-verify repository status, both branches, deployed source, and production migration state.
2. Execute R3 only; do not skip browser/device/privacy/accessibility acceptance because source and headers are live.
3. Add repeatable automated E2E and full regression evidence for R1–R2 contracts.
4. Write `docs/pick-a-side/REPAIR-R3-CHECKPOINT.md` and identify the release-candidate commits only after all R3 gates pass.
5. Begin R4 only after all R3 exit criteria are satisfied.

## Browser/camera acceptance discipline

- Test allow, deny, unavailable-device, No-Camera fallback, mirror semantics, device switch where available, finish/unmount cleanup, and return to launcher.
- Verify A-left/B-right before and after mirror.
- Check projector-safe layout at both required viewport sizes, keyboard/focus visibility, countdown readability, and overlays.
- Inspect requests during a session. Any image/video/audio upload or unexpected media persistence is a release blocker.
- If the environment cannot expose a trustworthy camera or browser, record the exact limitation and leave acceptance unchecked.
- Production smoke must use an authenticated API-backed flow; `Demo Lokal` is not production lifecycle evidence.
