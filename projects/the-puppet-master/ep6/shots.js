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
const ZZ = -14.2, AZ0 = -8.0, AZ1 = -11.3;                    // Zero stands at z -14.2 facing the camera side; Aren walks from -8 to -11.3 (facing -z)
const AWALK6 = (t) => walkAlong(t, (u) => [0, lerp(AZ0, AZ1, clamp((u - 18.98) / 4.2))], { stride: .21, LK, s: AR().spec.s, t0: 18.98, id: 'aren' });
const AP = (t) => t < 23.1 ? { p: [0, .18, lerp(AZ0, AZ1, clamp((t - 18.98) / 4.2))], ry: 180, ...AWALK6(t) } : { p: [0, .18, AZ1], ry: 180 };
const ZP = (lt, extra = {}) => live(lt, 31, { p: [0, .18, ZZ], ry: 0, ex: 'stoic', ...extra }, .7);
// ---- props: the katana, things it cuts, the crack in the concrete, the building that splits
const SWORD = group({ parent: scene }); SWORD.visible = false;
const BLADE = mesh(rbox(.016, 1.05, .034), basic('#eef4ff'), { p: [0, .62, 0], parent: SWORD, cast: false });
mesh(rbox(.05, .02, .09), toon('#c9a24a'), { p: [0, .09, 0], parent: SWORD, cast: false }); mesh(new THREE.CylinderGeometry(.018, .02, .26, 8), toon('#1a1420'), { p: [0, -.05, 0], parent: SWORD, cast: false });
const SGL = Wd.glowSprite('#cfe0ff', .8, { opacity: 0 }); scene.add(SGL);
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
function swordAt(C, a, len) { SWORD.visible = len > .02; if (!SWORD.visible) return; SWORD.position.copy(hw(C, 1)); SWORD.rotation.set(a * D2R, 0, 0); BLADE.scale.y = len; BLADE.position.y = .1 + .52 * len; SGL.position.copy(SWORD.localToWorld(V(0, .1 + 1.04 * len, 0))); SGL.material.opacity = .5 * Math.min(1, len); }

// ======================================================================== shots
// X01 "ถ้าผมต้องสู้กับผู้ชายคนนี้ตรง ๆ… ผมตายแน่": Aren's face, calm; Zero's long shadow with a sword glint behind him
S('X01', 0, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.8; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 170, ex: lt < 2.6 ? 'calm' : 'focused' }, .7));
  put(ZR(), STREET, ZP(lt, { p: [0, .18, ZZ - 1.2], ry: 0, ex: 'stoic' })); swordAt(ZR(), 20, 1); SGL.material.opacity = .4 + .4 * Math.sin(lt * 5);
  camK(STREET, [{ at: 0, pos: [-.7, 1.6, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .1, glide: 100, pos: [-.5, 1.62, AZ1 - 1.8], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
// X02 "ชื่อของเขาคือเซโร่": Zero from low, the name appears
S('X02', 4.42, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.2; put(ZR(), STREET, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1);
  const n = U(lt - .3, .5); if (n > 0) bigWord && 0; camK(STREET, [{ at: 0, pos: [-1.8, .6, ZZ + 4.2], look: [0, 1.7, ZZ], fov: 42 }, { at: .1, glide: 50, pos: [-1.0, .75, ZZ + 3.4], look: [0, 1.75, ZZ], fov: 38 }], lt, t); }, { push: 0 });
// X03 "นักดาบที่ตัดผ่านได้ทุกสิ่ง ถึงระดับอะตอม": a steel pipe parts cleanly; sparkles at the cut (atoms)
S('X03', 6.08, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.4; const k = U(lt - 1.2, .7); split(PIPE, STREET, [.4, .18, -10.5], k, .22, .1); cutFlash(STREET, [.4, 1.0, -10.5], lt - 1.2, 1.1);
  if (lt > 1.2) for (let i = 0; i < 6; i++) sparkAt(STREET.localToWorld(V(.4 + (hs(i) - .5) * .2, .9 + hs(i + 5) * .3, -10.5)), 1 - clamp((lt - 1.2) / 1.6), .5);
  camK(STREET, [{ at: 0, pos: [1.3, 1.2, -9.2], look: [.4, 1.0, -10.5], fov: 34 }, { at: .1, glide: 90, pos: [1.0, 1.05, -9.6], look: [.4, 1.0, -10.5], fov: 28 }], lt, t, { kick: [[1.2, .6]] }); }, { push: 0 });
// X04 "ไม่มีเกราะไหนกันได้": an armour plate parts
S('X04', 10.3, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.4; const k = U(lt - .5, .5); split(PLATE, STREET, [-.3, 1.0, -10.5], k, .3, .05); cutFlash(STREET, [-.3, 1.28, -10.5], lt - .5, .6);
  camK(STREET, [{ at: 0, pos: [-.3, 1.5, -9.1], look: [-.3, 1.28, -10.5], fov: 32 }, { at: .1, glide: 60, pos: [-.3, 1.38, -9.5], look: [-.3, 1.28, -10.5], fov: 28 }], lt, t, { kick: [[.5, .5]] }); }, { push: 0 });
// X05 "ไม่มีอาวุธไหนรับคมดาบเขาได้": a steel bar parted in a block
S('X05', 11.92, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.4; const k = U(lt - 1.6, .5); split(BAR, STREET, [.1, .18, -10.5], k, .2, .08); cutFlash(STREET, [.1, .8, -10.5], lt - 1.6, .8);
  camK(STREET, [{ at: 0, pos: [-.9, 1.1, -9.0], look: [.1, .8, -10.5], fov: 34 }, { at: .1, glide: 80, pos: [-.6, 1.0, -9.4], look: [.1, .8, -10.5], fov: 30 }], lt, t, { kick: [[1.6, .5]] }); }, { push: 0 });
