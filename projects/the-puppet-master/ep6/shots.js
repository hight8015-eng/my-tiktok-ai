// shots.js: THE PUPPET MASTER ep 5 (prefix from ep 4/ep 3) "ราชาแห่งเขตตะวันออก" (93.56 s) - times are real seconds, clocks run 1:1 (SP = 1)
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
import { LK, CHARS, OVL, lipAt, scribbleAt, headBall, beamAt, actPunch, actHit, impactAt, setRig, lightAt, pose, popAt, sparkAt, dustAt, debrisAt, smokeAt, tintAt, rainAt, shockAt, whisperAt, makeRope, updateRope } from './chars.js';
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
// ===================================================================== EP5 "หุ่นเชิดตัวแรก" (studio v8): Aren's hideout, Noah + three mind-resistant people, the power that shatters, the map of red dots
const mv = (name, lt, t0, o) => { const m = moveAt(name, lt, t0, o); delete m.phase; delete m.still; return m; };
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = keys.map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const kk = (o.kick || []).map(k => typeof k[0] === 'number' ? [k[0] + b0, k[1]] : k);
  const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: kk, mode: o.mode }, lt, t, { caps: TM.caps });
  look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll); return c; };
const wt = (w, fb, n = 1) => { try { return wordTime([w, n], TM); } catch (e) { return fb; } };
const say = (t, a, b) => t >= a && t < b ? talkAt(t) : 0;   // a character's mouth moves only on its own line
const TL = () => CHARS.tall, R1 = () => CHARS.res1, R2 = () => CHARS.res2, IN = () => CHARS.info, FT = () => CHARS.fight, RU = () => CHARS.runner;
const FL = .18;                                                   // floor height of the hideout (same as the street pavement)
// walk along a polyline at a speed, ease into the stop; returns a full pose (position, facing, gait). After the end: a living hold.
function walkP(C, id, lt, t, t0, pts, sp = .9, ex = 'stoic', seed = 1, extra = {}) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const T = L[L.length - 1] / sp + .35, at = (u) => { const s = L[L.length - 1] * eOut(clamp((u - t0) / T)); let i = 1; while (i < L.length - 1 && L[i] < s) i++;
    const k = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); return [lerp(pts[i - 1][0], pts[i][0], clamp(k)), lerp(pts[i - 1][1], pts[i][1], clamp(k))]; };
  const last = pts.length - 1, dir = Math.atan2(pts[last][0] - pts[last - 1][0], pts[last][1] - pts[last - 1][1]) / D2R;
  if (t > t0 + T + .6 || lt < 0) return live(lt, seed, { p: [pts[last][0], FL, pts[last][1]], ry: extra.ry ?? dir, ex, ...extra }, .8);
  const [x, z] = at(t), [x2, z2] = at(t + .05), ry = Math.hypot(x2 - x, z2 - z) > 1e-4 ? Math.atan2(x2 - x, z2 - z) / D2R : dir;
  return { p: [x, FL, z], ry, ex, ...walkAlong(t, at, { stride: .21, LK, s: C.spec.s, t0, id }), ...extra, ry }; }

