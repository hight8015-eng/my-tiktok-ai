// shots.js: THE PUPPET MASTER ep 3 "ราชาแห่งเขตตะวันออก" (93.56 s) - times are real seconds, clocks run 1:1 (SP = 1)
import { THREE, canvasTex, setSmoothLight, postScene, sceneDepth, scene, camera, clamp, lerp, sstep, eIO, eOut, eIn, eSine, D2R, noise1, rng, POST, mesh, rbox, toon, basic, group, cylBetween } from './engine.js';
import * as Wd from './world.js';
import * as ZC from './zc.js';
import { perform, POSES, walkAlong } from './acting.js';
import { bigWord } from './text3d.js';
import { sparks, shatter } from './fxphys.js';
import { turn, take, hitReact, hold, trauma } from './motion.js';
import { gaze, exShift } from './acting.js';
import { moveAt } from './moves.js';
import { throwPath, dropPath } from './paths.js';
import { camPlan, wordTime } from './camplan.js';
import { loadSet } from './blendset.js';
import { attachHeld, LK, CHARS, OVL, lipAt, scribbleAt, headBall, beamAt, actPunch, actHit, impactAt, setRig, lightAt, pose, popAt, sparkAt, dustAt, debrisAt, smokeAt, tintAt, rainAt, shockAt, whisperAt, makeRope, updateRope } from './chars.js';
const { TRUCK, GATE, STREET, ALLEY, ROOF, WAREHOUSE, Z } = ZC;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TM = { env: [] };
const SP = 1;
const talkAt = (t) => { const c = lipAt(TM, t / SP); return c === 'X' ? 0 : c; }; // v6.9 viseme lip sync (tools/lipsync.py)
let SH = { a: 0, t: 0 };
const pushed = (pos, tgt) => { if (PUSH.r <= 0 || LTF <= 0) return pos; const d = pos.clone().sub(tgt), L = d.length(); if (L < 1e-3) return pos; const nl = Math.max(Math.min(L, PUSH.min), L * Math.pow(1 - PUSH.r, LTF * 30)); return tgt.clone().add(d.multiplyScalar(nl / L)); };
function look(pos, tgt, fov = 40, roll = 0) { pos = pushed(pos, tgt); POST.focus = pos.distanceTo(tgt); camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); camera.lookAt(tgt); if (roll) camera.rotateZ(roll * D2R);
  if (SH.a > 0) { const t = SH.t * 8;   /* a rumble, not a 22 Hz jitter (read as skipped frames on close shots) */ camera.rotateX(noise1(t) * .02 * SH.a); camera.rotateY(noise1(t + 50) * .02 * SH.a); camera.position.y += noise1(t + 9) * .05 * SH.a; } camera.updateMatrixWorld(); }
const lp = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
const CAMX = 1.3; /* moves are stretched at the far end only (never closer into faces) */
const ampl = (p0, p1, t0, t1) => { const d0 = Math.hypot(p0[0] - t0[0], p0[1] - t0[1], p0[2] - t0[2]), d1 = Math.hypot(p1[0] - t1[0], p1[1] - t1[1], p1[2] - t1[2]);
  return d0 >= d1 ? [p0.map((v, i) => p1[i] + (v - p1[i]) * CAMX), p1] : [p0, p1.map((v, i) => p0[i] + (v - p0[i]) * CAMX)]; };
let MIND = 2.6;
const keep = (p, t) => { const d = Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]); if (d >= MIND || d < 1e-3) return p; const k = MIND / d; return p.map((v, i) => t[i] + (v - t[i]) * k); };
const camO = (o) => (p0, t0, p1, t1, u, fov = 40, roll = 0) => { p0 = keep(p0, t0); p1 = keep(p1, t1); const [q0, q1] = ampl(p0, p1, t0, t1); look(V(...lp(q0, q1, u)).add(o.position), V(...lp(t0, t1, u)).add(o.position), fov, roll); };
const camT = camO(TRUCK), camG = camO(GATE), camS = camO(STREET), camA = camO(ALLEY), camR = camO(ROOF), camW = camO(WAREHOUSE);
let NOW = 0, LTF = 0; const PUSH = { r: .0012, min: 1.4 };   /* ep4: every shot pushes in slowly (0.12 %/f, ricksclips/stick-toon measurements) */   /* world clock, set by S() each frame: idle motion is a function of world time so it never restarts at a cut */
const hs = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/* IDLE LAYER (user: movement looked unnatural; audit: Aren and the thugs were FROZEN 57-100% of W10-W32, head speed .02 m/s):
   breathing, weight shift (side/twist), a new gaze target every ~1.9 s eased over .35 s, a small nod, hand fidgets + an occasional small hand lift.
   Never on walkers, and the hands are left alone when the character holds a prop. Deterministic per (seed, world time). */
const idle = (seed, P, t, k = 1) => {
  if (P.walk || P.noIdle) return P;
  const ph = seed * 1.7, br = Math.sin(t * 1.9 + ph), sw = Math.sin(t * 1.7 + ph * .6), sw2 = Math.sin(t * 1.7 + ph * .6 - .5);
  const gx = t / 1.9 + seed * .13, gi = Math.floor(gx), ge = eIO(clamp((gx - gi) * 1.9 / .35)), yaw = lerp((hs(gi - 1 + seed) - .5) * 9, (hs(gi + seed) - .5) * 9, ge) * k;
  const fd = (p2) => [.03 * Math.sin(t * 1.3 + ph + p2), .035 * Math.sin(t * 1.1 + ph * 1.3 + p2) + Math.max(0, Math.sin(t * 1.45 + ph + p2)) ** 5 * .07, .02 * Math.sin(t * .9 + ph * .7 + p2)].map(v => v * k);
  const o = { ...P, side: (P.side || 0) + 3.2 * sw * k, twist: (P.twist || 0) + 2.2 * sw2 * k, lean: (P.lean || 0) + .6 * br * k, hipY: (P.hipY || 0) + .004 * br * k,
    head: (P.head || [0, 0, 0]).map((v, i) => v + (i === 0 ? (2.2 * Math.sin(t * 2.3 + ph) + 1.2 * br) * k : i === 1 ? yaw : 1.8 * sw * k)) };
  if (!P.hold) { const R = P.hR || [.3, .26, .07], Lh = P.hL || [-.3, .26, .07], dr = fd(0), dl = fd(2.1); o.hR = R.map((v, i) => v + dr[i]); o.hL = Lh.map((v, i) => v + dl[i]); }
  o.__idle = 1; return o; };
const idSeed = (C) => { const e = Object.entries(CHARS).find(([k, v]) => v === C); let h = 7; for (const ch of String(e ? e[0] : 'x')) h = (h * 31 + ch.charCodeAt(0)) % 997; return h; };   /* a different phase per character: no synchronised swaying */
/* BLINKS instead of idle sway (measured on the reference: no idle loops, blinks every 0.5-2.3 s lasting 4 f = shut for the middle 2 frames) */
const BLK = new Map();
const blinkTimes = (seed) => { if (BLK.has(seed)) return BLK.get(seed); const a = []; let t = .4 + hs(seed) * 1.2; while (t < 120) { a.push(t); t += .5 + 1.8 * hs(seed * 3.7 + a.length * 1.3) ; } BLK.set(seed, a); return a; };
const blinkLayer = (seed, P, t) => { if (P.blink !== undefined || P.noBlink) return P; const a = blinkTimes(seed); for (let i = 0; i < a.length; i++) { if (t < a[i]) break; if (t >= a[i] + 1 / 30 && t < a[i] + 3 / 30) return { ...P, blink: true }; } return P; };
function put(C, parent, P) { if (C.g.parent !== parent) parent.add(C.g);
  if (parent === WAREHOUSE && P.p && Math.abs(P.p[0]) < 2.45 && P.p[2] < -7.9 && P.p[2] > -11.3 && P.p[1] < .3) P = { ...P, p: [P.p[0], P.p[1] + .4, P.p[2]] };   /* the dais top is at y .4: stand on it, not in it */
  P = blinkLayer(idSeed(C), P, NOW); pose(C, P); }
const U = (lt, d, e = eIO) => e(clamp(lt / d));
const AR = () => CHARS.aren, GU = () => CHARS.guard, FI = () => CHARS.fire, ST = () => CHARS.strong, T1 = () => CHARS.thug1, T2 = () => CHARS.thug2, T3 = () => CHARS.thug3, GM = () => CHARS.gunman, PX = (i) => CHARS['p' + i];
/* expression changes behind a blink with a small head dip */
function pf(lt, keys) { let i = 0; for (let k = 0; k < keys.length; k++) if (lt >= keys[k][0]) i = k; const o = { ex: keys[i][1] };
  for (let k = 1; k < keys.length; k++) { const d = lt - keys[k][0]; if (d > -.06 && d < .1) o.blink = true; if (d >= 0 && d < .32) o.head = [7 * Math.sin(Math.PI * d / .32), 0, 0]; } return o; }
/* motion principles (the user's study clips): anticipation (a small move the other way first), overshoot + settle
   (back ease), damped wobble for follow-through, offsets so parts never move in sync */
const backOut = (u, s = 1.7) => { u = clamp(u); const c3 = s + 1; return 1 + c3 * (u - 1) ** 3 + s * (u - 1) ** 2; };
const antic = (lt, at, dur, pre = .18, amt = .12, s = 1.7) => lt < at - pre ? 0 : lt < at ? -amt * eSine((lt - at + pre) / pre) : -amt + (1 + amt) * backOut((lt - at) / dur, s);
const settle = (x, f = 11, d = 5) => x <= 0 ? 0 : Math.exp(-d * x) * Math.sin(f * x);
const walk = (lt, rate = 1.7, stride = .22) => ({ walk: { ph: lt * rate * Math.PI * 2, stride } });
// ---------- props ----------
const EYES = [0, 1].map(() => { const s = Wd.glowSprite('#ff2030', .5, { opacity: 0 }); scene.add(s); return s; });
function redEyes(C, k, t) { if (k > 0) { OVL.push({ kind: 'redeyes', C, k: Math.min(1, k), t }); lightAt(headW(C, .3), '#ff2030', .9, .6 * k); } }
function redEyesOld(C, k, t) { scene.updateMatrixWorld(); const h = C.head.getWorldPosition(V()), d = V().subVectors(camera.position, h).normalize(), r = V().crossVectors(d, V(0, 1, 0)).normalize(), s = C.spec.s;
  EYES.forEach((e, i) => { e.position.copy(h).addScaledVector(d, .42 * s).addScaledVector(r, (i ? 1 : -1) * .13 * s).add(V(0, .16 * s, 0)); e.material.opacity = k * (.75 + .15 * Math.sin(t * 9 + i)); e.scale.setScalar(.42 * s * (.6 + .4 * k)); }); }
import { makeFire, faceFires } from './fire.js';
const HF = group({ parent: scene }); const HFF = makeFire(HF, { w: .46, h: .62, seed: 3, embers: 8, ember: .04 });   /* v6.1 shader flame (was 3 cones) */
HF.userData.glow = Wd.glowSprite('#ff8a3a', 1.4, { opacity: .3 }); HF.userData.glow.position.set(0, .15, 0); HF.add(HF.userData.glow); let HFP = null;
function handFire(t, k) { HF.visible = k > .01; if (!HF.visible) return; const lean = HFP ? Math.max(-1, Math.min(1, (HF.position.x - HFP.x) * 20)) : 0; HFP = HF.position.clone();   /* the flame trails behind a moving hand */
  HFF.at(t, k, camera, lean); HF.userData.glow.material.opacity = .3 * k * (.85 + .15 * noise1(t * 9)); }
const THREAD = makeRope('#ff2a3a', .008, 20); THREAD.material.emissive = new THREE.Color('#ff2a3a'); THREAD.material.emissiveIntensity = 1; scene.add(THREAD);
const SEED = Wd.glowSprite('#ff3040', .5, { opacity: 0 }); scene.add(SEED);
const hw = (C, side = 1) => { scene.updateMatrixWorld(); return C.torso.localToWorld(V(side * .3, .45, .2)); };
const headW = (C, up = .1) => { scene.updateMatrixWorld(); return C.head.getWorldPosition(V()).add(V(0, up, 0)); };
// ---------- lights ----------
function nightCity(o = {}) { Wd.applyLight('night', { top: '#0a0a1c', mid: '#1c1838', hor: '#3a2448', glow: '#ff3a6a', glowAmt: .25, hemiS: '#a898e0', hemiG: '#4a3050', hemiI: 2.35, sunC: '#b8c4ff', sunI: 1.35, fog: '#1a1428', fogN: 14, fogF: 90, stars: .2, moon: .7, cloud: '#2a2440', ...o }); }
const neonPt = (i, p, col, I = 6, d = 12) => { const l = Wd.pts[i]; l.position.copy(p); l.color.set(col); l.intensity = I; l.distance = d * 1.6; l.decay = 1.6; };   /* gentle falloff to zero (no hard edge) */
/* character light rigs per set, motivated by the visible sources (neon magenta sign left, cyan sign right; the alley's
   warm lamp left + cool city light right; truck: cold window top light; gate: red ZERO CITY sign from above + white searchlight rim) */
