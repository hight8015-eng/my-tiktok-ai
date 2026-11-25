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
const blinkTimes = (seed) => { if (BLK.has(seed)) return BLK.get(seed); const a = []; let t = .4 + hs(seed) * 1.2; while (t < 1200) { a.push(t); t += .5 + 1.8 * hs(seed * 3.7 + a.length * 1.3) ; } BLK.set(seed, a); return a; };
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
let RAINX = [];   // v9.1 rain keep-outs [x, z, r, top] (world): no drops on or through characters and umbrellas (user 2026-11-25)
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
    const dx = px - cam.x, dy = y - cam.y, dz = pz - cam.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz); if (dist < 2.4) continue; let inX = false; for (const e of RAINX) { if (y < e[3] && (px - e[0]) ** 2 + (pz - e[1]) ** 2 < e[2] * e[2]) { inX = true; break; } } if (inX) continue;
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
const L1S = [0.0, 1.46, 6.66, 9.76, 11.46, 13.28, 16.18, 18.8, 27.82, 30.22, 34.9, 37.14, 39.34, 41.7, 46.46, 48.24, 52.06, 56.9, 59.56, 61.72, 64.04, 67.32, 70.08, 72.22, 75.7, 77.76, 79.68, 82.22, 84.76, 91.0, 96.88, 98.44, 100.84, 103.44, 106.96, 110.66, 112.02, 114.5, 118.36, 121.58, 124.4, 125.86, 130.32, 134.98, 138.96, 140.22, 145.24, 146.58, 149.48, 151.9, 156.68, 160.1, 163.62, 164.94, 166.52, 171.06, 172.18, 174.26, 178.32, 179.12], TEND = 188.16, CAPT1 = [0.0, 0.69, 1.46, 2.43, 4.0, 4.93, 6.66, 7.56, 8.61, 9.76, 10.46, 11.46, 12.51, 13.28, 14.31, 14.89, 16.18, 17.64, 18.39, 18.8, 20.05, 20.85, 22.07, 23.59, 24.86, 26.31, 27.82, 28.8, 30.22, 31.2, 33.15, 34.9, 35.53, 37.14, 38.02, 39.34, 40.02, 41.7, 42.54, 43.01, 44.13, 44.6, 46.46, 47.35, 48.24, 49.13, 50.53, 52.06, 53.11, 54.26, 56.9, 57.51, 58.27, 59.56, 60.43, 61.72, 62.81, 64.04, 65.17, 66.47, 67.32, 68.75, 69.21, 70.08, 71.31, 72.22, 73.14, 74.16, 75.7, 76.29, 77.76, 78.74, 79.68, 80.66, 82.22, 83.91, 84.76, 85.98, 87.33, 88.0, 89.31, 89.58, 91.0, 92.04, 92.79, 93.74, 95.46, 96.88, 97.28, 98.44, 99.84, 100.84, 102.55, 103.44, 104.73, 105.25, 106.96, 107.64, 109.1, 110.66, 110.98, 112.02, 113.05, 114.5, 115.49, 116.36, 118.36, 119.36, 120.14, 121.58, 122.6, 123.57, 124.4, 125.86, 126.92, 127.99, 128.55, 130.32, 131.9, 133.56, 134.98, 135.37, 136.84, 137.62, 138.96, 140.22, 141.13, 142.15, 143.31, 145.24, 146.58, 147.64, 149.48, 150.0, 151.9, 153.11, 155.04, 156.68, 157.35, 158.03, 160.1, 161.38, 163.62, 164.38, 164.94, 165.57, 166.52, 167.86, 168.93, 171.06, 172.18, 173.2, 174.26, 174.95, 175.75, 176.6, 178.32, 179.12, 180.17, 181.65, 183.12, 184.12];
// THE EMPTY FRAME channel: shared director (camera v4: one continuous camera per line, smooth station glides, analytic distance guard,
// per-line sight-line culling, tracking keys). Extracted from ep1 (2026-11-25) so every episode of the channel uses the same camera.
// Needs from the episode block: SETS, CULL, CHARS, L1S/LE/CAPT1, STN, and ROOMB filled in.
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
  const drift = (lk, from, to, j) => { const dur = to - from; if (dur < .5 || o.noDrift) return null; const rel = [lk.pos[0] - lk.look[0], lk.pos[2] - lk.look[2]], a = Math.atan2(rel[0], rel[1]) + CVSIDE * (j % 2 ? -.24 : .24), r = Math.hypot(...rel) * (j % 2 ? 1.1 : .9);
    return { at: from, glide: dur * 30, pos: [lk.look[0] + Math.sin(a) * r, lk.pos[1] + (j % 2 ? .3 : .16), lk.look[2] + Math.cos(a) * r], look: [...lk.look], fov: (lk.fov ?? 44) + (j % 2 ? 1.5 : -1.5), roll: 0 }; };
  const out = [...ks]; let end0 = base.at + (ks.length > 1 ? base.glide / 30 : 0); const d0 = drift(base, end0, segEnd[0], 0); if (d0) out.push(d0);
  stn.forEach((s, j) => { const [, k1v] = V9.variantKeys(base.pos, base.look, base.fov ?? 44, j + 1, CVSIDE), SC = [[1.55, .9, 5], [1.0, -.35, 0], [.78, .1, -4]][j % 3], k1 = { ...k1v, pos: [base.look[0] + (k1v.pos[0] - base.look[0]) * SC[0], Math.max(.6, k1v.pos[1] + SC[1]), base.look[2] + (k1v.pos[2] - base.look[2]) * SC[0]], fov: (k1v.fov ?? 44) + SC[2] }; const kj = glideTo(null, k1, s, 16); out.push(kj); const dj = drift(kj, s + 16 / 30, segEnd[j + 1], j + 1); if (dj) out.push(dj); });
  return out;
}
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = lineKeys(keys, b0, o).map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const kk = (o.kick || []).map(k => typeof k[0] === 'number' ? [k[0] + b0, k[1] * .5] : k);
  if (!o.punch && !o.noPunch) { const w = TM.caps.find(c => String(c[2]).includes('*') && c[0] >= b0 + .2 && c[0] < b0 + 3.5); if (w) o = { ...o, punch: { at: w[0], rate: .16, n: 30 } }; }
  const RB = ROOMB[Object.keys(SETS).find(k => SETS[k].root === set)];
  const plan = (l, tt) => { const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: kk, mode: o.mode }, l, tt, { caps: TM.caps }); const gd = camGuard(set, c.pos, c.look, o.near);
    c.pos = gd.p; c.fov = Math.min(64, 2 * Math.atan(Math.tan(Math.max(c.fov, 40) * Math.PI / 360) * gd.k) * 360 / Math.PI);
    if (!o.still) { const f = [c.look[0] - c.pos[0], 0, c.look[2] - c.pos[2]], fl = Math.hypot(f[0], f[2]) || 1, rx = -f[2] / fl, rz = f[0] / fl, sw = .2 * Math.sin(tt * .47 + 1.1) + .06 * Math.sin(tt * 1.13), up = .06 * Math.sin(tt * .31 + .4);
      c.pos = [c.pos[0] + rx * sw, c.pos[1] + up, c.pos[2] + rz * sw]; c.roll = (c.roll || 0) + 1.3 * Math.sin(tt * .29 + 1.7); }
    c.pos = roomIn(RB, c.pos); return c; };
  const c = plan(lt, t);
  const fk = Object.keys(SETS).find(k => SETS[k].root === set), li = L1S.findIndex(x => Math.abs(x - b0) < .01), pool = typeof FGPOOL !== 'undefined' ? FGPOOL[fk] : null;
  if (pool && pool.length && li >= 0 && li % 2 === 0 && !o.noFG) { const st1 = (CVON && !o.noVar) ? STN(b0, CVEND)[0] : undefined, fEnd = Math.min(st1 ?? CVEND, CVEND), fa = Math.min(sstep(b0, b0 + .3, t), 1 - sstep(fEnd - .3, fEnd, t)), g = pool[(li / 2) % pool.length], c0 = plan(0, b0), f = [c0.look[0] - c0.pos[0], c0.look[1] - c0.pos[1], c0.look[2] - c0.pos[2]], fl = Math.hypot(...f), u = f.map(v => v / fl), rx = -u[2], rz = u[0], se = fEnd, cE = plan(se - b0, se), dx = (cE.pos[0] - c0.pos[0]) * rx + (cE.pos[2] - c0.pos[2]) * rz, sd = dx > 0 ? -1 : 1;   /* the side it slides OUT of */
    if (Math.abs(dx) < .8) { g.position.set(c0.pos[0] + u[0] * 1.5 + rx * sd * .55, 0, c0.pos[2] + u[2] * 1.5 + rz * sd * .55); g.rotation.y = Math.atan2(-u[0], -u[2]); g.visible = fa > .01; g.traverse(m => { if (m.isMesh) { m.material.opacity = fa; m.material.transparent = fa < .999; } }); } }   // re-anchored at every station (after its fast move), at the frame edge
  look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll);
  const cr = CULL[Object.keys(SETS).find(k => SETS[k].root === set)];
  if (cr && !o.noCull) { const T = [V(...c.look).add(set.position)]; for (const C of Object.values(CHARS)) if (C.g && C.g.parent === set && C.g.visible) T.push(C.g.getWorldPosition(V()).add(V(0, 1.2 * (C.spec.s || .85), 0)));
    for (let s = b0; s <= Math.min(CVEND, b0 + 12); s += .4) { const cs = plan(s - b0, s); cr.test(V(...cs.pos).add(set.position), [V(...cs.look).add(set.position), ...T.slice(1)]); } }   // one cull set per line: nothing pops mid-shot
  return c; };
