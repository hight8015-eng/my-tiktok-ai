// elastic.js (v9.3, 2026-11-28): HYBRID ELASTIC CARTOON 3D, the house motion standard (from the user's
// "MASTER PROMPT of animation" PDF; full mapping in reference/MOTION_STANDARD.md). Pure functions of time (segment-safe).
//
//   import { layer, jumpE, surpriseE, punchE, grabE, slipE, walkE, runE, talkE, direct, moodBody, moodOf } from './elastic.js';
//   put(C, SET, layer({ p, ry, ex, ...mocapPose(C, 'Idle_Loop', lt, { loop: true }) }, surpriseE(lt, 1.2, { k: direct('shock', C).k })));
//
// Core principle (PDF): exaggerate the movement, keep the character's identity, every action readable.
// - motion has a reason (force or emotion): no stretch without a cause (unmotivated stretching is a QC fail);
// - every action = anticipation -> action -> impact/hold -> recoil -> settle, and ALL deformation returns to 1.0 after it;
// - parts never stop together: torso first, then arms, then hands, then head/hair (overlap);
// - 1-3 clear actions per 5-10 s; do not stack every technique at once;
// - same cartoon physics for everyone, a different movement personality per character (spec.move).
//
// Pose fields this layer adds to chars.js pose() (v9.3):
//   squash   body squash (-) / stretch (+)  (existing)        headSq  head squash (-) / stretch (+), volume kept
//   bend / sCurve / ripple  body sprite C-bend, S-curve, wave (v9.4)   hose 0..1 rubber-hose curve   spiral turns (n | [aL, aR, lL, lR])
//   fingers { curl, spread, len } (open hand)   faces: puffed / shout / gulp, EX keys puff + jaw
//   pop      head swell (existing)                            handS   hand scale: n | [L, R] | [x, y, z] | [[x,y,z], [x,y,z]]
//   footS    foot scale (same forms; [1.3, .65, 1.3] = flattened on landing)
//   stretch  0..1.5 rubber-hose limb stretch allowed this frame (targets past reach stretch the limb, thinner as it grows)
// The project dial is project.json { motion: { elastic: 0..1 } } (chars.js ELASTIC.k): it turns on the AUTOMATIC layers
// (limbs stretch toward far targets, squash/stretch from vertical speed). 0 = the v9.2 look, unchanged.
import { ELASTIC, LEG } from './chars.js';
import { MOODS, moodOf, planLine } from './director.js';
import { moveOfBuild } from './bodies.js';
export { MOODS, moodOf, planLine };

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const lerpA = (A, B, k) => A.map((v, i) => v + (B[i] - v) * k);
const backOut = (u, s = 1.6) => { u = cl(u); const c3 = s + 1; return 1 + c3 * (u - 1) ** 3 + s * (u - 1) ** 2; };
const wob = (x, f = 11, d = 5) => x <= 0 ? 0 : Math.exp(-d * x) * Math.cos(f * x);          // starts at 1, rings, dies (impact settle)
const ring = (x, f = 11, d = 5) => x <= 0 ? 0 : Math.exp(-d * x) * Math.sin(f * x);         // starts at 0 (overshoot settle)
const S3 = (v, k) => [1 + (v[0] - 1) * k, 1 + (v[1] - 1) * k, 1 + (v[2] - 1) * k];           // scale vector toward 1 by k
const REST_L = [-.3, .26, .07], REST_R = [.3, .26, .07];