// X06 "และที่สำคัญ…": Aren
S('X06', 14.82, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.7; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ0], ry: 170, ex: 'suspicious' }, .8));
  camK(STREET, [{ at: 0, pos: [.55, 1.62, AZ0 - 2.2], look: [0, 1.62, AZ0], fov: 34 }, { at: .1, glide: 40, pos: [.4, 1.62, AZ0 - 1.8], look: [0, 1.64, AZ0], fov: 31 }], lt, t); }, { push: 0 });
// X07 "เขาไม่เคยเข้าร่วมกับกลุ่มไหนเลย": Zero alone at the end of the empty street, rain
S('X07', 15.82, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.6; put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(STREET, [{ at: 0, pos: [1.2, 2.4, -3.6], look: [0, 1.4, ZZ], fov: 46 }, { at: .2, glide: 120, pos: [.5, 1.9, -5.2], look: [0, 1.5, ZZ], fov: 40 }], lt, t); }, { push: 0 });
// X08 "ผมเดินเข้าไปหาเขา": Aren walks toward Zero, seen from behind
S('X08', 18.98, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.4; put(AR(), STREET, { ...AP(t), ex: 'calm' }); put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(STREET, [{ at: 0, pos: [-.5, 1.5, AZ0 + 3.2], look: [0, 1.5, AZ0 - 2.5], fov: 40 }, { at: .1, glide: 60, pos: [-.3, 1.4, AZ0 + 1.2], look: [0, 1.5, AZ0 - 4.5], fov: 38 }], lt, t); }, { push: 0 });
// X09 "เขาชักดาบออกมาแค่นิดเดียว": Zero's hand, the blade shows a hand's width, a flash
S('X09', 20.34, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.4; put(ZR(), STREET, ZP(lt, { ex: 'stoic' })); const d = U(lt - .5, .25); swordAt(ZR(), 160 - 70 * d, .1 + .12 * d); tintAt('#dfe8ff', Math.max(0, .35 * (1 - (lt - .75) * 3)) * (lt > .7 ? 1 : 0));
  camK(STREET, [{ at: 0, pos: [-.7, 1.25, ZZ + 1.9], look: [.2, 1.1, ZZ], fov: 36 }, { at: .1, glide: 50, pos: [-.5, 1.2, ZZ + 1.6], look: [.2, 1.1, ZZ], fov: 30 }], lt, t, { kick: [[.75, .7]] }); }, { push: 0 });
// X10 "พื้นคอนกรีตตรงหน้าผม แยกเป็นสองซีกทันที": a crack runs across the concrete toward the camera and opens; dust
S('X10', 23.0, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.0; const r = eOut(clamp((lt - .4) / .5)), o = U(lt - .6, 1.4);
  FLOORCRACK.visible = FLOORCRACKD.visible = true; const L = 7.5 * r; for (const m of [FLOORCRACK, FLOORCRACKD]) { m.scale.set(m === FLOORCRACK ? 1 + 1.2 * o : .5 + 2.2 * o, L, 1); m.position.copy(STREET.localToWorld(V(0, .22, -11.3 - L / 2 + 1))); } FLOORCRACK.material.opacity = .9 * (1 - .4 * o);
  dustAt(STREET.localToWorld(V(0, .3, -9.6)), (lt - .5) / 1.4, 1.4);
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1 - 1.9], ry: 175, ex: 'shocked' }, .6));
  camK(STREET, [{ at: 0, pos: [-1.0, 1.1, -7.7], look: [0, .2, -11.4], fov: 46 }, { at: .1, glide: 60, pos: [-.7, .9, -8.3], look: [0, .2, -11.8], fov: 42 }], lt, t, { kick: [[.45, .9]] }); }, { push: 0 });