// v2 camera guard (user rule: never too close on faces, the room stays visible): the camera keeps >= 3.8 m from what it looks at
// (2.0 m for prop inserts with o.near) and >= 3.2 m from every character head in front of it, backing off along its own view line,
// then stays inside the room. Applied to the final interpolated camera, so glides stay continuous.
const ROOMB = {};   // each episode block fills its sets' bounds: Object.assign(ROOMB, { set: [x0, y0, z0, x1, y1, z1] })
// v9.3 fix (ls2_v4 pink frames 33.6 s / 100.2 s: the guard backed the camera onto the wall plane, the micro-drift pushed it through):
// the lens stays .4 m inside every wall and .35 m under the ceiling, checked again AFTER the drift.
const roomIn = (B, p) => B ? [clamp(p[0], B[0] + .4, B[3] - .4), clamp(p[1], B[1], B[4] - .35), clamp(p[2], B[2] + .4, B[5] - .4)] : p;
function camGuard(set, pos, lk, near) {
  const key = Object.keys(SETS).find(k => SETS[k].root === set); const B = ROOMB[key];
  const d = [pos[0] - lk[0], pos[1] - lk[1], pos[2] - lk[2]], L0 = Math.hypot(...d) || 1, u = d.map(v => v / L0), Rh = 2.7;
  const base = Math.max(L0, near ? 2.0 : 3.3); let L = base;
  for (const C of Object.values(CHARS)) { if (!(C.g && C.g.parent === set && C.g.visible)) continue; const w = C.g.getWorldPosition(V()).sub(set.position), h = [w.x - lk[0], w.y + 1.25 * (C.spec.s || .85) - lk[1], w.z - lk[2]];
    const a = h[0] * u[0] + h[1] * u[1] + h[2] * u[2], perp2 = h[0] * h[0] + h[1] * h[1] + h[2] * h[2] - a * a, need = a + Math.sqrt(Math.max(0, Rh * Rh - perp2));
    const wgt = sstep(base + .6, base - .6, a); L = Math.max(L, base + (Math.max(base, need) - base) * wgt); }
  let p = lk.map((v, j) => v + u[j] * L);
  p = roomIn(B, p);
  const Lc = Math.hypot(p[0] - lk[0], p[1] - lk[1], p[2] - lk[2]) || 1; return { p, k: Math.max(1, Math.min(1.6, L / Lc)) }; }

// ===================================================================== THE LAST SCREAM "เสียงกรีดร้องครั้งสุดท้าย" (detective channel, case 2)
// Storyboard = the user's 6 comic pages: the mansion at night in the rain with police cars, the locked bedroom, three neighbours, the wife
// (video-call alibi) and the butler (receipt), the old tape deck + timer plug, the forensic audio screen, the purple flashback, the interrogation.
// Rules (memory: user-corrections-log): one smooth camera per line (lib/direct.js), track walkers, never too close, full backgrounds,
// props that act, accessories on every role, held props locked to the hand with their angle following it.
import * as V9P from './v9_props.js';
const say = (t, a, b) => t >= a && t < b ? talkAt(t) : 0;
await loadMocap('mocap/ual1.json');
const MO = (C, clip, lt, o = {}) => { const P = mocapPose(C, clip, lt, o); delete P.root; delete P.yaw; return P; };
const L = (i) => L1S[i], LE = (i) => (i + 1 < L1S.length ? L1S[i + 1] : TEND);
const DET = () => CHARS.det, WIFE = () => CHARS.wife, BUT = () => CHARS.butler, NB1 = () => CHARS.nb1, NB2 = () => CHARS.nb2, NB3 = () => CHARS.nb3, COP1 = () => CHARS.cop1, COP2 = () => CHARS.cop2, TECH = () => CHARS.tech;

