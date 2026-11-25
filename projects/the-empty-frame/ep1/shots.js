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
import { loadMocap, mocapPose } from './mocap.js';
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
const L1S = [0.0, 2.0, 4.28, 7.08, 9.32, 12.84, 14.56, 16.72, 18.16, 20.4, 22.5, 23.64, 26.54, 29.0, 30.84, 33.66, 36.82, 38.18, 40.2, 41.96, 43.92, 50.44, 52.84, 57.28, 60.66, 64.16, 71.16, 74.58, 77.0, 82.18, 86.86, 89.48, 93.42, 94.94, 98.2, 101.16, 103.84, 106.84, 109.6, 111.48, 114.3, 117.7, 119.16], TEND = 124.27, CAPT1 = [0.0, 0.81, 2.0, 2.89, 3.38, 4.28, 5.14, 6.18, 7.08, 7.93, 9.32, 9.97, 11.02, 11.45, 12.84, 13.31, 14.56, 15.2, 16.72, 18.16, 19.25, 20.4, 21.11, 21.47, 22.5, 22.78, 23.64, 24.42, 24.84, 26.54, 27.07, 27.58, 29.0, 29.52, 30.84, 31.94, 32.34, 33.66, 34.21, 35.27, 36.82, 37.51, 38.18, 39.06, 40.2, 40.84, 41.96, 43.03, 43.92, 44.77, 45.44, 46.9, 48.36, 50.44, 51.16, 51.69, 52.84, 53.93, 54.31, 54.72, 56.04, 57.28, 57.86, 59.06, 59.55, 60.66, 61.79, 62.64, 64.16, 65.26, 66.24, 68.1, 69.14, 71.16, 72.35, 73.11, 74.58, 75.53, 76.68, 77.0, 78.17, 78.91, 80.15, 82.18, 83.35, 84.03, 85.36, 86.86, 87.57, 88.22, 89.48, 90.01, 91.24, 91.85, 93.42, 94.94, 95.72, 97.03, 98.2, 99.36, 100.15, 101.16, 102.34, 103.84, 104.99, 105.64, 106.84, 107.99, 109.6, 109.99, 110.57, 111.48, 112.49, 113.49, 114.3, 115.27, 116.38, 117.23, 117.7, 119.16, 120.19, 121.35, 121.98];
// ===================================================================== THE EMPTY FRAME ep1 "ภาพวาดที่หายไปจากห้องปิดตาย" (detective mystery channel)
// Storyboard = the 4 reference thumbnails (auction hall with gold frames + chandeliers + guests, the empty frame, fake vs real under UV, the storage room).
// Direction rules (refs + studies): a new picture every ~2 s, but SMOOTH (every shot travels: glide / dolly / crane, soft transitions),
// faces never closer than a medium close-up (the room stays visible around them), props everywhere, punch-ins on stressed words.
import * as V9 from './v9.js'; import { sitMove } from './acting.js';
// v3 (engine v9): every line is split into camera STATIONS at its caption chunks (>= 1.2 s each): a hard cut to a new angle around the same
// subject, then a fast glide (18-40 f) and a push-in (refs: ~6 camera moves per 10 s). Props between lens and subject are culled.
let CV = 0, CVS = 1, CVT = 0, CVE = 1e9;
const mv = (name, lt, t0, o) => { const m = moveAt(name, lt, t0, o); delete m.phase; delete m.still; return m; };
// v4 camera (user: "movement not smooth, jerks in many scenes"; measured 92 one-frame jumps + 59 shots < 0.6 s in v2):
// ONE continuous camera per narration line. Angle changes at the caption chunks are 34-frame smootherstep glides (no jump cuts),
// each angle keeps drifting (slow arc + rise) until the next; the guard is analytic (continuous); culling is decided once per line.
let CVON = true, CVSIDE = 1, CVEND = 1e9;
const glideTo = (from, to, at, f) => ({ ...to, at, glide: f });
function lineKeys(keys, b0, o) {
  let ks = keys.map(k => ({ ...k, glide: Math.max(18, Math.min(k.glide ?? 24, 40)) }));
  if (!ks.every(k => typeof k.at === 'number')) return ks;
  const base = ks[ks.length - 1], authored = keys.some(k => typeof k.at === 'number' && k.at > .5);
  const stn = (CVON && !o.noVar && !authored) ? STN(b0, CVEND).map(s => s - b0) : [], segEnd = [...stn, CVEND - b0];
  const drift = (lk, from, to, j) => { const dur = to - from; if (dur < .5 || o.noDrift) return null; const rel = [lk.pos[0] - lk.look[0], lk.pos[2] - lk.look[2]], a = Math.atan2(rel[0], rel[1]) + CVSIDE * (j % 2 ? -.15 : .15), r = Math.hypot(...rel) * .95;
    return { at: from, glide: dur * 30, pos: [lk.look[0] + Math.sin(a) * r, lk.pos[1] + .18, lk.look[2] + Math.cos(a) * r], look: [...lk.look], fov: (lk.fov ?? 44) - 1.2, roll: 0 }; };
  const out = [...ks]; let end0 = base.at + (ks.length > 1 ? base.glide / 30 : 0); const d0 = drift(base, end0, segEnd[0], 0); if (d0) out.push(d0);
  stn.forEach((s, j) => { const [, k1] = V9.variantKeys(base.pos, base.look, base.fov ?? 44, j + 1, CVSIDE); const kj = glideTo(null, k1, s, 34); out.push(kj); const dj = drift(kj, s + 34 / 30, segEnd[j + 1], j + 1); if (dj) out.push(dj); });
  return out;
}
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = lineKeys(keys, b0, o).map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const kk = (o.kick || []).map(k => typeof k[0] === 'number' ? [k[0] + b0, k[1] * .5] : k);
  if (!o.punch && !o.noPunch) { const w = TM.caps.find(c => String(c[2]).includes('*') && c[0] >= b0 + .2 && c[0] < b0 + 3.5); if (w) o = { ...o, punch: { at: w[0], rate: .16, n: 30 } }; }
  const plan = (l, tt) => { const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: kk, mode: o.mode }, l, tt, { caps: TM.caps }); const gd = camGuard(set, c.pos, c.look, o.near);
    c.pos = gd.p; c.fov = Math.min(64, 2 * Math.atan(Math.tan(Math.max(c.fov, 40) * Math.PI / 360) * gd.k) * 360 / Math.PI); return c; };
  const c = plan(lt, t); look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll);
  const cr = CULL[Object.keys(SETS).find(k => SETS[k].root === set)];
  if (cr && !o.noCull) { const T = [V(...c.look).add(set.position)]; for (const C of Object.values(CHARS)) if (C.g && C.g.parent === set && C.g.visible) T.push(C.g.getWorldPosition(V()).add(V(0, 1.2 * (C.spec.s || .85), 0)));
    for (let s = b0; s <= Math.min(CVEND, b0 + 12); s += .4) { const cs = plan(s - b0, s); cr.test(V(...cs.pos).add(set.position), [V(...cs.look).add(set.position), ...T.slice(1)]); } }   // one cull set per line: nothing pops mid-shot
  return c; };
// v2 camera guard (user rule: never too close on faces, the room stays visible): the camera keeps >= 3.8 m from what it looks at
// (2.0 m for prop inserts with o.near) and >= 3.2 m from every character head in front of it, backing off along its own view line,
// then stays inside the room. Applied to the final interpolated camera, so glides stay continuous.
const ROOMB = { hall: [-8.5, .35, -7.5, 8.5, 6.4, 7.8], storage: [-4.6, .35, -4.6, 4.6, 3.6, 4.85], cctv: [-3.25, .35, -2.8, 3.25, 3.15, 2.9], lab: [-3.75, .35, -3.3, 3.75, 3.4, 3.4], records: [-3.75, .35, -3.3, 3.75, 3.4, 3.4], street: [-7.6, .35, -8.6, 7.6, 14, 14] };
function camGuard(set, pos, lk, near) {
  const key = Object.keys(SETS).find(k => SETS[k].root === set); const B = ROOMB[key];
  const d = [pos[0] - lk[0], pos[1] - lk[1], pos[2] - lk[2]], L0 = Math.hypot(...d) || 1, u = d.map(v => v / L0), Rh = 2.7;
  const base = Math.max(L0, near ? 2.0 : 3.3); let L = base;
  for (const C of Object.values(CHARS)) { if (!(C.g && C.g.parent === set && C.g.visible)) continue; const w = C.g.getWorldPosition(V()).sub(set.position), h = [w.x - lk[0], w.y + 1.25 * (C.spec.s || .85) - lk[1], w.z - lk[2]];
    const a = h[0] * u[0] + h[1] * u[1] + h[2] * u[2], perp2 = h[0] * h[0] + h[1] * h[1] + h[2] * h[2] - a * a, need = a + Math.sqrt(Math.max(0, Rh * Rh - perp2));
    const wgt = sstep(base + .6, base - .6, a); L = Math.max(L, base + (Math.max(base, need) - base) * wgt); }
  let p = lk.map((v, j) => v + u[j] * L);
  if (B) { p[0] = clamp(p[0], B[0], B[3]); p[1] = clamp(p[1], B[1], B[4]); p[2] = clamp(p[2], B[2], B[5]); }
  const Lc = Math.hypot(p[0] - lk[0], p[1] - lk[1], p[2] - lk[2]) || 1; return { p, k: Math.max(1, Math.min(1.6, L / Lc)) }; }
const say = (t, a, b) => t >= a && t < b ? talkAt(t) : 0;
await loadMocap('mocap/ual1.json');
const MO = (C, clip, lt, o = {}) => { const P = mocapPose(C, clip, lt, o); delete P.root; delete P.yaw; return P; };
const L = (i) => L1S[i], LE = (i) => (i + 1 < L1S.length ? L1S[i + 1] : TEND);
const DET = () => CHARS.det, OWN = () => CHARS.owner, STF = () => CHARS.staff, EXPT = () => CHARS.expert, GRD = () => CHARS.guard;
const GUESTS = ['lady1', 'lady2', 'gent1', 'gent2', 'lady3', 'gent3', 'lady4', 'gent4'];

