# DESIGN.md — Antigravity Kutu (Atelier Dispatch Portfolio)

## Concept Card
- **Idea:** Four physical corrugated cardboard parcels on a Swiss concrete gallery floor replace the navigation bar; throw them around to reveal giant floor typography, or tap one to unfold its flaps and lift out an archival reading card.
- **Metaphor:** Architectural print & object archive / Swiss dispatch studio table.
- **Signature:** Tactile 4-flap corrugated boxes with live rigid-body collision physics, momentum throwing, and a continuous 3D-flap-to-editorial-card reveal.
- **Emotion:** Quiet museum precision meets playful physical weight ("I want to pick that up right now").
- **Motion verb:** "Settle with paper weight" — weighted spring physics, staggered flap unfolds, optical card lift, zero jittery bounce.
- **Screenshot:** Four sculptural cardboard parcels (3 distinct natural kraft tones + 1 matte charcoal-kraft mini box) resting on a cool concrete floor printed with oversized pale architectural type, crisp studio shadows, minimal four-corner Swiss HUD.

## Art Direction System
### Palette (Swiss Gallery + Natural Cardboard)
- `ground`: `#ECECE8` — cool architectural studio concrete (lets warm kraft cardboard pop as sculptural objects, avoids generic warm-cream AI look)
- `ink`: `#111110` — carbon print black (>14:1 contrast on ground & paper)
- `muted`: `#575752` — archival graphite (passes WCAG AA >6:1)
- `line`: `rgba(17, 17, 16, 0.13)` — architectural drafting hairlines
- `accent`: `#E03A1B` — international cargo orange (fragile stamps, seals, active focus rings, used sparingly)
- `paper`: `#FAFAF7` — thick cotton archival card stock pulled from inside each box

### Typography
- **Display & Body:** `Archivo` (Google Fonts, `latin-ext` for crisp Turkish diacritics ğ, ş, ı, İ, ö, ü, ç) — variable weight & tight display tracking (`-0.04em`), clean Swiss neo-grotesk authority.
- **Technical Metadata:** `IBM Plex Mono` (`latin-ext`) — used strictly for authentic shipping weights, barcode codes, parcel IDs, and keyboard shortcuts.

### Responsive Composition
- **Desktop (>= 769px):** Elevated 3/4 architectural vantage point, asymmetric curated parcel cluster across the floor with dynamic frustum walls. Opened card glides gracefully beside/above the unfolded 3D box while keeping the studio scene visible beneath.
- **Mobile (<= 768px, tested at 390×844):** Steeper tailored camera framing with compact 2×2 sculptural parcel layout, generous touch targets (>80px per box), `touch-action: none` on canvas, bottom archival card sheet with safe-area padding, swipe/tap-outside dismissal, and adaptive pixel ratio / shadow budget for 60 fps.

### Lighting
- Intentionally clean and isolated in `src/lights.js` (HemisphereLight + single DirectionalLight with soft shadows) so the owner can easily adjust light direction, warmth, and intensity.