// ---- sets (Blender-baked from specs/make_specs2.py)
const SETS = {}; for (const [k, u, p] of [['manor', 'sets/ls_manor.glb', [3000, 0, 0]], ['bedroom', 'sets/ls_bedroom.glb', [3000, 0, 400]], ['interro', 'sets/ls_interro.glb', [3000, 0, 800]], ['lab', 'sets/ls_audiolab.glb', [3000, 0, 1200]]]) SETS[k] = await loadSet(scene, u, { pos: p, ink: true });
const MAN = SETS.manor.root, BED = SETS.bedroom.root, INT = SETS.interro.root, LAB = SETS.lab.root;
Object.assign(ROOMB, { manor: [-12, .35, -5.8, 12, 16, 18], bedroom: [-3.75, .35, -2.75, 3.75, 3.0, 2.75], interro: [-2.75, .35, -2.25, 2.75, 2.8, 2.25], lab: [-3.75, .35, -2.75, 3.75, 3.0, 2.75] });
const hideName = (root, re) => root.traverse(o => { if (o.isMesh && re.test(o.name)) o.visible = false; });
hideName(BED, /^win_emit/); hideName(INT, /^(office_notepads|clipboard|small_L4)/);   // their scale came out table-sized
// a baked texture that fails to decode leaves its surface plain white (the lab floor did): repaint any such floor with painted planks
const plankTex = () => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = ['#5a3c28', '#62422c', '#553824', '#5e3e2a'][i % 4]; x.fillRect(0, i * 64, 512, 64); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, i * 64, 512, 3); x.fillRect((i * 173) % 512, i * 64, 3, 64); }
  for (let k = 0; k < 300; k++) { x.fillStyle = 'rgba(30,18,10,.12)'; x.fillRect(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 60, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; };
for (const k of Object.keys(SETS)) SETS[k].root.traverse(o => { if (o.isMesh && /^floor/.test(o.name) && !(o.material.map && o.material.map.image)) { o.material = new THREE.MeshLambertMaterial({ map: plankTex() }); console.log('repaired floor in', k); } });
const CULL = {}; for (const k of Object.keys(SETS)) CULL[k] = V9.makeCuller(SETS[k].root);
const RIGP = {
  manor: { dir: [-.4, .7, .6], cel: .56, base: .95, key: ['#9fb4ff', .36], keySide: -1, fill: ['#2a3a7a', .28], top: ['#b8c8ff', .12], rim: ['#ffb060', .45], rimDir: [1, .3], rim2: ['#ff3a4a', .35], shadow: .2, rimW: .007 },
  bedroom: { dir: [-.3, .7, .6], cel: .58, base: .98, key: ['#ffcf90', .4], keySide: -1, fill: ['#3a4a8a', .26], top: ['#c8d0ff', .12], rim: ['#7a9aff', .45], rimDir: [1, .3], rim2: ['#ffcf90', .3], shadow: .18, rimW: .007 },
  flash: { dir: [-.3, .7, .6], cel: .58, base: .9, key: ['#c89aff', .4], keySide: -1, fill: ['#3a2a6a', .3], top: ['#e8d8ff', .12], rim: ['#ff7ad0', .45], rimDir: [1, .3], rim2: ['#a25bff', .35], shadow: .2, rimW: .007 },
  interro: { dir: [0, 1, .2], cel: .6, base: 1.0, key: ['#fff0d0', .5], keySide: -1, fill: ['#3a4050', .2], top: ['#fff6e0', .2], rim: ['#9fb4ff', .35], rimDir: [1, .3], rim2: ['#ffcf90', .2], shadow: .22, rimW: .007 },
  lab: { dir: [-.3, .6, .7], cel: .58, base: 1.0, key: ['#9fc8ff', .42], keySide: -1, fill: ['#2a3a6a', .24], top: ['#d8e8ff', .12], rim: ['#7fd8ff', .5], rimDir: [1, .3], rim2: ['#ffcf90', .3], shadow: .16, rimW: .007 } };
let FLASH = 0;
const GRADE = { manor: [1.7, 2.6], bedroom: [1.75, 2.3], interro: [1.45, 2.0], lab: [1.62, 2.2] };   // [exposure lift, ambient fill]
function setLight(key) {
  const R = SETS[key].root, W = (x, y, z) => R.localToWorld(V(x, y, z)); POST.lift = GRADE[key][0] * (FLASH > .5 ? .92 : 1); POST.vig = .24; POST.sat = 1.32;
  setRig(key === 'bedroom' && FLASH > .5 ? RIGP.flash : RIGP[key]);
  if (key === 'manor') { nightCity({ top: '#04081a', mid: '#0c1636', hor: '#1e2c5a', glow: '#3a4a8a', glowAmt: .1, cloud: '#141c3a', hemiI: GRADE.manor[1], sunI: .3, fog: '#16224a', fogN: 18, fogF: 75, stars: .1, moon: .5 });
    neonPt(0, W(0, 3.4, -7.6), '#ffd9a0', 6, 10); const a = POL.userData.r ?? .5; neonPt(1, W(6.4, 2.2, 8.8), '#ff2a3a', 4 * a, 12); neonPt(2, W(5.8, 2.2, 9.2), '#2a6aff', 4 * (1 - a), 12); }
  else if (key === 'bedroom') { nightCity({ hemiI: GRADE.bedroom[1] * (FLASH > .5 ? .85 : 1), sunI: .15, fog: '#141a30', fogN: 10, fogF: 40, stars: 0, moon: 0, glowAmt: .25 }); neonPt(0, W(-1.45, 1.2, -2.6), '#ffcf90', 4.5, 6); neonPt(1, W(-3.6, 2.0, -.6), '#7a9aff', 3, 7); neonPt(2, W(1.45, .9, -2.4), '#ffcf90', 0, 3); }
  else if (key === 'interro') { nightCity({ hemiI: GRADE.interro[1], sunI: .15, fog: '#141824', fogN: 10, fogF: 40, stars: 0, moon: 0, glowAmt: .2 }); neonPt(0, W(0, 2.2, -.4), '#fff0d0', 9, 6); neonPt(1, W(0, 1.6, -2.3), '#7a9aff', 1.5, 5); }
  else { nightCity({ hemiI: GRADE.lab[1], sunI: .15, fog: '#121a2e', fogN: 10, fogF: 40, stars: 0, moon: 0, glowAmt: .25 }); neonPt(0, W(0, 1.75, -2.6), '#7fb8ff', 6, 7); neonPt(1, W(1.5, 1.4, -2.0), '#ffcf90', 3, 5); }
  Wd.setShadowFocus(R.position.x, 1, R.position.z, 10); }

// ---- the world that acts + is full (v9 / v9.1 kit)
const cnv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const sign = (parent, w, h, p, r, draw, px = 512) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: cnv(px, Math.round(px * h / w), draw), transparent: true }), { p, r, parent, cast: false }); m.userData.noInk = true; return m; };
const TICK = { manor: [], bedroom: [], interro: [], lab: [] };
const MOTES = {}; for (const [k, R0, b, col, n] of [['bedroom', BED, [-3, .4, -2.6, 3, 3, 2.6], '#d8e0ff', 140], ['interro', INT, [-2.4, .4, -2.2, 2.4, 2.7, 2.2], '#fff0d0', 160], ['lab', LAB, [-3, .4, -2.6, 3, 3, 2.6], '#cfe4ff', 120]]) MOTES[k] = V9.dustMotes(R0, b, { n, color: col, seed: n });
// manor: police cars (their bars light the scene), crime-scene tape at the gate, houses across the street, the city far behind
const POL = V9P.policeCar(MAN, { p: [6.6, 0, 9.4], ry: -90 }), POL2 = V9P.policeCar(MAN, { p: [-8.2, 0, 10.4], ry: 95 }); TICK.manor.push(t => POL.userData.update(t), t => POL2.userData.update(t + .3));
const tapeTex = cnv(512, 32, (x, W, H) => { x.fillStyle = '#ffd400'; x.fillRect(0, 0, W, H); x.fillStyle = '#1a1410'; x.font = 'bold 22px Tahoma'; for (let i = 0; i < 3; i++) x.fillText('POLICE LINE  DO NOT CROSS', 8 + i * 300, 24); }); tapeTex.wrapS = THREE.RepeatWrapping;
for (const [a, b] of [[[-2.0, 1.0, 5.35], [-6.2, 1.0, 5.35]], [[2.0, 1.0, 5.35], [6.2, 1.0, 5.35]], [[-2.0, .95, 5.4], [2.0, .95, 5.4]]]) { const len = Math.hypot(b[0] - a[0], b[2] - a[2]); const t2 = tapeTex.clone(); t2.needsUpdate = true; t2.repeat.set(len / 2.4, 1);
  const m = mesh(new THREE.PlaneGeometry(len, .08), basic('#ffffff', { map: t2, side: THREE.DoubleSide, noInk: true }), { p: [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2], parent: MAN, cast: false }); m.rotation.y = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); }
{ const g = group({ parent: MAN, p: [0, 0, 19], r: [0, 90, 0] }); V9.terraceRow(g, { at: 0, side: 1, z0: -16, z1: 16, seed: 71, hMin: 7, hMax: 11 }); }
V9.skyline(MAN, { p: [0, 12, -48], w: 130, h: 30, seed: 12, cols: ['#1a2448', '#141c3a', '#0e1430'] });
// bedroom: tape deck + timer plug on the right nightstand, rain-dark window, the locked door, family portraits, a sheet over the body
const DECK = V9P.tapeDeck(BED, { p: [1.45, .62, -2.55] }), PLUG = V9P.timerPlug(BED, { p: [1.95, .32, -2.965], cable: [[0, -.1, .05], [-.1, -.26, .16], [-.36, -.08, .32], [-.48, .32, .38]] });
TICK.bedroom.push(t => DECK.userData.update(t), t => PLUG.userData.update(t));
mesh(new THREE.PlaneGeometry(1.5, 1.9), basic('#ffffff', { map: V9.nightViewTex({ seed: 21 }), noInk: true, fog: false }), { p: [-3.935, 1.75, -.6], r: [0, 90, 0], parent: BED, cast: false });
const BDOOR = V9.makeDoor(BED, { p: [3.985, 0, .6], ry: -90, w: 1.0, h: 2.2, hinge: 'left' }); const KEY = mesh(rbox(.03, .09, .02), toon('#d9a93a'), { p: [-.42, 1.02, .07], parent: BDOOR });
V9.artWall(BED, { plane: 'z', at: -2.99, dir: 1, rect: [-3.6, 1.95, 3.6, 3.0], avoid: [[-1.0, 0, 1.0, 1.75]], seed: 81, maxH: .55 });
V9.artWall(BED, { plane: 'x', at: -3.99, dir: 1, rect: [.6, 1.3, 2.7, 2.9], seed: 82, maxH: .5 });
const RADIO = V9P.radio(BED, { p: [3.62, 1.0, -1.45], ry: -90, color: '#5a3424' }); TICK.bedroom.push(t => RADIO.userData.update(t)); RADIO.visible = false;
const SHEET = (() => { const g = new THREE.PlaneGeometry(1.0, 1.9, 30, 56); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  const G2 = (x, z, cx, cz, rx, rz) => Math.exp(-((x - cx) ** 2 / (rx * rx) + (z - cz) ** 2 / (rz * rz)));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let y = .2 * G2(x, z, 0, -.72, .13, .12) + .2 * G2(x, z, 0, -.28, .24, .34) + .15 * G2(x, z, 0, .4, .2, .5) + .06 * G2(x, z, .18, .55, .09, .4) + .06 * G2(x, z, -.18, .55, .09, .4);
    const ex = Math.max(0, Math.abs(x) - .4); y -= ex * 1.6; p.setY(i, y + .02 * Math.sin(x * 23 + z * 9)); }
  g.computeVertexNormals(); return mesh(g, toon('#e4dfd2', { side: THREE.DoubleSide }), { p: [0, .58, -1.7], parent: BED }); })();
// interrogation: three chairs, the evidence on the table
const CHI = [V9.makeChair(INT, { style: 'wood' }), V9.makeChair(INT, { style: 'wood' }), V9.makeChair(INT, { style: 'wood' })];
CHI[0].userData.pose({ p: [-.5, -1.25], ry: 0 }); CHI[1].userData.pose({ p: [.5, -1.25], ry: 0 }); CHI[2].userData.pose({ p: [0, .55], ry: 180 });
mesh(rbox(1.84, .012, 1.04), toon('#74747c'), { p: [0, .795, -.4], parent: INT });   // a clean steel top over the baked paper shadows
const EV = group({ parent: INT, p: [0, .8, -.35] }); mesh(rbox(.34, .015, .25), toon('#e8e0c8'), { p: [.1, .005, .02], r: [0, -6, 0], parent: EV }); mesh(rbox(.3, .02, .03), toon('#c0283a'), { p: [.1, .015, -.05], r: [0, -6, 0], parent: EV }); mesh(rbox(.32, .02, .22), toon('#c8b890'), { p: [-.3, 0, 0], r: [0, 12, 0], parent: EV }); mesh(rbox(.1, .015, .065), toon('#e8e2d4'), { p: [.25, .01, .05], r: [0, -20, 0], parent: EV });
// audio lab: the wall display with the waveform, a tape deck on the desk, an evidence board with the timeline, the tech's chair
const WAVE = V9P.waveScreen(LAB, { p: [0, 1.85, -2.93], w: 1.8, h: 1.0 }); let WAVEHI = 0; TICK.lab.push(t => WAVE.userData.update(t, WAVEHI));
mesh(rbox(1.9, 1.1, .05), toon('#1a1a20'), { p: [0, 1.85, -2.97], parent: LAB });
const DECK2 = V9P.tapeDeck(LAB, { p: [.55, .81, -1.95], ry: -10 }); TICK.lab.push(t => DECK2.userData.update(t));
sign(LAB, 1.7, 1.05, [-3.97, 1.65, .7], [0, 90, 0], (x, W, H) => { x.fillStyle = '#b08050'; x.fillRect(0, 0, W, H); x.fillStyle = '#5a3c28'; x.lineWidth = 10; x.strokeStyle = '#5a3c28'; x.strokeRect(5, 5, W - 10, H - 10);
  const card = (cx, cy, t1, t2) => { x.fillStyle = '#f4efe2'; x.fillRect(cx - 70, cy - 40, 140, 80); x.fillStyle = '#1a1410'; x.font = 'bold 28px Tahoma'; x.textAlign = 'center'; x.fillText(t1, cx, cy - 4); x.font = '18px Tahoma'; x.fillText(t2, cx, cy + 26); };
  x.strokeStyle = '#c0283a'; x.lineWidth = 4; x.beginPath(); x.moveTo(110, 150); x.lineTo(256, 230); x.lineTo(400, 150); x.stroke(); card(110, 150, '20:00', 'RADIO NEWS'); card(256, 230, '21:50', 'SCREAM'); card(400, 150, '22:00', 'POLICE CALL');
  x.fillStyle = '#ffd95a'; x.fillRect(180, 40, 150, 50); x.fillStyle = '#1a1410'; x.font = 'bold 26px Tahoma'; x.fillText('TAPE  A-17', 255, 74); }, 512);
