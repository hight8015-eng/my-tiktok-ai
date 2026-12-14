// bodies.js (v9.5, 2026-11-28): CHARACTER SHAPES = body types + face features (study: reference/CHARACTER_SHAPES.md,
// from the user's refs: a cartoon cast line-up + "How to Draw Body Type" 9 silhouettes). No imports (Node-safe).
// Use per cast member in project.json:  { "id": "cop1", "build": "stocky", "face": "tough" }
//   or tweak: { "build": { "type": "heavy", "legL": .8 }, "face": { "type": "elder", "nose": "hook" } }
// Body fields (multipliers, 1 = the project's normal body):
//   w torso width, h torso height, top / bottom shoulder / hip width (of w), belly bulge (0..), round shoulder dome (0..1),
//   legL / armL limb length, limbW limb thickness, hand / foot size, head head size, lean resting hunch (deg)
// Face fields: nose (none dot button round long hook wide), brow (thin normal thick bushy uni), chin (none strong double cleft),
//   stubble 0..1, wrinkle 0..1, freckles 0..1, lashes bool, eyeGap, eyeK (eye size), headW / headH (head shape)
export const BUILDS = {
  standard: { shape: 'square',   note: 'box torso, medium legs (sketch 1)' },
  tall:     { w: .9,  h: 1.15, top: 1.02, bottom: .92, legL: 1.12, armL: 1.08, shape: 'rectangle', note: 'tall trapezoid, long legs (2)',
              move: { speed: 1.05, weight: .95 } },
  stocky:   { w: 1.18, h: .92, top: 1.05, bottom: 1, round: .3, legL: .82, limbW: 1.25, hand: 1.12, foot: 1.12, shape: 'square', note: 'wide square, short legs (3)',
              move: { exag: .9, speed: .95, bounce: .8, weight: 1.25 } },
  heavy:    { w: 1.25, h: 1, top: .9, bottom: 1.02, belly: .08, round: .75, legL: .86, limbW: 1.3, hand: 1.1, foot: 1.15, shape: 'circle', note: 'dome top, round belly (4)',
              move: { exag: 1, speed: .88, bounce: 1.2, weight: 1.4 } },
  slim:     { w: .78, h: 1.08, top: .96, bottom: .9, legL: 1.1, armL: 1.05, limbW: .8, hand: .92, foot: .92, shape: 'rectangle', note: 'narrow, long thin legs (5)',
              move: { exag: 1.15, speed: 1.12, bounce: 1.15, weight: .8 } },
  strong:   { w: 1.3, h: 1.02, top: 1.18, bottom: .78, round: .55, legL: .95, limbW: 1.35, hand: 1.25, foot: 1.1, shape: 'triangleDown', note: 'big round shoulders, narrow hips (6)',
              move: { exag: .9, speed: 1, bounce: .7, weight: 1.2 } },
  lanky:    { w: .72, h: 1.22, top: .95, bottom: .88, legL: 1.28, armL: 1.15, limbW: .75, hand: .95, foot: 1, shape: 'rectangle', note: 'very tall and thin (7)',
              move: { exag: 1.2, speed: 1.1, bounce: 1.25, weight: .8 } },
  big:      { w: 1.6, h: 1.08, top: .72, bottom: 1.05, belly: .2, round: 1, legL: .72, limbW: 1.45, hand: 1.2, foot: 1.25, head: .92, shape: 'circle', note: 'huge dome, tiny legs (8)',
              move: { exag: 1, speed: .8, bounce: 1.3, weight: 1.6 } },
  round:    { w: 1.42, h: 1.12, top: .74, bottom: 1, belly: .18, round: .9, legL: .62, limbW: 1.3, hand: 1.1, foot: 1.2, shape: 'circle', note: 'egg body, stubby legs (9)',
              move: { exag: 1.05, speed: .85, bounce: 1.35, weight: 1.45 } },
  child:    { w: .86, h: .74, top: .95, bottom: 1, round: .5, legL: .7, armL: .8, limbW: .9, hand: 1.05, foot: 1.05, head: 1.22, shape: 'circle', note: 'big head, short body (line-up kid)',
              move: { exag: 1.3, speed: 1.2, bounce: 1.4, weight: .7 } },
  elder:    { w: .95, h: .96, top: .9, bottom: 1, round: .4, legL: .9, limbW: .9, lean: 8, shape: 'circle', note: 'soft shoulders, a slight hunch',
              move: { exag: .7, speed: .7, bounce: .5, weight: 1.1 } },
  hourglass:{ w: .84, h: 1.04, top: .98, bottom: 1.04, belly: -.1, legL: 1.14, limbW: .82, hand: .9, foot: .9, shape: 'hourglass', note: 'waist pinched, long legs (line-up women)',
              move: { exag: 1.05, speed: 1.05, bounce: 1.05, weight: .85 } },
  pear:     { w: 1.05, h: 1.02, top: .8, bottom: 1.14, belly: .05, round: .4, legL: .92, shape: 'triangle', note: 'narrow shoulders, wide hips',
              move: { exag: 1, speed: .95, bounce: 1.1, weight: 1.1 } },
};
const BDEF = { w: 1, h: 1, top: 1, bottom: 1, belly: 0, round: 0, legL: 1, armL: 1, limbW: 1, hand: 1, foot: 1, head: 1, lean: 0 };
export function buildOf(spec = {}) { const b = spec.build; if (!b) return { ...BDEF, type: null };
  const o = typeof b === 'string' ? { type: b } : b, base = BUILDS[o.type] || {}; return { ...BDEF, ...base, ...o, type: o.type || 'custom' }; }
