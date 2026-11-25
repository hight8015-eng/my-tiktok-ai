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
import { camPlan } from './camplan.js';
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
// ===================================================================== v3 (studio v8): moves.js physics paths + camplan keys + hero props
const mv = (name, lt, t0, o) => { const m = moveAt(name, lt, t0, o); delete m.phase; delete m.still; return m; };
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = keys.map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: o.kick, mode: o.mode }, lt, t, { caps: TM.caps });
  look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll); return c; };
// ---- where things are (street-local metres). Aren walks home and stops at STOPT on the word "หยุดเดิน"
const STOPT = 36.85;
const HOME = (t) => -2.0 - Math.max(0, t - 27.94) * .94;
const hz = (t) => Math.min(HOME(STOPT), HOME(t));
const AZ = HOME(STOPT);                                           // where Aren stands from then on (z -10.38), facing -z, toward the hunter
const NZ = -15.2;                                                 // the invisible hunter's spot, ahead of Aren
const SZ4 = (t) => -9 - Math.max(0, t - 4.36) * 1.35;            // Aren walks away along the street in the gossip beat
const AWALK = (t) => walkAlong(t, (u) => [0, hz(u)], { stride: .21, LK, s: AR().spec.s, t0: 27.94, id: 'aren' });
// Aren after the walk: the stop settles (walkAlong inertia), then a living hold (breath, weight, gaze) - never frozen
const ARST = (lt, t, ex, extra = {}) => t < STOPT + .8 ? { p: [0, .18, hz(t)], ry: 180, ex, ...AWALK(t), ...extra } : live(lt, 1, { p: [0, .18, AZ], ry: 180, ex, ...extra }, .9);
// ---- the knife: physics-timed. It leaves the hunter on "มีด", reaches Aren's throat on "คอผม", sticks in the pole 0.5 s later
const KT0 = 39.0, KTN = 40.95, KTP = 41.45;
const KS = [.1, 1.54, NZ + .5], KN = [.12, 1.56, AZ - .1], KP = [.1, 1.5, -5.9 - .14];
const knifeAt = (t) => {
  if (t < KT0) return null;
  if (t < KTN) { const u = (t - KT0) / (KTN - KT0), p = kn(KS, KN, Math.pow(u, 1.6)); p[1] += Math.sin(Math.PI * u) * .05; return { p, to: KN, u, flying: true }; }
  if (t < KTP) { const u = (t - KTN) / (KTP - KTN); return { p: kn(KN, KP, .377 * u + .623 * u * u), to: KP, u: 1 + u, flying: true }; }
  return { p: KP, to: KP, u: 2, flying: false, age: t - KTP }; };
function knifeShow(set, t) { const k = knifeAt(t); if (!k) { KNIFE.visible = false; KGLINT.material.opacity = 0; KTRAIL.visible = false; return; }
  KNIFE.visible = true; const wp = set.localToWorld(V(...k.p)); KNIFE.position.copy(wp);
  KNIFE.lookAt(k.flying ? set.localToWorld(V(...k.to)) : set.localToWorld(V(KP[0], KP[1], KP[2] + 1)));
  if (k.flying) KNIFE.rotateZ(k.u * 9); else { const a = k.age; KNIFE.rotateY(Math.sin(a * 58) * .1 * Math.exp(-a * 4.5)); KNIFE.rotateX(.06); }
  KGLINT.position.copy(wp); KGLINT.material.opacity = k.flying ? .62 + .25 * Math.sin(t * 42) : Math.max(0, .5 - (k.age || 0) * 1.2) * (.8 + .2 * Math.sin(t * 30));
  const tl = knifeAt(t - .16), tw = tl ? set.localToWorld(V(...tl.p)) : wp.clone(); const ar = KTRAIL.geometry.attributes.position; ar.set([tw.x, tw.y, tw.z, wp.x, wp.y, wp.z]); ar.needsUpdate = true; KTRAIL.visible = !!k.flying; }
function ringAt(set, x, z, age, dur = .9, s0 = .12, sp = .9, k = .6, idx = 7) { if (age < 0 || age > dur) return; const m = RIPS[idx]; if (m.parent !== set) set.add(m); m.visible = true; const s = s0 + age * sp; m.scale.set(s, s, 1); m.position.set(x, .215, z); m.material.opacity = k * (1 - age / dur) ** 1.5; }
// -------------------------------------------------------------------- shots
// ---- 0 hook: "คืนนี้มีคนรับงานฆ่าผม… และผมมองไม่เห็นเขา": a high wide glides down to a close face; a rain gap forms out of focus behind him
S('N01', 0, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.2;
  put(AR(), STREET, live(lt, 1, { p: [0, .18, -9.6], ...turn(lt, 2.2, .8, 12, -26), ex: pf(lt, [[0, 'calm'], [2.3, 'suspicious']]).ex }, .7));
  gapAt(STREET, 1.5, -13.8, .12 + .5 * U(lt - 2.4, 1.4), t);
  camK(STREET, [{ at: 0, pos: [1.5, 2.5, -5.6], look: [0, 1.35, -9.6], fov: 42 }, { at: .5, glide: 42, pos: [-.5, 1.55, -7.2], look: [0, 1.55, -9.6], fov: 40 }, { at: 2.3, glide: 24, pos: [.35, 1.55, -8.3], look: [0, 1.62, -9.6], fov: 34 }], lt, t); }, { push: 0 });