V9.artWall(INT, { plane: 'x', at: -2.99, dir: 1, rect: [-2.0, 1.25, 1.9, 2.6], seed: 91, maxH: .42 }); V9.artWall(INT, { plane: 'x', at: 2.99, dir: -1, rect: [-1.0, 1.5, 1.9, 2.6], seed: 92, maxH: .4 });
sign(INT, 1.1, .32, [0, 2.62, -2.46], [0, 0, 0], (x, W, H) => { x.fillStyle = '#1a2a4a'; x.fillRect(0, 0, W, H); x.fillStyle = '#e8eef8'; x.font = 'bold 60px Tahoma'; x.textAlign = 'center'; x.fillText('INTERVIEW  ROOM 2', W / 2, H * .7); }, 512);
V9.artWall(LAB, { plane: 'x', at: 3.99, dir: -1, rect: [-2.3, 1.5, .1, 2.8], seed: 93, maxH: .45 });
const CHT = V9.makeChair(LAB, { style: 'swivel', seatC: '#2a3a5a', wood: '#3a3a40' }); CHT.userData.pose({ p: [0, -1.3], ry: 180 });
// held props (each locked to its hand; angle follows the hand: dirT/edgeT = the prop's long axis / face in torso space)
const held = (o) => { scene.add(o); return o; };
const PHONE = held(V9P.phone()), RECEIPT = held(V9P.paperSlip()), NOTE = held(V9P.paperSlip({ lines: ['CASE 0214', 'TOD 19:50?', 'scream 21:50', 'call 22:00'], w: .1, h: .14 })), MIC = held(V9P.microphone()),
  UMB = [held(V9P.umbrella({ color: '#1a1a22' })), held(V9P.umbrella({ color: '#3a1a2a' })), held(V9P.umbrella({ color: '#1a2a3a' })), held(V9P.umbrella({ color: '#2a2a2a' }))],
  FLASHL = held(V9P.flashlight()), NEWS = held(V9P.newspaper()), MUG = held(V9P.mug({ color: '#c0283a' })), CAS = held((() => { const g = new THREE.Group(); mesh(rbox(.11, .07, .012), toon('#e8e2d4'), { parent: g }); mesh(rbox(.1, .03, .013), toon('#c0283a'), { p: [0, .012, 0], parent: g }); g.visible = false; return g; })());
const MAG = held((() => { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 8, 24), toon('#d9a93a')); ring.position.set(0, .2, 0); g.add(ring); const gl = mesh(new THREE.CircleGeometry(.065, 24), new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: .3, depthWrite: false }), { p: [0, .2, 0], parent: g, cast: false }); gl.userData.noInk = true; mesh(new THREE.CylinderGeometry(.012, .014, .14, 8), toon('#3a2418'), { p: [0, .06, 0], parent: g }); g.visible = false; return g; })());
const HELD = [PHONE, RECEIPT, NOTE, MIC, ...UMB, FLASHL, NEWS, MUG, CAS, MAG];
const GRIP = { phone: { dirT: [0, 1, .45], edgeT: [0, 0, 1], mass: .08, off: [0, .02, .02], hand: [.15, .74, .34] }, paper: { dirT: [0, 1, .3], edgeT: [0, 0, 1], mass: .05, off: [0, .04, .02], hand: [.16, .44, .32] },
  umbrella: { hang: true, mass: .06, off: [0, .05, 0], hand: [.1, .8, .12] }, mic: { dirT: [0, .8, .6], mass: .1, hand: [.1, .56, .28] }, flash: { dirT: [0, -.35, 1], mass: .2, hand: [.15, .4, .34] },
  tape: { dirT: [0, .25, 1], edgeT: [0, 1, 0], mass: .05, off: [0, .03, 0], hand: [.15, .46, .32] }, mag: { rot: [0, 0, 0], mass: .25, hand: [.14, .5, .3] }, mug: { hang: true, mass: .05, off: [0, -.06, 0], hand: [.13, .42, .26] }, news: { dirT: [0, 1, .25], edgeT: [0, 0, 1], mass: .1, hand: [.15, .46, .28] } };
const HOLDQ = [];   // put() resets a character's grip, so grips are queued here and applied after the shot has placed everyone
const holdP = (C, obj, kind, x = {}) => { const g = GRIP[kind]; obj.visible = true; HOLDQ.push(() => { C._hold = { ...(C._hold || {}), R: { obj, off: g.off || [0, -.02, 0], rot: g.rot || [0, 0, 0], mass: g.mass ?? .25, dirT: g.dirT, edgeT: g.edgeT, hang: g.hang, ...x } }; }); return { hR: x.hand || g.hand }; };
const flushHolds = () => { HOLDQ.forEach(f => f()); HOLDQ.length = 0; };
// HUD: the storyboard's yellow time cards, the flip clock, the flashback tint
const FGALL = [];
const fgPlant = (parent, col = '#2f5a34') => { const g = group({ parent }); mesh(new THREE.CylinderGeometry(.22, .17, .42, 14), toon('#7a4a30'), { p: [0, .21, 0], parent: g });
  for (let i = 0; i < 11; i++) { const a = i * 2.4, h = .7 + (i % 5) * .26, L2 = mesh(new THREE.SphereGeometry(.22, 10, 8), toon(i % 2 ? col : '#3a6a3a'), { p: [Math.sin(a) * .2, h, Math.cos(a) * .2], s: [.55, 1.25, .22], parent: g }); L2.rotation.set(Math.cos(a) * .5, a, Math.sin(a) * .5); }
  g.visible = false; FGALL.push(g); return g; };
const fgLamp = (parent) => { const g = group({ parent }); mesh(new THREE.CylinderGeometry(.18, .2, .04, 14), toon('#2a2a30'), { p: [0, .02, 0], parent: g }); mesh(new THREE.CylinderGeometry(.018, .018, 1.7, 8), toon('#2a2a30'), { p: [0, .87, 0], parent: g });
  mesh(new THREE.CylinderGeometry(.11, .2, .24, 16, 1, true), toon('#d8c8a0', { side: THREE.DoubleSide, emissive: '#ffcf80', ei: .25 }), { p: [0, 1.86, 0], parent: g }); g.visible = false; FGALL.push(g); return g; };
const fgPost = (parent) => { const g = group({ parent }); mesh(rbox(.16, 1.5, .16), toon('#16161a'), { p: [0, .75, 0], parent: g }); mesh(new THREE.SphereGeometry(.1, 10, 8), toon('#16161a'), { p: [0, 1.56, 0], parent: g });
  mesh(new THREE.PlaneGeometry(1.4, .09), basic('#ffffff', { map: tapeTex, side: THREE.DoubleSide, noInk: true }), { p: [.7, 1.05, 0], parent: g, cast: false }); g.visible = false; FGALL.push(g); return g; };
const fgUnique = (g) => { g.traverse(m => { if (m.isMesh) m.material = m.material.clone(); }); return g; };
const FGPOOL0 = { manor: [fgPost(MAN), fgPlant(MAN, '#24452a')], bedroom: [fgLamp(BED), fgPlant(BED)], interro: [fgPlant(INT, '#3a5a3a'), fgLamp(INT)], lab: [fgPlant(LAB), fgLamp(LAB)] };
const FGPOOL = Object.fromEntries(Object.entries(FGPOOL0).map(([k, v]) => [k, v.map(fgUnique)]));
const HUD = V9P.makeHUD(); let HS = {};
const card = (txt, a, b) => (HS.cards = [...(HS.cards || []), [txt, a, b]]);
function lsReset() { p4reset(); Object.values(SETS).forEach(s => { s.root.visible = false; }); HELD.forEach(o => { o.visible = false; }); FGALL.forEach(o => { o.visible = false; }); for (const C of Object.values(CHARS)) C._hold = null;
  FLASH = 0; HS = {}; WAVEHI = 0; DECK.userData.play = 0; DECK.userData.cassette.visible = true; DECK2.userData.play = 0; PLUG.userData.on = 0; PLUG.userData.dial = undefined; BDOOR.userData.set(0); KEY.visible = true; RADIO.visible = false; SHEET.visible = true; }