// ---------------- 4. TIMING library (PDF §4): u 0..1 -> 0..1 ----------------
export const TIMING = {
  slowIn: (u) => cl(u) ** 3,                                   // starts slow, speeds up (into a hit)
  slowOut: (u) => 1 - (1 - cl(u)) ** 3,                        // fast, then eases to rest
  easeIO: (u) => sm(u),
  snap: (u) => 1 - (1 - cl(u / .35)) ** 4,                     // the pose arrives in the first third
  overshoot: (u, s = 1.6) => backOut(u, s),                    // passes the target, comes back
  hold: () => 1,
  freeze: (u, at = .5) => (u < at ? 0 : 1),                    // sudden freeze / pop
  bounce: (u, n = 2) => Math.abs(Math.sin(Math.PI * n * cl(u))),   // rhythmic bounce
  stagger: (u, i, n, spread = .35) => sm((u - (i / Math.max(1, n - 1)) * spread) / (1 - spread)),   // part i of n starts later
};

// ---------------- composition: elastic layers on top of a base pose (mocap, POSES, perform) ----------------
const ADD = ['squash', 'headSq', 'pop', 'lean', 'twist', 'side', 'hipY', 'ry', 'bend', 'sCurve', 'ripple'], MUL = ['handS', 'footS'];
const pair = (v) => v == null ? [[1, 1, 1], [1, 1, 1]] : typeof v === 'number' ? [[v, v, v], [v, v, v]] : v.length === 3 && typeof v[0] === 'number' ? [v, v] : v.map(s => typeof s === 'number' ? [s, s, s] : s);
export function layer(base, ...L) { const o = { ...base };
  for (const e of L) { if (!e) continue; for (const [k, v] of Object.entries(e)) {
    if (ADD.includes(k)) o[k] = (o[k] || 0) + v;
    else if (k === 'head' || k === 'p_off') { const b = o[k] || [0, 0, 0]; o[k] = b.map((x, i) => x + (v[i] || 0)); }
    else if (MUL.includes(k)) { const a = pair(o[k]), b = pair(v); o[k] = a.map((s, i) => s.map((x, j) => x * b[i][j])); }
    else if (k === 'stretch') o[k] = Math.max(o[k] || 0, v);
    else o[k] = v; } }
  return o; }

// ---------------- 6. DIRECTOR (PDF §13): mood -> techniques, exaggeration level, timing ----------------
// movement personality (project.json cast[].move): exag (how far), speed (how fast), bounce (springiness), weight (heavier = later, smaller overshoot)
export const profileOf = (C) => ({ exag: 1, speed: 1, bounce: 1, weight: 1, ...moveOfBuild(C && C.spec), ...((C && C.spec && C.spec.move) || {}) });   // v9.5 the body type brings defaults
export function direct(mood = 'calm', C = null) { const M = MOODS[mood] || MOODS.calm, P = profileOf(C);
  return { mood, ...M, k: M.k * P.exag, speed: M.speed * P.speed / Math.sqrt(P.weight), bounce: P.bounce / P.weight }; }
// sustained body language for a mood (a layer for the whole beat): sad droops and compresses, comedy bounces, romance sways softly
export function moodBody(mood, lt, seed = 0, k = 1) { const s = Math.sin(lt * 1.1 + seed);
  switch (mood) {
    case 'sad': return { squash: -.1 * k, headSq: -.05 * k, head: [22 * k, 0, 4 * k * s], lean: 10 * k, hipY: -.04 * k, side: 2 * k * s };
    case 'comedy': return { squash: .035 * k * Math.sin(lt * 6 + seed), head: [0, 0, 3 * k * Math.sin(lt * 3 + seed)], sCurve: .18 * k * Math.sin(lt * 3 + seed) };
    case 'romance': return { side: 2.5 * k * s, head: [-3 * k, 0, 7 * k], headSq: .02 * k };
    case 'fantasy': return { squash: .04 * k * Math.sin(lt * 2.2 + seed), hipY: .015 * k * Math.sin(lt * 2.2 + seed), ripple: .35 * k };
    case 'shock': return { side: .8 * k * Math.sin(lt * 31 + seed), squash: .01 * k * Math.sin(lt * 27) };   // tremble
    case 'mystery': return { head: [4 * k, 0, 0], lean: 3 * k };
    default: return {}; } }