const RIGS = {
  street: { dir: [-.7, .45, .5], cel: .55,  base: 1.02, key: ['#ff4a9a', .32], keySide: -1, fill: ['#2fd0ff', .26], top: ['#c8b8ff', .12], rim: ['#5fe8ff', 0.6], rimDir: [1, .35], rim2: ['#ff4a8a', 0.3], shadow: .15, rimW: .007 },
  alley: { dir: [-.6, .7, .4], cel: .6,  base: .98, key: ['#ffb060', .4], keySide: -1, fill: ['#5a6aff', .2], top: ['#ffd8a0', .1], rim: ['#ff3a5a', 0.55], rimDir: [1, .2], rim2: ['#ffb060', 0.3], shadow: .2, rimW: .007 },
  truck: { dir: [.1, .9, .35], cel: .55,  base: .98, key: ['#a8c4ff', .25], keySide: 1, fill: ['#ffcf8a', .18], top: ['#c8d8ff', .3], rim: ['#c8d8ff', 0.5], rimDir: [0, 1], shadow: .15, rimW: .007 },
  gate: { dir: [0, .9, .4], cel: .55,  base: 1.0, key: ['#ff3040', .38], keySide: -1, fill: ['#8aa0ff', .16], top: ['#ff6070', .25], rim: ['#fff0d8', 0.55], rimDir: [1, .5], shadow: .18, rimW: .007 },
  silhouette: { dir: [0, .2, -1], cel: 1, shadeCol: '#3a3448',  base: .6, key: ['#000000', 0], fill: ['#000000', 0], top: ['#ffd8a0', .1], rim: ['#ffc87a', 1.1], rimDir: [1, .4], rim2: ['#ffc87a', .9], shadow: .6, rimW: .008 },   /* a figure in front of a bright source: dark body, bright edges */
  power: { dir: [0, -.8, .5], cel: .7, shadeCol: '#8a3a4a',  base: .82, key: ['#ff2030', .3], keySide: -1, fill: ['#000000', 0], top: ['#ffffff', .05], rim: ['#ff2a3a', 0.75], rimDir: [1, .2], rim2: ['#ff2a3a', 0.45], shadow: .35, rimW: .009 } };
function streetLight(lt) { setRig(RIGS.street); nightCity(); Wd.setShadowFocus(-600, 1, -10, 14); neonPt(0, STREET.localToWorld(V(-6, 3.5, -4)), '#ff2f6a', 7); neonPt(1, STREET.localToWorld(V(6, 3.5, -12)), '#2fe0ff', 7); neonPt(2, STREET.localToWorld(V(-5, 3, -20)), '#ffd23a', 6); neonPt(3, STREET.localToWorld(V(5.5, 3, -30)), '#c070ff', 6, 14); }
function alleyLight(o = {}) { setRig(RIGS.alley); lightAt(ALLEY.localToWorld(V(-1.3, 3.0, -7)), '#ffbe70', 2.6, .55); nightCity({ hemiI: 1.9, sunI: .9, fog: '#1c1628', fogN: 10, fogF: 48, ...o }); Wd.setShadowFocus(0, 1, -606, 8); neonPt(0, ALLEY.localToWorld(V(-1.4, 3.3, -7)), '#ffc87a', 6, 9); neonPt(1, ALLEY.localToWorld(V(0, 2.5, 3)), '#ff2f6a', 5, 12); neonPt(3, ALLEY.localToWorld(V(.5, 3, -13)), '#7a8aff', 3.5, 9); }
function truckLight() { setRig(RIGS.truck); nightCity({ hemiI: 1.9, sunI: .8, fog: '#14121c', fogN: 10, fogF: 40, stars: 0, moon: 0 }); Wd.setShadowFocus(0, 1, 600, 5); neonPt(0, TRUCK.localToWorld(V(0, 2, -.5)), '#ffcf8a', 3, 6); neonPt(1, TRUCK.localToWorld(V(0, 1.7, -2.6)), '#9ab8ff', 2.5, 5); }
function gateLight() { setRig(RIGS.gate); lightAt(GATE.localToWorld(V(0, 15, -35)), '#ff3048', 9, .45); nightCity({ fogN: 20, fogF: 140, glowAmt: .45 }); Wd.setShadowFocus(600, 1, -18, 16); neonPt(0, GATE.localToWorld(V(0, 15, -34)), '#ff2340', 9, 30); neonPt(1, GATE.localToWorld(V(0, 2, -14)), '#fff0c8', 3, 10); }
const mono = (k) => { POST.sat = lerp(POST.sat, .12, k); if (k > .5) setRig(RIGS.power); };   /* the power: hard red rim, the rest falls into shadow */   // the world drains to grey when Aren uses his power (red stays: it is drawn on top)
// ===================================================================== SHOTS
globalThis.SPRITE_EMISSIVE = .62; globalThis.GLOW = { a: .26, wide: .2, diffuse: .14 }; setSmoothLight(true);   /* two-scale glow: neon/sign halos reach further */
export const SHOTS = [];
function reset(t) { SH.a = 0; SH.t = t; Object.values(CHARS).forEach(C => { C.g.visible = false; }); Wd.hideSets(); Wd.hideSea(); ZC.hideZC(); Wd.pts.forEach(l => { l.intensity = 0; });
  EYES.forEach(e => { e.material.opacity = 0; }); HF.visible = false; THREAD.visible = false; SEED.material.opacity = 0; ZC.laserAt([0, 0, 0], [0, 0, 1], 0);
  Z.car.position.set(3.2, 0, -14); Z.car.rotation.set(0, 0, 0); POST.sat = 1.05; POST.lift = 1; POST.vig = .45; MIND = 2.6; hideGuns(); }
const S = (id, t0, tr, set, fn, o = {}) => { const sh = { id, t0, tr, ...o }; sh.fn = (lt, t) => { NOW = t; LTF = lt; PUSH.r = o.push ?? .0012; set.visible = true; ZC.zcAt(t * SP, camera); if (set === STREET) ZC.streetAt(t * SP); if (set === ALLEY) ZC.alleyAt(t * SP); if (set === GATE) ZC.gateAt(t * SP, 0); if (set === ROOF) ZC.roofAt(t);
  RG.k = 0; fn(lt * SP, t * SP); scene.updateMatrixWorld(); faceFires(camera); ZC.zcLate(t * SP, camera); if (o.rain !== false && set !== TRUCK) rain3d(set, t * SP, o.rain ?? .5); Wd.ambientAt(t, null); }; SHOTS.push(sh); };

// ===================================================================== EP 3 SHOTS (rules: geography, moves for nearby beats, varied transitions,
// natural acting, literal actions, framing incl. props, level camera on prop beats, lit faces for key characters)
const VI = () => CHARS.strong, CL = () => CHARS.cloak;    // Victor = the strong man of ep 2, now in his king's coat
const live = (lt, sd, P, k = .8) => { const h = hold(lt, sd, k); return idle(sd, { ...P, side: (P.side || 0) + h.side, twist: (P.twist || 0) + h.twist, head: (P.head || [0, 0, 0]).map((v, i) => v + h.head[i]) }, NOW, Math.min(1, k + .2)); };
function hideGuns() { [PILLAR, HOLE, CRACK, HOLE2, CRACK2, DOORL, POUCH].forEach(m => { m.visible = false; }); }
const PILLAR = mesh(rbox(1.2, 9, 1.2), toon('#4a3446'), { p: [0, 4.5, -1.9], parent: WAREHOUSE });
const HOLE = Z.whHole.clone(), CRACK = Z.whCrack.clone(); [HOLE, CRACK].forEach((m, i) => { m.position.set(.45, 1.78, -2.52 - i * .005); m.rotation.set(0, Math.PI, 0); WAREHOUSE.add(m); }); HOLE.scale.setScalar(.6); CRACK.scale.setScalar(.7);
const HOLE2 = Z.whHole.clone(), CRACK2 = Z.whCrack.clone(); [HOLE2, CRACK2].forEach((m, i) => { m.position.set(7.77 - i * .005, 1.6, 4); m.rotation.set(0, -Math.PI / 2, 0); WAREHOUSE.add(m); });
/* wall-break debris (fxphys.shatter, fixed 1/240 s integration, deterministic): chunks burst out of the wall at the exact punch frame and stay as rubble. W01 hits the right wall at 1.75 s, W11 hits the pillar at 28.7 + 1.1 s */
const _wb = (at, tBreak, dir, seed, power) => { const w = new THREE.Group(); WAREHOUSE.add(w); return shatter(WAREHOUSE, { kind: 'rock', whole: w, at, size: .5, tBreak, dir, power, n: 30, seed }); };
const WB1 = _wb([7.55, 1.6, 4], 1.75, [-1, .25, 0], 31, 3.4), WB2 = _wb([.45, 1.78, -2.55], 29.8, [0, .2, -1], 32, 3.2);
const DOORL = mesh(new THREE.PlaneGeometry(2.8, 3.8), basic('#ffd8b0', { transparent: true, opacity: .9 }), { p: [0, 1.95, 11.45], r: [0, 180, 0], parent: WAREHOUSE, cast: false }); DOORL.material.depthWrite = false; DOORL.renderOrder = 2;
const POUCH = mesh(new THREE.SphereGeometry(.09, 14, 10), toon('#8a6a3a'), { parent: scene });
const TABLE = Z.whPaper.parent; TABLE.position.set(1.7, 0, -3.4); TABLE.rotation.y = Math.PI / 2;
Z.whPaper.material.map = canvasTexP(); Z.whPaper.material.needsUpdate = true; Z.whPaper.rotation.z -= Math.PI / 2;
function canvasTexP() { const c = document.createElement('canvas'); c.width = 256; c.height = 352; const x = c.getContext('2d'); x.fillStyle = '#f4eee2'; x.fillRect(0, 0, 256, 352); x.fillStyle = '#2a2230'; x.font = '700 30px Prompt'; x.fillText('คนสนิท', 24, 46);
  x.font = '600 24px Prompt'; [['ดำ', '12,000'], ['เสือ', '8,500'], ['ไบค์', '21,000'], ['หมาป่า', '6,000']].forEach(([n, v], i) => { x.fillStyle = '#2a2230'; x.fillText(n, 24, 104 + i * 58); x.fillStyle = '#c0202a'; x.fillText(v, 150, 104 + i * 58); });
  x.strokeStyle = '#c0202a'; x.lineWidth = 3; x.beginPath(); x.ellipse(190, 200, 64, 26, 0, 0, 7); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
for (const l of Z.whLamps) l.visible = true; Z.whCrowd.forEach(m => { m.scale.set(1.25, 1.25, 1); m.position.y *= 1.25; });
function whLight(o = {}) { PILLAR.visible = false; Z.whPaper.visible = false; setRig({ ...RIGS.alley, key: ['#ffc88a', .42], fill: ['#7080c0', .18], rim: ['#ff9a50', .55], base: 1.0 }); nightCity({ hemiI: 1.6, sunI: .7, fog: '#1c1612', fogN: 12, fogF: 45, stars: 0, moon: 0, ...o });
  Wd.setShadowFocus(-600, 1, 600, 12); neonPt(0, WAREHOUSE.localToWorld(V(0, 6, -3)), '#ffcc88', 7, 14); neonPt(1, WAREHOUSE.localToWorld(V(0, 2, -8.6)), '#ff9a40', 5, 9); neonPt(2, WAREHOUSE.localToWorld(V(0, 6, 5)), '#ffcc88', 5, 12); }
const faceLight = (C, col = '#ffd0a8', side = 1) => { const h = WAREHOUSE.worldToLocal(headW(C, .45)); neonPt(3, WAREHOUSE.localToWorld(V(h.x + side * .9, h.y + .4, h.z + 1.1)), col, 4, 4); };
const wEnd = (t, look = 1) => { ZC.warehouseAt(t, camera); Z.whCrowd.forEach((m, i) => { const k = clamp(look * 1.6 - (i % 9) * .07); m.scale.x = .3 + .7 * k; }); };
const AW = (t) => Math.max(-3.0, 9.5 - Math.max(0, t - 15.0) * 1.45);   // Aren walks in from the door along x = 0 and stops in front of the pillar
/* Aren walks AROUND the pillar (x 0, z -1.9, 1.2 m wide): he sidesteps left while passing it - the old straight path went THROUGH it (user screen recording 16:18) */
const AX = (z) => -1.05 * eIO(clamp((1.4 - z) / 1.3));   /* sidestep left of the pillar's edge (x -.6) with room for his body, and stay there: W08 cuts to Victor right after */
const LT = [[T1, [-2.0, .4, -8.3], 20], [T2, [2.0, .4, -8.3], -20], [T3, [-3.2, 0, -7.2], 30], [GU, [3.2, 0, -7.2], -30]];   // Victor's inner circle
function inner(lt, t, ex = 'smug', P = {}) { LT.forEach(([f, p, ry], i) => put(f(), WAREHOUSE, live(lt, 11 + i, { p, ry, ex: typeof ex === 'function' ? ex(i) : ex, ...P }, .6))); }
// ===================================================================== EP 4 "นักล่าที่มองไม่เห็น" (The Invisible Hunter)
// Rules applied from the start (ricksclips/stick-toon measurements + the user's ep3 notes): every shot keeps a slow push-in (PUSH, global in look()),
// camera moves are eased glides, blinks every 0.5-2.3 s (blinkP) instead of idle sway, reactions land 0-3 f before the word, whisper line + text = Aren's POWER only,
// props never block a lens (MIND), characters are placed off every prop footprint, no frozen camera hold >= 12 f.
const NO = () => CHARS.noah, P1 = () => CHARS.p1, P2 = () => CHARS.p2;
const ARX = (z) => ({ p: [0, .18, z], ry: 180 });
/* ---------- FX: rain that parts around an invisible human shape ---------- */
const GAPN = 900, gapG = new THREE.Group(), gapGeo = new THREE.BufferGeometry(), dotGeo = new THREE.BufferGeometry(), gapPos = new Float32Array(GAPN * 6), dotPos = new Float32Array(GAPN * 3);
gapGeo.setAttribute('position', new THREE.BufferAttribute(gapPos, 3)); dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3));
const gapLines = new THREE.LineSegments(gapGeo, new THREE.LineBasicMaterial({ color: '#c4d8ff', transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending }));
const gapDots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: '#f0f6ff', size: .055, transparent: true, opacity: .95, depthWrite: false, blending: THREE.AdditiveBlending }));
[gapLines, gapDots].forEach(m => { m.frustumCulled = false; m.userData.noInk = true; gapG.add(m); });
const gapTex = canvasTex(256, 512, (x, w, h) => { x.clearRect(0, 0, w, h); x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = 'rgba(210,228,255,.9)'; x.lineWidth = 5; x.shadowColor = '#9fc4ff'; x.shadowBlur = 14;
  x.beginPath(); x.arc(128, 70, 34, 0, 7); x.stroke(); x.beginPath(); x.moveTo(60, 190); x.quadraticCurveTo(70, 118, 128, 112); x.quadraticCurveTo(186, 118, 196, 190); x.lineTo(184, 330); x.lineTo(168, 480); x.moveTo(72, 330); x.lineTo(88, 480); x.moveTo(60, 190); x.lineTo(72, 330); x.moveTo(196, 190); x.lineTo(184, 330); x.stroke(); });
