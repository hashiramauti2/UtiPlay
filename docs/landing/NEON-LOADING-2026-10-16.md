# Neon Launch loading screen

Updated 16 October 2026.

`src/ui/ArcadeLoading.tsx` and `arcade-loading.css` provide the shared fullscreen loading screen. It uses the landing page's palette, official static logo, a floating robot mascot, drifting quiz/letter/game/star tiles, an illuminated platform, and a segmented energy animation. The small account loading indicator uses energy bars too.

Applied to the UtiClass launcher, authentication callback, and route-loading fallbacks for login, Studio, and Pick A Side. Loading duration follows the existing real operation: no artificial delay, progress percentage, simulated completion, or authentication changes. The failed callback still exposes its retry and home actions.

Animation is CSS-only, with no additional timers or animation dependency. `prefers-reduced-motion: reduce` disables the motion and keeps the status and decorative energy segments visible. Decorative scene content is hidden from assistive technology; the actual status message uses a polite live region.

## Asset

Built-in Imagegen, transparent edit of the existing `public/assets/landing/neon-arcade-hero.webp` reference. Final project asset: `public/assets/landing/arcade-loading-mascot.webp` (1254 × 1254, alpha transparency preserved). Original generated PNG remains in the generation folder; the project copy is WebP for delivery.

Final prompt:

> Use case: background-extraction and identity-preserve. Asset type: transparent-background UtiPlay mascot cutout for a CSS-animated website loading screen. Edit target: the supplied UtiPlay neon arcade hero artwork. Extract/reconstruct ONLY the same floating friendly white cyan robot character from the right center. Preserve the original exact identity and 3D rendered quality: glossy chunky white shell, bright cyan rim glow, dark navy rounded face display with two happy cyan curved eyes, small dark blue antenna with a glowing lime green star, blue U emblem on chest, blue hands, left hand raised in a friendly wave and right hand open, small hovering white/blue feet. Front three-quarter pose as in reference. Full character centered, all antenna/star/hands/feet completely visible, around 10% transparent padding on each edge. Keep silhouette crisp, polished dimensional Pixar-like game art, electric blue/cyan lighting with subtle purple reflected highlights. Fully transparent background. Remove EVERYTHING else: no school, no islands, no controller, no floating cards, no trails or orbital rings, no ground, no logo/text except the original simple chest U. Do not add a circular border, halo ring or loading icon. Output one clean high-resolution portrait/square mascot cutout suitable for scaling to 220px high.

The temporary visual preview is kept under ignored `test-results/`, outside shipped source and routes. Production behavior is verified separately from local visual and mocked authentication checks.

## Verification

- ESLint, 103 unit tests, production build, and 22 existing authentication/UI browser tests passed.
- Visual checks covered desktop, 390 × 844, and 320 × 568. At 320 × 568, the loader's content width and height matched its viewport without overflow.
- Computed mascot transforms changed between observations. Emulated reduced motion disabled mascot, tile, and energy animation; the segments remained visible. The temporary media override was cleared afterwards.
- Existing callback recovery and UtiClass/Google redirect behavior passed mocked browser checks. Live provider acceptance and production deployment remain unverified.
