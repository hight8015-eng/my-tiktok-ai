# Character reconstruction (SVG)

This folder recreates the cast from the user's reference line-up (`references/original_reference.jpg`, 2272 × 464) as hand-built SVG. It follows the user's master prompt v3.0: reconstruct, never reinterpret.

## Tools

| Command | What it does |
|---|---|
| `NODE_PATH="E:/Claude Animate/render/node_modules" node tools/render_svg.js svg/<name>.svg renders/individual/<name>.png 3` | Renders an SVG at 3× through headless Chromium. |
| `python tools/compare.py <name> 3` | Writes `renders/comparisons/<name>_compare.png` (reference \| SVG \| 50 % overlay \| difference) and `<name>_compare.json`, with the mean difference by region. |

## Specifications
- `specifications/ART_STYLE_BIBLE.md`
- `specifications/CHARACTER_REFERENCE_SPEC.md`

## Status

| # | Character | State | Mean colour diff (0–255) | Notes |
|---|---|---|---|---|
| 01 | ren | **v5, waiting for the user's review** | 23.3 (head 30.5, torso 21.3, legs 11.9) | see the comparison sheet |
| 02–12 | the rest | not started (the brief says to review Ren first) | | |

The mean colour difference also counts the background gradient, the film grain and the label font. It is a direction-finder, not a fidelity score. No 95/100 claim is made. The comparison sheet is the evidence.