const gapOutline = mesh(new THREE.PlaneGeometry(.95, 1.9), basic('#ffffff', { transparent: true, opacity: 0, map: gapTex, depthWrite: false }), { parent: gapG, cast: false }); gapOutline.renderOrder = 6; gapOutline.userData.noInk = true;
gapG.visible = false;
function gapAt(set, x, z, k, t, h = 1.75) {
  if (gapG.parent !== set) set.add(gapG);
  gapG.visible = k > .01; if (!gapG.visible) return; gapG.position.set(x, 0, z);
  const R = .3 * k, RH = .17 * k; let n = 0, m = 0;
  for (let i = 0; i < GAPN; i++) {
    const a = hs(i * 1.7 + 3), b = hs(i * 3.1 + 7), c = hs(i * 5.3 + 11), px = (a - .5) * 2.2, pz = (b - .5) * 2.2, sp = 11 + c * 4, top = 6.2;
    const y0 = (((c * 9 - t * sp) % top) + top) % top, y1 = y0 + .3, r = Math.hypot(px, pz), surf = r < RH ? (h + .03) * k : r < R ? 1.45 * k : 0;
    if (surf > 0) { if (y0 < surf + .02) { if (y1 > surf - .08 && y0 < surf + .6 && m < GAPN) { dotPos.set([px, surf, pz], m * 3); m++; } continue; } }
    gapPos.set([px, y0, pz, px - .03, y1, pz], n * 6); n++;
  }
  gapGeo.setDrawRange(0, 0); gapGeo.attributes.position.needsUpdate = true; dotGeo.setDrawRange(0, m); dotGeo.attributes.position.needsUpdate = true;
  RG.k = k; RG.x = x; RG.z = z; RG.h = h; gapOutline.position.set(0, h * .5, 0); gapOutline.quaternion.copy(camera.quaternion); gapOutline.material.opacity = .26 * k;
}
/* ---------- v3.1 world-space rain: drops live in the 3D world (perspective, depth, camera moves, occluded by characters),
   fall with one fixed wind slant, splash on the ground, and leave the gap around the rain-shaped figure empty ---------- */
const RG = { k: 0, x: 0, z: 0, h: 1.75 };
const RN = 9000, SPN = 260, rainPos = new Float32Array(RN * 12), rainGeo = new THREE.BufferGeometry();
{ const idx = new Uint32Array(RN * 6); for (let i = 0; i < RN; i++) idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6);
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3)); rainGeo.setIndex(new THREE.BufferAttribute(idx, 1)); }
const rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { tDep: { value: sceneDepth }, res: { value: new THREE.Vector2(1080, 1920) }, col: { value: new THREE.Color('#d4e2ff') }, op: { value: .36 } },
  vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform sampler2D tDep; uniform vec2 res; uniform vec3 col; uniform float op; void main(){ float d = texture2D(tDep, gl_FragCoord.xy / res).r; if (gl_FragCoord.z > d - 2e-6) discard; gl_FragColor = vec4(col, op); }' });
const rainMesh = new THREE.Mesh(rainGeo, rainMat);
rainMesh.userData.outlineParameters = { visible: false, keepAlive: true }; rainMesh.frustumCulled = false; rainMesh.userData.noInk = true; rainMesh.renderOrder = 7; rainMesh.visible = false; postScene.add(rainMesh);
const splPos = new Float32Array(SPN * 16 * 3), splCol = new Float32Array(SPN * 16 * 3), splGeo = new THREE.BufferGeometry();
splGeo.setAttribute('position', new THREE.BufferAttribute(splPos, 3)); splGeo.setAttribute('color', new THREE.BufferAttribute(splCol, 3));
const splMesh = new THREE.LineSegments(splGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
splMesh.userData.outlineParameters = { visible: false, keepAlive: true }; splMesh.frustumCulled = false; splMesh.userData.noInk = true; splMesh.renderOrder = 7; splMesh.visible = false; postScene.add(splMesh);
const _rf = new THREE.Vector3(), _rc = new THREE.Vector3(), _rs = new THREE.Vector3();
function rain3d(set, t, k) {
  rainMesh.visible = splMesh.visible = k > .01; if (!rainMesh.visible) return;
  const cam = camera.position, g = set.position.y + .12, R = 9, H = 12, WX = .13, VEL = 9.5;
  camera.getWorldDirection(_rf); _rf.y = 0; if (_rf.lengthSq() < 1e-4) _rf.set(0, 0, -1); _rf.normalize();
  const cx = cam.x + _rf.x * 5.5, cz = cam.z + _rf.z * 5.5, cy = Math.max(g + 3, cam.y), n = Math.min(RN, Math.floor(RN * .42 * Math.min(1, k * 1.8)));
  const gx = set.position.x + RG.x, gz = set.position.z + RG.z, gR = .3 * RG.k, gH = RG.h;
  let m = 0;
  for (let i = 0; i < n; i++) {
    const a = hs(i * 1.37 + 3), b = hs(i * 2.71 + 7), c = hs(i * 4.13 + 11), d = hs(i * 5.9 + 13), v = VEL * (.85 + .3 * d), s = t * v;
    const md = (v, p) => ((v % p) + p) % p;
    const px = cx + md(a * 2 * R + WX * s - cx + R, 2 * R) - R, pz = cz + md(b * 2 * R - cz + R, 2 * R) - R, y = cy + md(c * H - s - cy + H / 2, H) - H / 2;
    if (y < g) continue;
    if (RG.k > .01) { const r = Math.hypot(px - gx, pz - gz); if (r < gR + .04 && y < (r < .17 * RG.k ? gH + .03 : 1.45) * RG.k + g) continue; }
    const dx = px - cam.x, dy = y - cam.y, dz = pz - cam.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz); if (dist < .35) continue;
    const len = .42 * (v / VEL), w = .0006 * dist + .0021;
    // streak axis = fall direction (down, leaning with the wind); side = axis x view ray
    const ax = -WX, ay = -1, az = 0, ex = ay * dz - az * dy, ey = az * dx - ax * dz, ez = ax * dy - ay * dx, el = Math.hypot(ex, ey, ez) || 1, sx = ex / el * w, sy = ey / el * w, sz = ez / el * w;
    const tx = px, ty = y, tz = pz, ux = px + WX * len, uy = y - len, uz = pz;
    rainPos.set([tx - sx, ty - sy, tz - sz, tx + sx, ty + sy, tz + sz, ux - sx * .6, uy - sy * .6, uz - sz * .6, ux + sx * .6, uy + sy * .6, uz + sz * .6], m * 12); m++;
  }
  rainGeo.setDrawRange(0, m * 6); rainGeo.attributes.position.needsUpdate = true;
  // splashes: ring + crown on the ground in front of the camera, each on its own period
  let q = 0;
  for (let i = 0; i < SPN; i++) {
    const per = .42 + .3 * hs(i * 3.3 + 1), u = (t / per + hs(i * 7.7 + 2)) % 1, idx = Math.floor(t / per + hs(i * 7.7 + 2)),
      sx0 = cx + (hs(i * 1.9 + idx * 3.7 + 5) * 2 - 1) * 8, sz0 = cz + (hs(i * 2.3 + idx * 5.1 + 9) * 2 - 1) * 8;
    if (RG.k > .01 && Math.hypot(sx0 - gx, sz0 - gz) < gR + .05) continue;
    const rr = .015 + .11 * u, f = (1 - u) * (1 - u) * .55 * Math.min(1, k * 1.5);
    for (let j = 0; j < 8; j++) { const a0 = j / 8 * Math.PI * 2, a1 = (j + 1) / 8 * Math.PI * 2;
      splPos.set([sx0 + Math.cos(a0) * rr, g + .004, sz0 + Math.sin(a0) * rr * .85, sx0 + Math.cos(a1) * rr, g + .004, sz0 + Math.sin(a1) * rr * .85], q * 6);
      splCol.set([f * .85, f * .9, f, f * .85, f * .9, f], q * 6); q++; if (q >= SPN * 8) break; }
    if (q >= SPN * 8) break;
  }
  splGeo.setDrawRange(0, q * 2); splGeo.attributes.position.needsUpdate = true; splGeo.attributes.color.needsUpdate = true;
}

const gapPoint = (set, x, z, up = 1.62) => { set.updateMatrixWorld(); return set.localToWorld(V(x, up, z)); };
/* a sprite character that fades in / out (Noah appears and vanishes in the rain) */
function setAlpha(C, a) { const L = []; C.g.traverse(o => { if (o.material) L.push(o); }); [C.sb, C.sh].forEach(o => { if (o && o.material) L.push(o); });
  for (const o of L) for (const m of [].concat(o.material)) { if (!m.colorWrite) continue; m.transparent = a < .999; m.opacity = a; m.depthWrite = a > .98; m.needsUpdate = true; } }
/* ---------- props ---------- */
const KNIFE = group({ parent: scene });
{ const bl = new THREE.Shape(); bl.moveTo(-.022, 0); bl.lineTo(-.027, .125); bl.lineTo(0, .225); bl.lineTo(.027, .125); bl.lineTo(.022, 0); bl.closePath();
  const bg = new THREE.ExtrudeGeometry(bl, { depth: .007, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 1 }); bg.translate(0, 0, -.0035); bg.rotateX(Math.PI / 2);
  mesh(bg, basic('#eef4ff'), { parent: KNIFE, cast: false });
  mesh(new THREE.BoxGeometry(.008, .012, .16), basic('#9fb4d8'), { p: [0, .0045, .085], parent: KNIFE, cast: false });
  mesh(new THREE.BoxGeometry(.075, .014, .014), toon('#c9a24a'), { p: [0, 0, -.004], parent: KNIFE, cast: false });
  mesh(new THREE.CylinderGeometry(.013, .015, .105, 8), toon('#241c26'), { p: [0, 0, -.06], r: [90, 0, 0], parent: KNIFE, cast: false });
  for (let k = 0; k < 4; k++) mesh(new THREE.TorusGeometry(.0145, .0035, 5, 10), toon('#b3262e'), { p: [0, 0, -.03 - k * .02], parent: KNIFE, cast: false });
  mesh(new THREE.TorusGeometry(.022, .005, 6, 14), toon('#c9a24a'), { p: [0, 0, -.125], parent: KNIFE, cast: false }); }