const STN = (t0, t1) => { const out = []; let last = t0; for (const tc of CAPT1) { if (tc < t0 + 1.2 || tc > t1 - .9 || tc - last < 1.3) continue; out.push(tc); last = tc; } return out; };
const PS = (id, t0, tr, key, fn, o = {}) => { const li = L1S.indexOf(t0), t1 = li >= 0 ? LE(li) : t0 + 3, side = li % 2 ? -1 : 1, so = { push: 0, rain: key === 'manor' ? .75 : 0, ...o };
  S(id, t0, tr, SETS[key].root, (lt0, t) => { lsReset(); CULL[key].reset(); CVON = o.split !== false; CVSIDE = side; CVEND = t1; SETS[key].root.visible = true; (TICK[key] || []).forEach(u => u(t)); fn(t - t0, t); flushHolds(); RAINX.length = 0; if (key === 'manor') for (const C of Object.values(CHARS)) { if (!(C.g && C.g.parent === MAN && C.g.visible)) continue; const w = C.g.getWorldPosition(V()), um = C._hold?.R && UMB.includes(C._hold.R.obj); RAINX.push([w.x, w.z, um ? .85 : .45, w.y + (um ? 2.6 : 2.0)]); } setLight(key); MOTES[key]?.(t); HUD.frame(t, HS); }, so); };
const trackK = (C, off, o = {}) => { const p = C.g.position, y = o.y ?? 1.25; return [{ at: 0, pos: [p.x + off[0], off[1], p.z + off[2]], look: [p.x + (o.lx || 0), y, p.z + (o.lz || 0)], fov: o.fov ?? 46 }]; };
const pp = (C, SET, lt, sd, p, ry, ex, x = {}) => put(C, SET, live(lt, sd, { p, ry, ex, ...((x.hR || x.hL || x.sitK || x.noAct || x.phase !== undefined) ? {} : MO(C, sd % 2 ? 'Idle_Talking_Loop' : 'Idle_Loop', lt + sd * .7, { loop: true })), ...x }, .7));
const walkTo = (C, SET, t, t0, a, b, dur, ry, ex = 'calm', x = {}) => { const u = (q) => clamp((q - t0) / dur); put(C, SET, { p: [lerp(a[0], b[0], u(t)), 0, lerp(a[1], b[1], u(t))], ry, ex, ...walkAlong(t, (q) => [lerp(a[0], b[0], u(q)), lerp(a[1], b[1], u(q))], { stride: .21, LK, s: C.spec.s, t0, id: C.spec.id }), ...x }); };
const seated = (C, SET, chair, lt, sd, ex, x = {}) => { const g = chair.position, ry = chair.rotation.y / D2R; put(C, SET, live(lt, sd, { ...V9.seatPut([g.x, g.z], ry, C.spec.s), sitK: 1, seat: chair.userData.seatH, ex, ...x }, .5)); };
// people at the manor: officers at the gate, neighbours outside the fence under umbrellas
const cops = (lt, x1 = {}, x2 = {}) => { pp(COP1(), MAN, lt, 20, [-1.3, 0, 5.9], 180, 'focused', x1); pp(COP2(), MAN, lt, 21, [1.4, 0, 6.1], 200, 'calm', { ...holdP(COP2(), FLASHL, 'flash'), ...x2 }); };
const nbs = (lt, ex = 'anxious', o = {}) => { pp(NB1(), MAN, lt, 31, [-3.6, 0, 7.0], o.ry1 ?? 160, ex, holdP(NB1(), UMB[0], 'umbrella')); pp(NB2(), MAN, lt, 32, [-2.6, 0, 7.6], o.ry2 ?? 190, ex, holdP(NB2(), UMB[1], 'umbrella'));
  pp(NB3(), MAN, lt, 33, [-4.5, 0, 7.7], o.ry3 ?? 140, ex, holdP(NB3(), MUG, 'mug')); };

// ======================================================================== shots (L(i) = line i of the narration)
// 0-1 the mansion at night in the rain; police cars at the gate
PS('B00', L(0), 'dis', 'manor', (lt, t) => { MIND = 0; cops(lt); nbs(lt);
  camK(MAN, [{ at: 0, pos: [0, 13, 24], look: [0, 6, -9], fov: 52 }, { at: .05, glide: 40, pos: [2.6, 3.4, 13], look: [0, 4.6, -9], fov: 50 }], lt, t, { noPunch: true }); }, { split: false });
PS('B01', L(1), 'dis', 'manor', (lt, t) => { MIND = 0; card('เวลา 22:00 น.', L(1) + .2, LE(1) - .2); HS.clock = ['22:00', L(1) + .4, LE(1) - .3];
  walkTo(COP1(), MAN, t, L(1), [3.0, 8.0], [-.6, 6.0], 2.6, 300, 'focused'); walkTo(COP2(), MAN, t, L(1) + .4, [3.6, 7.0], [.8, 5.8], 2.6, 290, 'calm', holdP(COP2(), FLASHL, 'flash')); nbs(lt);
  camK(MAN, trackK(COP1(), [2.2, 1.7, 3.6], { lz: -4, y: 1.6, fov: 48 }), lt, t, { noDrift: true }); }, { split: false });
// 2-5 the bedroom: the body under a sheet, the door locked from inside, the windows shut, no sign of a break-in
PS('B02', L(2), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(COP2(), BED, lt, 21, [2.3, 0, -1.7], 240, 'dread', holdP(COP2(), NOTE, 'paper'));
  camK(BED, [{ at: 0, pos: [2.6, 1.8, 2.3], look: [0, .8, -1.8], fov: 46 }], lt, t); });
PS('B03', L(3), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(COP1(), BED, lt, 20, [3.0, 0, .3], 270, 'focused', lt > .4 && lt < 1.6 ? MO(COP1(), 'Interact', lt - .4) : {});
  camK(BED, [{ at: 0, pos: [.2, 1.5, .9], look: [3.9, 1.05, .45], fov: 46 }], lt, t, { near: true }); });
PS('B04', L(4), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(COP2(), BED, lt, 21, [-3.1, 0, .7], 250, 'focused', lt > .3 && lt < 1.5 ? MO(COP2(), 'Interact', lt - .3) : {});
  camK(BED, [{ at: 0, pos: [-.4, 1.6, 1.6], look: [-3.9, 1.6, -.6], fov: 46 }], lt, t); });
PS('B05', L(5), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(COP1(), BED, lt, 20, [2.6, 0, .9], 230, 'suspicious'); pp(COP2(), BED, lt, 21, [-2.6, 0, .2], 120, 'suspicious', holdP(COP2(), FLASHL, 'flash'));
  camK(BED, [{ at: 0, pos: [0, 2.5, 2.6], look: [0, .9, -1.6], fov: 52 }], lt, t); });
// 6-10 three neighbours heard him scream at 21:50; time of death: two hours earlier; who screamed?
PS('B06', L(6), 'dis', 'manor', (lt, t) => { MIND = 0; nbs(lt, 'anxious'); cops(lt);
  camK(MAN, [{ at: 0, pos: [-1.2, 1.7, 11.5], look: [-3.4, 1.4, 7.2], fov: 46 }], lt, t); });
PS('B07', L(7), 'dis', 'manor', (lt, t) => { MIND = 0; HS.clock = ['21:50', L(7) + 4.5, LE(7) - .2]; nbs(lt, (lt > 2.5 ? 'scared' : 'anxious'), { ry1: 200, ry2: 150, ry3: 170 }); cops(lt);
  camK(MAN, [{ at: 0, pos: [-3.2, 1.6, 11.8], look: [-3.5, 1.35, 7.3], fov: 46 }], lt, t); });
PS('B08', L(8), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(COP2(), BED, lt, 21, [.9, 0, -.4], 200, 'focused', holdP(COP2(), NOTE, 'paper')); card('ตรวจเวลาเสียชีวิต', L(8) + .3, LE(8) - .2);
  camK(BED, [{ at: 0, pos: [2.2, 1.9, 1.6], look: [.3, .9, -1.6], fov: 46 }], lt, t); });
PS('B09', L(9), 'dis', 'bedroom', (lt, t) => { MIND = 0; HS.clock = ['19:50', L(9) + .3, LE(9) - .2, '21:50']; pp(COP2(), BED, lt, 21, [.9, 0, -.4], 200, lt > 1.2 ? 'surprised' : 'focused', holdP(COP2(), NOTE, 'paper'));
  camK(BED, [{ at: 0, pos: [-1.8, 1.7, 1.8], look: [.2, .9, -1.6], fov: 46 }], lt, t); });