// ---- "หลังจากคืนนั้น … ชื่อของผมเริ่มถูกพูดถึงในหมู่นักโทษ" : prisoners whisper by the noodle stall, one glances at Aren walking away
S('N02', 4.36, 'blur', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.6;
  put(P1(), STREET, { p: [-1.5, .18, -8.2], ry: 50, ...perform(lt, [[0, 'whisper'], [2.4, 'point']], { seed: 3 }) });
  put(P2(), STREET, { p: [-.45, .18, -8.4], ry: -40, ...perform(lt, [[0, 'neutral'], [1.3, 'thinking'], [3.8, 'shrug']], { seed: 4 }), ...mv('snapTurn', lt, 2.05, { dir: -1 }) });
  put(AR(), STREET, { p: [1.6, .18, SZ4(t)], ry: 180, ex: 'stoic', ...walkAlong(t, (u) => [1.6, SZ4(u)], { stride: .21, LK, s: AR().spec.s, t0: 4.36, id: 'aren' }) });
  camK(STREET, [{ at: 0, pos: [2.6, 1.7, -4.2], look: [-.9, 1.45, -9.2], fov: 44 }, { at: 2.6, glide: 30, pos: [.4, 1.6, -6.0], look: [-1.0, 1.55, -8.3], fov: 36 }], lt, t); }, { push: 0 });
// ---- "บางคนบอกว่าผมเป็นนักเจรจา บางคนบอกว่าผมเป็นสายลับ" : two over-the-shoulder setups, one per guess (typed labels carry the guesses)
S('N03', 9.96, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.4;
  put(P1(), STREET, { p: [-.5, .18, -9.6], ry: 70, ...perform(lt, [[0, 'whisper', { ex: 'suspicious' }], [2.3, 'accuse', { ex: 'smug' }]], { seed: 3 }) });
  put(P2(), STREET, { p: [.5, .18, -9.6], ry: -70, ...perform(lt, [[0, 'thinking'], [2.3, 'handsBehind', { ex: 'skeptical' }]], { seed: 4 }) });
  camK(STREET, [{ at: 0, pos: [-1.7, 1.5, -7.3], look: [.5, 1.55, -9.6], fov: 36 }, { at: 2.42, cut: true, pos: [1.7, 1.5, -7.3], look: [-.5, 1.55, -9.6], fov: 36 }], lt, t); }, { push: 0 });
// ---- "แต่สำหรับวิกเตอร์… ผมคือคนที่อันตรายเกินกว่าจะปล่อยไว้" : Victor on his dais, a low angle that rises as he turns hostile
S('N04', 14.68, 'blur', WAREHOUSE, (lt, t) => { p4reset(); whLight(); MIND = 2.4;
  put(VI(), WAREHOUSE, { p: [0, .4, -8.4], ry: 0, ...perform(lt, [[0, 'armsCrossed', { ex: 'stoic' }], [1.9, 'fists', { ex: 'glare' }]], { seed: 5 }), talk: 0 });
  camK(WAREHOUSE, [{ at: 0, pos: [1.6, 1.1, -4.6], look: [0, 1.9, -8.4], fov: 42 }, { at: .3, glide: 96, pos: [.5, 1.35, -5.5], look: [0, 2.15, -8.4], fov: 40 }], lt, t); wEnd(t, 0); }, { rain: false, push: 0 });
// ---- "เขาตั้งค่าหัวผม และคนที่รับงาน คือโนอาห์" : the bounty poster unrolls from its top edge, framed above the caption band
S('N05', 18.92, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; POSTER.visible = true; POSTERP.scale.y = Math.max(.02, backOut(clamp(lt / .45), 1.6)); lightAt(STREET.localToWorld(V(-1.0, 2.6, -7.6)), '#ffd8b0', 3.2, 4);
  camK(STREET, [{ at: 0, pos: [1.0, 1.5, -4.9], look: [-1.55, 1.5, -9.1], fov: 40 }, { at: .5, glide: 54, pos: [-.6, 1.52, -5.4], look: [-1.55, 1.46, -9.1], fov: 40 }], lt, t); }, { push: 0 });