KNIFE.scale.setScalar(2.0); KNIFE.visible = false;
const KGLINT = Wd.glowSprite('#cfe0ff', .62, { opacity: 0 }); scene.add(KGLINT);
const KTRAIL = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: '#dfeaff', transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending })); KTRAIL.frustumCulled = false; KTRAIL.visible = false; scene.add(KTRAIL);
const BAG = group({ parent: scene }); mesh(rbox(.46, .22, .3), toon('#5a3e28'), { p: [0, .11, 0], parent: BAG }); const BAGLID = group({ p: [0, .22, -.15], parent: BAG }); mesh(rbox(.46, .05, .32), toon('#6e4a30'), { p: [0, .02, .16], parent: BAGLID }); mesh(rbox(.07, .06, .02), toon('#c9a24a'), { p: [0, 0, .33], parent: BAGLID, cast: false }); mesh(new THREE.TorusGeometry(.14, .012, 6, 16, Math.PI), toon('#3a281a'), { p: [0, .22, 0], parent: BAG, cast: false }); [-.19, .19].forEach(x => [-.1, .1].forEach(z => mesh(new THREE.SphereGeometry(.014, 6, 5), toon('#c9a24a'), { p: [x, .19, z], parent: BAG, cast: false }))); BAG.visible = false;
const docTex = (fn, w = 1024, h = 1448) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const CONTRACT_LINE = 'เมื่องานสำเร็จ ให้กำจัดมือสังหารทิ้ง';
const CONTRACT = mesh(new THREE.PlaneGeometry(.42, .594), basic('#ffffff', { map: docTex((x, w, h) => { x.fillStyle = '#f2ecdc'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a2230'; x.textAlign = 'center'; x.font = '700 64px Prompt'; x.fillText('สัญญาจ้างงาน', w / 2, 130);
  x.textAlign = 'left'; x.font = '500 40px Prompt'; ['ผู้ว่าจ้าง : วิกเตอร์', 'เป้าหมาย : นักโทษหมายเลข 047', 'ผู้รับงาน : โนอาห์', 'ค่าตอบแทน : 5,000,000', 'ระยะเวลา : ภายในคืนนี้'].forEach((s, i) => x.fillText(s, 90, 270 + i * 92));
  x.strokeStyle = '#2a2230'; x.lineWidth = 3; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(90, 760 + i * 56); x.lineTo(w - 90, 760 + i * 56); x.stroke(); }
  x.font = '700 38px Prompt'; x.fillText('ลงชื่อ  ________', 90, 1180); }) }), { parent: scene, cast: false }); CONTRACT.visible = false;
const FINEC = document.createElement('canvas'); FINEC.width = 1600; FINEC.height = 64; const fcx = FINEC.getContext('2d'); fcx.font = '500 44px Prompt'; fcx.fillStyle = '#6a6070'; fcx.textBaseline = 'middle'; fcx.fillText(CONTRACT_LINE, 4, 34);
const FTW = (fcx.measureText(CONTRACT_LINE).width + 8) * (.0105 / 64), FINEX = -.1731 + FTW / 2;
const FINET = new THREE.CanvasTexture(FINEC); FINET.colorSpace = THREE.SRGBColorSpace; FINET.anisotropy = 4;
const FINE = mesh(new THREE.PlaneGeometry(FTW, .0105).translate(FTW / 2, 0, 0), new THREE.MeshBasicMaterial({ map: FINET, transparent: true }), { p: [-.1731, -.2606, .0008], parent: CONTRACT, cast: false });
const ULINE = mesh(new THREE.PlaneGeometry(FTW, .0034).translate(FTW / 2, 0, 0), basic('#ff2a3a', { transparent: true, opacity: .9 }), { p: [-.1731, -.2695, .001], parent: CONTRACT, cast: false }); ULINE.visible = false; ULINE.scale.x = .001;
const SEALP = mesh(new THREE.PlaneGeometry(.3, .4), basic('#ffffff', { map: docTex((x, w, h) => { x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(60,40,30,.25)'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(60, 120 + i * 40); x.lineTo(w - 60, 120 + i * 40); x.stroke(); }
  x.save(); x.translate(w / 2, h * .56); x.rotate(-.16); x.strokeStyle = '#8a1c34'; x.fillStyle = '#8a1c34'; x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 230, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 196, 0, 7); x.lineWidth = 5; x.stroke();
  x.beginPath(); x.moveTo(-120, -20); x.quadraticCurveTo(0, -120, 120, -20); x.quadraticCurveTo(0, 70, -120, -20); x.lineWidth = 12; x.stroke(); x.beginPath(); x.arc(0, -22, 40, 0, 7); x.fill(); x.fillStyle = '#efe6d2'; x.beginPath(); x.arc(0, -22, 14, 0, 7); x.fill();
  x.fillStyle = '#8a1c34'; x.beginPath(); x.moveTo(-34, 70); x.lineTo(34, 70); x.lineTo(18, 180); x.lineTo(-18, 180); x.closePath(); x.fill(); x.restore(); }, 768, 1024) }), { parent: scene, cast: false }); SEALP.visible = false;
const POSTER = group({ parent: STREET, p: [-1.55, .18, -9.1] }); mesh(rbox(.1, 2.3, .1), toon('#2a2430'), { p: [-.6, 1.15, 0], parent: POSTER }); mesh(rbox(.1, 2.3, .1), toon('#2a2430'), { p: [.6, 1.15, 0], parent: POSTER });
const POSTERP = mesh(new THREE.PlaneGeometry(1.12, 1.52).translate(0, -.76, 0), basic('#ffffff', { map: docTex((x, w, h) => { x.fillStyle = '#e9dcc0'; x.fillRect(0, 0, w, h); x.fillStyle = '#7a1424'; x.fillRect(0, 0, w, 150); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '800 100px Prompt'; x.fillText('ค่าหัว', w / 2, 112);
  x.fillStyle = '#14101c'; x.beginPath(); x.arc(w / 2, 480, 190, 0, 7); x.fill(); x.fillStyle = '#16131d'; for (let i = 0; i < 11; i++) { const a = -3.1 + i * .62; x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * 150, 480 + Math.sin(a) * 150); x.lineTo(w / 2 + Math.cos(a + .12) * 250, 480 + Math.sin(a + .12) * 250); x.lineTo(w / 2 + Math.cos(a + .28) * 150, 480 + Math.sin(a + .28) * 150); x.fill(); }
  x.fillStyle = '#f4efe4'; x.beginPath(); x.ellipse(w / 2, 520, 128, 118, 0, 0, 7); x.fill(); x.fillStyle = '#16131d'; x.fillRect(w / 2 - 70, 515, 34, 10); x.fillRect(w / 2 + 36, 515, 34, 10);
  x.fillStyle = '#2a2230'; x.font = '800 84px Prompt'; x.fillText('หมายเลข 047', w / 2, 800); x.fillStyle = '#7a1424'; x.font = '800 120px Prompt'; x.fillText('5,000,000', w / 2, 930); x.font = '600 50px Prompt'; x.fillStyle = '#2a2230'; x.fillText('ใครจับตัวได้ — วิกเตอร์จ่ายเอง', w / 2, 1010); }, 768, 1040) }), { p: [0, 2.38, .06], parent: POSTER, cast: false }); POSTER.visible = false;
const TOWER = group({ parent: STREET, p: [14, 0, -70] }); const towerTex = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#17122a'; x.fillRect(0, 0, 256, 1024); for (let j = 0; j < 38; j++) for (let i = 0; i < 6; i++) { const lit = hs(i * 7.3 + j * 3.1 + 1) > .72; x.fillStyle = lit ? (hs(i + j * 9.7) > .5 ? '#ffb060' : '#6ac4ff') : '#211a38'; x.fillRect(14 + i * 40, 20 + j * 26, 22, 14); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
mesh(new THREE.BoxGeometry(7, 64, 7), new THREE.MeshBasicMaterial({ map: towerTex() }), { p: [0, 32, 0], parent: TOWER, cast: false }); mesh(new THREE.BoxGeometry(9, 3, 9), toon('#241a3c'), { p: [0, 61, 0], parent: TOWER, cast: false });
const EYEM = mesh(new THREE.PlaneGeometry(9, 5.4), basic('#ffffff', { transparent: true, fog: false, map: docTex((x, w, h) => { x.clearRect(0, 0, w, h); x.shadowColor = '#ff2a3a'; x.shadowBlur = 40; x.fillStyle = '#ff2a3a'; x.beginPath(); x.moveTo(30, h / 2); x.quadraticCurveTo(w / 2, -60, w - 30, h / 2); x.quadraticCurveTo(w / 2, h + 60, 30, h / 2); x.fill(); x.shadowBlur = 0; x.fillStyle = '#ffd8c0'; x.beginPath(); x.arc(w / 2, h / 2, h * .26, 0, 7); x.fill(); x.fillStyle = '#18060a'; x.beginPath(); x.ellipse(w / 2, h / 2, h * .09, h * .24, 0, 0, 7); x.fill(); }, 512, 308) }), { p: [0, 58, 3.6], parent: TOWER, cast: false }); EYEM.renderOrder = 4;
const EYEG = Wd.glowSprite('#ff2a3a', 16, { opacity: .55 }); EYEG.position.set(14, 58, -66); STREET.add(EYEG); TOWER.visible = false; EYEG.visible = false;
const RIPN = 8, RIPS = Array.from({ length: RIPN }, () => { const m = mesh(new THREE.RingGeometry(.9, 1, 28), basic('#cfe0ff', { transparent: true, opacity: 0, depthWrite: false }), { parent: STREET, r: [-90, 0, 0], cast: false }); m.visible = false; m.userData.noInk = true; return m; });
const HAT = group({ parent: scene }); mesh(new THREE.CylinderGeometry(.12, .14, .13, 18), toon('#3a3a44'), { p: [0, .09, 0], parent: HAT, cast: false }); mesh(new THREE.CylinderGeometry(.24, .24, .025, 22), toon('#2c2c36'), { p: [0, .01, 0], parent: HAT, cast: false }); mesh(new THREE.CylinderGeometry(.141, .141, .03, 18), basic('#b8323c'), { p: [0, .06, 0], parent: HAT, cast: false }); HAT.visible = false;
const POLE = mesh(rbox(.28, 2.8, .28), toon('#3a2c24'), { p: [.1, 1.58, -5.9], parent: STREET, cast: false }); POLE.visible = false;   // the post the knife sticks into
function p4reset() { scene.updateMatrixWorld(true); POLE.visible = false; gapG.visible = false; KNIFE.visible = false; KTRAIL.visible = false; BAG.visible = false; CONTRACT.visible = false; SEALP.visible = false; POSTER.visible = false; TOWER.visible = false; EYEG.visible = false; RIPS.forEach(m => { m.visible = false; });
  rainMesh.visible = splMesh.visible = false; HAT.visible = false; KGLINT.material.opacity = 0; ULINE.visible = false; CONTRACT.scale.setScalar(1); POSTERP.scale.y = 1;
  for (const C of Object.values(CHARS)) setAlpha(C, 1); }
function ripples(set, t, stepRate, zAt, xAt = () => 0) {   // an expanding ring at every heel strike of a walker (soft puddle ripples)
  let i = 0; const k1 = Math.floor(t * 2 * stepRate - .5);
  for (let k = k1; k > k1 - 4; k--) { const ts = (k + .5) / (2 * stepRate), age = t - ts; if (age < 0 || age > .9 || i >= RIPN) continue; const m = RIPS[i++]; if (m.parent !== set) set.add(m); m.visible = true; const s = .12 + age * .75; m.scale.set(s, s, 1); m.position.set(xAt(ts) + (k % 2 ? -.13 : .13), .215, zAt(ts)); m.material.opacity = .55 * (1 - age / .9) ** 1.5; }
}
const kn = (A, B, u) => A.map((v, i) => v + (B[i] - v) * u);
// ===================================================================== EP6 "ดาบที่ตัดได้ทุกสิ่ง": Aren faces Zero, the swordsman who cuts anything (rain street, concrete, a building behind him)
const mv = (name, lt, t0, o) => { const m = moveAt(name, lt, t0, o); delete m.phase; delete m.still; return m; };
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = keys.map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const kk = (o.kick || []).map(k => typeof k[0] === 'number' ? [k[0] + b0, k[1]] : k);
  const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: kk, mode: o.mode }, lt, t, { caps: TM.caps });
  look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll); return c; };