PS('B10', L(10), 'dis', 'manor', (lt, t) => { MIND = 0; nbs(lt, 'scared'); cops(lt);
  camK(MAN, [{ at: 0, pos: [3.2, 2.0, 10.8], look: [-3.8, 6.9, -9], fov: 44 }], lt, t); });
// 11-17 two suspects: the wife (video-call alibi on her phone) and the butler (a convenience-store receipt), interviewed by the detective
const suspects = (lt, exW = 'anxious', exB = 'calm', xW = {}, xB = {}) => { seated(WIFE(), INT, CHI[0], lt, 41, exW, xW); seated(BUT(), INT, CHI[1], lt, 42, exB, xB); };
PS('B11', L(11), 'dis', 'interro', (lt, t) => { MIND = 0; suspects(lt); pp(DET(), INT, lt, 1, [1.6, 0, -.7], 250, 'focused');
  camK(INT, [{ at: 0, pos: [0, 1.7, 2.0], look: [0, 1.1, -1.2], fov: 48 }], lt, t); });
PS('B12', L(12), 'dis', 'interro', (lt, t) => { MIND = 0; suspects(lt, 'anxious'); pp(DET(), INT, lt, 1, [1.6, 0, -.7], 250, 'focused');
  camK(INT, [{ at: 0, pos: [-1.6, 1.6, 1.6], look: [-.5, 1.15, -1.2], fov: 46 }], lt, t); });
PS('B13', L(13), 'dis', 'interro', (lt, t) => { MIND = 0; seated(BUT(), INT, CHI[1], lt, 42, 'calm'); pp(WIFE(), INT, lt, 41, [-.55, 0, -1.3], 10, 'calm', holdP(WIFE(), PHONE, 'phone')); pp(DET(), INT, lt, 1, [1.6, 0, -.7], 250, 'suspicious');
  camK(INT, [{ at: 0, pos: [-.9, 1.5, 1.4], look: [-.5, 1.2, -1.2], fov: 44 }], lt, t); });
PS('B14', L(14), 'dis', 'interro', (lt, t) => { MIND = 0; suspects(lt); pp(DET(), INT, lt, 1, [1.6, 0, -.7], 250, 'focused');
  camK(INT, [{ at: 0, pos: [1.7, 1.6, 1.5], look: [.5, 1.15, -1.2], fov: 46 }], lt, t); });
PS('B15', L(15), 'dis', 'interro', (lt, t) => { MIND = 0; card('20:30 น.', L(15) + 1.4, LE(15) - .2); suspects(lt, 'anxious', 'calm'); pp(DET(), INT, lt, 1, [1.6, 0, -.7], 250, 'focused');
  camK(INT, [{ at: 0, pos: [1.1, 1.5, 1.3], look: [.5, 1.2, -1.2], fov: 44 }], lt, t); });
PS('B16', L(16), 'dis', 'interro', (lt, t) => { MIND = 0; suspects(lt, 'anxious', 'calm', {}, holdP(BUT(), RECEIPT, 'paper')); pp(DET(), INT, lt, 1, [1.6, 0, -.7], 250, 'suspicious');
  camK(INT, [{ at: 0, pos: [1.6, 1.4, 1.1], look: [.5, 1.2, -1.2], fov: 44 }], lt, t); });
PS('B17', L(17), 'dis', 'interro', (lt, t) => { MIND = 0; suspects(lt, 'calm', 'calm'); walkTo(DET(), INT, t, L(17) + .2, [1.6, .9], [-.2, .9], 2.0, 270, 'thinking');
  camK(INT, [{ at: 0, pos: [0, 2.2, 2.1], look: [0, 1.0, -1.0], fov: 50 }], lt, t); });
// 18-22 the detective in the bedroom: the old tape deck on the nightstand, a cassette still inside; he takes it
PS('B18', L(18), 'dis', 'bedroom', (lt, t) => { MIND = 0; BDOOR.userData.set(clamp(lt / .6)); KEY.visible = false; walkTo(DET(), BED, t, L(18) + .3, [3.75, .6], [1.6, .3], 1.8, 260, 'focused');
  camK(BED, lt < .9 ? [{ at: 0, pos: [-1.2, 1.7, 1.6], look: [3.9, 1.3, .6], fov: 46 }] : trackK(DET(), [-2.8, 1.7, 1.2], { fov: 46 }), lt, t, { noDrift: true }); }, { split: false });
PS('B19', L(19), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(DET(), BED, lt, 1, [1.6, 0, .1], 200, 'suspicious', holdP(DET(), MAG, 'mag'));
  camK(BED, [{ at: 0, pos: [-1.6, 1.8, 2.0], look: [1.2, 1.1, -.8], fov: 46 }], lt, t); });
PS('B20', L(20), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(DET(), BED, lt, 1, [.95, 0, -1.95], 140, 'focused', holdP(DET(), MAG, 'mag'));
  camK(BED, [{ at: 0, pos: [2.5, 1.35, -1.3], look: [1.45, .72, -2.55], fov: 42 }], lt, t, { near: true }); });
PS('B21', L(21), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(DET(), BED, lt, 1, [.95, 0, -1.95], 140, 'focused', lt > .5 ? MO(DET(), 'Interact', (lt - .5) * .8) : {});
  camK(BED, [{ at: 0, pos: [2.6, 1.2, -1.6], look: [1.4, .72, -2.55], fov: 40 }], lt, t, { near: true }); });
PS('B22', L(22), 'dis', 'bedroom', (lt, t) => { MIND = 0; const k = V9.smoother((lt - .2) / .5); DECK.userData.cassette.visible = k < .02;
  const cw = DECK.userData.cassette.getWorldPosition(V()), cq = DECK.userData.cassette.getWorldQuaternion(new THREE.Quaternion());
  pp(DET(), BED, lt, 1, [.95, 0, -1.95], 140, 'focused', { ...holdP(DET(), CAS, 'tape', { from: { p: cw, q: cq }, blend: k }), ...(lt < 1.0 ? MO(DET(), 'Interact', lt * .8) : {}) });
  camK(BED, [{ at: 0, pos: [-.2, 1.6, .4], look: [1.6, 1.0, -2.0], fov: 46 }], lt, t); });
// 23-29 the forensic audio lab: the scream was RECORDED; a radio announcement at 20:00 hides in the background
const tech = (lt, ex = 'focused', x = {}) => { CHT.userData.pose({ p: [0, -1.3], ry: 180 + (x.swivel || 0) }); seated(TECH(), LAB, CHT, lt, 50, ex, x.pose || {}); };
PS('B23', L(23), 'dis', 'lab', (lt, t) => { MIND = 0; tech(lt); pp(DET(), LAB, lt, 1, [1.3, 0, -.9], 210, 'focused', lt < 1.2 ? holdP(DET(), CAS, 'tape') : {}); DECK2.userData.play = lt > 1.4 ? 1 : 0;
  camK(LAB, [{ at: 0, pos: [2.0, 1.7, 1.8], look: [.2, 1.3, -2.2], fov: 48 }], lt, t); });
PS('B24', L(24), 'dis', 'lab', (lt, t) => { MIND = 0; tech(lt, 'focused'); pp(DET(), LAB, lt, 1, [1.3, 0, -.9], 210, 'focused'); DECK2.userData.play = 1;
  camK(LAB, [{ at: 0, pos: [-.6, 1.7, .9], look: [0, 1.8, -2.9], fov: 44 }], lt, t); });
PS('B25', L(25), 'dis', 'lab', (lt, t) => { MIND = 0; tech(lt, lt > .6 ? 'surprised' : 'focused', { swivel: 25 * V9.smoother((lt - .5) / .6) }); pp(DET(), LAB, lt, 1, [1.3, 0, -.9], 210, lt > .8 ? 'surprised' : 'focused'); DECK2.userData.play = 1;
  camK(LAB, [{ at: 0, pos: [1.7, 1.6, 1.2], look: [.4, 1.25, -1.3], fov: 46 }], lt, t); });
PS('B26', L(26), 'dis', 'lab', (lt, t) => { MIND = 0; HS.tint = 'rec'; card('บันทึกไว้ล่วงหน้า', L(26) + .6, LE(26) - .2); tech(lt, 'surprised', { swivel: 25 }); pp(DET(), LAB, lt, 1, [1.3, 0, -.9], 210, 'realize'); DECK2.userData.play = 1;
  camK(LAB, [{ at: 0, pos: [.9, 1.25, -1.2], look: [.55, .86, -1.95], fov: 42 }], lt, t, { near: true }); });
PS('B27', L(27), 'dis', 'lab', (lt, t) => { MIND = 0; tech(lt, 'focused'); pp(DET(), LAB, lt, 1, [1.0, 0, -1.1], 200, 'focused'); DECK2.userData.play = 1;
  camK(LAB, [{ at: 0, pos: [1.2, 1.7, .8], look: [0, 1.75, -2.9], fov: 44 }], lt, t); });