// ---------------- 7. SCENE MODULES A-H (PDF §6) ----------------
// A WALK (additive, give it the walk object of the shot): heel contact squash, passing stretch, head nods a beat late, feet flatten
export function walkE(w, o = {}) { if (!w) return {}; const k = (o.k ?? 1) * (w.run ? 1.6 : 1), c2 = Math.cos(2 * w.ph), ch = Math.cos(2 * w.ph - .7);
  const contact = Math.max(0, c2) ** 6, pass = Math.max(0, -c2) ** 2, hc = Math.max(0, ch) ** 6;
  return { squash: k * (-.07 * contact + .05 * pass), headSq: k * -.05 * hc, head: [k * 4 * hc, 0, 0], hipY: k * .018 * pass,
    footS: S3([1.18, .78, 1.12], k * contact) }; }
// B RUN: forward lean, torso stretches in flight and compresses on contact (use with walk.run); stop with stopE
export function runE(w, o = {}) { const k = o.k ?? 1; return layer({ lean: 12 * k }, walkE(w, { k: k * 1.4 })); }
// braking: feet plant, torso keeps going (momentum), overshoots forward and recovers (PDF: เบรกแล้วตัวเอนไปข้างหน้า)
export function stopE(lt, t0, o = {}) { const u = lt - t0, k = o.k ?? 1; if (u < 0) return {};
  return { lean: k * 26 * ring(u, 9, 4), squash: k * -.1 * wob(u, 10, 6), head: [k * 18 * ring(u - .06, 9, 4), 0, 0], footS: S3([1.25, .7, 1.2], k * Math.exp(-u * 6)) }; }

// C JUMP + LANDING (7 phases): anticipation crouch, takeoff stretch (legs stretch), airborne hang (cartoon gravity), descent,
//   impact squash (feet flatten), rebound overshoot, settle back to 1.0.  o = { p: [x,y,z] ground, to: [x,y,z], h, air, k, speed }
export function jumpE(lt, t0, o = {}) { const k = o.k ?? 1, sp = o.speed ?? 1, h = o.h ?? .7, from = o.p || [0, 0, 0], to = o.to || from;
  const A = .24 / sp, P = .08 / sp, F = (o.air ?? .6) / sp, u = lt - t0, L = A + P + F;
  const base = { p: from.slice(), groundY: from[1], pL: [-1, -.2, -.3], pR: [1, -.2, -.3] };
  if (u < 0) return base;
  if (u < A) { const c = sm(u / A);                                                         // 1 anticipation: the whole body compresses
    return { ...base, squash: -.3 * k * c, headSq: -.1 * k * c, hipY: -.17 * c, lean: 12 * c, hL: lerpA(REST_L, [-.34, .12, -.3], c), hR: lerpA(REST_R, [.34, .12, -.3], c), footS: S3([1.2, .8, 1.2], k * c) }; }
  if (u < A + P) { const q = (u - A) / P;                                                   // 2 takeoff: legs and torso shoot long
    return { ...base, squash: k * lerp(-.3, .32, q), headSq: k * lerp(-.1, .14, q), hipY: lerp(-.17, .14 * k, q), lean: lerp(12, -6, q), stretch: k, fast: true,
      hL: lerpA([-.34, .12, -.3], [-.4, 1.3, .15], q), hR: lerpA([.34, .12, -.3], [.4, 1.3, .15], q), footS: S3(lerpA([1.2, .8, 1.2], [.9, 1.15, .9], q), k) }; }
  if (u < L) { const f = (u - A - P) / F, hang = Math.pow(Math.sin(Math.PI * f), .55);    // 3-4 airborne: floats at the top, then drops
    const p = lerpA(from, to, sm(f)); p[1] += h * hang;
    const up = 1 - sm(f / .4), down = sm((f - .7) / .3), fl = Math.sin(lt * 9) * .04 * k;    // stretch going up / coming down, limbs ripple (secondary)
    return { p, groundY: lerp(from[1], to[1], sm(f)), squash: k * (.3 * up + .16 * down - .04 * (1 - up - down)), headSq: k * (.1 * up + .06 * down), hipY: .06 * k * (1 - down),
      lean: lerp(-6, 8, f), hL: [-.46, 1.15 - .5 * down + fl, .2], hR: [.46, 1.15 - .5 * down - fl, .2], pL: [-1, -.2, -.3], pR: [1, -.2, -.3],
      fL: [-.13, -LEG + .17 * (1 - down), .1], fR: [.13, -LEG + .1 * (1 - down), -.05] }; }
  const v = u - L, s = wob(v, 10, 5.5), rb = v > .08 && v < .3 ? Math.sin(Math.PI * (v - .08) / .22) : 0;   // 5-7 impact, rebound, settle
  const p = to.slice(); p[1] += .05 * h * k * rb;
  return { p, groundY: to[1], squash: k * (-.38 * s), headSq: k * -.16 * s, hipY: -.18 * Math.max(0, s) * Math.min(1, k + .3), lean: 16 * Math.max(0, s), fast: v < .1,
    hL: lerpA(REST_L, [-.5, .5, .28], Math.max(0, s)), hR: lerpA(REST_R, [.5, .5, .28], Math.max(0, s)), pL: [-1, -.2, -.3], pR: [1, -.2, -.3],
    footS: S3([1.32, .64, 1.28], k * Math.max(0, s)), handS: S3([1.15, .85, 1.15], k * Math.max(0, s)), landed: v }; }