// ---- "มือสังหารที่ล่องหนได้" : on the rooftop a rain-shaped figure stands at the parapet; the camera swings round it
S('N06', 21.3, 'blur', ROOF, (lt, t) => { p4reset(); alleyLight(); setRig(RIGS.alley); MIND = 2.6; gapAt(ZC.ROOF, 0, -6.2, .35 + .65 * U(lt, 1.4), t); lightAt(ZC.ROOF.localToWorld(V(2.2, 1.9, -4.8)), '#ff2a3a', 1.1, 2.4);
  camK(ROOF, [{ at: 0, pos: [1.6, 1.5, -2.6], look: [0, 1.55, -6.2], fov: 42 }, { at: .3, glide: 84, pos: [-1.5, 1.9, -3.2], look: [0, 1.6, -6.2], fov: 40 }], lt, t); }, { push: 0 });
// ---- "ไม่เคยมีใครเห็นหน้าเขา แล้วรอดกลับมา" : a hat drops (physics, one bounce) on the wet street; rain parts as something steps over it
S('N07', 24.98, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0;
  const D = dropPath({ from: [0, 2.6, -9], floor: .24, t0: .15, bounce: .22, drift: [.02, 0, 0] }), h = D.at(lt), k = 1 - clamp((lt - D.hit.t) / .3);
  HAT.visible = true; HAT.position.copy(STREET.localToWorld(V(...h.pos))); HAT.rotation.set(k * lt * 3.2, lt * .8, k * lt * 2.1); ringAt(STREET, 0, -9, lt - D.hit.t, .8, .1, 1.1, .5);
  gapAt(STREET, .15 + .5 * U(lt, 1.6, eIO), -10.4, .85, t);
  camK(STREET, [{ at: 0, pos: [.3, .75, -6.2], look: [0, .6, -9.4], fov: 38 }, { at: .4, glide: 60, pos: [.9, .5, -6.9], look: [0, .45, -9.6], fov: 36 }], lt, t); }, { push: 0 });
// ---- "คืนนั้น ผมเดินกลับที่พักตามปกติ" : Aren walks home; the camera follows him and slides round to his other side
S('N08', 27.94, 'blur', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.6; const z = hz(t);
  put(AR(), STREET, { p: [0, .18, z], ry: 180, ex: 'calm', ...AWALK(t) });
  camK(STREET, [{ at: 0, pos: [1.5, 1.75, z + 3.9], look: [0, 1.55, z - 1.0], fov: 44 }, { at: .6, glide: 54, pos: [-1.3, 1.55, z + 3.1], look: [0, 1.55, z - .8], fov: 42 }], lt, t); }, { push: 0 });
// ---- "ไม่มีเสียงฝีเท้า ไม่มีเงา" : low shot, ripples under Aren's steps, none behind him
S('N09', 30.78, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; const z = hz(t);
  put(AR(), STREET, { p: [0, .18, z], ry: 180, ex: 'calm', ...AWALK(t) }); ripples(STREET, t, .95, (ts) => hz(ts));
  camK(STREET, [{ at: 0, pos: [.9, .55, z + 2.4], look: [0, .35, z - 1.2], fov: 36 }, { at: .3, glide: 66, pos: [-.7, .45, z + 2.0], look: [0, .4, z - 1.2], fov: 36 }], lt, t); }, { push: 0 });
// ---- "แต่สายฝนตรงหน้า แหวกออกเป็นรูปคน" : a walking profile, then the camera runs ahead to see the rain part into a human shape
S('N10', 33.36, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.4; const z = hz(t);
  put(AR(), STREET, { p: [0, .18, z], ry: 180, ...AWALK(t), ...exShift(lt, 1.4, 'calm', 'suspicious') }); gapAt(STREET, .05, NZ, U(lt - .3, 2.2, eIO), t);
  camK(STREET, [{ at: 0, pos: [1.9, 1.5, z - .6], look: [0, 1.55, z + .1], fov: 36 }, { at: 1.3, glide: 30, pos: [1.3, 1.6, z + 3.3], look: [.1, 1.55, NZ + 1], fov: 40 }], lt, t); }, { push: 0 });
// ---- "ผมหยุดเดิน" : he stops on the word (the walk's inertia settles), eyes locked on the gap
S('N11', 36.5, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.4;
  put(AR(), STREET, ARST(lt, t, 'realize')); gapAt(STREET, .05, NZ, 1, t);
  camK(STREET, [{ at: 0, pos: [.8, 1.15, AZ + 2.9], look: [0, 1.6, AZ - 1.0], fov: 38 }, { at: .3, glide: 30, pos: [.45, 1.35, AZ + 2.4], look: [0, 1.62, AZ - 1.2], fov: 36 }], lt, t); }, { push: 0 });