// ---- sets (Blender-baked from projects/the-empty-frame/specs/*.json)
const SETS = {}; for (const [k, u, p] of [['hall', 'sets/ef_hall.glb', [3000, 0, 0]], ['storage', 'sets/ef_storage.glb', [3000, 0, 400]], ['cctv', 'sets/ef_cctv.glb', [3000, 0, 800]], ['lab', 'sets/ef_lab.glb', [3000, 0, 1200]], ['records', 'sets/ef_records.glb', [3000, 0, 1600]], ['street', 'sets/ef_street.glb', [3000, 0, 2000]]]) SETS[k] = await loadSet(scene, u, { pos: p, ink: true });
const HALL = SETS.hall.root, STO = SETS.storage.root, CCT = SETS.cctv.root, LAB = SETS.lab.root, REC = SETS.records.root, STR = SETS.street.root;
const hideNear = (root, pre, x, z, r = .8) => root.traverse(o => { if (o.isMesh && o.name.startsWith(pre)) { const p = o.getWorldPosition(V()).sub(root.position); if (Math.hypot(p.x - x, p.z - z) < r) o.visible = false; } });
hideNear(HALL, 'fancy_picture_frame_01', 0, -5.4); hideNear(LAB, 'fancy_picture_frame_01', 0, -2.6);   // our own animated paintings take their place
const hideName = (root, re) => root.traverse(o => { if (o.isMesh && re.test(o.name)) o.visible = false; });
hideName(HALL, /^win-?\d+_emit/); hideName(REC, /^win_emit/);                                              // flat navy windows -> painted night views
hideNear(REC, 'painted_wooden_chair_02', 0, -1.45, .7); hideNear(CCT, 'SchoolChair_01', 0, -1.2, .7);           // static chairs -> chairs that move
const CULL = {}; for (const k of Object.keys(SETS)) CULL[k] = V9.makeCuller(SETS[k].root);
const RIGP = {
  hall: { dir: [-.3, .8, .5], cel: .56, base: 1.04, key: ['#ffd9a0', .42], keySide: -1, fill: ['#6a5aa0', .2], top: ['#fff0d0', .16], rim: ['#ffb060', .5], rimDir: [1, .3], rim2: ['#7a9aff', .3], shadow: .16, rimW: .007 },
  dark: { dir: [-.3, .8, .5], cel: .56, base: .55, key: ['#7a9aff', .2], keySide: -1, fill: ['#1a1a3a', .2], top: ['#3a3a6a', .1], rim: ['#3dff7a', .5], rimDir: [1, .3], rim2: ['#ff3a3a', .45], shadow: .3, rimW: .008 },
  storage: { dir: [-.2, .9, .4], cel: .58, base: 1.0, key: ['#ffcf90', .45], keySide: -1, fill: ['#3a4a6a', .2], top: ['#ffe0b0', .14], rim: ['#ffb35c', .4], rimDir: [1, .3], rim2: ['#9ab0ff', .25], shadow: .2, rimW: .007 },
  cctv: { dir: [-.3, .6, .7], cel: .58, base: 1.0, key: ['#9fc8ff', .4], keySide: -1, fill: ['#2a3a6a', .24], top: ['#d8e8ff', .12], rim: ['#7fd8ff', .5], rimDir: [1, .3], rim2: ['#ffcf90', .3], shadow: .16, rimW: .007 },
  lab: { dir: [-.3, .7, .6], cel: .58, base: .98, key: ['#c89aff', .42], keySide: -1, fill: ['#3a2a6a', .24], top: ['#e8d8ff', .12], rim: ['#a25bff', .6], rimDir: [1, .3], rim2: ['#ffd9a8', .3], shadow: .18, rimW: .007 },
  street: { dir: [-.4, .7, .6], cel: .56, base: 1.0, key: ['#ffd09a', .4], keySide: -1, fill: ['#3a4a8a', .26], top: ['#b8c8ff', .12], rim: ['#ffb060', .5], rimDir: [1, .3], rim2: ['#7a9aff', .4], shadow: .18, rimW: .007 },
  records: { dir: [-.3, .7, .6], cel: .58, base: 1.02, key: ['#ffcf90', .44], keySide: -1, fill: ['#4a3a6a', .2], top: ['#ffe0b0', .14], rim: ['#ffb060', .45], rimDir: [1, .3], rim2: ['#7a9aff', .3], shadow: .16, rimW: .007 } };
let DARK = 0, FB = 0;                                   // blackout (0..1) and flashback / CCTV look (0..1)
function setLight(key) {
  const R = SETS[key].root, W = (x, y, z) => R.localToWorld(V(x, y, z));
  setRig(key === 'hall' && DARK > .5 ? RIGP.dark : RIGP[key]);
  const k = 1 - .85 * DARK;
  if (key === 'hall') { nightCity({ hemiI: 1.8 * k + .2, sunI: .3 * k, fog: '#20161a', fogN: 30, fogF: 120, stars: 0, moon: 0, glowAmt: .3 }); neonPt(0, W(0, 5.4, -3), '#ffd9a0', 8 * k, 14); neonPt(1, W(-5, 5.4, 2.5), '#ffd9a0', 6 * k, 12); neonPt(2, W(5, 5.4, 2.5), '#ffd9a0', 6 * k, 12); }
  else if (key === 'storage') { nightCity({ hemiI: 1.3, sunI: .1, fog: '#120e0c', fogN: 10, fogF: 40, stars: 0, moon: 0, glowAmt: .25 }); neonPt(0, W(0, 3.2, 0), '#ffcf90', 6, 9); neonPt(1, W(3, 1.4, -3.8), '#ffe9b0', 3 * FOUND, 4); }
  else if (key === 'cctv') { nightCity({ hemiI: 1.4, sunI: .1, fog: '#0e1018', fogN: 12, fogF: 40, stars: 0, moon: 0, glowAmt: .2 }); neonPt(0, W(0, 1.5, -2.6), '#7fb8ff', 5, 7); neonPt(1, W(.85, 1.4, -2.0), '#ffcf90', 3, 5); }
  else if (key === 'lab') { nightCity({ hemiI: 1.2, sunI: .1, fog: '#0d0b14', fogN: 10, fogF: 40, stars: 0, moon: 0, glowAmt: .3 }); neonPt(0, W(0, 2.0, -1.4), '#a25bff', 4 + 5 * UVON, 8); neonPt(1, W(-1.6, 1.5, -1.3), '#ffd9a8', 3, 5); }
  else if (key === 'street') { nightCity({ top: '#050a1c', mid: '#0f1a40', hor: '#24346a', glow: '#ffb060', glowAmt: .12, cloud: '#1a2448', hemiI: 1.7, sunI: .25, fog: '#141a34', fogN: 25, fogF: 90, stars: .9, moon: .9 }); neonPt(0, W(0, 3.3, -8.4), '#ffd9a0', 7, 10); neonPt(1, W(-5, 3.9, -6.5), '#ffc070', 5, 9); neonPt(2, W(5, 3.9, 1), '#ffc070', 5, 9); }
  else { nightCity({ hemiI: 1.5, sunI: .15, fog: '#120e0c', fogN: 12, fogF: 40, stars: 0, moon: 0, glowAmt: .25 }); neonPt(0, W(.8, 1.4, -2.4), '#ffcf90', 5, 6); neonPt(1, W(0, 3, 0), '#ffe0b0', 3, 8); }
  Wd.setShadowFocus(R.position.x, 1, R.position.z, 10); }

// ---- props (procedural, so they can change during the story)
const cnv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
function flowers(x, W, H, o) {           // the painting: a vase of flowers (storyboard), o.grey = the fake's flat colours, o.uv = the repair marks glowing
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, o.grey ? '#8a8a80' : '#2a3a5a'); g.addColorStop(1, o.grey ? '#5a5a54' : '#1a2238'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const C = o.grey ? ['#b8b4a8', '#a8a498', '#c8c4b8'] : ['#ff7aa8', '#ffd24a', '#9a7aff', '#ff6a4a', '#7ad0ff'];
  x.strokeStyle = o.grey ? '#6a6a5a' : '#3a8a4a'; x.lineWidth = W * .012; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(W * .5, H * .8); x.quadraticCurveTo(W * (.3 + i * .05), H * .5, W * (.22 + i * .07), H * (.22 + (i % 3) * .07)); x.stroke(); }
  for (let i = 0; i < 9; i++) { const cx = W * (.22 + i * .07), cy = H * (.22 + (i % 3) * .07), r = W * .05; x.fillStyle = C[i % C.length]; for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(cx + Math.cos(k) * r * .7, cy + Math.sin(k) * r * .7, r * .5, 0, 7); x.fill(); } x.fillStyle = o.grey ? '#9a9688' : '#ffe07a'; x.beginPath(); x.arc(cx, cy, r * .35, 0, 7); x.fill(); }
  x.fillStyle = o.grey ? '#7a766a' : '#c87a3a'; x.beginPath(); x.moveTo(W * .38, H * .78); x.lineTo(W * .62, H * .78); x.lineTo(W * .58, H * .95); x.lineTo(W * .42, H * .95); x.closePath(); x.fill();
  if (o.uv) { x.globalCompositeOperation = 'lighter'; for (const [px, py, r] of [[.3, .3, .1], [.68, .25, .08], [.55, .62, .12]]) { const gg = x.createRadialGradient(W * px, H * py, 0, W * px, H * py, W * r); gg.addColorStop(0, 'rgba(200,255,120,.95)'); gg.addColorStop(1, 'rgba(120,255,80,0)'); x.fillStyle = gg; x.fillRect(0, 0, W, H); } x.globalCompositeOperation = 'source-over'; }
}
const TEX = { real: cnv(512, 400, (x, W, H) => flowers(x, W, H, {})), fake: cnv(512, 400, (x, W, H) => flowers(x, W, H, { grey: true })), uv: cnv(512, 400, (x, W, H) => { flowers(x, W, H, {}); x.fillStyle = 'rgba(60,20,110,.55)'; x.fillRect(0, 0, W, H); flowers(x, W, H, { uv: true }); x.fillStyle = 'rgba(60,20,110,.35)'; x.fillRect(0, 0, W, H); }),
  empty: cnv(512, 400, (x, W, H) => { x.fillStyle = '#d8ccb0'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(90,70,40,.35)'; x.lineWidth = 6; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(W * Math.random(), 0); x.lineTo(W * Math.random(), H); x.stroke(); } }),
  dents: cnv(512, 400, (x, W, H) => { x.fillStyle = '#d8ccb0'; x.fillRect(0, 0, W, H); x.fillStyle = '#3a2a1a'; for (const [px, py] of [[.06, .1], [.94, .1], [.06, .9], [.94, .9], [.5, .05], [.5, .95]]) { x.beginPath(); x.arc(W * px, H * py, 9, 0, 7); x.fill(); } x.strokeStyle = 'rgba(255,240,180,.9)'; x.setLineDash([16, 12]); x.lineWidth = 6; x.strokeRect(W * .08, H * .1, W * .84, H * .8); }) };
function makePainting(parent, w = 1.2, h = .94) {          // gold frame + picture plane (texture swaps: real / fake / uv / empty / dents)
  const G = group({ parent }); const gold = toon('#d9a93a'), dk = toon('#8a6a2a'), b = .1;
  for (const [ww, hh, x, y] of [[w + 2 * b, b, 0, h / 2 + b / 2], [w + 2 * b, b, 0, -h / 2 - b / 2], [b, h, -w / 2 - b / 2, 0], [b, h, w / 2 + b / 2, 0]]) mesh(rbox(ww, hh, .07), gold, { p: [x, y, 0], parent: G });
  for (const [ww, hh, x, y] of [[w + .04, .03, 0, h / 2 + .015], [w + .04, .03, 0, -h / 2 - .015]]) mesh(rbox(ww, hh, .08), dk, { p: [x, y, .005], parent: G, cast: false });
  const pic = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: TEX.real }), { p: [0, 0, .02], parent: G, cast: false }); pic.userData.noInk = true; G.userData.pic = pic;
  G.userData.set = (k) => { pic.material.map = TEX[k]; pic.material.needsUpdate = true; }; return G; }