// D SURPRISE: eyes go wide, brows shoot up, head swells and stretches, shoulders up, arms snap up with fingers spread,
//   torso stretches back, small elastic recoil, then a frozen beat, then release. o = { k, hold, ex }
export function surpriseE(lt, t0, o = {}) { const k = o.k ?? 1, u = lt - t0, H = o.hold ?? .9; if (u < -.12) return {};
  if (u < 0) { const a = sm((u + .12) / .12); return { squash: -.06 * k * a, head: [7 * a, 0, 0], hipY: -.02 * a }; }   // anticipation dip
  const snap = backOut(u / .17, 2.4), rec = wob(u - .17, 13, 7), rel = sm((u - .17 - H) / .4), on = (1 - rel);   // v9.6 .17 s: a 5-frame snap (V1.3: no one-frame jumps)
  const amt = (snap * .85 + .15 * rec) * on, fr = u > .4 && rel === 0 ? Math.sin(lt * 40) * .004 : 0;      // frozen pose keeps a micro tremble
  return { ex: rel < .5 ? (o.ex || 'shocked') : undefined, pop: .22 * k * amt, headSq: .16 * k * amt, squash: (.18 * k + fr * 6) * amt, lean: -12 * k * amt, hipY: .03 * amt,
    head: [-10 * amt, 0, 0], hL: lerpA(REST_L, [-.46, 1.36, .14], amt), hR: lerpA(REST_R, [.46, 1.36, .14], amt), pL: [-1, -.3, -.4], pR: [1, -.3, -.4],
    open: amt > .3, fingers: { spread: amt, len: 1 + .25 * k * amt }, handS: 1 + .32 * k * amt, sCurve: -.35 * k * amt, stretch: .5 * k, fast: u < .12 }; }

