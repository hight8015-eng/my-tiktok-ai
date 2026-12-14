# Character shapes: body types + faces (engine v9.5, 2026-11-28)

Sources: two references the user sent.
- A line-up of 22 flat cartoon townspeople.
- A "How to Draw Body Type" sheet of 9 headless silhouettes.

Code: `src/bodies.js`, with hooks in chars.js.

## What the references teach

1. **Silhouette first.** In the line-up you can tell every person apart in solid black.
   - The differences are torso shape, height and leg length, not clothes colour.
   - The 9-sketch sheet shows the same idea: one rig, nine readable bodies.
2. **The variety comes from a few levers.**
   - shoulder width against hip width (box, trapezoid, inverted triangle, pear)
   - torso height
   - belly bulge and a round, dome-shaped top
   - leg length (stubby at 0.6 up to lanky at 1.3)
   - limb thickness, and hand and foot size
3. **Height range.** The line-up runs from a toddler at about 0.45 to a tall man at 1.0.
   Adults vary by about ±20 %, and the big men are wide rather than tall.
4. **Head-to-body ratio carries age.** The kid has a big head on a short body.
   The elders keep a normal head on softer, rounder shoulders with a slight hunch.
5. **Shape language** (`SHAPE_LANGUAGE` in bodies.js):
   - circle: friendly or comic
   - square: sturdy or stubborn
   - triangle: sharp or villain
   - inverted triangle: heroic or strong
   - tall rectangle: nervous or aloof
   - hourglass: graceful
6. **Faces vary by a few features, not by redrawing.**
   - noses: big round, long, hooked, button
   - brows: thick or thin
   - jaws: square, double chin, cleft
   - stubble, wrinkles, freckles, eyelashes
   - head proportion: wide or long

   The eyes stay the house style, so everyone still belongs to one world.
7. **Body and movement match.** Heavy bodies move later and jiggle more; thin bodies are quick and springy.
   Each body type carries default `move` values, and `cast[].move` still overrides them.

## Body types (`cast[].build`)

| Type | Sketch | Silhouette | Moves |
|---|---|---|---|
| standard | 1 | box torso, medium legs | neutral |
| tall | 2 | tall trapezoid, long legs | a bit quicker |
| stocky | 3 | wide square, short legs, thick limbs | heavy, little bounce |
| heavy | 4 | dome top, round belly | slow start, jiggles |
| slim | 5 | narrow, long thin legs | quick, springy |
| strong | 6 | big round shoulders, narrow hips | heavy, controlled |
| lanky | 7 | very tall and thin | springy, exaggerated |
| big | 8 | huge dome, tiny legs, small head | slowest, most jiggle |
| round | 9 | egg body, stubby legs | slow, bouncy |
| child | line-up | big head (1.22), short body | fastest, bounciest |
| elder | line-up | soft shoulders, 8° hunch | slow, small moves |
| hourglass | line-up women | pinched waist, long legs | light |
| pear | — | narrow shoulders, wide hips | medium |

You can tweak any type, for example `"build": { "type": "heavy", "legL": .8, "head": 1.1 }`.
The fields are `w h top bottom belly round legL armL limbW hand foot head lean`.

## Faces (`cast[].face`)

Presets:
- `plain`
- `kind`: button nose, thin brows
- `tough`: wide nose, thick brows, square jaw, stubble, wide head
- `sharp`: hooked nose, thin brows, cleft chin, long head
- `goofy`: round nose, close eyes, double chin
- `elder`: round nose, bushy brows, wrinkles
- `kid`: dot nose, big eyes, freckles
- `beauty`: dot nose, eyelashes, thin brows
- `long`: long nose, long head
- `square`: wide nose, square jaw, wide head

Override any field, for example `"face": { "type": "elder", "nose": "hook" }`.

## How it is built

- **Body silhouette.** The capsule body texture is redrawn per silhouette (`silhouetteKey`).
  Two cast members who share one sprite can still have different bodies.
  Coats (`uniform.shape: 'dress'`) keep their hem flare.
- **Rig.**
  - Limb length and thickness, and hand and foot size, are set at build time.
  - The hip height follows the leg length.
  - Foot targets from mocap or modules are shifted so they stay on the ground.
  - Shoulders and hips follow the body width.
  - Resting hands hang outside a wide body.
- **Faces.** Nose, brows, chin, stubble, wrinkles, freckles and eyelashes are drawn in `drawFace`.
  Head width and height (`headW`, `headH`) scale the head sprite.
- **Old episodes** have no `build` or `face`, so they render exactly as before.

## Casting rules

Check these with `python tools/cast_check.py src/project.json`.

- At least 3 different body types in any cast of 4 or more.
- No two main characters with the same body type **and** the same face.
- A height range of at least 15 % across the adults.
- Role → shape: hero = strong or tall, villain = sharp + lanky or big, comic = round, heavy or goofy,
  elder = elder, kid = child.
- Test: render the line-up (charpose) and look at it at thumbnail size. Every character must read in silhouette.

Test render: `render/elastic_test/out/lineup_sheet.jpg` shows all 13 types with matching faces, drawn on the detective channel's coat sprite.
