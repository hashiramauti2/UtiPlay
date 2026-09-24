# UtiPlay Runtime Redesign — Phase 2 Checkpoint

Date: 2026-09-24
Status: Pick A Side follow-up complete locally; not committed or deployed in this checkpoint

## Outcome

The screens after game selection now follow the same UtiPlay product language as the professional platform landing while keeping each game visually immersive. The work separates official UtiClass sessions from device-only practice without exposing raw developer or API wording to teachers.

## Implemented

- Reworked Duel Rasi host setup into a two-panel game briefing and session configuration experience.
- Simplified Duel Rasi host/controller headers, account state, connection state, sound, and fullscreen controls.
- Replaced raw authentication output with product-level UtiClass login guidance.
- Renamed public practice language from `Latihan Offline` to `Mode latihan` and official play to `Sesi kelas`.
- Reworked Pick A Side setup into a game preview plus a guided configuration panel.
- Added consistent numbered steps for setup, device/privacy, calibration, and warm-up.
- Redesigned camera-permission, warm-up, and finished-summary surfaces.
- Added a dedicated calibration layout so the camera/no-camera stage cannot collapse into the unused five-row gameplay grid.
- Reflowed the Pick A Side mobile runtime header into a compact two-level control bar.

## Validation

- `git diff --check` — passed
- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test -- --run` — 13 files, 68 tests passed
- `npm run build` — passed
- Desktop browser QA: Pick A Side setup and Duel Rasi setup at the normal in-app browser viewport.
- Mobile browser QA at 390×844:
  - Pick A Side setup
  - device/privacy screen
  - no-camera calibration
  - warm-up screen
  - active game loop
  - Duel Rasi setup
  - Duel Rasi team controller
- The previously collapsed Pick A Side calibration stage now occupies the intended vertical space and keeps A, center, and B guidance visible.
- Camera permission was not granted during QA; the no-camera path was used.

## Repository state observed

During implementation, `main` and `origin/main` advanced to `29cc5b1`, which already contains the landing and Duel Rasi runtime redesign. This checkpoint's later Pick A Side refinements remain working-tree changes.

## Deferred

- Authenticated real-match QA with an official UtiClass question bank.
- Projector QA using a physical classroom display and camera.
- Production deployment and post-deploy verification.
- Phaser bundle-size optimization, tracked separately from visual acceptance.