PS('B28', L(28), 'dis', 'lab', (lt, t) => { MIND = 0; WAVEHI = V9.smoother((lt - 1.5) / .6); card('รายการวิทยุ 20:00 น.', L(28) + 4.2, LE(28) - .2); tech(lt, lt > 2 ? 'surprised' : 'focused'); pp(DET(), LAB, lt, 1, [1.0, 0, -1.1], 200, lt > 2.2 ? 'realize' : 'focused'); DECK2.userData.play = 1;
  camK(LAB, [{ at: 0, pos: [-.3, 1.7, .5], look: [0, 1.85, -2.9], fov: 42 }], lt, t); });
PS('B29', L(29), 'dis', 'lab', (lt, t) => { MIND = 0; WAVEHI = 1; HS.clock = ['21:50', L(29) + 1.0, LE(29) - .2, '20:00']; tech(lt, 'focused', { swivel: 20 }); pp(DET(), LAB, lt, 1, [1.0, 0, -1.1], 200, 'thinking');
  camK(LAB, [{ at: 0, pos: [2.2, 1.9, 1.6], look: [.2, 1.4, -2.0], fov: 48 }], lt, t); });
// 30-35 who played it? the deck is wired to a timer plug: power at a set time; nobody had to be in the room
PS('B30', L(30), 'dis', 'bedroom', (lt, t) => { MIND = 0; camK(BED, [{ at: 0, pos: [2.6, 1.4, -.5], look: [1.45, .75, -2.55], fov: 44 }], lt, t, { near: true }); });
PS('B31', L(31), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(DET(), BED, lt, 1, [1.2, 0, -.9], lerp(250, 160, V9.smoother(lt / .8)), 'suspicious');
  camK(BED, [{ at: 0, pos: [-1.4, 1.7, 1.6], look: [1.3, 1.0, -1.6], fov: 46 }], lt, t); });
PS('B32', L(32), 'dis', 'bedroom', (lt, t) => { MIND = 0; pp(DET(), BED, lt, 1, [.8, 0, -1.6], 150, 'realize', holdP(DET(), MAG, 'mag'));
  camK(BED, [{ at: 0, pos: [2.6, 1.0, -1.5], look: [1.95, .35, -2.96], fov: 40 }], lt, t, { near: true }); });
PS('B33', L(33), 'dis', 'bedroom', (lt, t) => { MIND = 0; PLUG.userData.dial = lt * 2.2; PLUG.userData.on = Math.floor(lt * 2) % 2;
  camK(BED, [{ at: 0, pos: [2.6, .85, -1.9], look: [1.85, .38, -2.96], fov: 40 }], lt, t, { near: true }); });
PS('B34', L(34), 'dis', 'bedroom', (lt, t) => { MIND = 0; HS.clock = ['21:50', L(34) + .3, LE(34) - .3]; PLUG.userData.on = 1; PLUG.userData.dial = 5.6; DECK.userData.play = lt > .5 ? 1 : 0;
  camK(BED, [{ at: 0, pos: [-2.6, 2.1, 2.2], look: [.6, .8, -2.0], fov: 50 }], lt, t); });
PS('B35', L(35), 'dis', 'bedroom', (lt, t) => { MIND = 0; PLUG.userData.on = 1; pp(DET(), BED, lt, 1, [1.4, 0, -1.4], 160, 'mocking', MO(DET(), 'Interact', Math.min(lt, 1.2)));
  camK(BED, [{ at: 0, pos: [-.6, 1.6, .6], look: [1.5, .9, -2.2], fov: 46 }], lt, t); });
// 36-40 the last question: why let everyone HEAR the scream? he goes back over every piece of evidence
PS('B36', L(36), 'dis', 'manor', (lt, t) => { MIND = 0; cops(lt); pp(DET(), MAN, lt, 1, [0, .52, -7.9], 0, 'thinking', holdP(DET(), UMB[3], 'umbrella'));
  camK(MAN, [{ at: 0, pos: [1.6, 2.2, -1.6], look: [0, 1.8, -7.9], fov: 46 }], lt, t); });
PS('B37', L(37), 'dis', 'manor', (lt, t) => { MIND = 0; cops(lt); walkTo(DET(), MAN, t, L(37), [0, -6.6], [.4, -3.6], 3.0, 0, 'thinking', holdP(DET(), UMB[3], 'umbrella'));
  camK(MAN, trackK(DET(), [1.4, 1.8, 3.6], { lz: 0, fov: 46 }), lt, t, { noDrift: true }); }, { split: false });
PS('B38', L(38), 'dis', 'manor', (lt, t) => { MIND = 0; nbs(lt, 'scared', { ry1: 180, ry2: 180, ry3: 180 }); cops(lt);
  camK(MAN, [{ at: 0, pos: [-3.0, 1.5, 3.0], look: [-3.4, 1.5, 7.4], fov: 46 }], lt, t); });
PS('B39', L(39), 'dis', 'lab', (lt, t) => { MIND = 0; tech(lt, 'calm'); walkTo(DET(), LAB, t, L(39), [1.0, .6], [-2.4, .7], 2.4, 270, 'thinking');
  camK(LAB, [{ at: 0, pos: [.8, 1.7, 2.2], look: [-2.8, 1.5, .6], fov: 48 }], lt, t); });
PS('B40', L(40), 'dis', 'lab', (lt, t) => { MIND = 0; tech(lt, 'calm'); pp(DET(), LAB, lt, 1, [-2.4, 0, .7], 270, lt > .4 ? 'realize' : 'thinking');
  camK(LAB, [{ at: 0, pos: [.4, 1.6, 1.8], look: [-2.6, 1.35, .7], fov: 44 }], lt, t); });
// 41-45 the wife reported the death first, and said 21:50 although nobody asked her; she alone knew he died two hours earlier
PS('B41', L(41), 'dis', 'interro', (lt, t) => { MIND = 0; seated(WIFE(), INT, CHI[0], lt, 41, 'anxious', holdP(WIFE(), PHONE, 'phone')); seated(DET(), INT, CHI[2], lt, 1, 'focused');
  camK(INT, [{ at: 0, pos: [-1.6, 1.6, 1.8], look: [-.4, 1.15, -1.0], fov: 46 }], lt, t); });
PS('B42', L(42), 'dis', 'interro', (lt, t) => { MIND = 0; card('21:50 น.', L(42) + 1.6, LE(42) - .2); seated(WIFE(), INT, CHI[0], lt, 41, 'anxious'); seated(DET(), INT, CHI[2], lt, 1, 'suspicious');
  camK(INT, [{ at: 0, pos: [-.9, 1.5, 1.5], look: [-.5, 1.2, -1.2], fov: 44 }], lt, t); });
PS('B43', L(43), 'dis', 'interro', (lt, t) => { MIND = 0; seated(WIFE(), INT, CHI[0], lt, 41, lt > 1 ? 'scared' : 'anxious'); pp(DET(), INT, lt, 1, [.1, 0, .35], 180, 'mocking', MO(DET(), 'Interact', Math.min(lt * .7, 1.1)));
  camK(INT, [{ at: 0, pos: [1.8, 1.7, 1.4], look: [-.2, 1.2, -.6], fov: 46 }], lt, t); });
PS('B44', L(44), 'dis', 'interro', (lt, t) => { MIND = 0; seated(WIFE(), INT, CHI[0], lt, 41, 'dread'); pp(DET(), INT, lt, 1, [.4, 0, .5], 200, 'focused');
  camK(INT, [{ at: 0, pos: [0, 2.0, 2.1], look: [-.2, 1.0, -1.0], fov: 50 }], lt, t); });
PS('B45', L(45), 'dis', 'interro', (lt, t) => { MIND = 0; seated(WIFE(), INT, CHI[0], lt, 41, 'dread', { sweat: 1 }); pp(DET(), INT, lt, 1, [.4, 0, .5], 200, 'suspicious');
  camK(INT, [{ at: 0, pos: [-1.4, 1.5, 1.2], look: [-.5, 1.2, -1.2], fov: 44 }], lt, t); });
// 46-51 the truth (purple flashback): 20:00, she records a scream into the old deck, sets the timer plug to 21:50, then goes live on a video call
const fb = () => { FLASH = 1; HS.tint = 'flash'; RADIO.visible = true; };
PS('B46', L(46), 'dis', 'bedroom', (lt, t) => { MIND = 0; fb(); card('ภาพย้อนอดีต', L(46) + .1, LE(46) + .5); pp(WIFE(), BED, lt, 41, [-.8, 0, -.2], 160, 'sinister');
  camK(BED, [{ at: 0, pos: [2.2, 1.9, 2.0], look: [-.4, 1.0, -1.4], fov: 48 }], lt, t); });
PS('B47', L(47), 'dis', 'bedroom', (lt, t) => { MIND = 0; fb(); card('เวลา 20:00 น.', L(47) + .4, LE(47) - .2); pp(WIFE(), BED, lt, 41, [-.9, 0, -.6], 120, 'sinister');
  camK(BED, [{ at: 0, pos: [-2.4, 1.6, 1.4], look: [-.4, 1.0, -1.6], fov: 46 }], lt, t); });