const sign = (parent, w, h, p, r, draw, px = 512) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: cnv(px, Math.round(px * h / w), draw), transparent: true }), { p, r, parent, cast: false }); m.userData.noInk = true; return m; };
const plate = (bg, fg, edge, lines) => (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = edge; x.lineWidth = H * .06; x.strokeRect(H * .05, H * .05, W - H * .1, H - H * .1); x.fillStyle = fg; x.textAlign = 'center';
  lines.forEach(([txt, sz, y]) => { x.font = `bold ${Math.round(H * sz)}px Tahoma`; x.fillText(txt, W / 2, H * y); }); };
sign(STR, 7.2, .62, [0, 6.6, -9.68], [0, 0, 0], plate('#1a1410', '#ffd86a', '#d9a93a', [['MAISON LUMIERE  GALLERY', .5, .68]]), 1024);
sign(STR, 3.4, .95, [0, 4.75, -9.68], [0, 0, 0], plate('#8a1e2a', '#fff2d0', '#e2b23c', [['GRAND AUCTION', .36, .45], ['TONIGHT  ·  LOT 47', .22, .8]]), 768);
sign(STR, .8, 1.2, [-8.12, 1.9, 2.8], [0, 90, 0], plate('#efe2c0', '#5a1a20', '#8a1e2a', [['ART', .16, .22], ['AUCTION', .12, .38], ['LOT 47', .1, .62], ['8 PM', .1, .82]]), 384);
sign(STR, .72, 1.0, [8.12, 1.8, 3.2], [0, -90, 0], plate('#d8c0a0', '#1a2a4a', '#2a4a6a', [['GALLERY', .13, .28], ['OPEN', .13, .48], ['NIGHT', .13, .68]]), 384);
sign(HALL, 6.4, .5, [0, 6.6, -7.58], [0, 0, 0], plate('#8a1e2a', '#ffe08a', '#e2b23c', [['GRAND AUCTION  ·  MAISON LUMIERE', .5, .68]]), 1024);
for (const [x, z, n] of [[-7.4, -1.4, 'LOT 12'], [7.4, -1.4, 'LOT 23'], [-7.4, 6.4, 'LOT 31'], [7.4, 6.4, 'LOT 38']]) sign(HALL, .42, .14, [x, .82, z + .06], [0, 0, 0], plate('#f4efe2', '#1a1410', '#c8a050', [[n, .6, .74]]), 256);
sign(STO, 2.6, .42, [0, 2.95, -4.97], [0, 0, 0], plate('#2a2a2e', '#f2e6c8', '#c8a050', [['STORAGE  ·  STAFF ONLY', .5, .7]]), 768);
sign(LAB, .9, .26, [1.5, 1.86, -2.83], [0, 0, 0], plate('#f4efe2', '#3a2a5a', '#7a5aa0', [['ARCHIVE PHOTO 1962', .4, .66]]), 512);
const MOTES = {}; for (const [k, R0, b, col, n] of [['hall', HALL, [-7, .4, -6, 7, 5.5, 6], '#ffe0a0', 360], ['storage', STO, [-4, .3, -4, 4, 3.5, 4], '#ffd9a0', 260], ['lab', LAB, [-3, .4, -3, 3, 3.1, 3], '#c8a8ff', 200], ['records', REC, [-3, .4, -3, 3, 3.1, 3], '#ffe0b0', 160], ['street', STR, [-6, .4, -9, 6, 7, 9], '#fff0c8', 140], ['cctv', CCT, [-3, .4, -2.6, 3, 3, 2.6], '#cfe4ff', 120]]) MOTES[k] = V9.dustMotes(R0, b, { n, color: col, seed: n });
// ---- v9 dressing: art walls (salon hang), night window views, doors, chairs, street life (skyline, shop signs, clock, flags, string lights), candles
const TICK = { street: [], hall: [] };
V9.artWall(HALL, { plane: 'x', at: -8.99, dir: 1, rect: [-7.3, 3.75, 7.5, 6.45], avoid: [[1.2, 4.2, 2.8, 5.0]], seed: 21 });
V9.artWall(HALL, { plane: 'x', at: 8.99, dir: -1, rect: [-7.3, 3.75, 7.5, 6.45], avoid: [[1.2, 4.2, 2.8, 5.0]], seed: 22 });
V9.artWall(HALL, { plane: 'z', at: 7.99, dir: -1, rect: [-8.4, 4.0, 8.4, 6.5], avoid: [[-1.7, 3.2, 1.7, 4.4], [-2.8, 0, -2.0, 7], [2.0, 0, 2.8, 7], [-5.8, 0, -5.0, 7], [5.0, 0, 5.8, 7]], seed: 23 });
V9.artWall(REC, { plane: 'x', at: -3.99, dir: 1, rect: [-3.0, 2.05, 2.6, 3.3], seed: 31, maxH: .45 });
V9.artWall(REC, { plane: 'z', at: 3.49, dir: -1, rect: [-1.4, 1.2, 1.8, 3.2], seed: 32, maxH: .5 });
V9.artWall(LAB, { plane: 'z', at: -3.49, dir: 1, rect: [-3.6, 2.6, -.5, 3.35], seed: 41, maxH: .4 });
[-5.5, 0, 5.5].forEach((x, i) => mesh(new THREE.PlaneGeometry(2.6, 4.2), basic('#ffffff', { map: V9.nightViewTex({ seed: 3 + i }), noInk: true, fog: false }), { p: [x, 3.6, -7.935], parent: HALL, cast: false }));
mesh(new THREE.PlaneGeometry(1.6, 1.8), basic('#ffffff', { map: V9.nightViewTex({ seed: 9 }), noInk: true, fog: false }), { p: [2.4, 1.9, -3.435], parent: REC, cast: false });
const HDOOR = V9.makeDoor(HALL, { p: [0, 0, 7.985], ry: 180, w: 2.0, h: 3.3, leaves: 2, pediment: true, color: '#4a2c1c', panel: '#5a3826', glass: true, wall: '#5a4030', beyondTex: V9.streetViewTex({ seed: 4 }) });
const RDOOR = V9.makeDoor(REC, { p: [-2.3, 0, 3.485], ry: 180, w: 1.0, h: 2.25, hinge: 'left' });
const SDOOR = V9.makeDoor(STO, { p: [0, 0, 4.985], ry: 180, w: 1.3, h: 2.5, color: '#4a4038', panel: '#5a5048', light: '#c8d8ff', wall: '#3a4048' });
const CHR = V9.makeChair(REC, { style: 'swivel' }), CHC = V9.makeChair(CCT, { style: 'swivel', seatC: '#2a3a5a', wood: '#3a3a40' });
const RCH0 = [0, -1.5], RCH1 = [0, -1.1], GCH = [0, -1.25];          // records chair tucked / pulled out, the CCTV desk chair
V9.skyline(STR, { p: [0, 12, -38], w: 110, h: 26, seed: 5 }); V9.skyline(STR, { p: [0, 16, -52], w: 150, h: 34, seed: 9, cols: ['#3a4470', '#2e3660', '#262c52'] });
for (const [sx, z, txt, bg] of [[-1, -5.6, 'CAFE LUMIERE', '#2a6a4a'], [-1, 1.4, 'BOOKS & MAPS', '#3a2a5a'], [-1, 6.6, 'TAILOR', '#5a3a20'], [1, -5.6, 'ANTIQUES', '#8a1e2a'], [1, 1.4, 'FLOWERS', '#2a5a6a'], [1, 6.6, 'PHOTO STUDIO', '#3a3a44']])
  sign(STR, 2.4, .48, [sx * 8.05, 3.05, z], [0, sx < 0 ? 90 : -90, 0], plate(bg, '#ffe8b0', '#e2b23c', [[txt, .5, .68]]), 768);
