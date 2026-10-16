# UtiPlay neon arcade landing

Updated 16 October 2026. Reference: the user-supplied `UtiPlay neon learning arcade.png`.

## Implementation

- `src/landing/LandingPage.tsx` and `landing.css` own the public landing, with styles scoped to `.arcade-shell`.
- Header, hero, game collection, functional category filters, three-step guide, Studio invitation, and footer share the reference's dark navy/cyan illustrated arcade treatment.
- The landing stays in its own fixed viewport scroller. Anchor navigation cannot move its sticky header outside the viewport.
- Shared authentication controls and existing game/Studio/login routes are retained. No backend, account-policy, or match behavior changes.
- The Nunito Sans Latin variable font is self-hosted with its SIL Open Font License in `public/assets/fonts/`.

## Artwork and game destinations

All final artwork is stored in `public/assets/landing/` as WebP. The built-in Imagegen tool produced the images; format optimization preserved their composition. Original PNGs remain in the generation folder.

| Card | Artwork position in `game-worlds.webp` | Destination |
| --- | --- | --- |
| Duel Rasi: Word Pull | Top left: two teams pulling a Word Star with vocabulary cubes | Current registry launch path, `?view=host&online=1` |
| Pick A Side | Top right: students moving to cyan A / pink B zones | Current registry launch path, `?game=pick-a-side-camera-quiz&view=host` |
| Susun Kata | Bottom left: arranging alphabet cubes | Coming soon; no link or play control |
| Cari Kata | Bottom right: exploring a word-search grid | Coming soon; no link or play control |

Playable cards take their names, descriptions, and launch URLs directly from the game registry. The entire card, including its image, is linked. Planned concepts are presentation-only and are excluded from the runtime registry.

### Final hero prompt

Built-in tool, edit mode, supplied reference as edit target; non-transparent background. Final asset: `public/assets/landing/neon-arcade-hero.webp` (2048 × 768).

> Use case: precise-object-edit. Asset type: production full-bleed website HERO BACKGROUND ONLY, landscape approximately 1536 by 576. Edit target: attached UtiPlay neon learning arcade website reference. Extract and reconstruct ONLY the entire top hero scene (the scene behind the top header and above the game collection). REMOVE all website UI including header/navigation/logo, all giant headline lettering on left, subtitle, buttons, feature icons/captions, and entire lower game-card collection. Preserve the scene as closely as possible: very dark navy night sky with floating voxel islands; the same smiling white cyan robot mascot on the right center with small lime star antenna, hovering over the enormous neon cyan videogame controller; purple luminous portal and voxel school building at upper right, colorful hovering educational icon tiles. Keep robot likeness, pose, relative scale, neon cyan/electric blue/purple palette and rich rendered 3D lighting EXACTLY as reference. Composition: left 48% is quiet very dark navy negative space with only faint islands for HTML copy overlay; right 52% contains reference robot and portal. Full bleed artwork with NO borders, NO cards, NO website UI, NO headlines or interface text. Can retain tiny UTIPLAY sign on building, remove billboard text. This is image background asset, NOT a screenshot of a website. Output only one wide background image.

### Final game-cover prompt

Built-in tool, reference-assisted generation; supplied reference for style, non-transparent background. Final asset: `public/assets/landing/game-worlds.webp` (1536 × 1024).

> Use case: stylized-concept. Asset type: production artwork sprite sheet for four UtiPlay learning game card covers. Reference image role: style and visual fidelity reference, specifically the four colorful 3D illustrated game thumbnails along its bottom. Create ONE landscape image with exactly FOUR equally sized rectangular illustrations in a perfectly aligned 2x2 grid, no gutters, no padding, no border, no rounded corners. Each quadrant 3:2 aspect ratio; overall sheet 3:2 landscape. ALL artwork in exactly the same polished playful vibrant 3D rendered game style as reference: voxel floating islands, deep electric blue/cyan/purple lighting, rounded stylized Indonesian schoolchildren, fun educational arcade. TOP LEFT: 'Duel Rasi: Word Pull' artwork, two small teams of schoolchildren on opposing floating islands pulling a glowing golden star suspended in center, small colorful alphabet cubes and space sky, clear dramatic friendly team competition. TOP RIGHT: 'Pick A Side' artwork, schoolchildren facing a large interactive classroom display and stepping onto two glowing floor zones left cyan and right pink with clear giant single letters A and B. Include small smiling cyan UtiPlay robot from reference above display. BOTTOM LEFT: 'Susun Kata' artwork, young adventurer arranging large colorful floating A B C D letter cubes into a word in sunny lush voxel floating-island world, like first cover in reference. BOTTOM RIGHT: 'Cari Kata' artwork, two cheerful young explorers examining a floating blue glowing 5x5 letter search puzzle in magical lush floating island environment, yellow and lime letter tiles. Full bleed distinct environments in each quadrant. NO UI, NO category badges, NO captions, NO titles, NO play buttons, NO watermarks. Only illustrated artwork; alphabet letters within educational puzzles allowed. Composition should read clearly at small card size.

## Verification

- Typecheck, ESLint, 103 unit tests, production build, and the existing 10 UI consistency browser tests passed.
- Browser visual inspection at 1536 × 1024 and 390 × 844; overflow/anchor checks at 320 × 568 and 390 × 844 found matching scroller `scrollWidth` and `clientWidth`.
- Team and movement filters show the corresponding real game. Planned cards expose no game links. Both playable cards were clicked and reached their respective game setup pages.
- Local account/match API was unavailable during the direct browser check. Destination navigation is verified; this does not constitute online-match or camera acceptance.
- Existing large lazy Phaser chunk warning remains. Verification above covers the local source; production deployment has not been verified.