// X11 "พูดมา… ก่อนที่ฉันจะเปลี่ยนใจ": Zero speaks, low and close; the crack glows below him
S('X11', 26.76, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(ZR(), STREET, ZP(lt, { ex: 'angry', talk: say(t, 26.76, 29.1) })); swordAt(ZR(), 15, 1);
  camK(STREET, [{ at: 0, pos: [-.55, 1.2, ZZ + 2.9], look: [0, 1.7, ZZ], fov: 38 }, { at: .2, glide: 40, pos: [-.4, 1.25, ZZ + 2.6], look: [0, 1.74, ZZ], fov: 34 }], lt, t); }, { push: 0 });
// X12 "ผมมองดาบในมือเขา": the sword close, Aren's reflection in the blade
S('X12', 29.5, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.0; put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 12 + 3 * Math.sin(lt * 2), 1);
  camK(STREET, [{ at: 0, pos: [-.6, 1.5, ZZ + 1.9], look: [.15, 1.35, ZZ], fov: 36 }, { at: .1, glide: 40, pos: [-.5, 1.4, ZZ + 1.5], look: [.15, 1.3, ZZ], fov: 30 }], lt, t); }, { push: 0 });
// X13 "ผมไม่ได้มาขอให้คุณช่วย / ผมแค่อยากรู้ว่า": Aren, calm
S('X13', 31.42, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.7; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 170, ex: 'calm', talk: say(t, 31.42, 34.7) }, .8));
  camK(STREET, [{ at: 0, pos: [-.6, 1.62, AZ1 - 2.3], look: [0, 1.62, AZ1], fov: 34 }, { at: .2, glide: 50, pos: [-.4, 1.64, AZ1 - 1.9], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
// X14 "ใครสั่งให้คุณฆ่าคนในเขตตะวันตก": two-shot over Aren's shoulder, Zero's blade hand in frame
S('X14', 34.94, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.0; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 180, ex: 'focused', talk: say(t, 34.94, 37.5) }, .8)); put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(STREET, [{ at: 0, pos: [.9, 1.75, AZ1 + 1.7], look: [-.2, 1.6, ZZ + .6], fov: 36 }, { at: .2, glide: 60, pos: [.7, 1.72, AZ1 + 1.4], look: [-.1, 1.62, ZZ + .4], fov: 33 }], lt, t); }, { push: 0 });
// X15 "ดวงตาของเซโร่ เปลี่ยนไปทันที": Zero's eyes, extreme close
S('X15', 37.72, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 0.9; put(ZR(), STREET, ZP(lt, { ex: lt < .9 ? 'stoic' : 'shocked', head: [0, 0, 0] }));
  camK(STREET, [{ at: 0, pos: [.3, 1.78, ZZ + 1.9], look: [0, 1.74, ZZ], fov: 30 }, { at: .1, glide: 40, pos: [.2, 1.76, ZZ + 1.5], look: [0, 1.75, ZZ], fov: 26 }], lt, t, { kick: [[.9, .6]] }); }, { push: 0 });
// X16 "แกรู้เรื่องนั้นได้ยังไง": Zero speaks, tense
S('X16', 40.64, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(ZR(), STREET, ZP(lt, { ex: 'angry', talk: say(t, 40.64, 42) })); swordAt(ZR(), 25, 1);
  camK(STREET, [{ at: 0, pos: [-.7, 1.4, ZZ + 2.6], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [-.5, 1.45, ZZ + 2.3], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
// X17 "ผมไม่ตอบ": Aren says nothing, still
S('X17', 42.28, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 172, ex: 'stoic' }, .8));
  camK(STREET, [{ at: 0, pos: [.5, 1.62, AZ1 - 2.1], look: [0, 1.62, AZ1], fov: 33 }], lt, t, { push: .3 }); }, { push: 0 });