sign(STR, .9, .3, [-6.12, 2.75, 7.6], [0, 90, 0], plate('#8a1e2a', '#fff2d0', '#e2b23c', [['NEWS', .62, .72]]), 384);
sign(STR, 1.5, 1.5, [0, 13.8, -9.688], [0, 0, 0], (x, W, H) => { x.clearRect(0, 0, W, H); x.fillStyle = '#f6f0dc'; x.beginPath(); x.arc(W / 2, H / 2, W * .48, 0, 7); x.fill(); x.strokeStyle = '#3a2a1a'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#2a1a10'; x.font = 'bold 34px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i * Math.PI / 6; x.fillText(n, W / 2 + Math.sin(a) * W * .37, H / 2 - Math.cos(a) * H * .37); });
  const hand = (a, L, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(W / 2, H / 2); x.lineTo(W / 2 + Math.sin(a) * L, H / 2 - Math.cos(a) * L); x.stroke(); }; x.strokeStyle = '#1a1410'; hand(7.83 / 12 * 2 * Math.PI, W * .22, 10); hand(50 / 60 * 2 * Math.PI, W * .34, 6); }, 512);
const banner = cnv(256, 170, (x, W, H) => { x.fillStyle = '#8a1e2a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#e2b23c'; x.lineWidth = 10; x.strokeRect(8, 8, W - 16, H - 16); x.fillStyle = '#e2b23c'; x.beginPath(); x.moveTo(W / 2, H * .2); x.lineTo(W * .62, H / 2); x.lineTo(W / 2, H * .8); x.lineTo(W * .38, H / 2); x.fill(); });
TICK.street.push(V9.flag(STR, { p: [0, 18.3, -10.4], w: 1.5, h: .95, tex: banner, phase: 0 }).userData.update);
for (const [x, y, ph] of [[-3.0, 10.6, 1], [3.0, 10.6, 2], [-7.2, 10.6, 3], [7.2, 10.6, 4]]) TICK.street.push(V9.flag(STR, { p: [x, y, -9.62], ry: -90, w: 1.1, h: .75, tex: banner, phase: ph, poleH: .1 }).userData.update);
// the street goes on (refs: a canyon of lit terraces into the distance): terrace rows past the baked block, cobbles, lamps, bunting, skyline behind us
V9.terraceRow(STR, { at: -8.2, side: 1, z0: 9.6, z1: 74, seed: 61, hMin: 10, hMax: 16 }); V9.terraceRow(STR, { at: 8.2, side: -1, z0: 9.6, z1: 74, seed: 62, hMin: 10, hMax: 16 });
V9.terraceRow(STR, { at: -14.2, side: 1, z0: -12, z1: 9.6, seed: 63, hMin: 12, hMax: 17 }); V9.terraceRow(STR, { at: 14.2, side: -1, z0: -12, z1: 9.6, seed: 64, hMin: 12, hMax: 17 });
{ const ct = V9.cobbleTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(6, 16); mesh(new THREE.PlaneGeometry(16.4, 62), new THREE.MeshLambertMaterial({ map: ct }), { p: [0, .002, 45], r: [-90, 0, 0], parent: STR, cast: false }); }
for (let z = 14; z < 72; z += 9) for (const sx of [-1, 1]) { mesh(new THREE.CylinderGeometry(.06, .08, 3.6, 8), toon('#1a1410'), { p: [sx * 7.2, 1.8, z], parent: STR }); mesh(new THREE.SphereGeometry(.2, 10, 8), basic('#ffd9a0', { noInk: true }), { p: [sx * 7.2, 3.7, z], parent: STR, cast: false }); }
for (const z of [12, 19, 27, 36]) TICK.street.push(V9.bunting(STR, [-8.1, 6.6, z], [8.1, 6.6, z + 1.2], { n: 24, sag: 1.0 }).userData.update);
{ const sk = V9.skyline(STR, { p: [0, 15, 90], w: 140, h: 32, seed: 7 }); sk.rotation.y = Math.PI; }
for (const z of [-6.8, -3.2, .4, 4.0]) TICK.street.push(V9.stringLights(STR, [-8.05, 5.7, z], [8.05, 5.7, z + .9], { n: 18, sag: .9 }).userData.update);
TICK.hall.push(V9.flames(HALL, [[-1.3, 1.68, -5.1], [1.3, 1.68, -5.1]]).userData.update);
const SHEETG = group({ parent: STO, p: [2.2, 0, -4.3], r: [0, -.9 / D2R, 0] }); const SHEET = await V9.vcache(SHEETG, 'sets/sheet_pull.json'); SHEET.visible = false;   // Blender cloth: the dust sheet pulled off the original
const PT = makePainting(HALL); PT.position.set(0, 1.86, -5.35);                    // the star painting on the auction table
const PLAQ = mesh(new THREE.PlaneGeometry(.7, .2), new THREE.MeshBasicMaterial({ map: cnv(512, 146, (x, W, H) => { x.fillStyle = '#1a1410'; x.fillRect(0, 0, W, H); x.strokeStyle = '#d9a93a'; x.lineWidth = 8; x.strokeRect(6, 6, W - 12, H - 12); x.fillStyle = '#ffd86a'; x.font = 'bold 64px Tahoma'; x.textAlign = 'center'; x.fillText('$ 9,800,000', W / 2, 96); }) }), { p: [0, 1.0, -4.58], parent: HALL, cast: false }); PLAQ.userData.noInk = true;
const LP = makePainting(LAB, .86, .66); LP.position.set(0, 1.55, -2.45);            // the same painting in the expert's lab (UV)
const SPO = makePainting(STO, .9, .7); SPO.position.set(2.2, .55, -4.3); SPO.rotation.order = 'YXZ'; SPO.rotation.set(-.12, -.9, 0); SPO.visible = false;   // the ORIGINAL, hidden behind the cabinet
const PB2 = makePainting(HALL); PB2.position.set(.95, 1.86, -5.35); PB2.visible = false;    // finale: fake + real side by side on the table
// chain + padlock across the locked hall door (right side), the catalogue, the transfer document
const CHN = group({ parent: HALL }); CHN.position.set(8.82, 1.6, 2.0); for (const s of [-1, 1]) mesh(rbox(.04, .06, 2.0), toon('#5a5a62'), { p: [0, s * .25, 0], r: [s * 22, 0, 0], parent: CHN }); mesh(rbox(.08, .22, .18), toon('#d9a93a'), { p: [-.04, -.05, 0], parent: CHN });
const BOOK = group({ parent: scene }); BOOK.visible = false; mesh(new THREE.PlaneGeometry(.42, .3), new THREE.MeshBasicMaterial({ map: cnv(512, 366, (x, W, H) => { x.fillStyle = '#f4efe2'; x.fillRect(0, 0, W, H); x.fillStyle = '#1a1410'; x.font = 'bold 30px Tahoma'; x.fillText('CATALOGUE · LOT 47', 20, 44); x.save(); x.translate(60, 70); flowers(x, 390, 260, {}); x.restore(); }) }), { parent: BOOK, cast: false });
const DOC = mesh(new THREE.PlaneGeometry(.5, .68), new THREE.MeshBasicMaterial({ map: cnv(512, 696, (x, W, H) => { x.fillStyle = '#f4efe2'; x.fillRect(0, 0, W, H); x.fillStyle = '#1a1410'; x.font = 'bold 40px Tahoma'; x.fillText('TRANSFER APPROVAL', 30, 70); x.font = '28px Tahoma';
  ['ผลงาน: LOT 47 (ต้นฉบับ)', 'จาก: ห้องจัดแสดง', 'ไปยัง: ห้องเก็บรักษา', 'วันที่: 1 วันก่อนงานประมูล', 'นำกลับ: ____________'].forEach((s, i) => x.fillText(s, 30, 140 + i * 56)); x.fillText('อนุมัติ:', 30, 470); x.strokeStyle = '#1a2a6a'; x.lineWidth = 5; x.beginPath(); x.moveTo(150, 470); x.bezierCurveTo(200, 420, 240, 500, 300, 450); x.bezierCurveTo(330, 430, 360, 470, 400, 455); x.stroke();
  x.fillText('เจ้าของแกลเลอรี', 150, 510); x.strokeStyle = '#c0283a'; x.lineWidth = 8; x.save(); x.translate(380, 600); x.rotate(-.2); x.strokeRect(-110, -40, 220, 80); x.fillStyle = '#c0283a'; x.font = 'bold 44px Tahoma'; x.textAlign = 'center'; x.fillText('APPROVED', 0, 16); x.restore(); }) }), { p: [-.05, .81, -2.2], r: [-90, 0, -8], parent: REC, cast: false }); DOC.userData.noInk = true;