PS('B48', L(48), 'dis', 'bedroom', (lt, t) => { MIND = 0; fb(); HS.tint = 'rec'; DECK.userData.play = 1; pp(WIFE(), BED, lt, 41, [1.9, 0, -1.6], 200, 'sinister', { ...holdP(WIFE(), MIC, 'mic'), talk: say(lt, .3, 2.2) ? 1 : 0 });
  camK(BED, [{ at: 0, pos: [.2, 1.5, -.3], look: [1.6, 1.0, -2.3], fov: 44 }], lt, t); });
PS('B49', L(49), 'dis', 'bedroom', (lt, t) => { MIND = 0; fb(); HS.clock = ['21:50', L(49) + 1.8, LE(49) - .2]; PLUG.userData.dial = 5.6 * V9.smoother((lt - .6) / 1.4); pp(WIFE(), BED, lt, 41, [1.75, 0, -2.0], 180, 'sinister', MO(WIFE(), 'Interact', Math.min(lt * .8, 1.2)));
  camK(BED, [{ at: 0, pos: [1.0, 1.0, -1.0], look: [1.9, .45, -2.9], fov: 42 }], lt, t, { near: true }); });
PS('B50', L(50), 'dis', 'bedroom', (lt, t) => { MIND = 0; fb(); walkTo(WIFE(), BED, t, L(50) + .2, [1.2, -1.2], [3.5, .5], 2.6, 60, 'sinister', holdP(WIFE(), PHONE, 'phone'));
  camK(BED, [{ at: 0, pos: [-1.6, 1.7, 1.8], look: [2.4, 1.1, -.4], fov: 46 }], lt, t); });
PS('B51', L(51), 'dis', 'bedroom', (lt, t) => { MIND = 0; fb(); card('วิดีโอคอล · LIVE', L(51) + .8, LE(51) - .2); BDOOR.userData.set(.8); pp(WIFE(), BED, lt, 41, [3.2, 0, .5], 250, 'happy', holdP(WIFE(), PHONE, 'phone'));
  camK(BED, [{ at: 0, pos: [1.2, 1.55, .9], look: [3.2, 1.25, .5], fov: 44 }], lt, t); });
// 52-57 she forgot: a recording cannot say whether the person in the room is alive; what we hear most clearly may be a sound from the past
PS('B52', L(52), 'dis', 'interro', (lt, t) => { MIND = 0; seated(WIFE(), INT, CHI[0], lt, 41, 'dread'); pp(DET(), INT, lt, 1, [.3, 0, .4], 190, 'mocking', MO(DET(), 'Interact', Math.min(lt, 1.0)));
  camK(INT, [{ at: 0, pos: [1.4, 1.6, 1.6], look: [-.3, 1.2, -.8], fov: 46 }], lt, t); });
PS('B53', L(53), 'dis', 'lab', (lt, t) => { MIND = 0; DECK2.userData.play = 1; camK(LAB, [{ at: 0, pos: [.9, 1.2, -1.3], look: [.55, .86, -1.95], fov: 42 }], lt, t, { near: true }); });
PS('B54', L(54), 'dis', 'bedroom', (lt, t) => { MIND = 0; DECK.userData.play = 1; PLUG.userData.on = 1; camK(BED, [{ at: 0, pos: [2.4, 1.5, .6], look: [.4, .8, -2.0], fov: 46 }], lt, t); });
PS('B55', L(55), 'dis', 'manor', (lt, t) => { MIND = 0; nbs(lt, 'calm'); cops(lt); camK(MAN, [{ at: 0, pos: [-1.0, 2.4, 13.5], look: [-3.8, 6.9, -9], fov: 46 }], lt, t); });
PS('B56', L(56), 'dis', 'manor', (lt, t) => { MIND = 0; nbs(lt, 'anxious', { ry1: 200, ry2: 160, ry3: 180 }); cops(lt); camK(MAN, [{ at: 0, pos: [-2.0, 1.5, 11.6], look: [-3.5, 1.4, 7.3], fov: 44 }], lt, t); });
PS('B57', L(57), 'dis', 'bedroom', (lt, t) => { MIND = 0; DECK.userData.play = 1; PLUG.userData.on = 1; camK(BED, [{ at: 0, pos: [2.6, 1.3, -1.1], look: [1.45, .75, -2.55], fov: 42 }], lt, t, { near: true }); });
// 58-59 and you? the detective at the gate turns to us; he walks out into the rain as the camera cranes back up to the mansion (loops to the opening)
PS('B58', L(58), 'dis', 'manor', (lt, t) => { MIND = 0; cops(lt); nbs(lt, 'calm'); pp(DET(), MAN, lt, 1, [0, 0, 4.4], lerp(180, 0, V9.smoother(lt / .7)), 'calm', holdP(DET(), UMB[3], 'umbrella'));
  camK(MAN, [{ at: 0, pos: [.6, 1.7, 8.6], look: [0, 1.5, 4.4], fov: 46 }], lt, t); });
PS('B59', L(59), 'dis', 'manor', (lt, t) => { MIND = 0; cops(lt); nbs(lt, 'calm'); walkTo(DET(), MAN, t, L(59) + .3, [0, 4.6], [0, 10.0], 4.2, 0, 'calm', holdP(DET(), UMB[3], 'umbrella'));
  const k = V9.smoother((lt - 3.2) / 3.4); camK(MAN, [{ at: 0, pos: [lerp(.8, 0, k), lerp(1.7, 12.5, k), lerp(DET().g.position.z + 3.6, 24, k)], look: [0, lerp(1.4, 6, k), lerp(DET().g.position.z, -9, k)], fov: lerp(46, 52, k) }], lt, t, { noDrift: true, noPunch: true }); }, { split: false });
SHOTS.sort((a, b) => a.t0 - b.t0);

export function initShots(timing) { TM.env = timing.env; TM.vis = timing.vis; TM.caps = timing.caps; for (let i = 0; i < SHOTS.length; i++) SHOTS[i].t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t0 : timing.end; }
export function runShot(sh, t) { reset(t); sh.fn(t - sh.t0, t); }
export const WHITEK = { k: 0 };
export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); lsReset(); MIND = 0; const key = o.set || 'bedroom', R0 = SETS[key].root; R0.visible = true; (TICK[key] || []).forEach(u => u(o.t ?? 34));
  if (o.deck) { DECK.userData.play = 1; PLUG.userData.on = 1; }
  if (o.det) put(DET(), R0, { p: o.dp || [1.6, 0, -.9], ry: o.dry ?? 200, ex: o.ex || 'suspicious', ...(o.mag ? holdP(DET(), MAG, 'mag') : {}) });
  if (o.wife) put(WIFE(), R0, { p: o.wp || [-.8, 0, -.4], ry: o.wry ?? 160, ex: o.wex || 'sinister' });
  flushHolds(); setLight(key); scene.updateMatrixWorld(true); Object.values(CHARS).forEach(attachHeld);
  const c = o.cam || [-.4, 1.4, .4], g = o.tgt || [1.45, .75, -2.55]; look(V(...c).add(R0.position), V(...g).add(R0.position), o.fov || 46); } };
export const BENCH = { id: 'BENCH', t0: 0, fn: (lt, t, o = {}) => { reset(0); if (o.roof) { ZC.ROOF.visible = true; ZC.roofAt(3); alleyLight(); setRig(RIGS.alley); put(GM(), ZC.ROOF, { p: [0, 0, -6.2], ry: 180, ex: 'evil' }); const c = o.cam, g = o.tgt; look(V(...c).add(ZC.ROOF.position), V(...g).add(ZC.ROOF.position), o.fov || 50); ZC.zcLate(3, camera); return; } STREET.visible = true; streetLight(0); if (o.rig) setRig({ ...RIGS.street, ...o.rig }); const ids = ['aren', 'guard', 'fire', 'strong', 'thug1', 'thug2', 'thug3', 'gunman'];
  if (o.act) { const L = o.act, n = L.length, sp = o.sp ?? .85; ids.forEach((id) => put(CHARS[id], STREET, { p: [0, -50, -30], visible: false }));
    L.forEach((a, i) => { const id = o.who ? o.who[i % o.who.length] : ids[i % ids.length]; const pz = o.beats ? perform(o.lt, o.beats, { seed: i }) : typeof a === 'string' && POSES[a] && !o.faceOnly ? perform(5, [[0, a]], { seed: i, still: true }) : a.includes('|') ? { ex: a.split('|')[0], talk: a.split('|')[1] } : { ex: a };
      put(CHARS[id], STREET, { p: [(i - (n - 1) / 2) * sp, .18, -9], ry: o.ry ?? 0, ...pz, blink: false, still: true }); });
    const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); return; }
  ids.forEach((id, i) => put(CHARS[id], STREET, { p: [(i - 3.5) * .85, .18, -9], ry: o.ry ?? 0, ex: ['sly', 'angry', 'grinTeeth', 'confident', 'evil', 'sneaky', 'frown', 'calm'][i] }));
  const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); } };