const wt = (w, fb, n = 1) => { try { return wordTime([w, n], TM); } catch (e) { return fb; } };
const say = (t, a, b) => t >= a && t < b ? talkAt(t) : 0;
const ZR = () => CHARS.zero;
const ZZ = -3.2, AZ0 = 8.4, AZ1 = 2.6;                    // Zero stands at z -14.2 facing the camera side; Aren walks from -8 to -11.3 (facing -z)
const AWALK6 = (t) => walkAlong(t, (u) => [0, lerp(AZ0, AZ1, clamp((u - 18.98) / 4.2))], { stride: .21, LK, s: AR().spec.s, t0: 18.98, id: 'aren' });
const AP = (t) => t < 23.1 ? { p: [0, 0, lerp(AZ0, AZ1, clamp((t - 18.98) / 4.2))], ry: 180, ...AWALK6(t) } : { p: [0, 0, AZ1], ry: 180 };
const ZP = (lt, extra = {}) => live(lt, 31, { p: [0, 0, ZZ], ry: 0, ex: 'stoic', ...extra }, .7);
// ---- props: the katana, things it cuts, the crack in the concrete, the building that splits
const SWORD = group({ parent: scene }); SWORD.visible = false;
const BLADE = mesh(rbox(.016, 1.05, .034), basic('#eef4ff'), { p: [0, .62, 0], parent: SWORD, cast: false });
mesh(rbox(.05, .02, .09), toon('#c9a24a'), { p: [0, .09, 0], parent: SWORD, cast: false }); mesh(new THREE.CylinderGeometry(.018, .02, .26, 8), toon('#1a1420'), { p: [0, -.05, 0], parent: SWORD, cast: false });
const SGL = Wd.glowSprite('#cfe0ff', .8, { opacity: 0 }); SWORD.add(SGL);
const CUTL = mesh(new THREE.PlaneGeometry(1, 1), basic('#ffffff', { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), { parent: scene, cast: false }); CUTL.userData.noInk = true; CUTL.visible = false;
const half = (w, h, d, col) => { const g = group({ parent: scene }); g.userData.a = mesh(rbox(w, h, d), toon(col), { p: [-w / 2, h / 2, 0], parent: g }); g.userData.b = mesh(rbox(w, h, d), toon(col), { p: [w / 2, h / 2, 0], parent: g }); g.visible = false; return g; };
const PIPE = half(.07, 1.6, .07, '#6a6f7a'), PLATE = half(.3, .55, .08, '#8a7a4a'), BAR = half(.05, 1.2, .05, '#9aa0ab');
const BLD = half(3.2, 16, 5, '#3a2f4a');
const FLOORCRACK = mesh(new THREE.PlaneGeometry(.34, 1), basic('#ff9a3c', { transparent: true, opacity: .0, depthWrite: false, blending: THREE.AdditiveBlending }), { parent: scene, r: [-90, 0, 0], cast: false }); FLOORCRACK.userData.noInk = true; FLOORCRACK.visible = false;
const FLOORCRACKD = mesh(new THREE.PlaneGeometry(.14, 1), basic('#07050b'), { parent: scene, r: [-90, 0, 0], cast: false }); FLOORCRACKD.visible = false;
function p6reset() { p4reset(); SWORD.visible = false; SGL.material.opacity = 0; CUTL.visible = false; [PIPE, PLATE, BAR, BLD].forEach(h => h.visible = false); FLOORCRACK.visible = FLOORCRACKD.visible = false; BLADE.scale.y = 1; }
// split a half-object: place at a street-local spot, parted by k (0 = whole .. 1 = fully apart)
function split(h, set, p, k, slide = .28, drop = 0) { h.visible = true; h.position.copy(set.localToWorld(V(...p))); h.userData.a.position.x = -h.userData.a.geometry.parameters.width / 2 - slide * k; h.userData.b.position.x = h.userData.b.geometry.parameters.width / 2 + slide * k; h.userData.b.position.y = h.userData.b.geometry.parameters.height / 2 - drop * k; h.userData.a.rotation.z = .08 * k; h.userData.b.rotation.z = -.08 * k; }
function cutFlash(set, p, age, len = .9) { if (age < 0 || age > .35) { return; } CUTL.visible = true; CUTL.position.copy(set.localToWorld(V(...p))); CUTL.quaternion.copy(camera.quaternion); CUTL.scale.set(len, .02 + .05 * (1 - age / .35), 1); CUTL.material.opacity = 1 - age / .35; }
// the sword at Zero's right hand: a = pitch from vertical (deg; 0 up, 90 forward, 180 down), len = how much blade shows (0 = sheathed)

// ---- EP6 v2: four Blender-baked sets (sets/ep6_*.glb, built by blender/make_ep6_sets.py), each with its own look
const SETS = {}; for (const [k, u, p] of [['plaza', 'sets/ep6_plaza.glb', [2000, 0, 0]], ['shrine', 'sets/ep6_shrine.glb', [2000, 0, 500]], ['scrap', 'sets/ep6_scrapyard.glb', [2000, 0, 1000]], ['sky', 'sets/ep6_skyline.glb', [2000, 0, 1500]]]) SETS[k] = await loadSet(scene, u, { pos: p, ink: true });
const PLZ = SETS.plaza.root, SHR = SETS.shrine.root, SCR = SETS.scrap.root, SKY = SETS.sky.root;
const nodeOf = (root, name) => { let f = null; root.traverse(o => { if (!f && o.name === name) f = o; }); return f; };
const BA = nodeOf(PLZ, 'bld_a'), BB = nodeOf(PLZ, 'bld_b');
const bldSplit = (k) => { if (BA) { BA.position.set(-1.8 * k, -.1 * k, 0); } if (BB) { BB.position.set(1.8 * k, -.7 * k, 0); } };   // the skeleton parts down the middle
const MICE = Array.from({ length: 16 }, (_, i) => { const s = Wd.glowSprite(i % 5 === 0 ? '#ff5a6a' : '#eaf2ff', .55, { opacity: 0 }); scene.add(s); return s; });
function p6resetAll() { p6reset(); SMEARS.forEach(s => { s.visible = false; }); Object.values(SETS).forEach(s => { s.root.visible = false; }); bldSplit(0); MICE.forEach(m => { m.material.opacity = 0; }); }
const RIGP = {
  plaza: { dir: [-.5, .6, .5], cel: .55, base: 1.02, key: ['#9fc0ff', .34], keySide: -1, fill: ['#ff9a4a', .22], top: ['#d8e8ff', .14], rim: ['#5fe8ff', .6], rimDir: [1, .3], rim2: ['#ff9a4a', .35], shadow: .15, rimW: .007 },
  shrine: { dir: [-.4, .5, .6], cel: .58, base: 1.0, key: ['#ffb060', .46], keySide: -1, fill: ['#5a6aff', .22], top: ['#ffd8a0', .12], rim: ['#ff3a5a', .6], rimDir: [1, .3], rim2: ['#9fb0ff', .35], shadow: .18, rimW: .007 },
  scrap: { dir: [-.5, .7, .4], cel: .55, base: 1.02, key: ['#cfeaff', .4], keySide: -1, fill: ['#2a8a94', .24], top: ['#e8f6ff', .14], rim: ['#ff8a3a', .6], rimDir: [1, .25], rim2: ['#5fe8ff', .3], shadow: .15, rimW: .007 } };
function setLight(key) {
  const R = SETS[key].root, W = (x, y, z) => R.localToWorld(V(x, y, z)); setRig(RIGP[key] || RIGP.plaza);
  if (key === 'plaza') { nightCity({ hemiI: 2.0, sunI: .9, fog: '#141a2e', fogN: 16, fogF: 80, stars: .3, moon: .5, glowAmt: .2 }); neonPt(0, W(-6, 6, 8), '#9fc0ff', 7, 14); neonPt(1, W(5, 3, -8), '#ffa04a', 5, 10); neonPt(2, W(0, 2.5, 4), '#5fe8ff', 3, 8); }
  else if (key === 'shrine') { nightCity({ hemiI: 1.8, sunI: .8, fog: '#171a36', fogN: 14, fogF: 70, stars: .4, moon: .8, glowAmt: .15 }); neonPt(0, W(-3.4, 1.6, -4), '#ffb35c', 6, 9); neonPt(1, W(3.4, 1.6, -4), '#ffb35c', 6, 9); neonPt(2, W(0, 3, -13), '#ff3a5a', 4, 10); }
  else if (key === 'scrap') { nightCity({ hemiI: 1.9, sunI: .8, fog: '#101c26', fogN: 12, fogF: 60, stars: .3, moon: .5, glowAmt: .15 }); neonPt(0, W(-9, 8, 11), '#cfeaff', 7, 16); neonPt(1, W(-6.5, 1.6, -1), '#ff8a3a', 6, 8); neonPt(2, W(9, 8, -10), '#cfeaff', 5, 14); }
  else nightCity({ hemiI: 1.8, sunI: .9, fog: '#0d1230', fogN: 30, fogF: 150, stars: .5, moon: .9, glowAmt: .25 });
  Wd.setShadowFocus(R.position.x, 1, R.position.z, 12); }
const PS = (id, t0, tr, key, fn, o = {}) => S(id, t0, tr, SETS[key].root, (lt, t) => { p6resetAll(); SETS[key].root.visible = true; setLight(key); fn(lt, t); }, { push: 0, rain: key === 'sky' ? .35 : (key === 'shrine' ? .4 : .5), ...o });
const ZPS = (lt, extra = {}) => live(lt, 31, { p: [0, 0, -8], ry: 0, ex: 'stoic', ...extra }, .7);          // Zero at the torii
const ZPC = (lt, extra = {}) => live(lt, 31, { p: [0, 0, -1], ry: 0, ex: 'stoic', ...extra }, .7);          // Zero in the scrapyard lane
// ---- v3 sword: it is HELD by the hand (engine attachHeld = a "Child Of" constraint: it follows the real hand every frame, with inertia lag).
//      rot = orientation relative to the hand (deg); the blade runs along the sword's local +y.
const SWORD_BASE = [0, 0, 0];
function swordAt(C, a = 15, len = 1, o = {}) {
  // old calls pass a = 15 (held low) or 160+ (pointing down): mapped to a relaxed low carry / a point-down carry. raw:true passes the angle through (180 = the blade continues the forearm line, 150 = tilted forward 30 deg)
  const rx = o.raw ? a : (a < 60 ? 148 : 172);
  C._hold = { R: { obj: SWORD, off: o.off || [0, -.02, 0], rot: [rx, o.ry ?? 0, o.rz ?? 0], wrist: o.wrist || 0, mass: o.mass ?? .35, noClip: o.noClip ?? false } };
  SWORD.visible = len > .02; BLADE.scale.set(3.4, len, 2.2); BLADE.position.y = .1 + .52 * len; SGL.position.set(0, .1 + 1.04 * len, 0); SGL.material.opacity = o.glow ?? .35 * Math.min(1, len); }
// ---- slash effects, from the references: a crescent that appears at full size in 1-2 frames, white core + cyan edge, thick in the middle and tapered, gone in ~4 frames
const SMEARS = [];
function mkSmear() { const N = 40, g = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 2 * 3), uv = new Float32Array((N + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= N; i++) { uv.set([i / N, -1, i / N, 1], i * 4); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uHead: { value: 1 }, uTail: { value: 0 }, uCol: { value: new THREE.Color('#4fd8ff') }, uA: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uHead, uTail, uA; uniform vec3 uCol; varying vec2 vUv; void main(){ float u = vUv.x, c = 1. - abs(vUv.y); float w = smoothstep(uTail - .02, uTail + .12, u) * (1. - smoothstep(uHead - .06, uHead, u)); if (w * c < .01) discard; vec3 col = mix(uCol, vec3(1.), smoothstep(.25, .8, c)); gl_FragColor = vec4(col * (.55 + c * 1.3), w * pow(c, .55) * uA); }' }));
  m.frustumCulled = false; m.renderOrder = 12; m.userData.noInk = true; m.userData.outlineParameters = { visible: false, keepAlive: true }; m.visible = false; postScene.add(m); SMEARS.push(m); return m; }
for (let i = 0; i < 4; i++) mkSmear();
// smear(i, set, local centre, radius (m), arc a0..a1 (deg, in the screen plane), roll (deg), age (s since the stroke started), thickness (m), colour): the stroke draws in over `draw` s, the tail leaves after `hold` s
function smear(i, set, c, R, a0, a1, roll, age, th = .22, col = '#4fd8ff', draw = .06, life = .2) {
  const m = SMEARS[i]; if (age < 0 || age > life + .02) { m.visible = false; return; } m.visible = true; m.material.uniforms.uCol.value.set(col);
  m.material.uniforms.uHead.value = Math.min(1.02, age / draw); m.material.uniforms.uTail.value = Math.max(0, (age - draw * .6) / (life - draw * .6)); m.material.uniforms.uA.value = 1 - Math.max(0, (age - life * .6) / (life * .4)) * .6;
  const p = m.geometry.attributes.position, N = 40; for (let k = 0; k <= N; k++) { const u = k / N, a = (a0 + (a1 - a0) * u) * D2R, w = th * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), .7), r1 = R - w / 2, r2 = R + w / 2; p.setXYZ(k * 2, Math.cos(a) * r1, Math.sin(a) * r1, 0); p.setXYZ(k * 2 + 1, Math.cos(a) * r2, Math.sin(a) * r2, 0); }
  p.needsUpdate = true; m.position.copy(set.localToWorld(V(...c))); m.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll * D2R)); }
// hit-stop: the action holds on the contact frame for `dur` s (the camera keeps running)
const HST = (lt, hit, dur = .1) => lt < hit ? lt : (lt < hit + dur ? hit : lt - dur);

// ---- slash pose: wind-up (slow, body coils) -> apex hold -> strike (3 frames, accelerating) -> [hit-stop is done by the caller with HST] -> follow-through (overshoot, settle)
// K: a (wind-up start) b (strike start) c (impact) e (end of follow-through); rest/apex/to/rest2 = hand targets [x, y, z] in torso space; lean* / hip* / tw* = body at apex (A) and at impact (B)
function slashPose(lt, K) {
  const rest = K.rest || [.3, .2, .07], u1 = clamp((lt - K.a) / (K.b - K.a)), u2 = clamp((lt - K.b) / (K.c - K.b)), u3 = clamp((lt - K.c) / (K.e - K.c)); let h, lean, hip, tw;
  if (lt < K.b) { const u = eIO(u1); h = lp(rest, K.apex, u); lean = lerp(0, K.leanA, u); hip = lerp(0, K.hipA ?? 0, u); tw = lerp(0, K.twA ?? 0, u); if (u1 >= 1) h = h.map((v, i) => v + (i === 1 ? .012 : .008) * Math.sin(lt * 61 + i)); }
  else if (lt < K.c) { const u = u2 * u2 * (1.4 - .4 * u2); h = lp(K.apex, K.to, u); h[1] += (K.arc ?? 0) * Math.sin(Math.PI * u); lean = lerp(K.leanA, K.leanB, u); hip = lerp(K.hipA ?? 0, K.hipB ?? 0, u); tw = lerp(K.twA ?? 0, K.twB ?? 0, u); }
  else { const u = eOut(u3); h = lp(K.to, K.rest2 || rest, u * .75); lean = lerp(K.leanB, K.leanB * .3, u); hip = lerp(K.hipB ?? 0, 0, u); tw = lerp(K.twB ?? 0, 0, u); }
  const P = { hR: h, lean, hipY: hip, twist: tw }; if (K.two) { const S = [.22, .72, 0], d = [h[0] - S[0], h[1] - S[1], h[2] - S[2]], L = Math.hypot(...d) || 1, g = K.grip ?? .13; P.hL = [h[0] - d[0] / L * g - .02, h[1] - d[1] / L * g, h[2] - d[2] / L * g]; } return P; }
