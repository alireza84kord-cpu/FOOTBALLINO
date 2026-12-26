# Footballino — Photorealistic Cinematic Visual Direction

## Approved art direction
Photorealistic cinematic football simulation. Deep forest green and pitch green form the base; restrained metallic gold is reserved for competition prestige and key actions. No cartoon player art, flat emoji-based hero art, or generic gradients presented as photorealism.

## Quality bar by surface
- Dashboard: cinematic stadium/club hero photography or rendered 3D scene, real club identity, concise live status and high-quality shortcut cards.
- Club and player profiles: physically based player/kit/crest assets, believable fabric and skin, stadium depth, consistent camera and lighting.
- Formation: real 3D pitch, player models with correct scale, natural shadows, readable labels and touch-friendly drag/drop.
- Live match: server-authoritative event timeline drives the 3D simulation; broadcast camera, physically plausible ball, natural motion capture, lighting, crowd and replay.
- League and cup: premium competition identity, trophy/venue imagery, standings and fixtures remain readable on mobile.
- Training and medical: dedicated photorealistic training-ground and medical-room scenes; clear progression and player condition.
- Transfers and shop: consistent player photography/rendering, material-rich item cards, transparent prices and no misleading purchase affordances.
- Social and messaging: media-first layouts, realistic image/video previews, restrained chrome and accessible controls.
- Admin: professional operations console, data density with clear hierarchy, audit and security states never obscured by decoration.

## Implementation principles
1. Reuse one token system and shared components; preserve each page's existing behavior.
2. Use actual licensed/generated 3D and photographic assets. CSS effects alone do not satisfy photorealism.
3. Keep lighting and materials consistent across every section.
4. Test 360px, 390px, 430px mobile widths and desktop; verify keyboard focus and reduced-motion preference.
5. Do not claim full photorealism until all major pages and live 3D assets are visually tested on device.

## Current foundation
`footballino-cinematic-visual.css` is a shared polish layer for color, depth, focus states and responsive behavior. It is not a replacement for the required 3D assets, motion-capture runtime integration, or page-by-page visual QA.