// E ACTION + IMPACT (punch): preparation (twist back, the fist GROWS), snap (arm shoots past reach = rubber hose, smear),
//   impact (fist squashes, body recoils), elastic recoil (arm springs back past rest), settle. o = { side: 1 right | -1 left, k, target }
export function punchE(lt, at, o = {}) { const k = o.k ?? 1, s = o.side ?? 1, u = lt - at; if (u < -.36) return {};
  const R = s > 0 ? 'hR' : 'hL', Lh = s > 0 ? 'hL' : 'hR', rest = s > 0 ? REST_R : REST_L, guard = [-.16 * s, .95, .32];
  const back = [.3 * s, .92, -.28], hit = o.target || [.1 * s, 1.0, .72 + .32 * k];
  const wind = sm((u + .36) / .26), go = sm((u + .08) / .08), ret = backOut((u - .14) / .32, 1.8), imp = u >= 0 && u < .14;
  let hand = u < -.08 ? lerpA(rest, back, wind) : u < .14 ? lerpA(back, hit, go) : lerpA(hit, rest, ret);
  const fist = u < -.08 ? 1 + .38 * k * wind : imp ? [1.45 + .2 * k, .78, 1.45] : 1 + .38 * k * (1 - sm((u - .14) / .3));
  const o2 = { [R]: hand, [Lh]: guard, twist: s * (u < -.08 ? -24 * wind : 30 * go * (1 - sm((u - .14) / .45))), lean: u < -.08 ? -8 * wind : 14 * go * (1 - sm((u - .14) / .5)),
    squash: k * (u < -.08 ? -.1 * wind : imp ? .14 - .2 * wob(u, 18, 9) : .08 * ring(u - .14, 10, 5)), headSq: k * (imp ? -.06 : 0),
    handS: s > 0 ? [1, fist] : [fist, 1], stretch: k, bend: s * .35 * k * (u < -.08 ? -wind : go * (1 - sm((u - .14) / .45))), pL: [-1, -.3, -.4], pR: [1, -.3, -.4], hit: imp, fast: u > -.1 && u < .16 };
  if (u > -.08 && u < .1) o2.smear = [s > 0 ? 1 : 0];
  return o2; }

// F CONVERSATION: hands swell a little on stressed syllables, head tilts/nods with the beat (pass the voice envelope now and 1 frame back)
export function talkE(env, envPrev, lt, o = {}) { const k = o.k ?? 1, r = cl(Math.max(0, env - envPrev) * 6);
  return { handS: 1 + .16 * k * r, head: [-4 * k * r, 0, 2.5 * k * Math.sin(lt * 1.7)], headSq: .035 * k * r, squash: .02 * k * r }; }

// G SLIP + FALL: balance goes, arms fling out (fingers spread), feet slide apart, torso twists, head lags, drops onto the
//   seat, squash on impact, bounce, dazed settle. o = { k, dir }
export function slipE(lt, t0, o = {}) { const k = o.k ?? 1, u = lt - t0, d = o.dir ?? 1; if (u < 0) return {};
  const lose = sm(u / .15), mill = u > .1 && u < .6 ? Math.sin((u - .1) * 22) : 0, fall = sm((u - .5) / .26), v = u - .76;
  const s = v > 0 ? wob(v, 11, 5) : 0, settled = sm((u - 1.4) / .5);
  const hipY = -(LEG - .14) * fall - .05 * Math.max(0, s), gy = -(LEG + hipY) + .03;      // feet are placed from the ground under the dropping hips
  const P = { ex: settled > .5 ? 'pain' : 'shocked', open: u < .9,
    hL: [-.5, .9 + .35 * mill, .1 - .2 * mill], hR: [.5, .9 - .35 * mill, .1 + .2 * mill], pL: [-1, -.2, -.3], pR: [1, -.2, -.3],
    handS: 1 + .25 * k * lose * (1 - fall),
    fL: [-.13, gy + .14 * fall, .03 + .28 * lose * d * (1 - fall) + .34 * fall], fR: [.13, gy + .22 * fall, .03 - .2 * lose * d * (1 - fall) + .3 * fall],
    lean: -22 * lose * (1 - fall) - 8 * fall + 12 * s, twist: 16 * k * mill * (1 - fall), head: [-14 * lose + 18 * ring(u - .08, 8, 4) + 10 * s, 0, 8 * mill],
    hipY, squash: k * (.12 * lose * (1 - fall) - .36 * s), headSq: k * -.14 * s,
    footS: S3([1.25, .72, 1.2], k * Math.max(0, s)), fingers: { spread: lose * (1 - fall) }, sCurve: .5 * k * mill * (1 - fall), spiral: mill !== 0 ? [1.5 * k, 1.5 * k, 0, 0] : undefined, stretch: .6 * k, fast: v > -.02 && v < .1 };
  return P; }