const flash = (lt, c, a = .5, d = .1) => tintAt('#eaf2ff', lt >= c && lt < c + d ? a * (1 - (lt - c) / d) : 0);
// scabbard for the draw: a dark sheath at Zero's hip (screen-right), mouth at M, running along +x; the blade hides inside it
const SCAB = group({ parent: scene }); SCAB.visible = false; mesh(rbox(1.12, .055, .055), toon('#14101c'), { p: [.56, 0, 0], parent: SCAB, cast: false }); mesh(rbox(.05, .075, .075), toon('#c9a24a'), { p: [.01, 0, 0], parent: SCAB, cast: false }); mesh(rbox(.06, .05, .05), toon('#b3262e'), { p: [.5, 0, 0], parent: SCAB, cast: false });

// ---- blade smear: the band between the blade's middle and its tip, swept along the SAME hand path slashPose drives (so the arc always matches the stroke and its direction)
function bladeSmear(i, C, K, lt, o = {}) {
  const m = SMEARS[i], life = o.life ?? .24, draw = o.draw ?? .06, age = lt - K.b; if (age < 0 || age > life + .02) { m.visible = false; return; } m.visible = true; m.quaternion.identity(); m.position.set(0, 0, 0);
  scene.updateMatrixWorld(true); const N = 40, p = m.geometry.attributes.position, sh = C.aR.up.getWorldPosition(V()), reach = o.reach ?? 1.05, inner = o.inner ?? .42, th = o.th ?? 1;
  for (let k = 0; k <= N; k++) { const u = k / N, tau = K.b + (K.c - K.b) * u, hh = slashPose(tau, K).hR, hw_ = C.torso.localToWorld(V(hh[0], hh[1], hh[2])), d = hw_.clone().sub(sh).normalize(), tip = hw_.clone().addScaledVector(d, reach), base = hw_.clone().addScaledVector(d, reach * inner), w = th * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), .55) + .02;
    const b2 = tip.clone().lerp(base, w); p.setXYZ(k * 2, b2.x, b2.y, b2.z); p.setXYZ(k * 2 + 1, tip.x, tip.y, tip.z); }
  p.needsUpdate = true; const U_ = m.material.uniforms; U_.uCol.value.set(o.col ?? '#4fd8ff'); U_.uHead.value = Math.min(1.02, age / draw); U_.uTail.value = Math.max(0, (age - draw * .6) / (life - draw * .6)); U_.uA.value = 1 - Math.max(0, (age - life * .6) / (life * .4)) * .6; }

// ---- soft light shafts (additive cones) from the floodlights / the shrine hall door: depth like the references (light shafts + haze)
function shaft(root, a, b, r, col, op) {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(.08, r, len, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  m.position.copy(A.clone().add(B).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); m.userData.noInk = true; m.userData.outlineParameters = { visible: false, keepAlive: true }; m.renderOrder = 3; root.add(m); return m; }
shaft(PLZ, [-14, 9, 4], [-3, 0, -2], 2.6, '#bfdcff', .075); shaft(PLZ, [14, 9, 4], [3, 0, -2], 2.6, '#bfdcff', .075); shaft(PLZ, [0, 9, 12], [0, 0, 3], 2.2, '#ffd8a0', .06);
shaft(SCR, [-9, 8, 11], [-2, 0, 3], 2.4, '#cfeaff', .08); shaft(SCR, [9, 8, -10], [2, 0, -3], 2.4, '#cfeaff', .08); shaft(SCR, [-1.5, 4.6, -6], [-1.5, 0, -6], 1.6, '#ffcf90', .07);
shaft(SHR, [0, 2.4, -24.6], [0, 0, -14], 3.2, '#ffcf90', .09); shaft(SHR, [-3.4, 1.6, 4], [-3.4, 0, 4], .9, '#ffb35c', .07); shaft(SHR, [3.4, 1.6, 4], [3.4, 0, 4], .9, '#ffb35c', .07);

// ======================================================================== shots (plaza)
PS('X06', 14.82, 'cut', 'plaza', (lt, t) => { MIND = 1.7; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ0], ry: 170, ex: 'suspicious' }, .8));
  camK(PLZ, [{ at: 0, pos: [.55, 1.62, AZ0 - 2.2], look: [0, 1.62, AZ0], fov: 34 }, { at: .1, glide: 40, pos: [.4, 1.62, AZ0 - 1.8], look: [0, 1.64, AZ0], fov: 31 }], lt, t); }, { push: 0 });
PS('X08', 18.98, 'cut', 'plaza', (lt, t) => { MIND = 2.4; put(AR(), PLZ, { ...AP(t), ex: 'calm' }); put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [-.5, 1.5, AZ0 + 3.2], look: [0, 1.5, AZ0 - 2.5], fov: 40 }, { at: .1, glide: 60, pos: [-.3, 1.4, AZ0 + 1.2], look: [0, 1.5, AZ0 - 4.5], fov: 38 }], lt, t); }, { push: 0 });
PS('X11', 26.76, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 26.76, 29.1) })); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [-.55, 1.2, ZZ + 2.9], look: [0, 1.7, ZZ], fov: 38 }, { at: .2, glide: 40, pos: [-.4, 1.25, ZZ + 2.6], look: [0, 1.74, ZZ], fov: 34 }], lt, t); }, { push: 0 });
PS('X12', 29.5, 'cut', 'plaza', (lt, t) => { MIND = 1.0; put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 12 + 3 * Math.sin(lt * 2), 1);
  camK(PLZ, [{ at: 0, pos: [-.6, 1.5, ZZ + 1.9], look: [.15, 1.35, ZZ], fov: 36 }, { at: .1, glide: 40, pos: [-.5, 1.4, ZZ + 1.5], look: [.15, 1.3, ZZ], fov: 30 }], lt, t); }, { push: 0 });
PS('X13', 31.42, 'cut', 'plaza', (lt, t) => { MIND = 1.7; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 170, ex: 'calm', talk: say(t, 31.42, 34.7) }, .8));
  camK(PLZ, [{ at: 0, pos: [-.6, 1.62, AZ1 - 2.3], look: [0, 1.62, AZ1], fov: 34 }, { at: .2, glide: 50, pos: [-.4, 1.64, AZ1 - 1.9], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
PS('X14', 34.94, 'cut', 'plaza', (lt, t) => { MIND = 2.0; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 180, ex: 'focused', talk: say(t, 34.94, 37.5) }, .8)); put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [.9, 1.75, AZ1 + 1.7], look: [-.2, 1.6, ZZ + .6], fov: 36 }, { at: .2, glide: 60, pos: [.7, 1.72, AZ1 + 1.4], look: [-.1, 1.62, ZZ + .4], fov: 33 }], lt, t); }, { push: 0 });
PS('X15', 37.72, 'cut', 'plaza', (lt, t) => { MIND = 0.9; put(ZR(), PLZ, ZP(lt, { ex: lt < .9 ? 'stoic' : 'shocked', head: [0, 0, 0] }));
  camK(PLZ, [{ at: 0, pos: [.3, 1.78, ZZ + 1.9], look: [0, 1.74, ZZ], fov: 30 }, { at: .1, glide: 40, pos: [.2, 1.76, ZZ + 1.5], look: [0, 1.75, ZZ], fov: 26 }], lt, t, { kick: [[.9, .6]] }); }, { push: 0 });
PS('X16', 40.64, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 40.64, 42) })); swordAt(ZR(), 25, 1);
  camK(PLZ, [{ at: 0, pos: [-.7, 1.4, ZZ + 2.6], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [-.5, 1.45, ZZ + 2.3], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
PS('X17', 42.28, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 172, ex: 'stoic' }, .8));
  camK(PLZ, [{ at: 0, pos: [.5, 1.62, AZ1 - 2.1], look: [0, 1.62, AZ1], fov: 33 }], lt, t, { push: .3 }); }, { push: 0 });
PS('X19', 52.06, 'cut', 'plaza', (lt, t) => { MIND = 1.0; put(ZR(), PLZ, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 15 + 4 * U(lt, .6), 1);
  camK(PLZ, [{ at: 0, pos: [-.5, 1.3, ZZ + 1.8], look: [.2, 1.25, ZZ], fov: 34 }, { at: .1, glide: 50, pos: [-.4, 1.28, ZZ + 1.5], look: [.2, 1.25, ZZ], fov: 28 }], lt, t, { kick: [[.3, .4]] }); }, { push: 0 });
PS('X20', 53.84, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 53.84, 56.7) })); swordAt(ZR(), 20, 1);
  camK(PLZ, [{ at: 0, pos: [.6, 1.45, ZZ + 2.6], look: [0, 1.7, ZZ], fov: 36 }, { at: .2, glide: 60, pos: [.4, 1.5, ZZ + 2.2], look: [0, 1.72, ZZ], fov: 32 }], lt, t); }, { push: 0 });
PS('X21', 56.92, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 172, ex: lt < 1.6 ? 'stoic' : 'sly', talk: say(t, 56.92, 60.6) }, .8));
  camK(PLZ, [{ at: 0, pos: [-.5, 1.62, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .3, glide: 80, pos: [.5, 1.6, AZ1 - 1.9], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
PS('X22', 60.84, 'cut', 'plaza', (lt, t) => { MIND = 1.8; put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 15, 1); SGL.material.opacity = Math.min(1, lt * 1.2);
  camK(PLZ, [{ at: 0, pos: [.6, 1.0, ZZ + 3.2], look: [0, 1.5, ZZ], fov: 40 }, { at: .1, glide: 24, pos: [.3, .95, ZZ + 2.2], look: [0, 1.6, ZZ], fov: 34 }], lt, t); }, { push: 0 });
PS('X25', 67.6, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 67.6, 69.9) })); swordAt(ZR(), 150, 1);
  camK(PLZ, [{ at: 0, pos: [.7, 1.4, ZZ + 2.4], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [.5, 1.45, ZZ + 2.1], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
PS('X26', 70.26, 'cut', 'plaza', (lt, t) => { MIND = 2.0; const u = clamp(lt / 2.2); put(ZR(), PLZ, ZP(lt, { ex: 'angry', ry: 0 })); swordAt(ZR(), 160, 1);
  put(AR(), PLZ, { p: [.7, 0, lerp(ZZ + 1.8, ZZ - 2.4, eIO(u))], ry: 180, ex: 'calm', ...walkAlong(t, (x) => [.7, lerp(ZZ + 1.8, ZZ - 2.4, eIO(clamp((x - 70.26) / 2.2)))], { stride: .21, LK, s: AR().spec.s, t0: 70.26, id: 'aren' }) });
  camK(PLZ, [{ at: 0, pos: [-1.9, 1.5, ZZ + 3.0], look: [.3, 1.5, ZZ - .6], fov: 40 }, { at: .1, glide: 70, pos: [-1.6, 1.5, ZZ + 2.2], look: [.5, 1.5, ZZ - 1.6], fov: 38 }], lt, t); }, { push: 0 });
PS('X27', 72.44, 'cut', 'plaza', (lt, t) => { MIND = 2.6; put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 165, 1);
  put(AR(), PLZ, { p: [.7, 0, lerp(ZZ - 2.4, ZZ - 9, U(lt, 3.3, eIO))], ry: 180, ex: 'sly', ...walkAlong(t, (x) => [.7, lerp(ZZ - 2.4, ZZ - 9, eIO(clamp((x - 72.44) / 3.3)))], { stride: .21, LK, s: AR().spec.s, t0: 72.44, id: 'aren' }) });
  camK(PLZ, [{ at: 0, pos: [-.4, 1.5, ZZ + 2.4], look: [.4, 1.5, ZZ - 3], fov: 42 }, { at: .1, glide: 100, pos: [-.2, 1.7, ZZ + 3.4], look: [.5, 1.4, ZZ - 7], fov: 44 }], lt, t); }, { push: 0 });
PS('X29', 79.02, 'cut', 'plaza', (lt, t) => { MIND = 2.4; split(BLD, PLZ, [0, 0, ZZ - 8], 1, 1.7, .6); put(ZR(), PLZ, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 165, 1); lightAt(PLZ.localToWorld(V(0, 1.7, ZZ + .6)), '#ff2a3a', 1.4, .8);
  camK(PLZ, [{ at: 0, pos: [-1.2, .9, ZZ + 5.4], look: [0, 1.7, ZZ], fov: 46 }, { at: .1, glide: 110, pos: [-.4, 1.0, ZZ + 4.2], look: [0, 1.9, ZZ], fov: 40 }], lt, t); }, { push: 0 });
PS('X30', 83.16, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 170, ex: lt < 1.2 ? 'focused' : 'sly' }, .8));
  camK(PLZ, [{ at: 0, pos: [-.5, 1.62, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .2, glide: 60, pos: [-.3, 1.63, AZ1 - 1.8], look: [0, 1.64, AZ1], fov: 30 }], lt, t); }, { push: 0 });

