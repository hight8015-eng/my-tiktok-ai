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
