---
trigger: always_on
---

# Pick A Side Product and Implementation Contract

Apply this rule whenever a task mentions Pick A Side, the camera quiz, its launcher entry, or its future backend.

## Mandatory reading order

1. `PRD-PICK-A-SIDE-CAMERA-QUIZ.md`
2. `docs/pick-a-side/PHASE-0-CHECKPOINT.md`
3. `docs/pick-a-side/PHASE-1-CHECKPOINT.md`
4. Current `git status`, recent log, and relevant source/tests
5. For backend work, also read the UtiClass workspace rule `.agents/rules/utiplay-backend-contract.md` in `C:\laragon\www\UtiClass`.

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

- UtiPlay branch was `codex/pick-a-side-camera-quiz`; local feature commit was `ca15806`.
- UtiClass branch was `codex/utiplay-platform-reconcile`; local reconciliation commit was `14b2c69`.
- Fase 0 is complete.
- Fase 1 source vertical slice is implemented and automated frontend checks passed at the checkpoint.
- Fase 1 is **not complete** until a trusted browser verifies real permission/camera behavior and visual layout at 1280x720 and 1366x768.
- No Pick A Side backend/API has been implemented yet.
- The known UtiClass full-suite `ListeningLessonWorksheetTest` redirect mismatch is unrelated baseline evidence; do not fold it into Pick A Side work without explicit scope.
- No push or deployment was performed at handoff.

## Required next sequence

1. Re-verify repository status and both branches.
2. Close the two open Fase 1 browser acceptance items using a trusted browser. Capture concrete evidence and audit the network panel for prohibited media upload.
3. Update `docs/pick-a-side/PHASE-1-CHECKPOINT.md` and mark the PRD phase complete only if every acceptance item genuinely passes.
4. Then execute Fase 2 only, following its PRD checklist and writing a Phase 2 checkpoint.
5. Do not start later backend phases merely because source work is convenient; honor phase dependencies.

## Browser/camera acceptance discipline

- Test allow, deny, unavailable-device, No-Camera fallback, mirror semantics, device switch where available, finish/unmount cleanup, and return to launcher.
- Verify A-left/B-right before and after mirror.
- Check projector-safe layout at both required viewport sizes, keyboard/focus visibility, countdown readability, and overlays.
- Inspect requests during a session. Any image/video/audio upload or unexpected media persistence is a release blocker.
- If the environment cannot expose a trustworthy camera or browser, record the exact limitation and leave acceptance unchecked.