// ======================================================================== shots (other places)
// X01 "ถ้าผมต้องสู้กับผู้ชายคนนี้ตรง ๆ… ผมตายแน่": plaza, wide and high: two tiny figures under the unfinished tower, then a push to Aren's face
PS('X01', 0, 'cut', 'plaza', (lt, t) => { MIND = 1.8; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 180, ex: lt < 2.6 ? 'calm' : 'focused' }, .7)); put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [4.5, 7.5, 13], look: [0, 3.4, -5], fov: 46 }, { at: 1.6, glide: 70, pos: [-.9, 1.7, AZ1 - 2.4], look: [0, 1.62, AZ1], fov: 34 }], lt, t); });
// X02 "ชื่อของเขาคือเซโร่": the shrine court, Zero in front of the red torii (low angle, lantern light)
PS('X02', 4.42, 'cut', 'shrine', (lt, t) => { MIND = 2.0; put(ZR(), SHR, ZPS(lt)); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [-2.2, .6, -3.6], look: [0, 1.8, -8], fov: 44 }, { at: .1, glide: 48, pos: [-1.3, .8, -4.6], look: [0, 1.85, -8], fov: 38 }], lt, t); });
// X03 "นักดาบที่ตัดผ่านได้ทุกสิ่ง ถึงระดับอะตอม": the scrapyard, a steel pipe stands before Zero; one stroke and it parts; sparks
PS('X03', 6.08, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const k = U(lt - 1.3, .7), sw = U(lt - 1.15, .14); put(ZR(), SCR, ZPC(lt, { ex: 'stoic' })); swordAt(ZR(), 15 + 130 * Math.sin(Math.PI * sw), 1);
  split(PIPE, SCR, [1.7, 0, -.4], k, .22, .1); cutFlash(SCR, [1.7, 1.0, -.4], lt - 1.3, 1.1);
  if (lt > 1.3) for (let i = 0; i < 8; i++) sparkAt(SCR.localToWorld(V(1.7 + (hs(i) - .5) * .3, .9 + hs(i + 5) * .4, -.4)), 1 - clamp((lt - 1.3) / 1.6), .5);
  camK(SCR, [{ at: 0, pos: [4.2, 1.4, 2.6], look: [1.5, 1.0, -.6], fov: 40 }, { at: .1, glide: 90, pos: [3.4, 1.1, 1.4], look: [1.6, 1.0, -.5], fov: 32 }], lt, t, { kick: [[1.3, .6]] }); });
// X04 "ไม่มีเกราะไหนกันได้": an armour plate on the rack parts
PS('X04', 10.3, 'cut', 'scrap', (lt, t) => { MIND = 1.2; const k = U(lt - .5, .5); put(ZR(), SCR, ZPC(lt)); swordAt(ZR(), 15 + 150 * Math.sin(Math.PI * U(lt - .4, .14)), 1); split(PLATE, SCR, [1.5, 1.0, -.3], k, .3, .05); cutFlash(SCR, [1.5, 1.28, -.3], lt - .5, .6);
  camK(SCR, [{ at: 0, pos: [1.5, 1.6, 1.5], look: [1.5, 1.28, -.3], fov: 32 }, { at: .1, glide: 60, pos: [1.5, 1.45, 1.0], look: [1.5, 1.28, -.3], fov: 28 }], lt, t, { kick: [[.5, .5]] }); });
// X05 "ไม่มีอาวุธไหนรับคมดาบเขาได้": a bundle of steel bars parts; wide with the whole yard
PS('X05', 11.92, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const k = U(lt - 1.6, .5); put(ZR(), SCR, ZPC(lt)); swordAt(ZR(), 15 + 150 * Math.sin(Math.PI * U(lt - 1.5, .14)), 1); split(BAR, SCR, [1.3, 0, -.3], k, .2, .08); cutFlash(SCR, [1.3, .8, -.3], lt - 1.6, .8);
  camK(SCR, [{ at: 0, pos: [-4.5, 2.6, 6], look: [.6, 1.0, -1.5], fov: 50 }, { at: .1, glide: 100, pos: [-3.2, 1.9, 4.2], look: [.9, 1.0, -.8], fov: 40 }], lt, t, { kick: [[1.6, .5]] }); });
// X07 "เขาไม่เคยเข้าร่วมกับกลุ่มไหนเลย": the shrine court, Zero alone at the torii, lanterns, rain; the camera drifts in from the far end
PS('X07', 15.82, 'cut', 'shrine', (lt, t) => { MIND = 2.6; put(ZR(), SHR, ZPS(lt)); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [3.2, 3.4, 9], look: [0, 1.5, -8], fov: 46 }, { at: .2, glide: 130, pos: [1.2, 2.0, 1], look: [0, 1.6, -8], fov: 40 }], lt, t); });
// X18a/b/c "ทำไมคนที่แข็งแกร่งขนาดนี้ ถึงรับงานสังหาร โดยไม่เคยถามว่าใครอยู่เบื้องหลัง": three places in three beats (plaza circle, scrapyard, shrine)
PS('X18a', 43.36, 'cut', 'plaza', (lt, t) => { MIND = 2.0; put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1); const a = -.8 + .9 * U(lt, 3.5, eSine); camK(PLZ, [{ at: 0, pos: [3.4 * Math.sin(a), 1.5, ZZ + 3.4 * Math.cos(a)], look: [0, 1.5, ZZ], fov: 38 }], lt, t, { push: 0 }); });
PS('X18b', 46.9, 'cut', 'scrap', (lt, t) => { MIND = 1.8; put(ZR(), SCR, ZPC(lt, { ex: 'stoic', ry: 20 })); swordAt(ZR(), 15, 1);
  camK(SCR, [{ at: 0, pos: [-6, 2.4, 6.5], look: [.5, 1.2, -1.5], fov: 50 }, { at: .1, glide: 80, pos: [-5, 2.0, 5], look: [.5, 1.3, -1.2], fov: 44 }], lt, t); });
PS('X18c', 49.6, 'cut', 'shrine', (lt, t) => { MIND = 1.8; put(ZR(), SHR, ZPS(lt, { ry: 180 })); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [-2.6, 1.6, -3.2], look: [0, 1.7, -8], fov: 42 }, { at: .1, glide: 70, pos: [-1.8, 1.5, -4.2], look: [0, 1.7, -8], fov: 38 }], lt, t); });
// X28 "วันนั้น ผมไม่ได้ได้พันธมิตรมา": Aren alone under the torii, lantern light, rain
PS('X28', 76.16, 'cut', 'shrine', (lt, t) => { MIND = 2.0; put(AR(), SHR, live(lt, 1, { p: [0, 0, -3.6], ry: 0, ex: 'calm' }, .8));
  camK(SHR, [{ at: 0, pos: [1.0, 1.55, -.6], look: [0, 1.6, -3.6], fov: 36 }, { at: .2, glide: 90, pos: [.5, 1.6, -1.2], look: [0, 1.62, -3.6], fov: 33 }], lt, t); });
// X31 "มีคนกำลังใช้นักโทษทั้งเมือง เป็นหนูทดลอง": the maze city from high above: small lights run the streets (the mice), red eyes watch from the towers
PS('X31', 85.9, 'cut', 'sky', (lt, t) => { MIND = 0;
  MICE.forEach((m, i) => { const ph = i * 1.7, x = Math.sin(t * .35 + ph) * 18 + Math.sin(t * .8 + ph * 2) * 3, z = Math.cos(t * .27 + ph * .8) * 18; m.position.copy(SKY.localToWorld(V(x, .9, z))); m.material.opacity = .9 * clamp(lt / .6); });
  camK(SKY, [{ at: 0, pos: [0, 30, 34], look: [0, 0, -2], fov: 50 }, { at: .1, glide: 150, pos: [-6, 17, 24], look: [0, 3, -4], fov: 52 }], lt, t); });
   // the shots were written place by place: keep them in time order


// ======================================================================== the sword shots (v3): sword in the hand, real slash
// X03 "นักดาบที่ตัดผ่านได้ทุกสิ่ง ถึงระดับอะตอม": scrapyard, a steel pipe; Zero's horizontal slash across the body; crescent smear; pipe parts at the cut
PS('X03', 6.08, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const K = { a: .2, b: .85, c: .97, e: 2.2, hs: .1, rest: [.3, .2, .07], apex: [-.4, .6, -.08], to: [.5, .55, .5], arc: .06, leanA: -8, leanB: 18, twA: -22, twB: 24, hipB: -.05, two: true }, L = HST(lt, K.c, K.hs), cut = lt - K.c;
  put(ZR(), SCR, ZPC(L, { ex: L < K.b ? 'focused' : 'angry', ...slashPose(L, K) })); swordAt(ZR(), 168, 1, { raw: true, mass: .5 }); const k = U(cut - .02, .6); split(PIPE, SCR, [1.15, 0, -.3], k, .22, .1); if (cut > 0) { cutFlash(SCR, [1.15, 1.0, -.3], cut, 1.1); for (let i = 0; i < 8; i++) sparkAt(SCR.localToWorld(V(1.15 + (hs(i) - .5) * .3, .9 + hs(i + 5) * .4, -.3)), 1 - clamp(cut / 1.4), .5); }
  camK(SCR, [{ at: 0, pos: [-.9, 1.4, 3.6], look: [.6, 1.1, -.4], fov: 44 }, { at: .1, glide: 90, pos: [-.6, 1.3, 3.0], look: [.6, 1.1, -.4], fov: 40 }], lt, t, { kick: [[K.c + K.hs, .8]] });
  bladeSmear(0, ZR(), K, lt, { col: '#4fd8ff', th: 1 }); bladeSmear(1, ZR(), K, lt - .02, { col: '#ffffff', th: .55, reach: 1.02 }); flash(lt, K.c + K.hs, .45); });
// X04 "ไม่มีเกราะไหนกันได้": a plate on the rack; a rising diagonal slash
PS('X04', 10.3, 'cut', 'scrap', (lt, t) => { MIND = 1.2; const K = { a: .05, b: .5, c: .6, e: 1.6, hs: .1, rest: [.3, .2, .07], apex: [-.35, -.1, .15], to: [.5, 1.0, .35], arc: -.05, leanA: 10, leanB: -6, twA: -24, twB: 26, hipA: -.08, hipB: .02, two: true }, L = HST(lt, K.c, K.hs), cut = lt - K.c;
  put(ZR(), SCR, ZPC(L, { ex: 'angry', ...slashPose(L, K) })); swordAt(ZR(), 168, 1, { raw: true, mass: .5 }); split(PLATE, SCR, [1.15, 1.0, -.3], U(cut - .02, .45), .3, .05); if (cut > 0) cutFlash(SCR, [1.15, 1.28, -.3], cut, .7);
  camK(SCR, [{ at: 0, pos: [.2, .55, 2.9], look: [.9, 1.25, -.3], fov: 44 }, { at: .1, glide: 60, pos: [.5, .75, 2.4], look: [.9, 1.25, -.3], fov: 38 }], lt, t, { kick: [[K.c + K.hs, .6]] });
  bladeSmear(0, ZR(), K, lt, { col: '#4fd8ff', th: 1 }); bladeSmear(1, ZR(), K, lt - .025, { col: '#ffffff', th: .5 }); flash(lt, K.c + K.hs, .35); });
// X05 "ไม่มีอาวุธไหนรับคมดาบเขาได้": a bundle of steel bars; a wide horizontal slash, the whole yard in frame
PS('X05', 11.92, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const K = { a: .3, b: 1.1, c: 1.22, e: 2.6, hs: .12, rest: [.3, .2, .07], apex: [.6, .55, .25], to: [-.5, .45, .5], arc: .04, leanA: -4, leanB: 22, twA: 28, twB: -30, hipB: -.06, two: true }, L = HST(lt, K.c, K.hs), cut = lt - K.c;
  put(ZR(), SCR, ZPC(L, { ex: L < K.b ? 'focused' : 'angry', ...slashPose(L, K) })); swordAt(ZR(), 168, 1, { raw: true, mass: .5 }); split(BAR, SCR, [1.15, 0, -.3], U(cut - .02, .5), .2, .08); if (cut > 0) cutFlash(SCR, [1.15, .8, -.3], cut, .8);
  camK(SCR, [{ at: 0, pos: [-3.6, 2.2, 5.2], look: [.6, 1.0, -1.0], fov: 50 }, { at: .1, glide: 100, pos: [-2.8, 1.8, 4.0], look: [.7, 1.0, -.8], fov: 42 }], lt, t, { kick: [[K.c + K.hs, .8]] });
  bladeSmear(0, ZR(), K, lt, { col: '#4fd8ff', th: 1, reach: 1.1 }); bladeSmear(1, ZR(), K, lt - .03, { col: '#ffffff', th: .5 }); flash(lt, K.c + K.hs, .4); });