// ---- "เสี้ยววินาทีต่อมา มีดเล่มหนึ่ง" : seen from the hunter's side: Aren's face in the distance, the knife leaves the gap (glint + trail) and flies, slowly, toward him
S('N12', 37.76, 'cut', STREET, (lt, t) => { p4reset(); POLE.visible = true; streetLight(lt); MIND = 2.4;
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ], ry: 180, ...exShift(lt, 1.15, 'realize', 'calm'), ...(lt > 1.2 ? { look: [-.1, .15] } : {}) }, .9)); gapAt(STREET, .05, NZ, 1, t); knifeShow(STREET, t);
  camK(STREET, [{ at: 0, pos: [-1.25, 1.45, AZ - 5.4], look: [0, 1.55, AZ], fov: 38 }, { at: .5, glide: 48, pos: [-.75, 1.5, AZ - 3.7], look: [0, 1.57, AZ], fov: 34 }], lt, t); }, { push: 0 });
// ---- "พุ่งผ่านตรงที่คอผมเคยอยู่" : profile of Aren, the knife slides through his throat zone as his head tilts away (dodge: contact on "คอผม"), then the pole: it sticks and shivers
S('N13', 39.94, 'cut', STREET, (lt, t) => { p4reset(); POLE.visible = true; streetLight(lt); MIND = 0;
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ], ry: 180, ...mv('dodge', lt, KTN - .5 - .05 - 39.94, { dir: 1 }) }, .8)); knifeShow(STREET, t);
  if (t > KTP && t < KTP + .8) dustAt(STREET.localToWorld(V(...KP)), (t - KTP) / .8, .9);
  camK(STREET, [{ at: 0, pos: [2.5, 1.55, AZ - .35], look: [0, 1.55, AZ - .45], fov: 32 }, { at: KTP - .1 - 39.94, cut: true, pos: [1.2, 1.5, -7.2], look: [.1, 1.5, -5.95], fov: 34 }], lt, t, { kick: [[KTP, 1]] }); }, { push: 0 });
// ---- "ผมไม่ได้ตกใจ เพราะผมรู้ว่าเขาต้องมา" : Aren calm, facing the dark; the knife still shines in the pole behind him
S('N14', 42.28, 'cut', STREET, (lt, t) => { p4reset(); POLE.visible = true; streetLight(lt); MIND = 2.2; knifeShow(STREET, t);
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ], ry: 180, ...exShift(lt, 1.7, 'calm', 'sly') }, .9)); gapAt(STREET, .05, NZ, 1, t);
  camK(STREET, [{ at: 0, pos: [-.9, 1.55, AZ - 2.7], look: [0, 1.58, AZ], fov: 36 }, { at: .4, glide: 60, pos: [.6, 1.52, AZ - 2.5], look: [0, 1.6, AZ], fov: 36 }], lt, t); }, { push: 0 });
// ---- "ถ้าคุณฆ่าผมตอนนี้ คุณจะไม่ได้เงินรางวัล" : he speaks to the dark; the camera swings from one side of his face to the other
S('N15', 45.64, 'cut', STREET, (lt, t) => { p4reset(); POLE.visible = true; streetLight(lt); MIND = 2.4; knifeShow(STREET, t);
  put(AR(), STREET, { p: [0, .18, AZ], ry: 180, ...perform(lt, [[0, 'neutral', { ex: 'calm' }], [1.4, 'explain', { ex: 'calm' }], [2.6, 'handsBehind', { ex: 'smug' }]], { seed: 1 }), talk: talkAt(t) }); gapAt(STREET, .05, NZ, 1, t);
  camK(STREET, [{ at: 0, pos: [-1.2, 1.55, AZ - 3.0], look: [0, 1.58, AZ], fov: 36 }, { at: 1.0, glide: 66, pos: [1.1, 1.5, AZ - 3.1], look: [0, 1.6, AZ], fov: 35 }], lt, t); }, { push: 0 });
// ---- "เสียงหนึ่งดังจากความมืด" : the dark end of the street, the rain-shaped figure and two cold glints
S('N16', 49.0, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.6; gapAt(STREET, .05, NZ, 1, t); lightAt(STREET.localToWorld(V(.05, 1.7, NZ + .6)), '#9fb0ff', .5, 2.2);
  camK(STREET, [{ at: 0, pos: [-.5, 1.45, NZ + 5.2], look: [.05, 1.6, NZ], fov: 40 }, { at: .2, glide: 78, pos: [.1, 1.5, NZ + 3.4], look: [.05, 1.62, NZ], fov: 36 }], lt, t); }, { push: 0 });