// X18 "เพราะคำถามที่สำคัญกว่าคือ … โดยไม่เคยถามว่าใครอยู่เบื้องหลัง": the camera circles Zero slowly; strings of rain behind him
S('X18', 43.36, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.0; put(ZR(), STREET, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1);
  const a = -.8 + 1.3 * U(lt, 8.3, eSine); camK(STREET, [{ at: 0, pos: [3.4 * Math.sin(a), 1.5, ZZ + 3.4 * Math.cos(a)], look: [0, 1.5, ZZ], fov: 38 }], lt, t, { push: 0 }); }, { push: 0 });
// X19 "เซโร่กำดาบแน่น": the hand tightens on the grip
S('X19', 52.06, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.0; put(ZR(), STREET, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 15 + 4 * U(lt, .6), 1);
  camK(STREET, [{ at: 0, pos: [-.5, 1.3, ZZ + 1.8], look: [.2, 1.25, ZZ], fov: 34 }, { at: .1, glide: 50, pos: [-.4, 1.28, ZZ + 1.5], look: [.2, 1.25, ZZ], fov: 28 }], lt, t, { kick: [[.3, .4]] }); }, { push: 0 });
// X20 "แกกำลังจะบอกว่า ฉันถูกหลอกงั้นเหรอ": Zero, angry, talks
S('X20', 53.84, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(ZR(), STREET, ZP(lt, { ex: 'angry', talk: say(t, 53.84, 56.7) })); swordAt(ZR(), 20, 1);
  camK(STREET, [{ at: 0, pos: [.6, 1.45, ZZ + 2.6], look: [0, 1.7, ZZ], fov: 36 }, { at: .2, glide: 60, pos: [.4, 1.5, ZZ + 2.2], look: [0, 1.72, ZZ], fov: 32 }], lt, t); }, { push: 0 });