// X09 "เขาชักดาบออกมาแค่นิดเดียว": a real draw: the scabbard at his hip, his hand on the hilt pulls the blade out a hand's width, a flash
PS('X09', 20.34, 'cut', 'plaza', (lt, t) => { MIND = 1.0; const d = U(lt - .5, .25, eOut), C = ZR(), e = .02 + .16 * d; put(C, PLZ, ZP(lt, { ex: 'stoic', hR: [.1, .3, .28], lean: 3 * d })); scene.updateMatrixWorld(true);
  const M = C.torso.localToWorld(V(.2, .32, .3)), H = V(M.x - (e + .1), M.y, M.z); SCAB.visible = true; SCAB.position.copy(M);
  const hr = C.torso.worldToLocal(H.clone()); put(C, PLZ, ZP(lt, { ex: 'stoic', hR: [hr.x, hr.y, hr.z], lean: 3 * d })); scene.updateMatrixWorld(true);
  C._hold = null; SWORD.visible = true; SWORD.position.copy(H); SWORD.rotation.set(0, 0, -Math.PI / 2 + .05); SWORD.scale.setScalar(1); BLADE.scale.set(2, 1, 1.6); BLADE.scale.y = 1; BLADE.position.y = .62; SGL.position.set(0, .1, 0); SGL.material.opacity = Math.min(.5, e * 3);
  tintAt('#dfe8ff', lt > .75 ? Math.max(0, .3 * (1 - (lt - .75) * 3)) : 0);
  camK(PLZ, [{ at: 0, pos: [-1.0, 1.25, ZZ + 3.8], look: [.05, 1.2, ZZ + .3], fov: 38 }, { at: .1, glide: 50, pos: [-.7, 1.2, ZZ + 3.2], look: [.1, 1.15, ZZ + .3], fov: 33 }], lt, t, { kick: [[.75, .6]] }); });
// X10 "พื้นคอนกรีตตรงหน้าผม แยกเป็นสองซีกทันที": the crack runs from Zero's blade toward Aren; Aren senses it, crouches and leaps sideways out of its path, lands and recoils
PS('X10', 23.0, 'cut', 'plaza', (lt, t) => { MIND = 1.0; const c0 = .5, r = eOut(clamp((lt - c0) / .85)), o = U(lt - c0 - .3, 1.6), L = 9 * r, AZd = AZ1 + 2.4;
  FLOORCRACK.visible = FLOORCRACKD.visible = lt > c0; for (const m of [FLOORCRACK, FLOORCRACKD]) { m.scale.set(m === FLOORCRACK ? .8 + 1.2 * o : .35 + 1.5 * o, L, 1); m.position.copy(PLZ.localToWorld(V(0, .04, ZZ + .8 + L / 2))); } FLOORCRACK.material.opacity = .92 * (1 - .35 * o);
  const jt = 1.35, du = clamp((lt - jt) / .42), hop = Math.sin(Math.PI * du), x = -1.7 * eOut(du), cr = U(lt - (jt - .35), .3) * (lt < jt ? 1 : 0), land = U(lt - jt - .42, .6), arms = lt > jt - .1 && lt < jt + .6;
  put(AR(), PLZ, live(lt, 1, { p: [x, .45 * hop, AZd], ry: 180 - 30 * eOut(du), ex: lt < jt - .35 ? 'focused' : (lt < jt + .5 ? 'shocked' : 'calm'), hipY: -.1 * cr + (lt > jt + .42 ? -.06 * (1 - land) : 0), lean: 16 * cr - 10 * hop + (lt > jt + .42 ? 12 * (1 - land) : 0), side: -10 * du, ...(arms ? { hR: [.55, .55 + .3 * hop, .1], hL: [-.5, .5 + .25 * hop, .1] } : {}) }, .6));
  dustAt(PLZ.localToWorld(V(0, .3, AZd - .2)), (lt - jt - .35) / 1.2, 1.3); if (lt > jt + .4) dustAt(PLZ.localToWorld(V(-1.7, .2, AZd)), (lt - jt - .42) / .9, .8); if (lt > c0) shockAt(PLZ.localToWorld(V(0, .1, ZZ + 1)), (lt - c0) / .9, .5, '#ffb070');
  camK(PLZ, [{ at: 0, pos: [2.6, 2.8, AZd + 6.2], look: [-.8, .4, AZd - .8], fov: 54 }, { at: .1, glide: 60, pos: [2.2, 2.5, AZd + 5.6], look: [-.8, .4, AZd - .8], fov: 52 }], lt, t, { kick: [[c0, .9], [jt + .42, .6]] }); });
// X23 "เซโร่ฟันดาบลงบนพื้น": the chop, seen from the side: coil back, hold at the top, a 3-frame strike, hit-stop, the floor splits, follow-through
PS('X23', 62.08, 'cut', 'plaza', (lt, t) => { MIND = 1.0; const K = { a: .3, b: 1.1, c: 1.22, e: 2.1, hs: .12, rest: [.3, .2, .07], apex: [.1, 1.08, -.28], to: [.06, .02, .62], arc: .12, leanA: -16, leanB: 30, hipA: .03, hipB: -.11, two: true }, L = HST(lt, K.c, K.hs), ct = lt - K.c;
  put(ZR(), PLZ, ZP(L, { ex: L < K.b ? 'focused' : 'angry', ...slashPose(L, K) })); swordAt(ZR(), 168, 1, { raw: true, mass: .6 });
  if (ct > 0) { FLOORCRACK.visible = true; FLOORCRACK.material.opacity = Math.max(0, .95 - ct * .6); FLOORCRACK.scale.set(.5 + 2.4 * clamp(ct / .5), 7 * clamp(ct / .25), 1); FLOORCRACK.position.copy(PLZ.localToWorld(V(0, .04, ZZ + .6 + 3.5 * clamp(ct / .25)))); impactAt(PLZ.localToWorld(V(0, .3, ZZ + .8)), ct / .5, 1.4); dustAt(PLZ.localToWorld(V(0, .3, ZZ + 1)), ct / 1.4, 1.8); for (let i = 0; i < 8; i++) sparkAt(PLZ.localToWorld(V((hs(i) - .5) * .6, .2 + hs(i + 3) * .5, ZZ + .8 + hs(i + 7) * .6)), 1 - clamp(ct / 1.0), .6); }
  camK(PLZ, [{ at: 0, pos: [-2.4, 1.5, ZZ + 4.6], look: [0, 1.3, ZZ + .5], fov: 46 }, { at: .3, glide: 70, pos: [-5.6, 1.6, ZZ + 1.0], look: [0, 1.3, ZZ + .6], fov: 48 }], lt, t, { kick: [[K.c + K.hs, 1.3]] });
  bladeSmear(0, ZR(), K, lt, { col: '#4fd8ff', th: 1.1, reach: 1.15 }); bladeSmear(1, ZR(), K, lt - .025, { col: '#ffffff', th: .5 }); flash(lt, K.c + K.hs, .55); });
// X24 "แรงดาบผ่าอาคารด้านหลัง ออกเป็นสองท่อน": the shock runs on: a huge vertical crescent over the tower, which parts down the middle; dust; Zero small in front, sword down
PS('X24', 64.26, 'cut', 'plaza', (lt, t) => { MIND = 2.4; const k = eOut(clamp((lt - .45) / 2.2)); bldSplit(k); put(ZR(), PLZ, ZP(lt, { ex: 'angry', lean: 8 })); swordAt(ZR(), 150, 1, { mass: .5 });
  dustAt(PLZ.localToWorld(V(0, 1.5, ZZ - 6.6)), (lt - .45) / 2.6, 3.2); if (lt > .4 && lt < 1.4) cutFlash(PLZ, [0, 7, ZZ - 6.4], lt - .4, 2.6);
  camK(PLZ, [{ at: 0, pos: [-2.8, 1.2, ZZ + 5.0], look: [0, 6.0, ZZ - 9], fov: 64 }, { at: .1, glide: 90, pos: [-1.4, 1.4, ZZ + 3.6], look: [0, 6.0, ZZ - 9], fov: 60 }], lt, t, { kick: [[.4, 1.4]] });
  smear(0, PLZ, [0, 6.0, ZZ - 6.0], 7.5, 112, 68, 0, lt - .38, .7, '#4fd8ff', .08, .3); smear(1, PLZ, [0, 6.0, ZZ - 6.0], 7.2, 108, 72, 0, lt - .41, .3, '#ffffff', .07, .26); flash(lt, .4, .5, .12); });
SHOTS.sort((a, b) => a.t0 - b.t0);

export function initShots(timing) { TM.env = timing.env; TM.vis = timing.vis; TM.caps = timing.caps; for (let i = 0; i < SHOTS.length; i++) SHOTS[i].t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t0 : timing.end; }
export function runShot(sh, t) { reset(t); sh.fn(t - sh.t0, t); }
export const WHITEK = { k: 0 };
export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); p6resetAll(); PLZ.visible = true; setLight('plaza'); MIND = 0;
  if (o.hold) { PLZ.visible = true; setLight('plaza'); put(ZR(), PLZ, { p: [0, 0, ZZ], ry: o.ry ?? 0, ex: 'stoic', ...(o.K ? slashPose(o.lt, o.K) : (o.pose || {})) }); swordAt(ZR(), o.a ?? 168, 1, o.so || { raw: true, mass: .5 }); scene.updateMatrixWorld(true); attachHeld(ZR()); look(V(...(o.cam || [-1.4, 1.2, ZZ + 3.2])).add(PLZ.position), V(...(o.tgt || [0, 1.0, ZZ])).add(PLZ.position), o.fov || 40); return; }
  if (o.set === 'shrine') { SHR.visible = true; setLight('shrine'); put(ZR(), SHR, { p: [0, 0, -8], ry: 0, ex: 'angry' }); swordAt(ZR(), 150, 1); scene.updateMatrixWorld(true); attachHeld(ZR()); const c2 = o.cam || [-1.0, 1.25, -4.6], g2 = o.tgt || [0, 1.85, -8]; look(V(...c2).add(SHR.position), V(...g2).add(SHR.position), o.fov || 44); rain3d(SHR, 30, .4); return; }
  if (o.set === 'scrap') { SCR.visible = true; setLight('scrap'); put(ZR(), SCR, { p: [0, 0, -1], ry: 0, ex: 'angry' }); swordAt(ZR(), 110, 1); scene.updateMatrixWorld(true); attachHeld(ZR()); split(PIPE, SCR, [1.7, 0, -.4], 1, .3, .1); cutFlash(SCR, [1.7, 1.0, -.4], .1, 1.2); for (let i = 0; i < 9; i++) sparkAt(SCR.localToWorld(V(1.7 + (hs(i) - .5) * .5, .9 + hs(i + 5) * .5, -.4)), .8, .6); const c3 = o.cam || [-1.4, 1.3, 2.4], g3 = o.tgt || [.6, 1.5, -.8]; look(V(...c3).add(SCR.position), V(...g3).add(SCR.position), o.fov || 44); rain3d(SCR, 30, .5); return; }
  put(ZR(), PLZ, { p: [0, 0, ZZ], ry: 0, ex: 'angry' }); swordAt(ZR(), 150, 1); bldSplit(1); scene.updateMatrixWorld(true); attachHeld(ZR()); put(AR(), PLZ, { p: [-1.1, 0, ZZ + 3.6], ry: 200, ex: 'calm' });
  const cm = o.cam || [-2.2, 1.3, ZZ + 8], g = o.tgt || [-.3, 2.0, ZZ - .5]; look(V(...cm).add(PLZ.position), V(...g).add(PLZ.position), o.fov || 46); rain3d(PLZ, 30, .5); } };
export const BENCH = { id: 'BENCH', t0: 0, fn: (lt, t, o = {}) => { reset(0); if (o.roof) { ZC.ROOF.visible = true; ZC.roofAt(3); alleyLight(); setRig(RIGS.alley); put(GM(), ZC.ROOF, { p: [0, 0, -6.2], ry: 180, ex: 'evil' }); const c = o.cam, g = o.tgt; look(V(...c).add(ZC.ROOF.position), V(...g).add(ZC.ROOF.position), o.fov || 50); ZC.zcLate(3, camera); return; } STREET.visible = true; streetLight(0); if (o.rig) setRig({ ...RIGS.street, ...o.rig }); const ids = ['aren', 'guard', 'fire', 'strong', 'thug1', 'thug2', 'thug3', 'gunman'];
  if (o.act) { const L = o.act, n = L.length, sp = o.sp ?? .85; ids.forEach((id) => put(CHARS[id], STREET, { p: [0, -50, -30], visible: false }));
    L.forEach((a, i) => { const id = o.who ? o.who[i % o.who.length] : ids[i % ids.length]; const pz = o.beats ? perform(o.lt, o.beats, { seed: i }) : typeof a === 'string' && POSES[a] && !o.faceOnly ? perform(5, [[0, a]], { seed: i, still: true }) : a.includes('|') ? { ex: a.split('|')[0], talk: a.split('|')[1] } : { ex: a };
      put(CHARS[id], STREET, { p: [(i - (n - 1) / 2) * sp, .18, -9], ry: o.ry ?? 0, ...pz, blink: false, still: true }); });
    const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); return; }
  ids.forEach((id, i) => put(CHARS[id], STREET, { p: [(i - 3.5) * .85, .18, -9], ry: o.ry ?? 0, ex: ['sly', 'angry', 'grinTeeth', 'confident', 'evil', 'sneaky', 'frown', 'calm'][i] }));
  const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); } };