// ---- "ผมส่งความคิดเข้าไปหนึ่งประโยค" : the POWER: Aren's face, red rim, the world drains (mono), a red thread reaches for the hunter
S('N17', 51.9, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.2; const k = U(lt - .1, 1.0); mono(k);
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ], ry: 180, ex: 'focused', ...(lt > .8 ? { head: [-3, 0, 0] } : {}) }, .7)); gapAt(STREET, .05, NZ, 1, t);
  scribbleAt(AR(), (lt - 1.0) / .5, .14);
  camK(STREET, [{ at: 0, pos: [-.55, 1.6, AZ - 2.4], look: [0, 1.62, AZ], fov: 34 }, { at: .3, glide: 50, pos: [-.2, 1.62, AZ - 1.9], look: [0, 1.64, AZ], fov: 31 }], lt, t); }, { push: 0 });
S('N18', 54.12, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.4; mono(1);
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ], ry: 175, ex: 'focused' }, .7)); gapAt(STREET, .05, NZ, 1, t);
  whisperAt(headW(AR(), .38), gapPoint(STREET, .05, NZ, 1.78), 'ลองเปิดดูสัญญาในกระเป๋า… อ่านให้จบทุกบรรทัด', clamp((lt - .05) / 3.2), t, { fs: 52, dy: 240 });
  camK(STREET, [{ at: 0, pos: [1.0, 1.55, AZ + 1.8], look: [0, 1.6, AZ - 2.2], fov: 42 }, { at: .5, glide: 90, pos: [.8, 1.58, AZ + 1.5], look: [0, 1.64, NZ + 3], fov: 42 }], lt, t); }, { push: 0 });
// ---- "โนอาห์ปรากฏตัวขึ้นช้า ๆ" : Noah fades in out of the rain (the gap fills with him), dazed by the thought he was given
S('N19', 57.82, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.4; const a = U(lt, 1.6, eIO);
  put(NO(), STREET, live(lt, 9, { ...POSES.handsBehind, p: [.05, .18, NZ], ry: 0, ex: lt > 1.0 ? 'dazed' : 'stoic' }, .7)); setAlpha(NO(), a); gapAt(STREET, .05, NZ, 1 - a, t);
  camK(STREET, [{ at: 0, pos: [.9, 1.55, NZ + 3.4], look: [.05, 1.5, NZ], fov: 40 }, { at: .4, glide: 54, pos: [.35, 1.5, NZ + 2.7], look: [.05, 1.55, NZ], fov: 36 }], lt, t); }, { push: 0 });
// ---- "เขาก้มลงเปิดกระเป๋าโดยไม่รู้ตัว" : Noah crouches over the bag and opens it; the contract rises out of it
S('N20', 59.98, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.0; const d = U(lt - .15, 1.2, eIO);
  put(NO(), STREET, live(lt, 9, { p: [.05, .18, NZ], ry: 0, ex: pf(lt, [[0, 'stoic'], [1.0, 'dazed']]).ex, lean: 18 * d, hipY: -.1 * d, head: [14 * d, 0, 0], hR: lp([.3, .26, .07], [.18, .12, .5], d), hL: lp([-.3, .26, .07], [-.16, .12, .5], d) }, .5));
  BAG.visible = true; BAG.position.copy(STREET.localToWorld(V(.05, .18, NZ + .55))); BAGLID.rotation.x = -1.7 * U(lt - 1.0, .7);
  camK(STREET, [{ at: 0, pos: [.5, 1.2, NZ + 2.4], look: [.05, 1.0, NZ + .3], fov: 38 }, { at: .2, glide: 60, pos: [.3, 1.05, NZ + 2.0], look: [.05, .9, NZ + .3], fov: 38 }], lt, t);
  const ru = clamp((lt - 1.5) / 1.0); if (ru > 0) { CONTRACT.visible = true; CONTRACT.position.copy(STREET.localToWorld(V(.05, .45 + .45 * eOut(ru), NZ + .65))); CONTRACT.quaternion.copy(camera.quaternion); CONTRACT.scale.setScalar(.45 + .55 * ru); } }, { push: 0 });
// ---- "ในสัญญาจ้างฆ่าผม" : the contract (insert)
S('N21', 62.62, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; CONTRACT.visible = true; CONTRACT.position.copy(STREET.localToWorld(V(0, 1.4, -6.6))); lightAt(STREET.localToWorld(V(.3, 2.2, -5.6)), '#fff0d8', 2.4, 3);
  camK(STREET, [{ at: 0, pos: [0, 1.4, -5.9], look: [0, 1.4, -6.6], fov: 40 }], lt, t, { push: .45 }); CONTRACT.quaternion.copy(camera.quaternion); }, { push: 0 });