// ---------------------------------------------------------------- the HIDEOUT (new set: a brick back room; walls x ±4.5, z -8..2.2, roof 4.2)
const HIDE = group({ p: [1200, 0, 0], parent: scene }); HIDE.visible = false;
const brick = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#4a3236'; x.fillRect(0, 0, w, h); const R = rng(51);
  for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) { const bx = c * 64 + (r % 2) * 32, by = r * 32; x.fillStyle = `rgb(${92 + R() * 30 | 0},${52 + R() * 18 | 0},${50 + R() * 16 | 0})`; x.fillRect(bx + 3, by + 3, 58, 26); }
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(20,14,18,${.08 + R() * .12})`; x.fillRect(R() * w, R() * h, 4 + R() * 40, 2 + R() * 10); } });
brick.wrapS = brick.wrapT = THREE.RepeatWrapping; brick.repeat.set(2.4, 1.2);
const wallM = toon('#ffffff', { map: brick }); wallM.color.set('#b49aa0');
const concM = toon('#4a4650'), darkM = toon('#26222c'), woodM = toon('#5a3e2a'), metalM = toon('#3a3e48');
const hbox = (w, h, d, p, m = wallM, par = HIDE) => mesh(rbox(w, h, d), m, { p, parent: par });
hbox(9.4, FL, 10.6, [0, FL / 2, -2.9], concM);                                                         // floor slab
mesh(new THREE.PlaneGeometry(9.4, 10.6), darkM, { p: [0, 4.2, -2.9], r: [90, 0, 0], parent: HIDE, cast: false });   // ceiling
hbox(.3, 4.2, 10.6, [-4.6, 2.1, -2.9]);                                                                // left wall
hbox(9.4, 4.2, .3, [0, 2.1, 2.3]);                                                                     // front wall (behind the usual camera)
// back wall with a wide window (x -1.9..1.9, y 1.25..3.25)
hbox(2.8, 4.2, .3, [-3.3, 2.1, -8.1]); hbox(2.8, 4.2, .3, [3.3, 2.1, -8.1]); hbox(3.8, 1.25, .3, [0, .625, -8.1]); hbox(3.8, .95, .3, [0, 3.725, -8.1]);
for (const x of [-1.9, -.63, .63, 1.9]) hbox(.08, 2.0, .12, [x, 2.25, -7.98], metalM); for (const y of [1.25, 2.25, 3.25]) hbox(3.9, .08, .12, [0, y, -7.98], metalM);
// right wall with the door opening (z -2.4..-.6, h 2.6)
hbox(.3, 4.2, 5.6, [4.6, 2.1, -5.2]); hbox(.3, 4.2, 2.8, [4.6, 2.1, .8]); hbox(.3, 1.6, 1.8, [4.6, 3.4, -1.5]);
const DOOR = hbox(.12, 2.6, 1.9, [4.42, 1.3 + FL / 2, -1.5], metalM); for (let i = 0; i < 5; i++) hbox(.04, .06, 1.8, [-.07, -.8 + i * .5, 0], darkM, DOOR);
const HDL = mesh(new THREE.PlaneGeometry(1.8, 2.6), basic('#8fb0ff', { transparent: true, opacity: .0, depthWrite: false }), { p: [4.9, 1.3 + FL, -1.5], r: [0, -90, 0], parent: HIDE, cast: false }); HDL.userData.noInk = true;
// the city outside the window: a skyline card (dark) + the same card with every window lit (the "eyes" of the city)
const skyTex = (lit) => canvasTex(1024, 512, (x, w, h) => { const R = rng(77); x.fillStyle = '#120e22'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a1236'); g.addColorStop(1, '#3a1e40'); x.fillStyle = g; x.fillRect(0, 0, w, h * .7);
  for (let b = 0; b < 26; b++) { const bw = 30 + R() * 60, bh = 120 + R() * 330, bx = R() * w, by = h - bh; x.fillStyle = `rgb(${18 + R() * 14 | 0},${14 + R() * 10 | 0},${30 + R() * 16 | 0})`; x.fillRect(bx, by, bw, bh);
    for (let j = by + 10; j < h - 8; j += 14) for (let i = bx + 5; i < bx + bw - 6; i += 10) { const on = lit ? R() < .78 : R() < .12; x.fillStyle = on ? (R() < .6 ? '#ffc070' : '#7ad0ff') : 'rgba(0,0,0,0)'; x.fillRect(i, j, 5, 7); } } });
const SKYD = mesh(new THREE.PlaneGeometry(30, 15), basic('#ffffff', { map: skyTex(false) }), { p: [0, 5.2, -22], parent: HIDE, cast: false }); SKYD.userData.noInk = true;
const SKYL = mesh(new THREE.PlaneGeometry(30, 15), basic('#ffffff', { map: skyTex(true), transparent: true, opacity: 0, depthWrite: false }), { p: [0, 5.2, -21.9], parent: HIDE, cast: false }); SKYL.userData.noInk = true;
const FLARES = []; for (let i = 0; i < 9; i++) { const s = Wd.glowSprite('#ff2a2a', 1.6, { opacity: 0 }); s.position.set(-10 + i * 2.5 + Math.sin(i * 7) * .8, 1.5 + (i * 37 % 5) * .9, -21.5); HIDE.add(s); FLARES.push(s); }
// lamp over the table
const LAMP = group({ p: [0, 4.2, -3.6], parent: HIDE }); cylBetween([0, 0, 0], [0, -1.15, 0], .012, darkM, LAMP, 6);
mesh(new THREE.ConeGeometry(.42, .34, 24, 1, true), toon('#2e3a34', { side: THREE.DoubleSide }), { p: [0, -1.23, 0], parent: LAMP }); mesh(new THREE.SphereGeometry(.1, 14, 10), basic('#fff0c8'), { p: [0, -1.33, 0], parent: LAMP, cast: false });
const LGLOW = Wd.glowSprite('#ffc070', 2.4, { opacity: .45 }); LGLOW.position.set(0, -1.35, 0); LAMP.add(LGLOW);
// the table + the map
const HTABLE = group({ p: [0, FL, -3.6], parent: HIDE }); mesh(rbox(2.1, .1, 1.15), woodM, { p: [0, .9, 0], parent: HTABLE }); for (const [x, z] of [[-.95, -.48], [.95, -.48], [-.95, .48], [.95, .48]]) mesh(rbox(.09, .88, .09), darkM, { p: [x, .44, z], parent: HTABLE });
const mapTex = canvasTex(1024, 704, (x, w, h) => { x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h); const R = rng(91);
  x.strokeStyle = '#7fb0c8'; x.lineWidth = 34; x.beginPath(); x.moveTo(-20, 520); x.bezierCurveTo(300, 420, 520, 640, 1040, 470); x.stroke();                               // river
  x.strokeStyle = '#b8ad98'; x.lineWidth = 3; for (let i = 0; i < 26; i++) { x.beginPath(); x.moveTo(R() * w, 0); x.lineTo(R() * w, h); x.stroke(); x.beginPath(); x.moveTo(0, R() * h); x.lineTo(w, R() * h); x.stroke(); }
  x.strokeStyle = '#6a5e50'; x.lineWidth = 9; [[0, 230, 1024, 260], [380, 0, 420, 704], [0, 600, 1024, 560], [760, 0, 700, 704]].forEach(([a, b, c, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); });
  x.fillStyle = 'rgba(90,70,60,.16)'; for (let i = 0; i < 60; i++) x.fillRect(R() * w, R() * h, 20 + R() * 50, 14 + R() * 40);
  x.fillStyle = '#3a3040'; x.font = '700 40px Prompt'; [['เขตตะวันออก', 560, 120], ['เขตเหนือ', 90, 110], ['ท่าเรือ', 120, 660], ['ตลาดมืด', 800, 380], ['ประตูใหญ่', 430, 470]].forEach(([s, a, b]) => x.fillText(s, a, b));
  x.strokeStyle = '#3a3040'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); x.font = '800 34px Prompt'; x.fillText('ZERO CITY', 24, 52); });
const MAP = group({ parent: HTABLE }); const MAPP = mesh(new THREE.PlaneGeometry(1.02, .7), toon('#ffffff', { map: mapTex, side: THREE.DoubleSide }), { r: [-90, 0, 0], parent: MAP, cast: false }); MAP.position.set(0, .956, .05); MAP.visible = false;
const DOTS = [[.32, -.21], [-.3, -.18], [.1, .06], [-.4, .14], [.38, .17], [-.05, -.24], [.2, -.04], [-.18, .02]].map(([x, z], i) => { const g = group({ parent: MAP });
  mesh(new THREE.CircleGeometry(.028, 20), basic('#e0202a'), { p: [0, .002, 0], r: [-90, 0, 0], parent: g, cast: false }); const r = mesh(new THREE.RingGeometry(.03, .04, 24), basic('#ff3040', { transparent: true, opacity: .7, depthWrite: false }), { p: [0, .003, 0], r: [-90, 0, 0], parent: g, cast: false });
  g.userData.ring = r; g.position.set(x, 0, z); g.visible = false; return g; });
const FOLD = mesh(rbox(.16, .02, .11), toon('#efe6d2'), { parent: HIDE, cast: false }); FOLD.visible = false;   // the folded map in Aren's hand
// the info corner: desk + monitor (scrolling lines) + file boxes
const monTex = canvasTex(256, 512, (x, w, h) => { x.fillStyle = '#062014'; x.fillRect(0, 0, w, h); const R = rng(33); x.font = '16px monospace'; for (let j = 0; j < 30; j++) { x.fillStyle = R() < .2 ? '#ff5a5a' : '#5fe0a0'; x.fillText(Array.from({ length: 18 }, () => '01ABCDEFX#'[R() * 10 | 0]).join(''), 8, 18 + j * 17); } });
monTex.wrapT = THREE.RepeatWrapping; monTex.repeat.set(1, .5);
const DESK = group({ p: [-3.0, FL, -7.4], parent: HIDE }); mesh(rbox(1.6, .08, .7), woodM, { p: [0, .78, 0], parent: DESK }); for (const x of [-.72, .72]) mesh(rbox(.08, .78, .6), darkM, { p: [x, .39, 0], parent: DESK });
mesh(rbox(.62, .44, .08), metalM, { p: [.1, 1.08, -.12], parent: DESK }); const MON = mesh(new THREE.PlaneGeometry(.54, .36), basic('#ffffff', { map: monTex }), { p: [.1, 1.08, -.075], parent: DESK, cast: false }); MON.userData.noInk = true;
const MGLOW = Wd.glowSprite('#5fe0a0', 1.3, { opacity: .3 }); MGLOW.position.set(.1, 1.08, .05); DESK.add(MGLOW);
for (let i = 0; i < 7; i++) mesh(rbox(.42, .3, .34), toon(['#8a7a5a', '#6a5a44', '#9a8a6a'][i % 3]), { p: [-4.1 + (i % 2) * .05, FL + .15 + i * .3 - (i > 3 ? 1.2 : 0), -6.6 + (i > 3 ? .5 : 0)], parent: HIDE });
const FILE = mesh(rbox(.24, .02, .32), toon('#d8c89a'), { parent: HIDE, cast: false }); FILE.visible = false;
// the fighter's corner: a heavy bag on a chain
const BAGG = group({ p: [3.2, 4.2, -6.6], parent: HIDE }); cylBetween([0, 0, 0], [0, -2.25, 0], .014, metalM, BAGG, 6);
mesh(new THREE.CylinderGeometry(.22, .22, 1.0, 18), toon('#7a2a2a'), { p: [0, -2.8, 0], parent: BAGG }); mesh(new THREE.CylinderGeometry(.225, .225, .08, 18), toon('#2a2a2a'), { p: [0, -2.33, 0], parent: BAGG });
// the runner's wall map (left wall) with a red route drawn on by the finger
const WALLMAP = mesh(new THREE.PlaneGeometry(1.3, .9), toon('#ffffff', { map: mapTex }), { p: [-4.43, 1.75, -2.6], r: [0, 90, 0], parent: HIDE, cast: false });
const ROUTEP = [[-.5, -.28], [-.3, -.2], [-.28, .02], [-.02, .05], [.05, .22], [.32, .2], [.4, -.05], [.56, -.1]];
const routeGeo = new THREE.BufferGeometry().setFromPoints(ROUTEP.map(([a, b]) => V(-4.41, 1.75 + b, -2.6 + a)));
const ROUTE = new THREE.Line(routeGeo, new THREE.LineBasicMaterial({ color: '#ff2a3a' })); ROUTE.userData.noInk = true; HIDE.add(ROUTE);
// crates
const RC = rng(5); for (let i = 0; i < 6; i++) hbox(.6 + RC() * .3, .5 + RC() * .3, .6, [(i < 3 ? -3.7 : 3.7) + RC() * .3, .35, (i < 3 ? .8 : 1.2) + (i % 3) * -.7], woodM);
// the shield the tall man's mind shows when the thread hits it + the vapour aura of the resistant
const SHIELD = mesh(new THREE.SphereGeometry(.42, 28, 20), basic('#9fd8ff', { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), { parent: scene, cast: false }); SHIELD.userData.noInk = true;
const AURAS = [0, 1, 2, 3].map(() => { const s = Wd.glowSprite('#8fd0ff', 1.1, { opacity: 0 }); scene.add(s); return s; });
const STR = [0, 1, 2].map(() => { const r = makeRope('#ff2a3a', .006, 14); r.material.emissive = new THREE.Color('#ff2a3a'); r.material.emissiveIntensity = 1; r.visible = false; scene.add(r); return r; });
const VOID = group({ p: [0, 0, -1200], parent: scene }); mesh(new THREE.CircleGeometry(4, 40), toon('#1a1420'), { p: [0, .01, 0], r: [-90, 0, 0], parent: VOID, cast: false }); VOID.visible = false;
function p5reset() { p4reset(); HIDE.visible = false; VOID.visible = false; MAP.visible = false; DOTS.forEach(d => d.visible = false); FOLD.visible = false; FILE.visible = false; SHIELD.material.opacity = 0;
  AURAS.forEach(a => a.material.opacity = 0); STR.forEach(r => r.visible = false); THREAD.visible = false; SKYL.material.opacity = 0; FLARES.forEach(f => f.material.opacity = 0); DOOR.position.z = -1.5; HDL.material.opacity = 0;
  routeGeo.setDrawRange(0, 0); BAGG.rotation.set(0, 0, 0); MAPP.scale.set(1, 1, 1); }
const RIG5 = { hide: { dir: [-.2, .9, .35], cel: .58, base: 1.0, key: ['#ffc070', .42], keySide: -1, fill: ['#6a7cff', .2], top: ['#ffd8a0', .18], rim: ['#7a9cff', .55], rimDir: [1, .3], rim2: ['#ff9a50', .3], shadow: .2, rimW: .007 } };
function hideLight(o = {}) { setRig({ ...RIG5.hide, ...(o.rig || {}) }); nightCity({ hemiI: 1.7, sunI: .6, fog: '#140e14', fogN: 12, fogF: 60, stars: 0, moon: 0, glowAmt: .1 });
  Wd.setShadowFocus(1200, 1, -3.6, 7); neonPt(0, HIDE.localToWorld(V(0, 2.3, -3.6)), '#ffbe6a', 7, 7); neonPt(1, HIDE.localToWorld(V(0, 2.4, -7.4)), '#6a86ff', 3.5, 8);
  neonPt(2, HIDE.localToWorld(V(-2.9, 1.3, -7.0)), '#5fe0a0', 1.1, 2.6); neonPt(3, HIDE.localToWorld(V(3.6, 2.2, -1.5)), '#8fb0ff', o.door ?? 0, 6);
  monTex.offset.y = (NOW * .25) % 1; LGLOW.material.opacity = .42 + .04 * Math.sin(NOW * 3); LAMP.rotation.z = .025 * Math.sin(NOW * .9); LAMP.rotation.x = .02 * Math.sin(NOW * .7 + 1); }
const HS = (id, t0, tr, fn, o = {}) => S(id, t0, tr, HIDE, (lt, t) => { p5reset(); HIDE.visible = true; hideLight(o.light || {}); fn(lt, t); }, { rain: false, push: 0, ...o });
// where everyone stands in the hideout (x, z)
const P5 = { aren: [-.2, -4.85], info: [-3.0, -6.7], fight: [3.2, -5.75], runner: [-3.7, -2.6], noah: [.2, -2.25], tall: [1.3, -1.95], res1: [-.95, -2.0], res2: [2.35, -1.75], tallC: [.95, -4.75] };
const VIS = (t) => t >= 30.76;                                                     // Noah's group is in the room from his entrance on
const ENT = (k) => [[5.6, -1.4], [3.6, -1.5], P5[k]];   // in through the door, then to the spot
function crew(lt, t, o = {}) {                                                       // Aren's three people at their stations (alive, never frozen)
  put(IN(), HIDE, live(lt, 21, { p: [P5.info[0], FL, P5.info[1]], ry: o.look ? 40 : 180, ex: 'focused', ...(o.info || {}) }, .7));
  put(FT(), HIDE, live(lt, 22, { p: [P5.fight[0], FL, P5.fight[1]], ry: o.look ? -60 : 180, ex: 'smug', ...(o.fight || {}) }, .7));
  put(RU(), HIDE, live(lt, 23, { p: [P5.runner[0], FL, P5.runner[1]], ry: o.look ? 60 : -90, ex: 'calm', ...(o.runner || {}) }, .7)); }
function guests(lt, t, o = {}) {                                                     // Noah + the three (after the entrance they stand across the table)
  if (!VIS(t)) return; const SET = t >= 35.0; const ent = (C, id, k, d, sd, ex) => { if (o[k] === false) return; if (!o[k] && k === 'tall' && t > 49.4) { put(C(), HIDE, live(lt, sd, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex }, .6)); return; } put(C(), HIDE, o[k] || (SET ? live(lt, sd, { p: [P5[k][0], FL, P5[k][1]], ry: 180, ex }, .7) : walkP(C(), id, lt, t, 32.45 + d * .6, ENT(k), 1.6, ex, sd, { ry: 180 }))); };
  put(NO(), HIDE, o.noah || (SET ? live(lt, 9, { p: [P5.noah[0], FL, P5.noah[1]], ry: 180, ex: 'stoic' }, .7) : walkP(NO(), 'noah', lt, t, 32.38, [[4.95, -1.5], [3.4, -1.6], P5.noah], 1.4, 'stoic', 9, { ry: 180 })));
  ent(TL, 'tall', 'tall', .25, 31, 'smug'); ent(R1, 'res1', 'res1', .55, 32, 'frown'); ent(R2, 'res2', 'res2', .85, 33, 'stoic'); }
const AREN = (lt, ex = 'calm', extra = {}) => live(lt, 1, { p: [P5.aren[0], FL, P5.aren[1]], ry: 0, ex, ...extra }, .8);
// the power: a red thread from Aren's head reaches a target; on `hit` it meets a shield and shatters into sparks
function thread(a, b, u) { THREAD.visible = u > 0; if (!THREAD.visible) return; const e = a.clone().lerp(b, clamp(u)); updateRope(THREAD, a, e, { sag: .02, t: NOW, sway: .01 }); }
function clash(lt, t0, hit, brk, A, B) {                                             // A, B world points; hit/brk local times
  const u = clamp((lt - t0) / Math.max(.05, hit - t0)); if (lt < brk) thread(A, B, eIn(u) * .97);
  SHIELD.position.copy(B); SHIELD.material.opacity = lt > hit - .05 ? .5 * Math.exp(-(lt - hit) * 2.2) * (lt < brk ? 1 : 1.4) : 0; SHIELD.scale.setScalar(1 + .25 * clamp((lt - hit) * 3));
  if (lt > hit && lt < brk) { sparkAt(A.clone().lerp(B, .95), .6 + .4 * Math.sin(lt * 40), .7); }
  if (lt >= brk) { const k = clamp((lt - brk) / .6); shockAt(B, k, .55, '#ffd0d8'); if (k < 1) for (let i = 0; i < 4; i++) sparkAt(A.clone().lerp(B, .55 + i * .11).add(V(0, -k * .3 * (i + 1) * .3, 0)), 1 - k, .9); } }

// ======================================================================== shots
// E01 HOOK "พลังของผม ใช้กับผู้ชายคนนี้ไม่ได้": the world drains, a red thread leaves Aren's head for the big man in the foreground and breaks
HS('E01', 0, 'cut', (lt, t) => { MIND = 1.6; mono(U(lt, .5));
  put(AR(), HIDE, live(lt, 1, { p: [P5.aren[0], FL, P5.aren[1]], ry: 30, ex: 'focused' }, .7)); put(TL(), HIDE, live(lt, 31, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: 'smug' }, .6));
  clash(lt, .3, 1.35, 2.2, headW(AR(), .15), headW(TL(), .1));
  camK(HIDE, [{ at: 0, pos: [-1.4, 1.6, -1.3], look: [.35, 1.8, -4.8], fov: 44 }, { at: .2, glide: 60, pos: [-1.2, 1.6, -1.5], look: [.35, 1.82, -4.8], fov: 42 }], lt, t, { kick: [[2.2, .5]] }); });
// E02 "หลังจากคืนนั้น โนอาห์ไม่ได้กลับไปหาวิกเตอร์": the rainy street, Noah turns his back on the way to Victor's warehouse and walks the other way
S('E02', 3.44, 'blur', STREET, (lt, t) => { p5reset(); streetLight(lt); MIND = 2.6;
  put(NO(), STREET, lt < 1.3 ? live(lt, 9, { p: [0, .18, -11], ry: 180, ex: 'stoic', ...turn(lt, .5, .7, 180, 235) }, .7) : walkP(NO(), 'noah', lt, t, 3.44 + 1.3, [[0, -11], [-1.2, -11.7], [-3.0, -12.8]], .55, 'stoic', 9));
  camK(STREET, [{ at: 0, pos: [1.2, 2.4, -5.6], look: [0, 1.3, -11.4], fov: 40 }, { at: .3, glide: 96, pos: [-.3, 2.1, -6.6], look: [-1.3, 1.25, -11.9], fov: 38 }], lt, t); });
// E03 "และไม่ได้มาเข้าร่วมกับผม": Aren on the rooftop, his back to us, watching the street below
S('E03', 7.5, 'cut', ROOF, (lt, t) => { p5reset(); alleyLight(); setRig(RIGS.alley); MIND = 2.4;
  put(AR(), ROOF, live(lt, 1, { p: [0, 0, -6.2], ry: 180, ex: 'calm', head: [10, 0, 0] }, .7));
  camK(ROOF, [{ at: 0, pos: [1.9, 2.3, -2.3], look: [0, 1.3, -7.6], fov: 42 }, { at: .2, glide: 70, pos: [1.4, 2.2, -2.8], look: [0, 1.3, -7.8], fov: 40 }], lt, t); });
// E04 "ผมปล่อยเขาไป": his face; the eyes close, a breath
S('E04', 9.6, 'cut', ROOF, (lt, t) => { p5reset(); alleyLight(); setRig(RIGS.alley); MIND = 1.7;
  put(AR(), ROOF, live(lt, 1, { p: [0, 0, -6.2], ry: 165, ex: lt > .45 ? 'sleepy' : 'calm', head: [6, -4, 0] }, .8));
  camK(ROOF, [{ at: 0, pos: [-.7, 1.62, -8.7], look: [0, 1.58, -6.2], fov: 36 }, { at: .1, glide: 40, pos: [-.55, 1.62, -8.55], look: [0, 1.6, -6.2], fov: 35 }], lt, t); });
// E05 "เพราะคนที่ถูกบังคับให้ภักดี ทรยศได้ทุกเมื่อ": a puppet on three red strings in the dark; on "ทรยศ" the strings snap and the puppet turns
S('E05', 10.58, 'cut', VOID, (lt, t) => { p5reset(); VOID.visible = true; setRig({ ...RIGS.alley, base: .95, key: ['#ff6a78', .45], keySide: 1, fill: ['#6a5aff', .18], rim: ['#ff2a3a', .85], rim2: ['#ff2a3a', .5] }); nightCity({ hemiI: 1.2, sunI: .3, fog: '#08060c', fogN: 4, fogF: 16, stars: 0, moon: 0, glowAmt: 0 }); MIND = 2.2;
  const snap = 1.95, C = NO(); put(C, VOID, live(lt, 9, { p: [0, .02 + .1 * clamp(1 - (lt - snap) * 3), 0], ry: lt < snap + .2 ? 0 : 0, ex: lt < snap ? 'dazed' : 'sinister', hR: [.34, .5, .05], hL: [-.34, .5, .05], ...(lt > snap + .3 ? { head: [0, -18, 0] } : {}) }, .6));
  lightAt(VOID.localToWorld(V(0, 4, -1)), '#ff2a3a', 3, .5); neonPt(0, VOID.localToWorld(V(0, 4.5, 1)), '#ff3040', 5, 8);
  const tips = [hw(C, 1), hw(C, -1), headW(C, .25)];
  STR.forEach((r, i) => { const top = VOID.localToWorld(V([.5, -.5, 0][i], 5.5, 0)), cut = snap + i * .12; r.visible = lt < cut + .5;
    if (lt < cut) updateRope(r, top, tips[i], { sag: .01, t: NOW, sway: .02 }); else { const k = clamp((lt - cut) / .5); updateRope(r, top, top.clone().lerp(tips[i], .5 - .4 * k), { sag: .2 * k, t: NOW }); if (k < .3) sparkAt(top.clone().lerp(tips[i], .5), 1 - k * 3, .8); } });
  camK(VOID, [{ at: 0, pos: [0, 1.4, 4.2], look: [0, 1.5, 0], fov: 40 }, { at: .2, glide: 120, pos: [.5, 1.5, 3.0], look: [0, 1.55, 0], fov: 38 }], lt, t, { kick: [[snap, .6]] }); }, { rain: false });
// E06 "ผมเริ่มรวบรวมคนของผมเอง": the hideout; Aren bent over the table under the lamp, his people at their corners
HS('E06', 14.58, 'blur', (lt, t) => { MIND = 2.6; put(AR(), HIDE, AREN(lt, 'focused', { lean: 16, head: [14, 0, 0], hR: [.28, .3, .3], hL: [-.28, .3, .3] })); crew(lt, t);
  camK(HIDE, [{ at: 0, pos: [2.7, 2.2, 1.5], look: [-.2, 1.35, -4.8], fov: 46 }, { at: .2, glide: 80, pos: [1.9, 1.85, .2], look: [-.2, 1.4, -4.8], fov: 44 }], lt, t); });
// E07 "บางคนมีข้อมูล": the info man (C10) at the monitor, flipping a file; green screen light on his face
HS('E07', 16.92, 'cut', (lt, t) => { MIND = 1.8; crew(lt, t, { info: { ry: 165, ...perform(lt, [[0, 'thinking'], [.9, 'point']], { seed: 4 }) } });
  camK(HIDE, [{ at: 0, pos: [-1.2, 1.5, -6.9], look: [-3.0, 1.6, -6.7], fov: 44 }, { at: .1, glide: 60, pos: [-1.35, 1.52, -7.0], look: [-3.0, 1.62, -6.7], fov: 42 }], lt, t); });
// E08 "บางคนมีพลังต่อสู้": the fighter (C05) hits the heavy bag twice; it swings, dust jumps off it
HS('E08', 18.62, 'cut', (lt, t) => { MIND = 2.0; const h1 = .45, h2 = 1.25, p = actPunch(lt, lt < .95 ? h1 : h2, { side: lt < .95 ? 1 : -1 });
  put(FT(), HIDE, { p: [P5.fight[0], FL, P5.fight[1]], ry: 180, ex: 'angry', ...p });
  const sw = (a) => a > 0 ? .22 * Math.exp(-a * 2.2) * Math.sin(a * 6.5) : 0; BAGG.rotation.x = -(sw(lt - h1) + sw(lt - h2) * 1.2);
  [h1, h2].forEach(h => dustAt(HIDE.localToWorld(V(3.2, 1.45, -6.4)), (lt - h) / .5, .8));
  camK(HIDE, [{ at: 0, pos: [1.6, 1.5, -7.5], look: [3.15, 1.45, -5.85], fov: 42 }, { at: .2, glide: 50, pos: [1.75, 1.48, -7.4], look: [3.15, 1.48, -5.85], fov: 40 }], lt, t, { kick: [[h1, .5], [h2, .8]] }); });
// E09 "บางคนรู้ทางหนีทุกซอกในเมือง": the runner (C06) traces an escape route on the wall map; the red line follows his finger
HS('E09', 20.82, 'cut', (lt, t) => { MIND = 1.6; const u = clamp((lt - .2) / 1.9); routeGeo.setDrawRange(0, Math.max(2, Math.ceil(u * ROUTEP.length)));
  const tip = ROUTEP[Math.min(ROUTEP.length - 1, Math.floor(u * (ROUTEP.length - 1)))];
  crew(lt, t, { runner: { ry: -90, hR: [.36, .62 + tip[1] * .5, .45], ex: 'sly' } });
  camK(HIDE, [{ at: 0, pos: [-2.0, 1.7, -.6], look: [-4.1, 1.65, -2.75], fov: 42 }, { at: .1, glide: 90, pos: [-2.3, 1.72, -.9], look: [-4.2, 1.68, -2.65], fov: 38 }], lt, t); });
// E10 "ผมไม่ได้ต้องการกองทัพ": wide and high: four people in an empty room
HS('E10', 23.14, 'cut', (lt, t) => { MIND = 2.6; put(AR(), HIDE, AREN(lt, 'calm')); crew(lt, t, { look: true }); routeGeo.setDrawRange(0, ROUTEP.length);
  camK(HIDE, [{ at: 0, pos: [3.4, 2.9, 1.7], look: [-.6, 1.0, -4.6], fov: 50 }, { at: .1, glide: 50, pos: [3.6, 3.1, 1.9], look: [-.6, 1.0, -4.7], fov: 52 }], lt, t); });
// E11 "ผมต้องการตา ที่มองเห็นทั้งเมือง": past Aren to the window; the city's windows light up one after another (eyes)
HS('E11', 25.28, 'cut', (lt, t) => { MIND = 1.5; put(AR(), HIDE, live(lt, 1, { p: [-.6, FL, -6.8], ry: 180, ex: 'calm' }, .7)); SKYL.material.opacity = clamp((lt - .6) / 2.0);
  camK(HIDE, [{ at: 0, pos: [.6, 1.75, -3.9], look: [-.6, 1.8, -8], fov: 44 }, { at: .1, glide: 100, pos: [.45, 1.75, -7.4], look: [.2, 2.3, -16], fov: 50 }], lt, t); });
// E12 "แต่ผมประเมินบางอย่างผิดไป": lightning; Aren's head turns to the door
HS('E12', 28.48, 'cut', (lt, t) => { MIND = 1.7; const fl = Math.max(0, Math.exp(-(lt - .15) * 9) * (lt > .15 ? 1 : 0)) + .5 * Math.max(0, Math.exp(-(lt - .42) * 12) * (lt > .42 ? 1 : 0));
  tintAt('#dfe6ff', fl * .55); SKYL.material.opacity = 1;
  put(AR(), HIDE, live(lt, 1, { p: [-.6, FL, -6.8], ry: lt < .7 ? 180 : 180 - 95 * U(lt - .7, .45), ex: lt < .7 ? 'calm' : 'suspicious' }, .7));
  camK(HIDE, [{ at: 0, pos: [1.5, 1.62, -4.1], look: [-.6, 1.62, -6.8], fov: 38 }], lt, t, { push: .25 }); });
// E13 "โนอาห์กลับมาอีกครั้ง": the door slides open on the rain; Noah stands in it, backlit
HS('E13', 30.76, 'cut', (lt, t) => { MIND = 2.4; const op = U(lt, .6); DOOR.position.z = -1.5 + 1.9 * op; HDL.material.opacity = .85 * op;
  put(NO(), HIDE, live(lt, 9, { p: [4.95, FL, -1.5], ry: -90, ex: 'stoic' }, .7)); setRig({ ...RIG5.hide, rim: ['#9fc0ff', 1.0], rim2: ['#9fc0ff', .6], rimDir: [-1, .3] });
  camK(HIDE, [{ at: 0, pos: [.6, 1.45, -2.4], look: [4.8, 1.5, -1.5], fov: 40 }, { at: .3, glide: 60, pos: [1.0, 1.45, -2.3], look: [4.8, 1.55, -1.5], fov: 38 }], lt, t); }, { light: { door: 6 } });
// E14 "คราวนี้พร้อมคนอีกสามคน": wide: Noah walks in, three more step through the door behind him, the tall one last and biggest
HS('E14', 32.38, 'cut', (lt, t) => { MIND = 2.6; DOOR.position.z = .4; HDL.material.opacity = .85; put(AR(), HIDE, AREN(lt, 'suspicious', { ry: 40 })); guests(lt, t); crew(lt, t, { look: true });
  camK(HIDE, [{ at: 0, pos: [-3.1, 1.55, -5.4], look: [2.4, 1.45, -1.6], fov: 50 }, { at: .1, glide: 90, pos: [-2.9, 1.55, -5.7], look: [1.4, 1.5, -1.9], fov: 48 }], lt, t); }, { light: { door: 6 } });
// E15 "ทุกคนมีพลังต้านการควบคุมจิตใจ": a slow pan across the four faces; a cold aura breathes around each head
HS('E15', 35.02, 'cut', (lt, t) => { MIND = 2.0; DOOR.position.z = .4; HDL.material.opacity = .85; guests(lt, t);
  [NO, TL, R1, R2].forEach((C, i) => { const a = AURAS[i]; a.position.copy(headW(C(), .05)); a.material.opacity = .32 * clamp((lt - .2 - i * .35) / .5) * (.85 + .15 * Math.sin(NOW * 3 + i)); });
  camK(HIDE, [{ at: 0, pos: [-1.5, 1.65, -5.0], look: [-1.05, 1.75, -2.0], fov: 36 }, { at: .05, glide: 100, pos: [2.0, 1.85, -5.1], look: [2.3, 1.75, -1.7], fov: 36 }], lt, t); }, { light: { door: 6 } });
// E16 "ฉันรู้แล้วว่าแกทำอะไร": Noah speaks, low and close
HS('E16', 37.7, 'cut', (lt, t) => { MIND = 1.7; DOOR.position.z = .4; guests(lt, t, { noah: live(lt, 9, { p: [P5.noah[0], FL, P5.noah[1]], ry: 180, ex: 'frown', talk: talkAt(t) }, .8) });
  camK(HIDE, [{ at: 0, pos: [.45, 1.38, -4.6], look: [.2, 1.72, -2.25], fov: 36 }, { at: .1, glide: 40, pos: [.4, 1.4, -4.45], look: [.2, 1.74, -2.25], fov: 34 }], lt, t); }, { light: { door: 6 } });
// E17 "แกไม่ได้ควบคุมคน แกควบคุมสถานการณ์": over Noah's shoulder; Aren does not move
HS('E17', 39.86, 'cut', (lt, t) => { MIND = 2.2; DOOR.position.z = .4; put(AR(), HIDE, AREN(lt, 'stoic'));
  guests(lt, t, { noah: live(lt, 9, { p: [P5.noah[0], FL, P5.noah[1]], ry: 180, ex: 'frown', talk: talkAt(t), ...perform(lt, [[0, 'neutral'], [1.6, 'point']], { seed: 9 }) }, .8) });
  camK(HIDE, [{ at: 0, pos: [1.35, 2.2, -.4], look: [-.2, 1.6, -4.85], fov: 32 }, { at: .2, glide: 60, pos: [1.15, 2.18, -.6], look: [-.2, 1.62, -4.85], fov: 30 }], lt, t); }, { light: { door: 6 } });
// E18 "ผมไม่ตอบ เพราะเขาเข้าใจถูกแค่ครึ่งเดียว": Aren close, the corner of the mouth moves
HS('E18', 43.7, 'cut', (lt, t) => { MIND = 1.6; put(AR(), HIDE, AREN(lt, lt < 1.4 ? 'stoic' : 'sly'));
  camK(HIDE, [{ at: 0, pos: [-.6, 1.6, -2.45], look: [-.2, 1.62, -4.85], fov: 36 }, { at: .2, glide: 30, pos: [-.45, 1.62, -2.6], look: [-.2, 1.64, -4.85], fov: 34 }], lt, t); });
// E19 "ชายร่างสูงคนหนึ่งเดินเข้ามาประชิด": the tall man walks round the table end to Aren; low angle, his size against Aren
HS('E19', 46.98, 'cut', (lt, t) => { MIND = 2.4; DOOR.position.z = .4; put(AR(), HIDE, AREN(lt, 'calm', { ry: lt > 1.4 ? 70 * U(lt - 1.4, .5) : 0 }));
  guests(lt, t, { tall: walkP(TL(), 'tall', lt, t, 47.1, [P5.tall, [1.8, -2.7], [1.75, -4.4], P5.tallC], .95, 'smug', 31, { ry: -100 }) });
  camK(HIDE, [{ at: 0, pos: [-2.7, 1.15, -2.9], look: [.7, 1.85, -3.8], fov: 46 }, { at: .1, glide: 80, pos: [-2.6, 1.1, -3.2], look: [.5, 1.9, -4.6], fov: 44 }], lt, t); }, { light: { door: 6 } });
// E20 "ผมส่งความคิดเข้าไป": the power: the world drains to grey, Aren's red rim, the thread leaves his head
HS('E20', 49.56, 'cut', (lt, t) => { MIND = 1.6; mono(U(lt, .4)); put(AR(), HIDE, AREN(lt, 'focused', { ry: 70 })); put(TL(), HIDE, live(lt, 31, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: 'smug' }, .6));
  scribbleAt(AR(), (lt - .3) / .5, .14); thread(headW(AR(), .15), headW(TL(), .1), eIn(clamp((lt - .7) / 1.6)) * .55);
  camK(HIDE, [{ at: 0, pos: [-.8, 1.6, -2.5], look: [-.2, 1.64, -4.85], fov: 36 }, { at: .2, glide: 40, pos: [-.65, 1.6, -2.7], look: [-.1, 1.68, -4.85], fov: 33 }], lt, t); });
// E21 "แต่มันชนอะไรบางอย่าง แล้วแตกกระจาย": profile two-shot; the thread meets a cold shield on "ชน" and bursts on "แตกกระจาย"
HS('E21', 51.44, 'cut', (lt, t) => { MIND = 2.0; const hit = wt('ชน', 51.5) + .4 - 51.44, brk = wt('แตกกระจาย', 52.9) - 51.44; mono(1 - U(lt - brk - .4, .5));
  put(AR(), HIDE, AREN(lt, 'focused', { ry: 70 })); put(TL(), HIDE, live(lt, 31, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: lt < brk ? 'stoic' : 'smug' }, .6));
  clash(lt, -.5, hit, brk, headW(AR(), .15), headW(TL(), .1));
  camK(HIDE, [{ at: 0, pos: [.35, 1.75, -.7], look: [.35, 1.8, -4.8], fov: 44 }, { at: .3, glide: 50, pos: [.35, 1.74, -.9], look: [.35, 1.82, -4.8], fov: 42 }], lt, t, { kick: [[brk, .8]] }); });
// E22 "เขายิ้ม / พลังของแก ใช้กับฉันไม่ได้หรอก": the tall man smiles and leans down over Aren
HS('E22', 54.3, 'cut', (lt, t) => { MIND = 1.8; const ln = U(lt - .6, .8);
  put(AR(), HIDE, AREN(lt, 'calm', { ry: 70 })); put(TL(), HIDE, live(lt, 31, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: lt < .6 ? 'grinTeeth' : 'smug', lean: 16 * ln, head: [14 * ln, 0, 0], talk: say(t, 54.9, 57.7) }, .6));
  camK(HIDE, [{ at: 0, pos: [-1.9, 1.3, -2.6], look: [.85, 1.95, -4.75], fov: 44 }, { at: .2, glide: 50, pos: [-1.75, 1.28, -2.75], look: [.8, 1.92, -4.75], fov: 42 }], lt, t); });
// E23 "ผมรู้": Aren, calm
HS('E23', 57.68, 'cut', (lt, t) => { MIND = 1.6; put(AR(), HIDE, AREN(lt, 'calm', { ry: 60, talk: say(t, 57.98, 58.6), head: [-8, 0, 0] }));
  camK(HIDE, [{ at: 0, pos: [1.2, 1.85, -2.2], look: [-.2, 1.62, -4.85], fov: 34 }], lt, t, { push: .3 }); });
// E24 "เขาชะงักไปเล็กน้อย / เพราะคำนั้นแปลว่า": the tall man flinches a little; the others turn their heads
HS('E24', 58.56, 'cut', (lt, t) => { MIND = 2.0; put(AR(), HIDE, AREN(lt, 'calm', { ry: 70 }));
  put(TL(), HIDE, { ...live(lt, 31, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: lt < .2 ? 'smug' : 'shocked' }, .6), ...mv('flinch', lt, .2) });
  guests(lt, t, { tall: false, noah: live(lt, 9, { p: [P5.noah[0], FL, P5.noah[1]], ry: 180 + 25 * U(lt - .6, .4), ex: 'suspicious' }, .7) });
  camK(HIDE, [{ at: 0, pos: [3.2, 1.8, -2.2], look: [.95, 1.95, -4.75], fov: 40 }, { at: .4, glide: 70, pos: [2.9, 2.1, -3.3], look: [.3, 1.75, -4.4], fov: 46 }], lt, t); }, { light: { door: 6 } });
// E25 "ผมไม่เคยคิดจะควบคุมเขาตั้งแต่แรก": the camera circles the two of them
HS('E25', 62.34, 'cut', (lt, t) => { MIND = 2.0; put(AR(), HIDE, AREN(lt, 'sly', { ry: 70 })); put(TL(), HIDE, live(lt, 31, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: 'suspicious' }, .6));
  const a = -.9 + 1.5 * U(lt, 2.6, eSine), c = [.2, 1.7, -4.85]; camK(HIDE, [{ at: 0, pos: [c[0] + 3.0 * Math.sin(a), 1.7, c[2] + 3.0 * Math.cos(a)], look: c, fov: 40 }], lt, t, { push: 0 }); });
// E26 "ผมหยิบกระดาษแผ่นหนึ่งออกมา / แผนที่ทั้งเมือง": the folded paper from his coat, opened on the table
HS('E26', 64.92, 'cut', (lt, t) => { MIND = 2.0; const take = U(lt - .2, .6), open = U(lt - 1.3, .8); guests(lt, t); crew(lt, t, { look: true });
  put(AR(), HIDE, AREN(lt, 'calm', { lean: 12 * open, hR: lp([.2, .5, .25], [.25, .3, .45], take), head: [10 * open, 0, 0] }));
  if (open < .05) { FOLD.visible = take > 0; FOLD.position.copy(hw(AR(), 1)); } else { MAP.visible = true; MAPP.scale.set(Math.max(.15, open), Math.max(.15, eOut(open)), 1); }
  camK(HIDE, [{ at: 0, pos: [.9, 2.3, -2.75], look: [-.15, 1.3, -4.4], fov: 44 }, { at: .4, glide: 70, pos: [.6, 2.5, -2.9], look: [0, 1.05, -3.75], fov: 42 }], lt, t); }, { light: { door: 6 } });
// E27 "พร้อมจุดสีแดง ทุกที่ที่ความขัดแย้งกำลังจะระเบิด": top-down on the map; red dots appear one by one, the last pulses on "ระเบิด"
HS('E27', 68.2, 'cut', (lt, t) => { MIND = 0; MAP.visible = true; const tb = wt('ระเบิด', 71.6) - 68.2;
  DOTS.forEach((d, i) => { const at = .15 + i * (tb - .15) / (DOTS.length - 1); d.visible = lt > at; const a = lt - at; d.scale.setScalar(a > 0 ? 1 + .6 * Math.exp(-a * 6) * (i === DOTS.length - 1 ? 2.5 : 1) : 1);
    d.userData.ring.material.opacity = a > 0 ? .7 * Math.max(0, 1 - a * .8) : 0; d.userData.ring.scale.setScalar(1 + a * 2.5); });
  camK(HIDE, [{ at: 0, pos: [0, 2.7, -3.52], look: [0, 1.13, -3.55], fov: 44 }, { at: .1, glide: 40, pos: [.04, 2.45, -3.53], look: [0, 1.13, -3.55], fov: 42 }], lt, t, { kick: [[tb, .7]] }); });
// E28 "พวกคุณคิดว่าผมกำลังสร้างกองทัพเหรอ": Aren looks up from the map at the four of them
HS('E28', 72.06, 'cut', (lt, t) => { MIND = 2.0; MAP.visible = true; DOTS.forEach(d => d.visible = true); guests(lt, t);
  put(AR(), HIDE, AREN(lt, 'calm', { lean: 8 * (1 - U(lt, .6)), talk: talkAt(t) }));
  camK(HIDE, [{ at: 0, pos: [-.4, 1.85, -1.3], look: [-.2, 1.6, -4.85], fov: 36 }, { at: .2, glide: 40, pos: [-.4, 1.82, -1.5], look: [-.2, 1.62, -4.85], fov: 33 }], lt, t); }, { light: { door: 6 } });
// E29 "เปล่า": Aren close / "ผมกำลังทำให้ทุกฝ่ายในเมืองนี้ หันมาสู้กันเอง": through the window, red flares wake across the city
HS('E29', 74.94, 'cut', (lt, t) => { const c = .8; if (lt < c) { MIND = 1.6; put(AR(), HIDE, AREN(lt, 'sly', { talk: talkAt(t) }));
    camK(HIDE, [{ at: 0, pos: [-.4, 1.62, -2.45], look: [-.2, 1.66, -4.85], fov: 34 }], lt, t, { push: .3 }); return; }
  MIND = 0; SKYL.material.opacity = 1; FLARES.forEach((f, i) => { const a = lt - c - .3 - i * .36; f.material.opacity = a > 0 ? (.75 + .25 * Math.sin(NOW * 7 + i)) * clamp(a * 3) : 0; f.scale.setScalar(1.6 * (1 + .5 * Math.exp(-Math.max(0, a) * 4))); });
  camK(HIDE, [{ at: c, pos: [0, 1.9, -8.7], look: [0, 3.2, -22], fov: 52 }, { at: c + .1, glide: 100, pos: [0, 2.0, -9.2], look: [-1, 3.0, -22], fov: 46 }], lt, t); });
// E30 "โนอาห์มองแผนที่ แล้วเงยหน้าขึ้น / แกจะเริ่มเมื่อไร": Noah looks down at the map, then up at Aren and asks
HS('E30', 79.14, 'cut', (lt, t) => { MIND = 1.9; MAP.visible = true; DOTS.forEach(d => d.visible = true); const up = wt('เงยหน้าขึ้น', 80.7) + .3 - 79.14;
  guests(lt, t, { noah: live(lt, 9, { p: [P5.noah[0], FL, P5.noah[1]], ry: 180, ex: lt < up ? 'focused' : 'suspicious', head: [lt < up ? 11 : 11 - 19 * U(lt - up, .4), 0, 0], talk: say(t, 82.0, 83.2) }, .8) });
  camK(HIDE, [{ at: 0, pos: [-.1, 1.42, -4.9], look: [.2, 1.6, -2.25], fov: 38 }, { at: .2, glide: 50, pos: [0, 1.44, -4.7], look: [.2, 1.68, -2.25], fov: 36 }], lt, t); }, { light: { door: 6 } });
// E31 "มันเริ่มไปแล้ว": Aren to camera; behind him, through the window, the first red light bursts over the city
HS('E31', 83.44, 'cut', (lt, t) => { MIND = 1.7; SKYL.material.opacity = 1; put(AR(), HIDE, AREN(lt, 'sly', { talk: talkAt(t) }));
  FLARES.forEach((f, i) => { f.material.opacity = .8; f.scale.setScalar(1.6); }); const b = lt - .9; if (b > 0) { const f = FLARES[4]; f.scale.setScalar(1.6 + 5 * eOut(clamp(b / .6))); f.material.opacity = 1 - .5 * clamp(b / 1.5); }
  camK(HIDE, [{ at: 0, pos: [-.1, 1.62, -2.2], look: [-.2, 1.7, -4.85], fov: 38 }, { at: .1, glide: 60, pos: [-.15, 1.63, -2.45], look: [-.2, 1.72, -4.85], fov: 35 }], lt, t); });

export function initShots(timing) { TM.env = timing.env; TM.vis = timing.vis; TM.caps = timing.caps; for (let i = 0; i < SHOTS.length; i++) SHOTS[i].t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t0 : timing.end; }
export function runShot(sh, t) { reset(t); sh.fn(t - sh.t0, t); }
export const WHITEK = { k: 0 };
export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(55); p5reset(); HIDE.visible = true; NOW = 55; hideLight({ door: 6 }); MIND = 0;
  const m = o.mode || 'clash', at = (c, g, f) => look(V(...(o.cam || c)).add(HIDE.position), V(...(o.tgt || g)).add(HIDE.position), o.fov || f);
  if (m === 'grin') {            // A EMOTIONAL: the tall man's grin fills the frame from below; Aren's spiky head small in the corner; red power rim
    mono(.35); setRig({ ...RIG5.hide, rim: ['#ff2a3a', .9], rim2: ['#ff2a3a', .5], key: ['#ffc070', .5] });
    put(AR(), HIDE, { p: [P5.aren[0], FL, P5.aren[1]], ry: 70, ex: 'calm' }); put(TL(), HIDE, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -110, ex: 'grinTeeth', head: [8, 0, 0] });
    at([-.7, 1.35, -2.95], [.95, 2.12, -4.75], 40); return; }
  if (m === 'map') {             // B MYSTERY: the map of red dots in the foreground, Aren's sly face above it in the lamp light, one red light outside
    MAP.visible = true; DOTS.forEach((d, i) => { d.visible = true; d.scale.setScalar(i === 7 ? 1.8 : 1.2); d.userData.ring.material.opacity = .6; d.userData.ring.scale.setScalar(1.8); });
    SKYL.material.opacity = 1; FLARES.forEach(f => { f.material.opacity = .85; f.scale.setScalar(2.2); });
    put(AR(), HIDE, { p: [P5.aren[0], FL, P5.aren[1]], ry: 0, ex: 'sly', lean: 10, head: [8, 0, 0], hR: [.25, .3, .45], hL: [-.25, .3, .45] });
    at([.1, 1.3, -2.75], [-.2, 1.62, -4.85], 50); return; }
  // C SCALE + CLASH (default): the big man grins over Aren, the red thread meets the blue shield between them
  mono(o.mono ?? .45);
  put(AR(), HIDE, { p: [P5.aren[0], FL, P5.aren[1]], ry: 70, ex: o.aex || 'calm' }); put(TL(), HIDE, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: o.tex || 'grinTeeth', lean: 14, head: [12, 0, 0] });
  scene.updateMatrixWorld(true); clash(o.lt ?? .85, -.5, .6, 1.0, headW(AR(), .15), headW(TL(), .1));
  at([-1.5, 1.35, -2.4], [.3, 2.25, -4.8], 46); } };
export const BENCH = { id: 'BENCH', t0: 0, fn: (lt, t, o = {}) => { reset(0); if (o.roof) { ZC.ROOF.visible = true; ZC.roofAt(3); alleyLight(); setRig(RIGS.alley); put(GM(), ZC.ROOF, { p: [0, 0, -6.2], ry: 180, ex: 'evil' }); const c = o.cam, g = o.tgt; look(V(...c).add(ZC.ROOF.position), V(...g).add(ZC.ROOF.position), o.fov || 50); ZC.zcLate(3, camera); return; } STREET.visible = true; streetLight(0); if (o.rig) setRig({ ...RIGS.street, ...o.rig }); const ids = ['aren', 'guard', 'fire', 'strong', 'thug1', 'thug2', 'thug3', 'gunman'];
  if (o.act) { const L = o.act, n = L.length, sp = o.sp ?? .85; ids.forEach((id) => put(CHARS[id], STREET, { p: [0, -50, -30], visible: false }));
    L.forEach((a, i) => { const id = o.who ? o.who[i % o.who.length] : ids[i % ids.length]; const pz = o.beats ? perform(o.lt, o.beats, { seed: i }) : typeof a === 'string' && POSES[a] && !o.faceOnly ? perform(5, [[0, a]], { seed: i, still: true }) : a.includes('|') ? { ex: a.split('|')[0], talk: a.split('|')[1] } : { ex: a };
      put(CHARS[id], STREET, { p: [(i - (n - 1) / 2) * sp, .18, -9], ry: o.ry ?? 0, ...pz, blink: false, still: true }); });
    const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); return; }
  ids.forEach((id, i) => put(CHARS[id], STREET, { p: [(i - 3.5) * .85, .18, -9], ry: o.ry ?? 0, ex: ['sly', 'angry', 'grinTeeth', 'confident', 'evil', 'sneaky', 'frown', 'calm'][i] }));
  const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); } };
