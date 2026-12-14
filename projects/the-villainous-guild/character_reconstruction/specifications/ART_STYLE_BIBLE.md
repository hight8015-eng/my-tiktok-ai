# ART STYLE BIBLE: Hand-drawn Whimsical Dark Fantasy Storybook Chibi

Source of truth: `references/original_reference.jpg` (2272 × 464). This is the user's own line style, and the reference wins over these notes.

## Line
- **Ink colour:** near-black, about `#141216`.
- **Outer silhouettes** (head, coat, hair): about 3 units thick on a character crop about 414 units tall.
- **Clothing seams:** 1.6–2.2 units.
- **Face details:** eye rings about 2.6, mouth about 2, pupils filled.
- **Character:** the line wobbles slightly and its edge is a little rough. It is never a perfect geometric curve. SVG builds this with a gentle `feTurbulence` + `feDisplacementMap` on the ink.

## Head and face
- **Head:** big, almost round, a little wider than tall. Pale skin (`#f6f4f8` lit, `#d9d3e6` lavender in shade, lower right).
- **Eyes:** big white rings with a thick black line and a small black dot pupil that sits a little toward the nose. There is a tiny white highlight. Every character's eyes are placed a little differently.
- **Nose:** a red-brown bulb (`#a8343a` to `#6c1c22`) with a soft highlight on the upper left. Some of the women have a small outlined triangle instead.
- **Cheeks:** soft pink blushes with soft edges, never hard circles.
- **Mouth:** small and expressive. Ren's is a toothy, smug grin.

## Hair
- Separate locks with a wavy fringe edge, a glossy highlight (an oval plus a dot), and dark contour lines.
- Never a helmet shape.

## Body
- A small body under a big head. The head is about one third of the figure.
- Thin dark legs and small round white hands.
- Clothes carry folds and seams: shading near the edges, a light strip on the lit side.

## Colour and texture
- Soft painted gradients, never flat fills only.
- A faint paper grain (low-opacity noise).

## Background
- A dark teal-navy radial gradient, almost black at the edges, with a cloudy feel.
- Sparse small white stars, with soft glows at a few points.

## Construction (SVG)
- One file per character, in the reference crop's own units (`viewBox` = crop size). The line-up places each file with `translate(x, y)` of its crop origin.
- Layers: background → shadow → legs and shoes → coat back → body and clothing → arms and hands → scarf → head → face → hair → highlights → label.