// the body silhouette key (sprites shared between cast members get their own body texture per silhouette)
export const silhouetteKey = (b) => (b.top !== 1 || b.bottom !== 1 || b.belly || b.round) ? `#${b.top}_${b.bottom}_${b.belly}_${b.round}` : '';

export const FACES = {
  plain:   {},
  kind:    { nose: 'button', brow: 'thin', eyeK: 1.05 },
  tough:   { nose: 'wide', brow: 'thick', chin: 'strong', stubble: .6, headW: 1.1, headH: .96 },
  sharp:   { nose: 'hook', brow: 'thin', chin: 'cleft', headW: .92, headH: 1.08 },             // villain / schemer: triangles
  goofy:   { nose: 'round', eyeGap: .85, chin: 'double', headW: 1.06 },
  elder:   { nose: 'round', brow: 'bushy', wrinkle: 1, headW: 1.02 },
  kid:     { nose: 'dot', eyeK: 1.2, eyeGap: 1.08, freckles: .6, headW: 1.05 },
  beauty:  { nose: 'dot', eyeK: 1.08, lashes: true, brow: 'thin', headH: 1.03 },
  long:    { nose: 'long', brow: 'normal', headW: .9, headH: 1.12 },
  square:  { nose: 'wide', brow: 'thick', chin: 'strong', headW: 1.12, headH: .94 },
};
export function faceOf(spec = {}) { const f = spec.face; if (!f) return null; const o = typeof f === 'string' ? { type: f } : f; return { ...(FACES[o.type] || {}), ...o }; }
export const BROW_W = { thin: .6, normal: 1, thick: 1.5, bushy: 1.9, uni: 1.5 };
// movement defaults that come with a body (cast[].move overrides): heavy bodies start later, overshoot less, jiggle more
export const moveOfBuild = (spec) => { const b = spec && spec.build; const t = typeof b === 'string' ? b : b && b.type; return (BUILDS[t] && BUILDS[t].move) || {}; };
// shape language (role -> silhouette) for casting
export const SHAPE_LANGUAGE = {
  circle: 'friendly, soft, comic, safe (kids, sidekicks, grandparents)',
  square: 'sturdy, reliable, stubborn, strong (guards, fathers, workers)',
  triangle: 'dynamic, sharp, dangerous, cunning (villains, schemers)',
  triangleDown: 'heroic, powerful (hero, athlete, bully when the head is small)',
  rectangle: 'tall + thin: nervous, elegant, aloof (clerks, butlers, scientists)',
  hourglass: 'graceful, stylish (lead woman, glamorous roles)',
};