// ---- "มีบรรทัดสุดท้ายที่ตัวเล็กมาก" : push down to the tiny last line
S('N22', 64.22, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; CONTRACT.visible = true; CONTRACT.position.copy(STREET.localToWorld(V(0, 1.4, -6.6))); lightAt(STREET.localToWorld(V(.3, 2.2, -5.6)), '#fff0d8', 2.4, 3);
  camK(STREET, [{ at: 0, pos: [0, 1.4, -6.1], look: [0, 1.4, -6.6], fov: 34 }, { at: .1, glide: 44, pos: [FINEX, 1.2, -6.37], look: [FINEX, 1.148, -6.6], fov: 26 }], lt, t, { push: 0 }); CONTRACT.quaternion.copy(camera.quaternion); }, { push: 0 });
// ---- "เมื่องานสำเร็จ ให้กำจัดมือสังหารทิ้ง" : the line, sharp and big, a red underline follows the spoken words; then Noah flinches
S('N23', 66.5, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; const show = lt < 2.7; CONTRACT.visible = show; CONTRACT.position.copy(STREET.localToWorld(V(0, 1.4, -6.6))); lightAt(STREET.localToWorld(V(.3, 2.2, -5.6)), '#fff0d8', 2.4, 3);
  if (show) { ULINE.visible = true; ULINE.scale.x = Math.max(.001, clamp((lt - .1) / 2.4)); camK(STREET, [{ at: 0, pos: [FINEX, 1.17, -6.34], look: [FINEX, 1.148, -6.6], fov: 26 }], lt, t, { push: .5 }); CONTRACT.quaternion.copy(camera.quaternion); }
  else { MIND = 2.0; put(NO(), STREET, { p: [.05, .18, NZ], ry: 0, ...perform(lt - 2.7, [[0, 'stoic'], [.3, 'gasp', { ex: 'terror' }]], { seed: 9 }), ...mv('flinch', lt, 2.72) }); camK(STREET, [{ at: 2.7, pos: [.4, 1.55, NZ + 2.6], look: [.05, 1.62, NZ], fov: 34 }], lt, t, { push: .4 }); } }, { push: 0 });
// ---- "ผมไม่ได้เขียนมัน" / "ผมแค่ทำให้เขาอยากอ่านให้จบ" : Aren, deadpan (front), then sly (profile)
S('N24', 69.76, 'cut', STREET, (lt, t) => { p4reset(); POLE.visible = true; streetLight(lt); MIND = 2.2; mono(.6); knifeShow(STREET, t);
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ], ry: 190, ex: 'stoic' }, .8));
  camK(STREET, [{ at: 0, pos: [-.7, 1.58, AZ - 2.6], look: [0, 1.6, AZ], fov: 36 }, { at: .2, glide: 30, pos: [-.4, 1.6, AZ - 2.3], look: [0, 1.62, AZ], fov: 34 }], lt, t); }, { push: 0 });
S('N25', 71.06, 'cut', STREET, (lt, t) => { p4reset(); POLE.visible = true; streetLight(lt); MIND = 2.2; mono(.6); knifeShow(STREET, t);
  put(AR(), STREET, live(lt, 1, { p: [0, .18, AZ], ry: 150, ...exShift(lt, .5, 'stoic', 'sly') }, .8));
  camK(STREET, [{ at: 0, pos: [2.5, 1.6, AZ - 1.2], look: [0, 1.6, AZ], fov: 34 }, { at: .3, glide: 40, pos: [2.2, 1.58, AZ - 1.8], look: [0, 1.62, AZ], fov: 33 }], lt, t); }, { push: 0 });
// ---- "ผมไม่ได้ต้องการลูกน้อง / ผมต้องการแค่คนที่ไม่คิดจะฆ่าผม" : both men in frame facing each other, then Aren close from over Noah's shoulder
S('N26', 73.02, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.6; setRig(RIGS.street);
  put(AR(), STREET, live(lt, 1, { p: [-.55, .18, -10.4], ry: 55, ex: 'calm', talk: talkAt(t) }, .8)); put(NO(), STREET, live(lt, 9, { p: [.65, .18, -11.1], ry: -55, ex: 'dazed' }, .7));
  camK(STREET, [{ at: 0, pos: [.1, 1.55, -5.6], look: [.05, 1.5, -10.8], fov: 40 }, { at: .2, glide: 40, pos: [.1, 1.55, -6.1], look: [.05, 1.52, -10.8], fov: 40 }], lt, t); }, { push: 0 });
S('N27', 74.62, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.2;
  put(AR(), STREET, live(lt, 1, { p: [-.55, .18, -10.4], ry: 55, ex: 'sly', talk: talkAt(t) }, .8)); put(NO(), STREET, live(lt, 9, { p: [.65, .18, -11.1], ry: -55, ex: 'dazed' }, .7));
  camK(STREET, [{ at: 0, pos: [1.7, 1.55, -8.4], look: [-.55, 1.58, -10.4], fov: 38 }, { at: .3, glide: 60, pos: [1.4, 1.55, -8.7], look: [-.55, 1.6, -10.4], fov: 36 }], lt, t); }, { push: 0 });