// X21 "ผมไม่ได้บอกอะไรเลย / คุณต่างหากที่เริ่มสงสัย": Aren, deadpan then a sly line
S('X21', 56.92, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 172, ex: lt < 1.6 ? 'stoic' : 'sly', talk: say(t, 56.92, 60.6) }, .8));
  camK(STREET, [{ at: 0, pos: [-.5, 1.62, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .3, glide: 80, pos: [.5, 1.6, AZ1 - 1.9], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
// X22 "ทันใดนั้น…": a flash of the blade
S('X22', 60.84, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.8; put(ZR(), STREET, ZP(lt)); swordAt(ZR(), 15, 1); SGL.material.opacity = Math.min(1, lt * 1.2);
  camK(STREET, [{ at: 0, pos: [.6, 1.0, ZZ + 3.2], look: [0, 1.5, ZZ], fov: 40 }, { at: .1, glide: 24, pos: [.3, .95, ZZ + 2.2], look: [0, 1.6, ZZ], fov: 34 }], lt, t); }, { push: 0 });
// X23 "เซโร่ฟันดาบลงบนพื้น": the downward stroke, impact on the street
S('X23', 62.08, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.0; const hit = .55, s = U(lt - .2, hit - .2, eIn); put(ZR(), STREET, ZP(lt, { ex: 'angry', lean: lt > .2 ? 24 * s : 0, hR: [.3, .5, .1 + .3 * s] }));
  swordAt(ZR(), lt < .2 ? 15 : 15 + 160 * s, 1); if (lt > hit) { FLOORCRACK.visible = true; FLOORCRACK.material.opacity = Math.max(0, .9 - (lt - hit)); FLOORCRACK.scale.set(2.5, 6, 1); FLOORCRACK.position.copy(STREET.localToWorld(V(0, .22, ZZ + 3))); impactAt(STREET.localToWorld(V(0, .3, ZZ + .8)), (lt - hit) / .5, 1.3); dustAt(STREET.localToWorld(V(0, .3, ZZ + 1)), (lt - hit) / 1.4, 1.6); }
  camK(STREET, [{ at: 0, pos: [-1.1, .9, ZZ + 3.4], look: [0, 1.2, ZZ], fov: 42 }, { at: .1, glide: 50, pos: [-.8, .7, ZZ + 2.8], look: [0, .9, ZZ + .6], fov: 38 }], lt, t, { kick: [[hit, 1.2]] }); }, { push: 0 });
// X24 "แรงดาบผ่าอาคารด้านหลัง ออกเป็นสองท่อน": the building behind Zero parts from top to bottom; dust and debris
S('X24', 64.26, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.4; const k = eOut(clamp((lt - .4) / 2.4)); split(BLD, STREET, [0, .18, ZZ - 8], k, 1.7, .6); put(ZR(), STREET, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 175, 1);
  dustAt(STREET.localToWorld(V(0, 1.5, ZZ - 5.6)), (lt - .4) / 2.6, 3.2); if (lt > .4 && lt < 1.4) cutFlash(STREET, [0, 7, ZZ - 5.5], lt - .4, 2.6);
  camK(STREET, [{ at: 0, pos: [-2.4, 1.0, ZZ + 4.6], look: [0, 6.5, ZZ - 8], fov: 62 }, { at: .1, glide: 90, pos: [-1.2, 1.2, ZZ + 3.4], look: [0, 6.0, ZZ - 8], fov: 58 }], lt, t, { kick: [[.4, 1.2]] }); }, { push: 0 });
// X25 "ถ้าแกโกหก ฉันจะฆ่าแก": Zero, down on one knee of rage, close
S('X25', 67.6, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(ZR(), STREET, ZP(lt, { ex: 'angry', talk: say(t, 67.6, 69.9) })); swordAt(ZR(), 150, 1);
  camK(STREET, [{ at: 0, pos: [.7, 1.4, ZZ + 2.4], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [.5, 1.45, ZZ + 2.1], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
// X26 "ผมเดินผ่านเขาไปโดยไม่หันกลับ": Aren walks past Zero's shoulder and does not turn
S('X26', 70.26, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.0; const u = clamp(lt / 2.2); put(ZR(), STREET, ZP(lt, { ex: 'angry', ry: 0 })); swordAt(ZR(), 160, 1);
  put(AR(), STREET, { p: [.7, .18, lerp(ZZ + 1.8, ZZ - 2.4, eIO(u))], ry: 180, ex: 'calm', ...walkAlong(t, (x) => [.7, lerp(ZZ + 1.8, ZZ - 2.4, eIO(clamp((x - 70.26) / 2.2)))], { stride: .21, LK, s: AR().spec.s, t0: 70.26, id: 'aren' }) });
  camK(STREET, [{ at: 0, pos: [-1.9, 1.5, ZZ + 3.0], look: [.3, 1.5, ZZ - .6], fov: 40 }, { at: .1, glide: 70, pos: [-1.6, 1.5, ZZ + 2.2], look: [.5, 1.5, ZZ - 1.6], fov: 38 }], lt, t); }, { push: 0 });
// X27 "ถ้าผมโกหก คุณคงไม่เสียเวลาขู่ผมหรอก": Aren from behind as he walks away into the rain; Zero stands still
S('X27', 72.44, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.6; put(ZR(), STREET, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 165, 1);
  put(AR(), STREET, { p: [.7, .18, lerp(ZZ - 2.4, ZZ - 9, U(lt, 3.3, eIO))], ry: 180, ex: 'sly', ...walkAlong(t, (x) => [.7, lerp(ZZ - 2.4, ZZ - 9, eIO(clamp((x - 72.44) / 3.3)))], { stride: .21, LK, s: AR().spec.s, t0: 72.44, id: 'aren' }) });
  camK(STREET, [{ at: 0, pos: [-.4, 1.5, ZZ + 2.4], look: [.4, 1.5, ZZ - 3], fov: 42 }, { at: .1, glide: 100, pos: [-.2, 1.7, ZZ + 3.4], look: [.5, 1.4, ZZ - 7], fov: 44 }], lt, t); }, { push: 0 });
// X28 "วันนั้น ผมไม่ได้ได้พันธมิตรมา": Aren alone in the rain, the street empty behind
S('X28', 76.16, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.0; put(AR(), STREET, live(lt, 1, { p: [0, .18, ZZ - 9.5], ry: 0, ex: 'calm' }, .8));
  camK(STREET, [{ at: 0, pos: [.8, 1.55, ZZ - 6.8], look: [0, 1.6, ZZ - 9.5], fov: 36 }, { at: .2, glide: 90, pos: [.4, 1.6, ZZ - 7.4], look: [0, 1.62, ZZ - 9.5], fov: 33 }], lt, t); }, { push: 0 });
// X29 "ผมแค่สร้างศัตรูที่อันตรายที่สุด ให้ใครบางคน": Zero's silhouette, the half-split building behind, his eyes red-lit
S('X29', 79.02, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 2.4; split(BLD, STREET, [0, .18, ZZ - 8], 1, 1.7, .6); put(ZR(), STREET, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 165, 1); lightAt(STREET.localToWorld(V(0, 1.7, ZZ + .6)), '#ff2a3a', 1.4, .8);
  camK(STREET, [{ at: 0, pos: [-1.2, .9, ZZ + 5.4], look: [0, 1.7, ZZ], fov: 46 }, { at: .1, glide: 110, pos: [-.4, 1.0, ZZ + 4.2], look: [0, 1.9, ZZ], fov: 40 }], lt, t); }, { push: 0 });
// X30 "และผมได้เบาะแสสำคัญมาหนึ่งอย่าง": Aren's face, the clue clicks into place
S('X30', 83.16, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 1.6; put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ1], ry: 170, ex: lt < 1.2 ? 'focused' : 'sly' }, .8));
  camK(STREET, [{ at: 0, pos: [-.5, 1.62, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .2, glide: 60, pos: [-.3, 1.63, AZ1 - 1.8], look: [0, 1.64, AZ1], fov: 30 }], lt, t); }, { push: 0 });
