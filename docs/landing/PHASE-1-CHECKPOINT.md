# UtiPlay Landing Redesign — Phase 1 Checkpoint

Date: 2026-09-24  
Status: Complete locally; validated and ready for deployment

## Outcome

The UtiPlay landing page now presents a long-term learning-game platform instead of a two-game technical registry. The landing shell is intentionally separate from each game's immersive runtime so future games can be added through the registry without redesigning the page.

## Product decisions

- Position UtiPlay as the learning arcade within the UtiClass ecosystem.
- Keep the landing page professional and trustworthy for teachers while letting each game retain a stronger game-show identity.
- Replace developer-facing protocol and capability labels with duration, player, device, and play-style information.
- Treat the game registry as the source for both routing and presentation metadata.
- Send the Duel Rasi primary CTA to the official online host path (`?view=host&online=1`) instead of the local mock flow.
- Keep Pick A Side camera privacy messaging explicit and leave its R3 runtime/state-machine work untouched.
- Ensure first fold strictly fits 100dvh across desktop and laptop viewports with zero awkward cutoffs.
- Use full-width edge-to-edge navbar and make game library cards fully clickable with prominent launch buttons.

## Implemented

- Full-width sticky platform navigation with UtiClass session status pill.
- Strict 100dvh first-fold hero with responsive showcase stage, aligned badges, and instant visual fit.
- Full-card clickable game library tiles with prominent themed launch buttons and hover motion.
- Product-specific art direction for Duel Rasi and Pick A Side using existing mascot assets and code-native stage UI.
- Responsive layouts for desktop, tablet, and mobile.
- User-facing registry metadata and tested official launch paths.
- Updated page title and search description.

## Files

- `index.html`
- `src/App.tsx`
- `src/auth/UtiClassSessionStatus.tsx`
- `src/games/registry.ts`
- `src/styles/app.css`
- `src/test/registry.test.ts`

## Validation

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test -- --run` — 13 files, 68 tests passed
- `npm run build` — passed
- `git diff --check` — passed
- Browser QA at 1366×768 and 390×844 — no horizontal overflow; hero, game library, account status, and both game cards remain legible.
- Pick A Side host route smoke test — rendered the authenticated/offline setup gate with no console errors.

The existing Vite warning for the large lazy-loaded Phaser chunk remains. It does not block this landing phase and should be handled as a separate performance task.

## Deferred

- Production deployment and post-deploy verification.
- Authenticated game-library/dashboard state and session history.
- Search/filtering when the catalogue is large enough to justify it.
- Pick A Side R3 calibration, camera, and real-class acceptance work.
- Removal or tighter isolation of remaining offline/mock affordances inside individual game runtimes.