// H GRAB / USE AN OBJECT: anticipate (eyes first, small lean back), reach (arm stretches if the object is far, fingers open,
//   hand a bit bigger), contact (overshoot onto it), grip (fingers close, hand squashes), react to its weight, follow through.
//   o = { target: torso-space [x,y,z] of the object, side, dur (reach seconds), weight 0..1, k }. got = 0..1 (attach the prop at 1)
export function grabE(lt, t0, o = {}) { const k = o.k ?? 1, s = o.side ?? 1, u = lt - t0, D = o.dur ?? .45, w = o.weight ?? .3; if (u < 0) return {};
  const R = s > 0 ? 'hR' : 'hL', K = s > 0 ? 'R' : 'L', rest = s > 0 ? REST_R : REST_L, T = o.target || [.2 * s, .5, .7];
  const near = [rest[0], rest[1] + .3, rest[2] + .25 + .5 * w];                           // carried: close to the body, heavier = lower
  const ant = sm(u / .15) * (1 - sm((u - .15) / .1)), reach = backOut((u - .12) / (D - .12), 1.3), carry = sm((u - D - .18) / (.45 + .4 * w));
  const hand = u < D + .18 ? lerpA(rest, T, cl(reach, 0, 1.08)) : lerpA(T, near, carry);
  const grip = u >= D && u < D + .25 ? wob(u - D, 14, 8) : 0, dip = u > D + .15 ? ring(u - D - .15, 7, 3.5) * w : 0;
  const big = 1 + .22 * k * (u < D ? sm(u / D) : 1 - sm((u - D) / .3)), hs = S3([1.18, .82, 1.18], k * Math.max(0, grip)).map(x => x * big);   // reaching hand a bit bigger, squashes on the grip
  return { [R]: hand, lean: -5 * ant + 10 * sm((u - .1) / D) * (1 - carry) + 14 * dip, squash: k * (-.04 * ant - .12 * dip), hipY: -.05 * w * dip,
    open: u < D ? K : false, handS: s > 0 ? [1, hs] : [hs, 1],
    look: [.5 * s * (1 - carry), -.2], stretch: k, got: cl((u - D) / .12), fast: u > D - .05 && u < D + .1 }; }

// ---------------- extra head / face modules (PDF 2.1, 2.5) ----------------
// head wobble (dizzy, after a bonk): the head rolls and jiggles, the body sways in an S and settles
export function wobbleE(lt, t0, o = {}) { const k = o.k ?? 1, u = lt - t0; if (u < 0) return {};
  return { head: [4 * k * ring(u, 6, 1.6), 0, 16 * k * ring(u, 9, 2.2)], headSq: .08 * k * wob(u, 14, 4), sCurve: .3 * k * ring(u, 7, 2.5), side: 5 * k * ring(u - .05, 7, 2.5), ex: u < 1.6 ? (o.ex || 'confused') : undefined }; }
// shy: the head shrinks a little and tilts away, cheeks blush, hands come together, the eyes slide off
export function shyE(lt, t0, o = {}) { const k = o.k ?? 1, u = lt - t0, H = o.hold ?? 1.4; if (u < 0) return {};
  const on = sm(u / .3) * (1 - sm((u - H) / .5));
  return { ex: on > .4 ? 'shy' : undefined, pop: -.1 * k * on, headSq: -.04 * k * on, squash: -.06 * k * on, head: [12 * on, -14 * on, 9 * on], look: [-.6 * on, .3 * on],
    hL: lerpA(REST_L, [-.07, .55, .25], on), hR: lerpA(REST_R, [.07, .55, .25], on), fingers: { curl: .4 * on }, bend: -.15 * k * on, hipY: -.015 * on }; }