// X31 "มีคนกำลังใช้นักโทษทั้งเมือง เป็นหนูทดลอง": the city from above, a grid of tiny figures running a maze under watching red eyes
S('X31', 85.9, 'cut', STREET, (lt, t) => { p6reset(); streetLight(lt); MIND = 0; TOWER.visible = true; EYEG.visible = true;
  camK(STREET, [{ at: 0, pos: [0, 5.5, -3.0], look: [0, 1.5, -14], fov: 50 }, { at: .1, glide: 160, pos: [0, 15, -3], look: [0, .5, -16], fov: 50 }], lt, t); }, { push: 0 });

export function initShots(timing) { TM.env = timing.env; TM.vis = timing.vis; TM.caps = timing.caps; for (let i = 0; i < SHOTS.length; i++) SHOTS[i].t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t0 : timing.end; }
export function runShot(sh, t) { reset(t); sh.fn(t - sh.t0, t); }
export const WHITEK = { k: 0 };
export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); p6reset(); STREET.visible = true; ZC.zcAt(30, camera); ZC.streetAt(30); streetLight(0); MIND = 0;
  put(ZR(), STREET, { p: [0, .18, ZZ], ry: 0, ex: 'angry' }); swordAt(ZR(), 160, 1); split(BLD, STREET, [0, .18, ZZ - 8], 1, 1.7, .6); put(AR(), STREET, { p: [-1.1, .18, ZZ + 3.6], ry: 200, ex: 'calm' });
  const cm = o.cam || [-2.2, 1.3, ZZ + 8], g = o.tgt || [-.3, 2.0, ZZ - .5]; look(V(...cm).add(STREET.position), V(...g).add(STREET.position), o.fov || 46); rain3d(STREET, 30, .5); } };
export const BENCH = { id: 'BENCH', t0: 0, fn: (lt, t, o = {}) => { reset(0); if (o.roof) { ZC.ROOF.visible = true; ZC.roofAt(3); alleyLight(); setRig(RIGS.alley); put(GM(), ZC.ROOF, { p: [0, 0, -6.2], ry: 180, ex: 'evil' }); const c = o.cam, g = o.tgt; look(V(...c).add(ZC.ROOF.position), V(...g).add(ZC.ROOF.position), o.fov || 50); ZC.zcLate(3, camera); return; } STREET.visible = true; streetLight(0); if (o.rig) setRig({ ...RIGS.street, ...o.rig }); const ids = ['aren', 'guard', 'fire', 'strong', 'thug1', 'thug2', 'thug3', 'gunman'];
  if (o.act) { const L = o.act, n = L.length, sp = o.sp ?? .85; ids.forEach((id) => put(CHARS[id], STREET, { p: [0, -50, -30], visible: false }));
    L.forEach((a, i) => { const id = o.who ? o.who[i % o.who.length] : ids[i % ids.length]; const pz = o.beats ? perform(o.lt, o.beats, { seed: i }) : typeof a === 'string' && POSES[a] && !o.faceOnly ? perform(5, [[0, a]], { seed: i, still: true }) : a.includes('|') ? { ex: a.split('|')[0], talk: a.split('|')[1] } : { ex: a };
      put(CHARS[id], STREET, { p: [(i - (n - 1) / 2) * sp, .18, -9], ry: o.ry ?? 0, ...pz, blink: false, still: true }); });
    const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); return; }
  ids.forEach((id, i) => put(CHARS[id], STREET, { p: [(i - 3.5) * .85, .18, -9], ry: o.ry ?? 0, ex: ['sly', 'angry', 'grinTeeth', 'confident', 'evil', 'sneaky', 'frown', 'calm'][i] }));
  const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); } };