// ---- "โนอาห์ไม่ตอบ แล้วหายไปในสายฝน" : he turns away and fades; the rain closes over where he stood
S('N28', 77.34, 'blur', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.4; const a = 1 - U(lt - 1.1, 1.5, eIO);
  put(NO(), STREET, live(lt, 9, { p: [.65, .18, -11.1], ex: 'stoic', ...turn(lt, .5, 1.0, -55, 150) }, .6)); setAlpha(NO(), a); gapAt(STREET, .65, -11.1, (1 - a) * .9, t);
  camK(STREET, [{ at: 0, pos: [.2, 1.6, -7.6], look: [.65, 1.6, -11.1], fov: 42 }, { at: .2, glide: 80, pos: [.5, 1.55, -8.0], look: [.65, 1.6, -11.1], fov: 40 }], lt, t); }, { push: 0 });
// ---- "แต่ก่อนหายไป เขาทำกระดาษหล่นไว้หนึ่งแผ่น" : the paper falls (drag + flutter), lands flat in a puddle with a ring
S('N29', 80.24, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; SEALP.visible = true;
  const D = dropPath({ from: [.75, 1.3, -11.0], floor: .235, t0: .15, bounce: 0, flutter: 1.3, drift: [.2, 0, .1] }), h = D.at(lt), la = clamp((lt - D.hit.t) / .25);
  SEALP.position.copy(STREET.localToWorld(V(...h.pos))); SEALP.rotation.set(lerp(-.9 + .4 * Math.sin(lt * 5), -Math.PI / 2, la), lerp(.6 * Math.sin(lt * 3.3), 0, la), lerp(.5 * Math.sin(lt * 4.1), .12, la));
  ringAt(STREET, .95, -10.9, lt - D.hit.t, 1.0, .1, .8, .55); gapAt(STREET, .65, -11.1, Math.max(0, .35 - lt * .12), t);
  camK(STREET, [{ at: 0, pos: [.2, 1.4, -8.0], look: [.8, 1.1, -11.0], fov: 38 }, { at: .2, glide: 70, pos: [.55, .9, -8.5], look: [.95, .3, -11.0], fov: 36 }], lt, t); }, { push: 0 });
// ---- "ตราประทับบนนั้นไม่ใช่ของวิกเตอร์" : the paper lies in the puddle, seen from above: the seal (a red eye over a tower)
S('N30', 83.48, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; SEALP.visible = true; SEALP.position.copy(STREET.localToWorld(V(.95, .235, -10.95))); SEALP.rotation.set(-Math.PI / 2, 0, .12);
  ringAt(STREET, 1.15, -10.7, (lt % 1.1), 1.0, .1, .5, .35, 6); lightAt(STREET.localToWorld(V(1.1, 2.0, -9.4)), '#fff0d8', 2.2, 3);
  camK(STREET, [{ at: 0, pos: [.95, 1.5, -9.75], look: [.95, .235, -10.95], fov: 40 }, { at: .1, glide: 70, pos: [.95, 1.0, -10.25], look: [.95, .235, -10.95], fov: 36 }], lt, t, { push: 0 }); }, { push: 0 });
// ---- "มันคือรูปดวงตา บนยอดหอคอย" : tilt up from the paper in the puddle to the real tower
S('N31', 86.1, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; TOWER.visible = true; EYEG.visible = true; EYEM.quaternion.identity(); SEALP.visible = true; SEALP.position.copy(STREET.localToWorld(V(.95, .235, -10.95))); SEALP.rotation.set(-Math.PI / 2, 0, .12);
  put(AR(), STREET, live(lt, 1, { p: [-.8, .18, -10.2], ry: 200, ex: 'realize' }, .7));
  camK(STREET, [{ at: 0, pos: [.95, 1.0, -10.25], look: [.95, .235, -10.95], fov: 40 }, { at: .3, glide: 66, pos: [.6, 1.1, -9.6], look: [14, 56, -68], fov: 54 }], lt, t, { push: 0 }); }, { push: 0 });
// ---- "แปลว่าโนอาห์มีนายจ้างอีกคน" : Aren looks up, the eye glows behind him
S('N32', 88.88, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 2.4; TOWER.visible = true; EYEG.visible = true;
  put(AR(), STREET, live(lt, 1, { p: [-.4, .18, -9.4], ry: 160, ...exShift(lt, .8, 'realize', 'focused'), head: [-12, 0, 0] }, .7));
  camK(STREET, [{ at: 0, pos: [.4, 1.2, -6.6], look: [-.4, 2.2, -10.2], fov: 48 }, { at: .3, glide: 70, pos: [.2, 1.3, -6.4], look: [-.1, 2.6, -11], fov: 48 }], lt, t); }, { push: 0 });