// angry puff: cheeks blow up (head widens), fists swell, a trembling hold
export function puffE(lt, t0, o = {}) { const k = o.k ?? 1, u = lt - t0, H = o.hold ?? 1.2; if (u < 0) return {};
  const on = backOut(u / .2, 2) * (1 - sm((u - H) / .4));
  return { ex: on > .4 ? 'puffed' : undefined, headSq: -.12 * k * on, pop: .06 * k * on, squash: -.05 * k * on, lean: 6 * on, side: .9 * on * Math.sin(lt * 30), handS: 1 + .18 * k * on,
    hL: lerpA(REST_L, [-.34, .3, .12], on), hR: lerpA(REST_R, [.34, .3, .12], on) }; }
// shout: inhale (stretch up, head back), then the jaw drops, the head stretches and pushes forward, hands open
export function shoutE(lt, t0, o = {}) { const k = o.k ?? 1, u = lt - t0, H = o.hold ?? 1; if (u < -.3) return {};
  if (u < 0) { const a = sm((u + .3) / .3); return { squash: .06 * k * a, lean: -6 * a, head: [-8 * a, 0, 0] }; }
  const on = backOut(u / .12, 2.2) * (1 - sm((u - H) / .4));
  return { ex: on > .4 ? 'shout' : undefined, headSq: .18 * k * on, pop: .12 * k * on, lean: 14 * on, head: [-6 * on, 0, 0], sCurve: .2 * k * on, squash: -.04 * on,
    hL: lerpA(REST_L, [-.3, .6, .4], on), hR: lerpA(REST_R, [.3, .6, .4], on), open: on > .3, fingers: { spread: on }, stretch: .3 * k }; }

// ---------------- AUTO DIRECTOR (PDF §13): a script line -> mood body + the actions its words call for ----------------
// put(C, SET, layer(base, autoAct(C, 'เขา|ตกใจ|จน|กระโดด', lt, { t0: 0, dur: 2.4, p })))  t0/dur = the line's time in shot time
export function autoAct(C, line, lt, o = {}) { const P = planLine(line), D = direct(o.mood || P.mood, C), k = (o.k ?? 1) * D.k * 1.6, t0 = o.t0 ?? 0, dur = o.dur ?? 2.5;
  const L = [moodBody(D.mood, lt, o.seed || 0, Math.min(1, D.k * 1.5))];
  for (const a of P.actions) { const at = t0 + dur * a.idx / Math.max(1, P.n) - .08, kk = Math.min(1.2, Math.max(.35, k));
    switch (a.kind) {
      case 'jump': L.push(jumpE(lt, at, { p: o.p, k: kk, speed: D.speed })); break;
      case 'surprise': L.push(surpriseE(lt, at, { k: kk, hold: D.hold * 1.5 })); break;
      case 'punch': L.push(punchE(lt, at + .36, { k: kk, side: o.side ?? 1 })); break;
      case 'grab': L.push(grabE(lt, at, { k: kk, target: o.target, side: o.side ?? 1 })); break;
      case 'slip': L.push(slipE(lt, at, { k: kk })); break;
      case 'shy': L.push(shyE(lt, at, { k: kk })); break;
      case 'angry': L.push(puffE(lt, at, { k: kk })); break;
      case 'shout': L.push(shoutE(lt, at, { k: kk })); break;
      case 'dizzy': L.push(wobbleE(lt, at, { k: kk })); break;
      case 'stop': L.push(stopE(lt, at, { k: kk })); break; } }
  return layer({}, ...L); }

// ---------------- QC (PDF §10) helpers used by tools/motion_score.py through motion_audit.js samples ----------------
export const QC_WEIGHTS = { fluid: 20, squash: 15, limbs: 15, face: 15, physics: 15, secondary: 10, identity: 10 };
export const elasticOn = () => ELASTIC.k > 0;