const RETURN_HI = mesh(new THREE.PlaneGeometry(.3, .05), new THREE.MeshBasicMaterial({ color: '#ff3a4a', transparent: true, opacity: 0, depthWrite: false }), { p: [.0, .815, -2.06], r: [-90, 0, -8], parent: REC, cast: false }); RETURN_HI.userData.noInk = true;
// held props: magnifier, gavel, torch (+ beam), UV torch (+ violet beam), old photographs
const held = (build) => { const g = group({ parent: scene }); build(g); g.visible = false; return g; };
const MAG = held(g => { const ring = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 8, 24), toon('#d9a93a')); ring.position.set(0, .2, 0); g.add(ring); const gl = mesh(new THREE.CircleGeometry(.065, 24), new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: .3, depthWrite: false }), { p: [0, .2, 0], parent: g, cast: false }); gl.userData.noInk = true; mesh(new THREE.CylinderGeometry(.012, .014, .14, 8), toon('#3a2418'), { p: [0, .06, 0], parent: g }); });
const GAVEL = held(g => { mesh(new THREE.CylinderGeometry(.012, .012, .26, 8), toon('#5a3420'), { p: [0, .1, 0], parent: g }); mesh(new THREE.CylinderGeometry(.04, .04, .14, 12), toon('#6a4028'), { p: [0, .24, 0], r: [0, 0, 90], parent: g }); });
const ebeam = (col, op) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .5, 2.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.set(0, 1.25, 0); m.userData.noInk = true; return m; };
const TORCH = held(g => { mesh(new THREE.CylinderGeometry(.025, .03, .2, 10), toon('#2a2a30'), { p: [0, .08, 0], parent: g }); g.add(ebeam('#fff0c8', .06)); });
const UVT = held(g => { mesh(new THREE.CylinderGeometry(.025, .03, .2, 10), toon('#4a3a6a'), { p: [0, .08, 0], parent: g }); g.add(ebeam('#a25bff', .28)); });
const holdIt = (C, obj, rot = [0, 0, 0], o = {}) => { obj.visible = true; C._hold = { R: { obj, off: o.off || [0, -.02, 0], rot, mass: o.mass ?? .25 } }; };
// screen overlays: CCTV / flashback look (timestamp, REC, scanlines) and the blackout + countdown
const OV = document.createElement('canvas'); OV.width = 540; OV.height = 960; const ovx = OV.getContext('2d'); const OVT = new THREE.CanvasTexture(OV); OVT.colorSpace = THREE.SRGBColorSpace;
const OVM = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: OVT, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), { parent: camera, cast: false }); OVM.userData.noInk = true; OVM.renderOrder = 20; OVM.visible = false;
let OVKEY = '';
function overlay(mode, t, a = 1) {       // mode: 'cctv' | 'flash' (sepia flashback) | 'dark' (blackout + countdown) | ''
  const d = .4, hh = 2 * d * Math.tan(camera.fov * Math.PI / 360), ww = hh * camera.aspect; OVM.position.set(0, 0, -d); OVM.scale.set(ww, hh, 1); OVM.visible = !!mode;
  const key = mode + Math.floor(t * 10) + Math.round(a * 10); if (!mode || key === OVKEY) return; OVKEY = key; const x = ovx; x.clearRect(0, 0, 540, 960);
  if (mode === 'cctv') { x.fillStyle = 'rgba(20,40,30,.28)'; x.fillRect(0, 0, 540, 960); x.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 960; y += 4) x.fillRect(0, y, 540, 2); x.fillStyle = '#eaffef'; x.font = 'bold 26px Tahoma'; x.fillText('CAM 03  HALL', 24, 50); x.fillText('19:4' + (2 + Math.floor(t % 7)) + ':' + String(Math.floor(t * 7) % 60).padStart(2, '0'), 24, 86); if (Math.floor(t * 2) % 2 === 0) { x.fillStyle = '#ff3344'; x.beginPath(); x.arc(500, 42, 12, 0, 7); x.fill(); } x.fillStyle = '#eaffef'; x.fillText('◄◄ REW', 400, 920); }
  else if (mode === 'flash') { x.fillStyle = `rgba(120,80,30,${.32 * a})`; x.fillRect(0, 0, 540, 960); const g = x.createRadialGradient(270, 480, 200, 270, 480, 620); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(30,20,10,${.75 * a})`); x.fillStyle = g; x.fillRect(0, 0, 540, 960); }
  else if (mode === 'dark') { x.fillStyle = `rgba(4,4,10,${.82 * a})`; x.fillRect(0, 0, 540, 960); }
  OVT.needsUpdate = true; }
let UVON = 0, FOUND = 0;
function efReset() { p4reset(); Object.values(SETS).forEach(s => { s.root.visible = false; }); [MAG, GAVEL, TORCH, UVT, BOOK].forEach(o => { o.visible = false; }); for (const C of Object.values(CHARS)) C._hold = null;
  PT.userData.set('real'); PT.visible = true; PB2.visible = false; SPO.visible = false; SHEET.visible = false; HDOOR.userData.set(0); RDOOR.userData.set(0); SDOOR.userData.set(0); CHR.userData.pose({ p: RCH0, ry: 180 }); CHC.userData.pose({ p: GCH, ry: 180 }); LP.userData.set('real'); RETURN_HI.material.opacity = 0; DARK = 0; FB = 0; UVON = 0; FOUND = 0; overlay('', 0); }
const STN = (t0, t1) => { const out = []; let last = t0; for (const tc of CAPT1) { if (tc < t0 + 1.6 || tc > t1 - 1.0 || tc - last < 1.6) continue; out.push(tc); last = tc; } return out; };
const PS = (id, t0, tr, key, fn, o = {}) => { const li = L1S.indexOf(t0), t1 = li >= 0 ? LE(li) : t0 + 3, side = li % 2 ? -1 : 1, so = { push: 0, rain: 0, ...o };
  S(id, t0, tr, SETS[key].root, (lt0, t) => { efReset(); CULL[key].reset(); CVON = o.split !== false; CVSIDE = side; CVEND = t1; SETS[key].root.visible = true; fn(t - t0, t); setLight(key); MOTES[key]?.(t); (TICK[key] || []).forEach(u => u(t)); }, so); };
const trackK = (C, off, o = {}) => { const p = C.g.position, y = o.y ?? 1.25; return [{ at: 0, pos: [p.x + off[0], off[1], p.z + off[2]], look: [p.x + (o.lx || 0), y, p.z + (o.lz || 0)], fov: o.fov ?? 46 }]; };
const seatDet = (lt, ry, ex, extra = {}) => { CHR.userData.pose({ p: RCH1, ry }); put(DET(), REC, live(lt, 1, { ...V9.seatPut(RCH1, ry, DET().spec.s), sitK: 1, seat: CHR.userData.seatH, ex, ...extra }, .5)); };
const guardSeat = (lt, ry, ex = 'calm', extra = {}) => { CHC.userData.pose({ p: GCH, ry }); put(GRD(), CCT, live(lt, 20, { ...V9.seatPut(GCH, ry, GRD().spec.s), sitK: 1, seat: CHC.userData.seatH, ex, ...extra }, .5)); };
// people placement in the hall (stage at z -5.6, guests in front of it, the doors at x = +-9)
const GP = { lady1: [-3.0, 0, -2.6, 20], lady2: [2.7, 0, -2.4, -25], gent1: [-4.6, 0, -1.6, 35], gent2: [4.4, 0, -1.5, -30], lady3: [-2.4, 0, -1.3, 10], gent3: [2.3, 0, -1.0, -15], lady4: [-5.8, 0, 5.4, 160], gent4: [5.9, 0, 5.6, 200] };
const SEATED = { lady4: [-5.07, 4.3], gent4: [5.07, 4.3] };
function crowd(lt, ex = 'calm', o = {}) { GUESTS.forEach((id, i) => { const [x, y, z, ry] = GP[id]; const C = CHARS[id]; if (!C) return; const E = typeof ex === 'function' ? ex(i) : ex;
  if (SEATED[id]) { put(C, HALL, live(lt, 10 + i, { ...V9.seatPut(SEATED[id], 180, C.spec.s), sitK: 1, seat: .46, ex: E, head: [0, .12, 0] }, .5)); return; }
  put(C, HALL, live(lt, 10 + i, { p: [x, y, z], ry: (o.face ?? ry), ex: E, ...(o.mocap ? MO(C, o.mocap, lt + i * .37, { loop: true }) : {}) }, .7)); }); }
const ownerAt = (lt, extra = {}) => put(OWN(), HALL, live(lt, 3, { p: [-3.2, .3, -4.7], ry: 10, ex: 'mocking', ...extra }, .7));
const detW = (t, t0, a, b, dur, id = 'det') => { const u = (q) => clamp((q - t0) / dur); return { p: [lerp(a[0], b[0], u(t)), 0, lerp(a[1], b[1], u(t))], ...walkAlong(t, (q) => [lerp(a[0], b[0], u(q)), lerp(a[1], b[1], u(q))], { stride: .21, LK, s: CHARS[id].spec.s, t0, id }) }; };

// ======================================================================== shots (L(i) = line i of the narration)
// 0-3 the auction: imagine... a painting worth nearly ten million dollars in the middle of the room
const arrive = (t) => { put(CHARS.lady1, STR, { ry: 180, ex: 'happy', ...detW(t, L(0) - .4, [-.45, 4.2], [-.45, -7.6], 9.5, 'lady1') }); put(CHARS.gent1, STR, { ry: 180, ex: 'calm', ...detW(t, L(0), [.45, 5.0], [.45, -7.0], 9.5, 'gent1') });
  put(CHARS.lady2, STR, live(t, 12, { p: [-2.4, 0, -5.4], ry: 60, ex: 'happy', ...MO(CHARS.lady2, 'Idle_Talking_Loop', t, { loop: true }) }, .7)); put(CHARS.gent2, STR, live(t, 13, { p: [-3.3, 0, -4.9], ry: 110, ex: 'calm' }, .7));
  put(CHARS.lady4, STR, live(t, 14, { p: [-3.1, 0, -3.4], ry: 80, ex: 'calm', ...MO(CHARS.lady4, 'Idle_Loop', t, { loop: true }) }, .7)); put(GRD(), STR, live(t, 20, { p: [1.9, 0, -8.3], ry: 200, ex: 'calm' }, .7)); };
PS('A00', L(0), 'dis', 'street', (lt, t) => { MIND = 0; arrive(t);
  camK(STR, [{ at: 0, pos: [0, 11.5, 14], look: [0, 9.5, -10], fov: 52 }, { at: .05, glide: 40, pos: [1.2, 2.8, 7.4], look: [0, 4.6, -9.5], fov: 50 }], lt, t, { noPunch: true }); }, { split: false });
PS('A01', L(1), 'dis', 'street', (lt, t) => { MIND = 0; arrive(t);
  camK(STR, trackK(CHARS.lady1, [1.6, 1.5 + lt * .9, -3.6], { y: 1.3 + lt * .5, lz: 2.5, fov: 48 }), lt, t, { noDrift: true, noPunch: true }); }, { split: false });
PS('A02', L(2), 'dis', 'hall', (lt, t) => { MIND = 0; crowd(lt); ownerAt(lt); camK(HALL, [{ at: 0, pos: [.9, 1.65, -1.6], look: [0, 1.6, -5.35], fov: 40 }, { at: .1, glide: 60, pos: [.4, 1.7, -2.6], look: [0, 1.65, -5.35], fov: 38 }], lt, t); });
PS('A03', L(3), 'dis', 'hall', (lt, t) => { MIND = 0; crowd(lt, 'calm', { mocap: 'Idle_Talking_Loop' }); ownerAt(lt); holdIt(OWN(), GAVEL, [0, 0, 0]);
  camK(HALL, [{ at: 0, pos: [0, 5.2, 7.2], look: [0, 2.2, -6], fov: 50 }, { at: .1, glide: 90, pos: [0, 3.0, 4.4], look: [0, 1.8, -6], fov: 48 }], lt, t, { noPunch: true }); });
PS('A04', L(4), 'cut', 'hall', (lt, t) => { const k = clamp((lt - .5) / .25); DARK = k; overlay(k > 0 ? 'dark' : '', t, k); crowd(lt, k > .5 ? 'surprised' : 'calm'); ownerAt(lt, { ex: k > .5 ? 'surprised' : 'mocking' }); MIND = 0;
  camK(HALL, [{ at: 0, pos: [0, 2.6, 4.2], look: [0, 1.6, -5], fov: 50 }, { at: .1, glide: 60, pos: [0, 2.4, 3.2], look: [0, 1.6, -5], fov: 48 }], lt, t, { kick: [[.55, .5]] }); }, { split: false });
PS('A05', L(5), 'cut', 'hall', (lt, t) => { const k = 1 - clamp((lt - .5) / .15); DARK = k; overlay(k > 0 ? 'dark' : '', t, k); crowd(lt, 'surprised', { face: 0 }); ownerAt(lt, { ex: 'surprised' }); PT.userData.set('empty'); MIND = 0;
  camK(HALL, [{ at: 0, pos: [-1.6, 1.4, 1.0], look: [0, 1.4, -3], fov: 46 }, { at: .1, glide: 40, pos: [-1.4, 1.4, .6], look: [0, 1.45, -3.2], fov: 44 }], lt, t, { kick: [[.6, .4]] }); }, { split: false });
PS('A06', L(6), 'dis', 'hall', (lt, t) => { PT.userData.set('empty'); crowd(lt, 'surprised'); ownerAt(lt, { ex: 'dread', ...MO(OWN(), 'Interact', clamp(lt, 0, 1.2)) }); MIND = 0;
  camK(HALL, [{ at: 0, pos: [0, 1.8, -2.4], look: [0, 1.85, -5.35], fov: 42 }, { at: .1, glide: 40, pos: [0, 1.82, -3.0], look: [0, 1.86, -5.35], fov: 40 }], lt, t, { kick: [[.25, .6]] }); });
// 7-9 strange: every door still locked, nobody left the room
PS('A07', L(7), 'dis', 'hall', (lt, t) => { PT.userData.set('empty'); crowd(lt, 'suspicious'); put(GRD(), HALL, live(lt, 20, { p: [7.6, 0, 2.8], ry: -90, ex: 'focused' }, .7)); MIND = 0;
  camK(HALL, [{ at: 0, pos: [3.4, 1.6, 5.2], look: [8.6, 1.6, 2.2], fov: 44 }, { at: .1, glide: 50, pos: [4.4, 1.6, 4.6], look: [8.8, 1.6, 2.0], fov: 42 }], lt, t); });
PS('A08', L(8), 'dis', 'hall', (lt, t) => { PT.userData.set('empty'); put(GRD(), HALL, { p: [7.9, 0, 2.0], ry: -90, ex: 'annoyed', ...MO(GRD(), 'Push_Loop', lt, { loop: true }) }); MIND = 0;
  camK(HALL, [{ at: 0, pos: [6.0, 1.7, 3.6], look: [8.9, 1.5, 2.0], fov: 42 }, { at: .1, glide: 50, pos: [6.6, 1.6, 3.0], look: [8.9, 1.5, 2.0], fov: 40 }], lt, t, { kick: [[.4, .3], [1.0, .3]] }); });
PS('A09', L(9), 'dis', 'hall', (lt, t) => { PT.userData.set('empty'); crowd(lt, (i) => ['surprised', 'anxious', 'suspicious', 'dread'][i % 4]); ownerAt(lt, { ex: 'anxious' }); put(GRD(), HALL, live(lt, 20, { p: [8.0, 0, 2.6], ry: -120, ex: 'focused' }, .7)); MIND = 0;
  camK(HALL, [{ at: 0, pos: [-7.6, 4.6, 6.6], look: [0, 1.0, -2], fov: 52 }, { at: .1, glide: 60, pos: [-6.6, 4.2, 5.4], look: [0, 1.0, -2.4], fov: 50 }], lt, t); });
// 10-12 and the CCTV found no one carrying it out... so how did it vanish?
PS('A10', L(10), 'dis', 'cctv', (lt, t) => { MIND = 0; guardSeat(lt, 180); camK(CCT, [{ at: 0, pos: [.2, 1.5, 1.6], look: [0, 1.15, -2.6], fov: 44 }, { at: .1, glide: 60, pos: [.1, 1.4, .6], look: [0, 1.15, -2.6], fov: 42 }], lt, t); });
PS('A11', L(11), 'cut', 'hall', (lt, t) => { overlay('cctv', t); PT.userData.set('empty'); crowd(lt, 'calm', { mocap: 'Idle_Loop' }); ownerAt(lt); MIND = 0;
  camK(HALL, [{ at: 0, pos: [8.2, 6.2, 7.2], look: [0, .8, -3], fov: 56 }, { at: .1, glide: 80, pos: [8.0, 6.1, 7.0], look: [.4, .8, -3.4], fov: 54 }], lt, t, { noPunch: true }); });
PS('A12', L(12), 'dis', 'hall', (lt, t) => { PT.userData.set('empty'); MIND = 0; const a = lt * .25;
  camK(HALL, [{ at: 0, pos: [Math.sin(a) * 2.2, 1.85, -5.35 + Math.cos(a) * 2.2], look: [0, 1.86, -5.35], fov: 40 }], lt, t, { push: .05 }); }, { split: false });
// 13-17 the detective is called in; he studies the frame: small dents on its edge, as if another picture had been mounted there
PS('A13', L(13), 'dis', 'hall', (lt, t) => { PT.userData.set('empty'); HDOOR.userData.set(clamp(lt / .7)); crowd(lt, 'surprised', { face: 0 }); put(DET(), HALL, { ry: 180, ex: 'focused', ...detW(t, L(13) + .3, [0, 7.75], [0, 3.0], 3.2) }); MIND = 0;
  camK(HALL, lt < 1.0 ? [{ at: 0, pos: [1.4, 1.75, 2.2], look: [0, 1.8, 7.8], fov: 46 }] : trackK(DET(), [.9, 1.7, -3.4], { lz: 1.2, fov: 46 }), lt, t, { noDrift: true }); }, { split: false });
PS('A14', L(14), 'dis', 'hall', (lt, t) => { PT.userData.set('empty'); put(DET(), HALL, { p: [.35, .3, -4.2], ry: 175, ex: 'focused', ...MO(DET(), 'Interact', lt % 1.6) }); holdIt(DET(), MAG, [0, 0, 0]); crowd(lt, 'suspicious'); MIND = 0;
  camK(HALL, [{ at: 0, pos: [2.4, 1.9, -2.2], look: [0, 1.7, -5.2], fov: 44 }, { at: .1, glide: 60, pos: [1.9, 1.85, -2.8], look: [0, 1.75, -5.2], fov: 42 }], lt, t); });
PS('A15', L(15), 'dis', 'hall', (lt, t) => { PT.userData.set('dents'); put(DET(), HALL, { p: [.35, .3, -4.2], ry: 175, ex: 'focused' }); holdIt(DET(), MAG); MIND = 0;
  camK(HALL, [{ at: 0, pos: [.3, 1.95, -4.1], look: [.15, 1.9, -5.35], fov: 40 }, { at: .1, glide: 40, pos: [.25, 1.93, -4.35], look: [.15, 1.9, -5.35], fov: 36 }], lt, t); });
PS('A16', L(16), 'dis', 'hall', (lt, t) => { PT.userData.set('dents'); put(DET(), HALL, { p: [.35, .3, -4.2], ry: 20, ex: 'thinking', head: [-.1, 0, 0] }); holdIt(DET(), MAG); crowd(lt, 'suspicious'); MIND = 1.4;
  camK(HALL, [{ at: 0, pos: [-.8, 1.7, -1.6], look: [.35, 1.55, -4.2], fov: 42 }, { at: .1, glide: 40, pos: [-.6, 1.7, -1.9], look: [.35, 1.57, -4.2], fov: 40 }], lt, t); });
PS('A17', L(17), 'dis', 'hall', (lt, t) => { PT.userData.set('dents'); MIND = 0; camK(HALL, [{ at: 0, pos: [0, 1.86, -3.6], look: [0, 1.86, -5.35], fov: 42 }, { at: .1, glide: 40, pos: [0, 1.86, -4.0], look: [0, 1.86, -5.35], fov: 40 }], lt, t); });
// 18-22 the CCTV replay: before the show a staff member checked the frame briefly; and the painting does not match the catalogue
PS('A18', L(18), 'dis', 'cctv', (lt, t) => { put(DET(), CCT, { ry: 200, ex: 'focused', ...detW(t, L(18), [1.4, 2.0], [.95, -.45], 1.5) }); guardSeat(lt, lerp(180, 25, V9.smoother((lt - .6) / .8)), lt > 1.1 ? 'surprised' : 'calm'); MIND = 0;
  camK(CCT, [{ at: 0, pos: [-1.6, 1.6, 2.2], look: [0, 1.2, -2], fov: 48 }, { at: .1, glide: 50, pos: [-1.3, 1.6, 1.8], look: [0, 1.2, -2.2], fov: 46 }], lt, t); });
PS('A19', L(19), 'dis', 'cctv', (lt, t) => { put(DET(), CCT, live(lt, 1, { p: [.95, 0, -.45], ry: 200, ex: 'focused' }, .6)); guardSeat(lt, lerp(25, 170, V9.smoother((lt - .4) / .7)), 'focused'); MIND = 0;
  camK(CCT, [{ at: 0, pos: [-.9, 1.55, -.2], look: [-.1, 1.15, -2.4], fov: 42 }, { at: .1, glide: 50, pos: [-.7, 1.5, -.7], look: [-.1, 1.15, -2.4], fov: 40 }], lt, t); });
PS('A20', L(20), 'cut', 'hall', (lt, t) => { overlay('cctv', t); PT.userData.set('real'); put(STF(), HALL, { p: [.5, .3, -4.25], ry: 180, ex: 'anxious', ...MO(STF(), 'Interact', lt % 1.6) }); MIND = 0; const z = lt > 3 ? 1 : 0;
  camK(HALL, [{ at: 0, pos: [8.2, 6.2, 7.2], look: [0, 1.0, -4.5], fov: 56 }, { at: 3.0, glide: 20, pos: [3.6, 4.0, -.6], look: [.3, 1.4, -4.6], fov: 40 }], lt, t, { noPunch: true }); });
PS('A21', L(21), 'dis', 'cctv', (lt, t) => { put(DET(), CCT, live(lt, 1, { p: [.95, 0, -.45], ry: 30, ex: 'suspicious', head: [-.08, 0, 0] }, .6)); guardSeat(lt, 40, 'anxious'); MIND = 1.4;
  camK(CCT, [{ at: 0, pos: [1.9, 1.6, 1.6], look: [.6, 1.3, -.7], fov: 44 }, { at: .1, glide: 40, pos: [1.6, 1.55, 1.2], look: [.6, 1.32, -.7], fov: 42 }], lt, t); });
PS('A22', L(22), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); put(DET(), HALL, { p: [-.6, .3, -3.9], ry: 160, ex: 'suspicious' }); holdIt(DET(), BOOK, [-60, 0, 0], { off: [0, .05, .05] }); crowd(lt, 'suspicious'); MIND = 0;
  camK(HALL, [{ at: 0, pos: [-1.9, 2.1, -2.4], look: [-.2, 1.7, -5.3], fov: 42 }, { at: 2.0, glide: 60, pos: [-.4, 1.95, -3.0], look: [0, 1.85, -5.35], fov: 40 }], lt, t); });
// 23-25 the expert: old photographs, UV light on the surface: repairs that do not match the original's history
PS('A23', L(23), 'dis', 'lab', (lt, t) => { LP.userData.set('fake'); put(EXPT(), LAB, { p: [-2.3, 0, -.4], ry: 180, ex: 'focused', ...MO(EXPT(), 'Interact', lt % 1.6) }); put(DET(), LAB, live(lt, 1, { p: [-.9, 0, .4], ry: 210, ex: 'calm' }, .6)); MIND = 0;
  camK(LAB, [{ at: 0, pos: [-.2, 1.7, 2.2], look: [-2.3, 1.1, -1.0], fov: 46 }, { at: .1, glide: 60, pos: [-.6, 1.6, 1.6], look: [-2.3, 1.1, -1.1], fov: 44 }], lt, t); });
PS('A24', L(24), 'dis', 'lab', (lt, t) => { UVON = 1; LP.userData.set(lt > 1.0 ? 'uv' : 'fake'); put(EXPT(), LAB, { p: [-.7, 0, -1.2], ry: 160, ex: 'focused' }); holdIt(EXPT(), UVT, [-70, 0, 0]); put(DET(), LAB, live(lt, 1, { p: [.9, 0, -.6], ry: 200, ex: 'focused' }, .6)); MIND = 0;
  camK(LAB, [{ at: 0, pos: [1.8, 1.6, 1.4], look: [0, 1.4, -2.45], fov: 46 }, { at: .1, glide: 60, pos: [1.2, 1.6, .8], look: [0, 1.45, -2.45], fov: 44 }], lt, t); });
PS('A25', L(25), 'dis', 'lab', (lt, t) => { UVON = 1; LP.userData.set('uv'); put(EXPT(), LAB, { p: [-.7, 0, -1.2], ry: 160, ex: 'surprised' }); holdIt(EXPT(), UVT, [-70, 0, 0]); put(DET(), LAB, live(lt, 1, { p: [.9, 0, -.6], ry: 200, ex: 'realize' }, .6)); MIND = 0;
  camK(LAB, [{ at: 0, pos: [0, 1.6, -1.0], look: [0, 1.55, -2.45], fov: 42 }, { at: 2.6, glide: 60, pos: [1.6, 1.55, .6], look: [.4, 1.4, -1.6], fov: 46 }], lt, t); });
// 26-29 back to the papers: the day before, the owner approved taking the original to storage; no proof it ever came back
PS('A26', L(26), 'dis', 'records', (lt, t) => { RDOOR.userData.set(clamp(lt / .6) * (1 - clamp((lt - 2.2) / .5))); MIND = 0;
  const pull = V9.smoother((lt - 2.3) / .8); CHR.userData.pose({ p: [lerp(RCH0[0], RCH1[0] + .08, pull), lerp(RCH0[1], RCH1[1], pull)], ry: 180 + 25 * Math.sin(Math.PI * pull) });
  if (lt < 2.3) put(DET(), REC, { ry: 160, ex: 'focused', ...detW(t, L(26) + .25, [-2.3, 3.2], [-.75, -1.0], 2.0) });
  else put(DET(), REC, { p: [-.75, 0, -1.0], ry: 120, ex: 'focused', ...MO(DET(), 'Interact', clamp(lt - 2.3, 0, 1.2)) });
  camK(REC, [{ at: 0, pos: [1.9, 1.7, -2.6], look: [-1.6, 1.3, 2.6], fov: 50 }, { at: .1, glide: 40, pos: [2.2, 1.7, -2.2], look: [-.6, 1.2, .2], fov: 48 }], lt, t); });
PS('A27', L(27), 'dis', 'records', (lt, t) => { MIND = 0; CHR.userData.pose({ p: RCH1, ry: 180 }); const sp = V9.seatPut(RCH1, 180, DET().spec.s), st = V9.smoother(lt / .35);
  put(DET(), REC, { p: [lerp(-.75, sp.p[0], st), 0, lerp(-1.0, sp.p[2], st)], ry: lerp(120, 180, st), ex: 'focused', ...sitMove(lt, .4, 1.1, 'down', { seat: CHR.userData.seatH }) });
  camK(REC, [{ at: 0, pos: [2.1, 1.6, 1.0], look: [0, 1.0, -1.5], fov: 46 }, { at: .1, glide: 40, pos: [1.7, 1.5, .4], look: [0, .95, -1.6], fov: 44 }], lt, t); });
PS('A28', L(28), 'dis', 'records', (lt, t) => { MIND = 0; seatDet(lt, 180, lt > 2.2 ? 'realize' : 'focused', { head: [.12, 0, 0] });
  camK(REC, [{ at: 0, pos: [.35, 1.35, -1.85], look: [.05, .81, -2.35], fov: 38 }, { at: 2.4, glide: 40, pos: [1.4, 1.6, .2], look: [-.2, 1.2, -1.4], fov: 44 }], lt, t, { near: true, kick: [[.6, .5]] }); });
PS('A29', L(29), 'dis', 'records', (lt, t) => { RETURN_HI.material.opacity = .35 + .25 * Math.sin(lt * 6); MIND = 0; const sw = V9.smoother((lt - 1.3) / .9); seatDet(lt, lerp(180, 305, sw), lt > 1.6 ? 'suspicious' : 'focused');
  camK(REC, [{ at: 0, pos: [.05, 1.25, -1.75], look: [0, .81, -2.1], fov: 40 }, { at: 1.2, glide: 40, pos: [-1.6, 1.5, .4], look: [-.1, 1.1, -1.2], fov: 44 }], lt, t, { near: true }); });
// 30-31 the storage room: the original painting hidden behind the equipment cabinet (the owner bursts in)
PS('A30', L(30), 'dis', 'storage', (lt, t) => { SDOOR.userData.set(clamp(lt / .55)); SPO.visible = true; SHEET.visible = true; SHEET.userData.set(0); put(DET(), STO, { ry: 180, ex: 'focused', ...detW(t, L(30) + .2, [0, 4.75], [.5, -.6], 2.4) }); holdIt(DET(), TORCH, [-80, 0, 0]); MIND = 0;
  camK(STO, lt < .8 ? [{ at: 0, pos: [-.6, 1.4, 1.2], look: [0, 1.3, 4.6], fov: 48 }] : trackK(DET(), [-.7, 1.5, -2.9], { lz: .8, fov: 48 }), lt, t, { noDrift: true }); }, { split: false });
PS('A31', L(31), 'dis', 'storage', (lt, t) => { SPO.visible = true; SHEET.visible = true; SHEET.userData.set(clamp((lt - .35) * 30, 0, 59)); FOUND = clamp((lt - 1.3) / .5);
  put(DET(), STO, { p: [1.35, 0, -3.55], ry: 128, ex: lt > 1.25 ? 'surprised' : 'focused', ...(lt < 1.7 ? MO(DET(), 'Interact', lt * .9) : {}) });
  SDOOR.userData.set(clamp((lt - 1.55) / .22)); put(OWN(), STO, { ry: 180, ex: 'dread', ...detW(t, L(31) + 1.7, [0, 4.75], [0, 3.0], 1.0, 'owner') }); MIND = 0;
  camK(STO, [{ at: 0, pos: [3.9, 1.5, -1.5], look: [1.9, .8, -4.1], fov: 48 }, { at: 1.8, glide: 40, pos: [-1.6, 1.6, -2.4], look: [.8, 1.2, 1.2], fov: 50 }], lt, t, { kick: [[1.0, .5]] }); });
// 32-37 the truth: the painting on the wall was never the original; the owner hid the real one, mounted a copy, staged the blackout
PS('A32', L(32), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); crowd(lt, 'suspicious', { face: 180 }); put(DET(), HALL, live(lt, 1, { p: [0, .3, -4.2], ry: 0, ex: 'focused' }, .6)); ownerAt(lt, { ex: 'anxious' }); put(GRD(), HALL, live(lt, 20, { p: [-2.2, .3, -4.9], ry: 30, ex: 'calm' }, .7)); MIND = 0;
  camK(HALL, [{ at: 0, pos: [0, 2.6, 4.0], look: [0, 1.6, -4.4], fov: 48 }, { at: .1, glide: 60, pos: [0, 2.2, 2.4], look: [0, 1.6, -4.4], fov: 46 }], lt, t); });
PS('A33', L(33), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); PT.position.x = -.65; PB2.visible = true; PB2.userData.set('real'); PB2.position.x = .7; put(DET(), HALL, live(lt, 1, { p: [1.9, .3, -4.3], ry: 300, ex: 'focused' }, .6)); MIND = 0;
  camK(HALL, [{ at: 0, pos: [0, 1.9, -1.8], look: [0, 1.86, -5.35], fov: 46 }, { at: .1, glide: 50, pos: [0, 1.9, -2.4], look: [0, 1.86, -5.35], fov: 44 }], lt, t); });
PS('A34', L(34), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); ownerAt(lt, { ex: 'dread', ry: 30 }); crowd(lt, 'surprised', { face: 150 }); MIND = 1.4;
  camK(HALL, [{ at: 0, pos: [-1.6, 1.7, -2.4], look: [-3.2, 1.75, -4.7], fov: 42 }, { at: .1, glide: 40, pos: [-1.8, 1.72, -2.8], look: [-3.2, 1.77, -4.7], fov: 40 }], lt, t); });
PS('A35', L(35), 'dis', 'hall', (lt, t) => { overlay('flash', t); PT.userData.set('fake'); put(STF(), HALL, { p: [.5, .3, -4.25], ry: 180, ex: 'anxious', ...MO(STF(), 'Interact', lt % 1.6) }); put(OWN(), HALL, live(lt, 3, { p: [-1.2, .3, -4.4], ry: 60, ex: 'sinister' }, .7)); MIND = 0;
  camK(HALL, [{ at: 0, pos: [2.6, 2.0, -1.8], look: [0, 1.6, -5], fov: 46 }, { at: .1, glide: 50, pos: [2.2, 2.0, -2.4], look: [0, 1.6, -5], fov: 44 }], lt, t, { noPunch: true }); });
PS('A36', L(36), 'dis', 'hall', (lt, t) => { overlay('flash', t); DARK = clamp((lt - 1.2) / .3); put(OWN(), HALL, { p: [8.0, 0, -2.6], ry: 90, ex: 'sinister', ...MO(OWN(), 'Interact', clamp(lt, 0, 1.5)) }); MIND = 0;
  camK(HALL, [{ at: 0, pos: [5.4, 1.7, -.6], look: [8.9, 1.4, -2.6], fov: 42 }, { at: .1, glide: 50, pos: [6.0, 1.65, -1.0], look: [8.9, 1.4, -2.6], fov: 40 }], lt, t, { noPunch: true }); });
PS('A37', L(37), 'dis', 'hall', (lt, t) => { overlay('flash', t, .8); DARK = .7; PT.userData.set('empty'); crowd(lt, 'surprised'); MIND = 0;
  camK(HALL, [{ at: 0, pos: [-7.6, 4.6, 6.6], look: [0, 1.0, -2], fov: 52 }, { at: .1, glide: 60, pos: [-6.8, 4.0, 5.2], look: [0, 1.0, -2.4], fov: 50 }], lt, t, { noPunch: true }); });
// 38-40 but he forgot one thing: a copy can look identical, its history cannot change with it (the guards take the owner)
PS('A38', L(38), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); PT.position.x = -.65; PB2.visible = true; PB2.position.x = .7; put(DET(), HALL, { p: [0, .3, -3.6], ry: 0, ex: 'mocking', ...MO(DET(), 'Idle_Talking_Loop', lt, { loop: true }) }); holdIt(DET(), MAG); crowd(lt, 'suspicious', { face: 180 }); MIND = 1.4;
  camK(HALL, [{ at: 0, pos: [.7, 1.65, -1.2], look: [0, 1.6, -3.6], fov: 42 }, { at: .1, glide: 40, pos: [.6, 1.65, -1.5], look: [0, 1.62, -3.6], fov: 40 }], lt, t); });
PS('A39', L(39), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); PT.position.x = -.65; PB2.visible = true; PB2.position.x = .7; MIND = 0; const a = -.5 + lt * .22;
  camK(HALL, [{ at: 0, pos: [Math.sin(a) * 2.6, 1.9, -5.35 + Math.cos(a) * 2.6], look: [0, 1.86, -5.35], fov: 42 }], lt, t, { push: .04 }); }, { split: false });
PS('A40', L(40), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); put(OWN(), HALL, { p: [-2.0, .3, -4.5], ry: 20, ex: 'despair', head: [.15, 0, 0] }); put(GRD(), HALL, live(lt, 20, { p: [-2.8, .3, -4.4], ry: 70, ex: 'focused' }, .7)); put(DET(), HALL, live(lt, 1, { p: [.8, .3, -4.0], ry: 300, ex: 'calm' }, .6)); crowd(lt, (i) => i % 2 ? 'surprised' : 'suspicious', { face: 180 }); MIND = 0;
  camK(HALL, [{ at: 0, pos: [-.2, 2.2, .4], look: [-1, 1.5, -4.4], fov: 48 }, { at: .1, glide: 60, pos: [-.4, 2.0, -.4], look: [-1, 1.5, -4.4], fov: 46 }], lt, t); });
// 41-42 and you? would you have noticed before the detective? (he turns to us)
PS('A41', L(41), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); put(DET(), HALL, live(lt, 1, { p: [0, .3, -3.4], ry: lt < .5 ? 200 : 0, ex: 'calm' }, .6)); crowd(lt, 'calm', { face: 180 }); MIND = 1.4;
  camK(HALL, [{ at: 0, pos: [0, 1.9, .6], look: [0, 1.5, -3.4], fov: 46 }, { at: .1, glide: 50, pos: [0, 1.75, -.4], look: [0, 1.55, -3.4], fov: 44 }], lt, t); });
PS('A42', L(42), 'dis', 'hall', (lt, t) => { PT.userData.set('fake'); put(DET(), HALL, { p: [0, .3, -3.4], ry: 0, ex: 'mocking', talk: 0, ...MO(DET(), 'Idle_Talking_Loop', lt, { loop: true }) }); holdIt(DET(), MAG, [0, 0, 0]); crowd(lt, 'calm', { face: 180 }); MIND = 1.4;
  camK(HALL, [{ at: 0, pos: [0, 1.65, -1.4], look: [0, 1.62, -3.4], fov: 42 }, { at: .1, glide: 60, pos: [0, 1.65, -1.7], look: [0, 1.63, -3.4], fov: 40 }], lt, t); });
SHOTS.sort((a, b) => a.t0 - b.t0);

export function initShots(timing) { TM.env = timing.env; TM.vis = timing.vis; TM.caps = timing.caps; for (let i = 0; i < SHOTS.length; i++) SHOTS[i].t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t0 : timing.end; }
export function runShot(sh, t) { reset(t); sh.fn(t - sh.t0, t); }
export const WHITEK = { k: 0 };
export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); efReset(); MIND = 0; HALL.visible = true; PT.userData.set(o.pic || 'empty'); crowd(.5, o.crowdEx || 'surprised', { face: o.face ?? 180 });
  if (o.det !== false) { put(DET(), HALL, { p: o.dp || [.6, .3, -4.0], ry: o.dry ?? 200, ex: o.ex || 'focused' }); holdIt(DET(), MAG); }
  if (o.own) put(OWN(), HALL, { p: [-1.6, .3, -4.3], ry: 20, ex: 'dread' }); setLight('hall'); scene.updateMatrixWorld(true); attachHeld(DET());
  const c = o.cam || [1.6, 1.9, -1.2], g = o.tgt || [0, 1.8, -5]; look(V(...c).add(HALL.position), V(...g).add(HALL.position), o.fov || 46); } };
export const BENCH = { id: 'BENCH', t0: 0, fn: (lt, t, o = {}) => { reset(0); if (o.roof) { ZC.ROOF.visible = true; ZC.roofAt(3); alleyLight(); setRig(RIGS.alley); put(GM(), ZC.ROOF, { p: [0, 0, -6.2], ry: 180, ex: 'evil' }); const c = o.cam, g = o.tgt; look(V(...c).add(ZC.ROOF.position), V(...g).add(ZC.ROOF.position), o.fov || 50); ZC.zcLate(3, camera); return; } STREET.visible = true; streetLight(0); if (o.rig) setRig({ ...RIGS.street, ...o.rig }); const ids = ['aren', 'guard', 'fire', 'strong', 'thug1', 'thug2', 'thug3', 'gunman'];
  if (o.act) { const L = o.act, n = L.length, sp = o.sp ?? .85; ids.forEach((id) => put(CHARS[id], STREET, { p: [0, -50, -30], visible: false }));
    L.forEach((a, i) => { const id = o.who ? o.who[i % o.who.length] : ids[i % ids.length]; const pz = o.beats ? perform(o.lt, o.beats, { seed: i }) : typeof a === 'string' && POSES[a] && !o.faceOnly ? perform(5, [[0, a]], { seed: i, still: true }) : a.includes('|') ? { ex: a.split('|')[0], talk: a.split('|')[1] } : { ex: a };
      put(CHARS[id], STREET, { p: [(i - (n - 1) / 2) * sp, .18, -9], ry: o.ry ?? 0, ...pz, blink: false, still: true }); });
    const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); return; }
  ids.forEach((id, i) => put(CHARS[id], STREET, { p: [(i - 3.5) * .85, .18, -9], ry: o.ry ?? 0, ex: ['sly', 'angry', 'grinTeeth', 'confident', 'evil', 'sneaky', 'frown', 'calm'][i] }));
  const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); } };