// ---- "และคนคนนั้น กำลังเฝ้าดูผมอยู่" : the eye, close; the end card dims the frame
S('N33', 91.68, 'cut', STREET, (lt, t) => { p4reset(); streetLight(lt); MIND = 0; TOWER.visible = true; EYEG.visible = true; EYEG.material.opacity = .5 + .1 * Math.sin(t * 3); EYEM.scale.setScalar(1 + .015 * Math.sin(t * 2.4));
  camK(STREET, [{ at: 0, pos: [13, 40, -50], look: [14, 55, -68], fov: 34 }, { at: .1, glide: 132, pos: [13.5, 47, -58], look: [14, 58, -66], fov: 34 }], lt, t, { push: 0 }); }, { push: 0 });


export function initShots(timing) { TM.env = timing.env; TM.vis = timing.vis; TM.caps = timing.caps; for (let i = 0; i < SHOTS.length; i++) SHOTS[i].t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t0 : timing.end; }
export function runShot(sh, t) { reset(t); sh.fn(t - sh.t0, t); }
export const WHITEK = { k: 0 };
export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); p4reset(); STREET.visible = true; ZC.zcAt(30, camera); ZC.streetAt(30); streetLight(0); TOWER.visible = true; EYEG.visible = true;
  if (o.k2) { /* v3.1 cover: the throwing knife in the foreground points at Aren's calm smirk; the hunter stays unseen */
    POLE.visible = true; MIND = 2.2; put(AR(), STREET, { p: [0, .18, AZ], ry: 180, ex: 'sly', head: [0, 6, 0] }); KNIFE.visible = true; { const kp = STREET.localToWorld(V(...(o.kp || [.62, 1.56, -11.2]))); KNIFE.position.copy(kp); KNIFE.lookAt(STREET.localToWorld(V(-.02, 1.5, AZ))); KNIFE.rotateZ(o.kr ?? 1.5); KGLINT.position.copy(kp); KGLINT.material.opacity = .22; }
    camS(o.cam, o.tgt, o.cam, o.tgt, 0, o.fov || 38); rain3d(STREET, 30, .5); return; }
  put(AR(), STREET, { p: [-.2, .18, -9.6], ry: 12, ex: 'sinister' }); gapAt(STREET, 1.15, -12.8, 1, 30); MIND = 0; const cm = o.cam || [.5, 1.5, -6.4], g = o.tgt || [.25, 1.6, -10.2]; camS(cm, g, cm, g, 0, o.fov || 40); rainAt(30, .5); } };
export const BENCH = { id: 'BENCH', t0: 0, fn: (lt, t, o = {}) => { reset(0); if (o.roof) { ZC.ROOF.visible = true; ZC.roofAt(3); alleyLight(); setRig(RIGS.alley); put(GM(), ZC.ROOF, { p: [0, 0, -6.2], ry: 180, ex: 'evil' }); const c = o.cam, g = o.tgt; look(V(...c).add(ZC.ROOF.position), V(...g).add(ZC.ROOF.position), o.fov || 50); ZC.zcLate(3, camera); return; } STREET.visible = true; streetLight(0); if (o.rig) setRig({ ...RIGS.street, ...o.rig }); const ids = ['aren', 'guard', 'fire', 'strong', 'thug1', 'thug2', 'thug3', 'gunman'];
  if (o.act) { const L = o.act, n = L.length, sp = o.sp ?? .85; ids.forEach((id) => put(CHARS[id], STREET, { p: [0, -50, -30], visible: false }));
    L.forEach((a, i) => { const id = o.who ? o.who[i % o.who.length] : ids[i % ids.length]; const pz = o.beats ? perform(o.lt, o.beats, { seed: i }) : typeof a === 'string' && POSES[a] && !o.faceOnly ? perform(5, [[0, a]], { seed: i, still: true }) : a.includes('|') ? { ex: a.split('|')[0], talk: a.split('|')[1] } : { ex: a };
      put(CHARS[id], STREET, { p: [(i - (n - 1) / 2) * sp, .18, -9], ry: o.ry ?? 0, ...pz, blink: false, still: true }); });
    const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); return; }
  ids.forEach((id, i) => put(CHARS[id], STREET, { p: [(i - 3.5) * .85, .18, -9], ry: o.ry ?? 0, ex: ['sly', 'angry', 'grinTeeth', 'confident', 'evil', 'sneaky', 'frown', 'calm'][i] }));
  const bc = o.cam || [0, 1.4, -2.6], bt = o.tgt || [0, 1.1, -9]; camS(bc, bt, bc, bt, 0, o.fov || 44); } };
