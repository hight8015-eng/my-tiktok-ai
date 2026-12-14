// v9.js: studio v9 set-life kit (2026-11-25). Props that ACT (doors, chairs, flags, cloth), worlds that are FULL (painted art walls,
// city skylines, string lights), cameras that never meet a prop at the lens (sight-line culling), dust that can never become a
// blob (pixel-clamped round motes). Ideas credited to the studied repos (study notes: render/study/gh/STUDY_V9.md):
//   - sight-line culling of props that block the camera: animated-shorts-skill (MIT, build.ts "sight lines")
//   - set pieces as pivoted groups driven by a 0..1 progress (doors, collapses): studio-anime (ideas only, no code copied)
//   - "2+ moving things per shot", "practical lights with glow", density targets: RicksClips skill (CC BY 4.0, DENSITY_RULES.md)
// All code here is our own. Import from shots: import * as V9 from './v9.js';
import { THREE, mesh, group, rbox, toon, basic, D2R, clamp, lerp } from './engine.js';

export function rng32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// ---------------------------------------------------------------------------------------------------------------- dust motes
// Round, soft, additive points whose size is clamped in PIXELS (1..maxPx), faded out near the lens (< 1.6 m) and far away.
// v8 used PointsMaterial with size attenuation: a mote 10 cm from the lens became a 300 px glowing square (user report, EF ep1).
export function dustMotes(root, box, o = {}) {
  const n = o.n ?? 260, r = rng32(o.seed ?? 7), seed = [], pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) seed.push([r(), r(), r(), r() * 6.283, .6 + r() * .8]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(o.color || '#ffe0a0') }, uSize: { value: (o.size ?? 7) * (window.devicePixelRatio || 1) }, uMax: { value: o.maxPx ?? 3.2 }, uOp: { value: o.opacity ?? .5 } },
    vertexShader: `uniform float uSize; uniform float uMax; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z;
      gl_PointSize = clamp(uSize / max(d, .01), 1.0, uMax); vA = smoothstep(1.6, 3.2, d) * (1.0 - smoothstep(16.0, 30.0, d)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOp; varying float vA; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard;
      float a = (1.0 - smoothstep(.15, .5, r)) * vA * uOp; gl_FragColor = vec4(uColor * a, a); }` });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.userData.noInk = true; root.add(pts);
  const b = box;
  return (t) => { for (let i = 0; i < n; i++) { const [a, c, e, ph, sp] = seed[i];
    pos[i * 3] = b[0] + (b[3] - b[0]) * a + .22 * Math.sin(t * .3 * sp + ph); pos[i * 3 + 1] = b[1] + (b[4] - b[1]) * ((c + t * .010 * sp) % 1); pos[i * 3 + 2] = b[2] + (b[5] - b[2]) * e + .22 * Math.cos(t * .23 * sp + ph); }
    g.attributes.position.needsUpdate = true; };
}

// ---------------------------------------------------------------------------------------------------------------- doors
// A panelled door in its frame, front = local +z (the room side). k = 0 shut .. 1 open (leaves swing INTO the room, ~100 deg).
// The opening shows `beyond`: a painted corridor plane just in front of the wall, so a door can be mounted on any baked wall.
function corridorTex(c1 = '#ffd9a0', c2 = '#6a4a30') { return canvasTex(256, 512, (x, W, H) => {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1c14'); g.addColorStop(.55, c2); g.addColorStop(1, '#1a120c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * .3, H * .3); x.lineTo(W * .3, H * .78); x.lineTo(0, H); x.fill(); x.beginPath(); x.moveTo(W, 0); x.lineTo(W * .7, H * .3); x.lineTo(W * .7, H * .78); x.lineTo(W, H); x.fill();
  const rg = x.createRadialGradient(W * .5, H * .42, 4, W * .5, H * .42, W * .55); rg.addColorStop(0, c1); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = .75; x.fillStyle = rg; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
  x.fillStyle = 'rgba(255,240,200,.85)'; x.fillRect(W * .44, H * .34, W * .12, H * .05); x.fillStyle = 'rgba(60,30,20,.6)'; x.fillRect(W * .3, H * .78, W * .4, H * .22); }); }
export function makeDoor(parent, o = {}) {
  const w = o.w ?? 1.0, h = o.h ?? 2.3, n = o.leaves ?? 1, G = group({ parent, p: o.p || [0, 0, 0], r: [0, o.ry || 0, 0] });
  const wood = toon(o.color || '#5a3420'), trim = toon(o.trim || '#c8a050'), dark = toon('#1a120c');
  const fw = .14, depth = .12;
  mesh(rbox(fw, h + fw, depth), trim, { p: [-w / 2 - fw / 2, (h + fw) / 2, .02], parent: G }); mesh(rbox(fw, h + fw, depth), trim, { p: [w / 2 + fw / 2, (h + fw) / 2, .02], parent: G });
  mesh(rbox(w + fw * 2.6, fw * 1.4, depth * 1.3), trim, { p: [0, h + fw * .7, .03], parent: G });
  if (o.pediment) mesh(rbox(w + fw * 3.4, .12, depth * 1.6), trim, { p: [0, h + fw * 1.6, .05], parent: G });
  const beyond = mesh(new THREE.PlaneGeometry(w, h), basic('#ffffff', { map: o.beyondTex || corridorTex(o.light, o.wall), noInk: true }), { p: [0, h / 2, .004], parent: G, cast: false }); beyond.receiveShadow = false;
  const leaves = [], lw = w / n;
  for (let i = 0; i < n; i++) {
    const hingeX = n === 1 ? (o.hinge === 'right' ? w / 2 : -w / 2) : (i === 0 ? -w / 2 : w / 2), dir = hingeX < 0 ? 1 : -1;
    const P = group({ parent: G, p: [hingeX, 0, .03] }), cx = dir * lw / 2;
    mesh(rbox(lw - .01, h - .01, .055), wood, { p: [cx, h / 2, 0], parent: P });
    for (const [py, ph] of [[h * .72, h * .36], [h * .25, h * .3]]) mesh(rbox(lw * .62, ph, .02), toon(o.panel || '#6a4028'), { p: [cx, py, .035], parent: P });
    if (o.glass) mesh(new THREE.PlaneGeometry(lw * .5, h * .22), basic('#ffe2a8', { transparent: true, opacity: .55, noInk: true }), { p: [cx, h * .8, .05], parent: P, cast: false });
    mesh(new THREE.SphereGeometry(.035, 10, 8), trim, { p: [cx + dir * (lw / 2 - .1) * 1, h * .48, .07], parent: P });
    P.userData.dir = dir; leaves.push(P);
  }
  G.userData.k = 0;
  G.userData.set = (k) => { k = clamp(k); G.userData.k = k; const a = (o.swing ?? 100) * D2R * smoother(k); leaves.forEach(P => { P.rotation.y = -P.userData.dir * a; }); beyond.visible = k > .002; };
  G.userData.set(o.k ?? 0); return G;
}

// ---------------------------------------------------------------------------------------------------------------- chairs
// style 'swivel' (a period banker's swivel chair on a 5-star base: it rolls and turns) or 'wood'. Faces local +z at ry 0 (like the
// characters). seatH = the seat top. pose({ p:[x,z], ry, swivel, tilt }) moves it; the base stays, the seat turns.
export function makeChair(parent, o = {}) {
  const G = group({ parent }), U = group({ parent: G }), wood = toon(o.wood || '#6a4028'), dkw = toon('#3a2416'), leather = toon(o.seatC || '#7a2e22'), metal = toon('#2a2a30');
  const style = o.style || 'swivel', seatH = style === 'swivel' ? .5 : .46;
  if (style === 'swivel') {
    for (let i = 0; i < 5; i++) { const a = i * 72 * D2R; const arm = mesh(rbox(.05, .04, .3), metal, { p: [Math.sin(a) * .15, .07, Math.cos(a) * .15], parent: G }); arm.rotation.y = a; mesh(new THREE.SphereGeometry(.035, 8, 6), dkw, { p: [Math.sin(a) * .3, .035, Math.cos(a) * .3], parent: G }); }
    mesh(new THREE.CylinderGeometry(.03, .04, .36, 10), metal, { p: [0, .26, 0], parent: G });
    mesh(rbox(.5, .07, .46), wood, { p: [0, seatH - .035, 0], parent: U }); mesh(rbox(.44, .04, .4), leather, { p: [0, seatH + .015, .01], parent: U });
    for (const sx of [-1, 1]) { mesh(rbox(.05, .3, .05), wood, { p: [sx * .25, seatH + .14, .12], parent: U }); mesh(rbox(.07, .04, .4), wood, { p: [sx * .26, seatH + .3, -.02], parent: U }); }
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 16 * D2R; mesh(rbox(.035, .36, .03), wood, { p: [Math.sin(a) * .26, seatH + .22, -.22 + (1 - Math.cos(a)) * .26], parent: U }); }
    const rail = mesh(new THREE.TorusGeometry(.27, .03, 6, 18, Math.PI * .8), wood, { p: [0, seatH + .41, -.02], parent: U }); rail.rotation.set(Math.PI / 2, 0, Math.PI * 1.1);   // arc centred on the back (-z)
  } else {
    mesh(rbox(.44, .05, .42), wood, { p: [0, seatH - .025, 0], parent: U });
    for (const [x, z] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) mesh(rbox(.04, seatH - .05, .04), dkw, { p: [x, (seatH - .05) / 2, z], parent: U });
    for (const sx of [-1, 1]) mesh(rbox(.045, .5, .045), dkw, { p: [sx * .19, seatH + .25, -.19], parent: U });
    for (const y of [.2, .34, .46]) mesh(rbox(.38, .06, .025), wood, { p: [0, seatH + y, -.19], parent: U });
  }
  G.userData.seatH = seatH; G.userData.U = U;
  G.userData.pose = (q = {}) => { if (q.p) G.position.set(q.p[0], 0, q.p[1]); G.rotation.y = (q.ry ?? 0) * D2R; U.rotation.y = (q.swivel ?? 0) * D2R; U.rotation.x = (q.tilt ?? 0) * D2R; };
  return G;
}
// where to stand a character so that sitMove/sitK lands its hips on this chair: p = seat centre + forward * .47 * s (chars.js v7.5)
export function seatPut(chairXZ, ry, s) { const a = ry * D2R; return { p: [chairXZ[0] + Math.sin(a) * .47 * s, 0, chairXZ[1] + Math.cos(a) * .47 * s], ry }; }

// ---------------------------------------------------------------------------------------------------------------- sight-line culling
// Hide any set mesh that sits between the lens and what the shot looks at (or a character's head), and anything closer than
// .55 m to the lens. Structure (floor, walls, ceiling, stage, windows...) is never culled. Call cull.reset() before posing a frame,
// cull.test(camPos, targets) after the camera is placed.
const KEEP = /^(floor|ceiling|wall|ground|rug|carpet|stage|win|valance|wains|trim|facade|bld|walk|curb|cornice|plinth|step|door|awning|pillar|curtain|col|roof|mansion|road|sky|street)/i;
export function makeCuller(root) {
  root.updateMatrixWorld(true); const C = [];
  root.traverse(o => { if (!o.isMesh || KEEP.test(o.name) || o.userData.noCull) return; const b = new THREE.Box3().setFromObject(o); const s = b.getSize(new THREE.Vector3());
    if (Math.max(s.x, s.y, s.z) > 5.5 || s.y < .03) return; C.push({ o, b: b.expandByScalar(.03) }); });
  const hid = [], ray = new THREE.Ray(), hit = new THREE.Vector3(), d = new THREE.Vector3();
  return { n: C.length,
    reset() { while (hid.length) hid.pop().visible = true; },
    test(cam, targets) {
      for (const c of C) { if (!c.o.visible) continue; if (c.b.distanceToPoint(cam) < .55) { c.o.visible = false; hid.push(c.o); continue; }
        for (const T of targets) { d.subVectors(T, cam); const L = d.length(); if (L < .5) continue; ray.set(cam, d.normalize());
          if (c.b.containsPoint(T)) continue; if (ray.intersectBox(c.b, hit) && hit.distanceTo(cam) < L - .25) { c.o.visible = false; hid.push(c.o); break; } } } } };
}

// ---------------------------------------------------------------------------------------------------------------- paintings + art walls
// A 4 x 4 atlas of procedural paintings (landscapes, seas, portraits, still lifes, abstracts, cities, mountains, flowers) in a flat
// painterly style with brush texture, so a gallery wall can carry 40 different pictures with one material.
const PAL = [['#f4d58d', '#bf6b3a', '#4f7c6b', '#2c4a6e'], ['#e9c46a', '#2a9d8f', '#264653', '#e76f51'], ['#f1e3c6', '#9c6644', '#7f5539', '#2b2d42'], ['#cdb4db', '#ffafcc', '#a2d2ff', '#5a5a8a'],
  ['#ffe8a3', '#d4a373', '#6b705c', '#3a5a40'], ['#f6bd60', '#f28482', '#84a59d', '#3d405b']];
function paint(x, W, H, kind, r) {
  const p = PAL[Math.floor(r() * PAL.length)], g = x.createLinearGradient(0, 0, 0, H);
  const strokes = (n, cols, a = .18) => { x.globalAlpha = a; for (let i = 0; i < n; i++) { x.strokeStyle = cols[Math.floor(r() * cols.length)]; x.lineWidth = 2 + r() * 5; const sx = r() * W, sy = r() * H; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + (r() - .5) * 26, sy + (r() - .5) * 10); x.stroke(); } x.globalAlpha = 1; };
  if (kind === 'land' || kind === 'mount' || kind === 'sea' || kind === 'city') {
    const dusk = r() < .35; g.addColorStop(0, dusk ? '#3a3a6a' : p[2] === '#2a9d8f' ? '#8ecae6' : '#a8c8e8'); g.addColorStop(.6, dusk ? '#f4a261' : '#f1ede0'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = dusk ? '#ffd166' : '#fff3c4'; x.beginPath(); x.arc(W * (.2 + r() * .6), H * (.18 + r() * .15), H * .07, 0, 7); x.fill();
    if (kind === 'mount') { for (let k = 0; k < 3; k++) { x.fillStyle = ['#6d7ea8', '#4a5a86', '#34405e'][k]; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 6; i++) x.lineTo(W * i / 6, H * (.35 + k * .12) + (i % 2 ? -1 : 1) * H * (.1 + r() * .08)); x.lineTo(W, H); x.fill(); }
      x.fillStyle = '#f4f1e8'; for (let i = 1; i < 6; i += 2) { x.beginPath(); x.moveTo(W * i / 6 - 14, H * .3); x.lineTo(W * i / 6, H * .23); x.lineTo(W * i / 6 + 14, H * .3); x.fill(); } }
    else if (kind === 'sea') { x.fillStyle = '#2c6e8f'; x.fillRect(0, H * .55, W, H * .45); x.fillStyle = '#5aa3c0'; for (let i = 0; i < 9; i++) x.fillRect(r() * W, H * (.6 + r() * .35), 30 + r() * 40, 3);
      x.fillStyle = '#f4efe2'; x.beginPath(); const bx = W * (.3 + r() * .4); x.moveTo(bx, H * .58); x.lineTo(bx + 30, H * .58); x.lineTo(bx + 14, H * .32); x.fill(); x.fillStyle = '#6a3a24'; x.fillRect(bx - 6, H * .58, 46, 8);
      x.fillStyle = '#7a6a4a'; x.beginPath(); x.moveTo(W, H * .3); x.lineTo(W * .78, H * .55); x.lineTo(W, H * .6); x.fill(); }
    else if (kind === 'city') { for (let i = 0; i < 12; i++) { const bw = 14 + r() * 26, bh = H * (.2 + r() * .4), bx = r() * W; x.fillStyle = ['#3d405b', '#2b2d42', '#5a5a8a'][i % 3]; x.fillRect(bx, H * .85 - bh, bw, bh); x.fillStyle = '#ffd166'; for (let k = 0; k < 6; k++) x.fillRect(bx + 3 + r() * (bw - 6), H * .85 - bh + 4 + r() * (bh - 8), 3, 4); } x.fillStyle = '#2b2d42'; x.fillRect(0, H * .85, W, H * .15); }
    else { for (let k = 0; k < 3; k++) { x.fillStyle = [p[3], p[2], '#7c9a5a'][k]; x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * (.55 + k * .12)); x.bezierCurveTo(W * .3, H * (.42 + k * .1 + r() * .1), W * .6, H * (.62 + k * .08), W, H * (.5 + k * .12)); x.lineTo(W, H); x.fill(); }
      for (let i = 0; i < 5; i++) { const tx = r() * W, ty = H * (.6 + r() * .25); x.fillStyle = '#5a3a24'; x.fillRect(tx - 2, ty, 4, 16); x.fillStyle = ['#3a5a40', '#588157', '#6b8f4e'][i % 3]; x.beginPath(); x.arc(tx, ty - 4, 10 + r() * 6, 0, 7); x.fill(); } }
  } else if (kind === 'portrait') {
    g.addColorStop(0, '#3a2a20'); g.addColorStop(1, '#120c08'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = ['#2b2d42', '#5a1a20', '#264653'][Math.floor(r() * 3)]; x.beginPath(); x.ellipse(W / 2, H * 1.02, W * .34, H * .36, 0, 0, 7); x.fill();
    x.fillStyle = '#f1d7b8'; x.beginPath(); x.ellipse(W / 2, H * .48, W * .13, H * .19, 0, 0, 7); x.fill(); x.fillStyle = '#f4efe2'; x.beginPath(); x.moveTo(W * .42, H * .7); x.lineTo(W / 2, H * .82); x.lineTo(W * .58, H * .7); x.fill();
    x.fillStyle = ['#2a1a10', '#6a4a2a', '#c8c4bc', '#e9c46a'][Math.floor(r() * 4)]; x.beginPath(); x.ellipse(W / 2, H * .34, W * .15, H * .09, 0, Math.PI, 0); x.fill();
    if (r() < .5) { x.fillStyle = '#16141a'; x.fillRect(W * .36, H * .1, W * .28, H * .2); x.fillRect(W * .3, H * .29, W * .4, H * .03); }
    x.fillStyle = '#2a1a10'; x.fillRect(W * .44, H * .46, 6, 3); x.fillRect(W * .54, H * .46, 6, 3);
  } else if (kind === 'still') {
    g.addColorStop(0, p[2]); g.addColorStop(1, p[3]); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#7f5539'; x.fillRect(0, H * .68, W, H * .32);
    x.fillStyle = p[1]; x.beginPath(); x.moveTo(W * .42, H * .68); x.quadraticCurveTo(W * .3, H * .4, W * .46, H * .3); x.lineTo(W * .54, H * .3); x.quadraticCurveTo(W * .7, H * .4, W * .58, H * .68); x.fill();
    for (let i = 0; i < 5; i++) { x.fillStyle = ['#e76f51', '#f4a261', '#e9c46a', '#8ab17d', '#c0283a'][i]; x.beginPath(); x.arc(W * (.2 + i * .14), H * (.66 - (i % 2) * .04), H * .055, 0, 7); x.fill(); }
  } else if (kind === 'flowers') {
    x.fillStyle = p[3]; x.fillRect(0, 0, W, H); x.strokeStyle = '#3a8a4a'; x.lineWidth = 3;
    for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(W / 2, H * .8); x.quadraticCurveTo(W * (.3 + i * .07), H * .5, W * (.2 + i * .1), H * (.25 + (i % 3) * .08)); x.stroke(); x.fillStyle = ['#ff7aa8', '#ffd24a', '#9a7aff', '#ff6a4a', '#7ad0ff'][i % 5]; x.beginPath(); x.arc(W * (.2 + i * .1), H * (.25 + (i % 3) * .08), H * .06, 0, 7); x.fill(); }
    x.fillStyle = '#c87a3a'; x.fillRect(W * .4, H * .78, W * .2, H * .17);
  } else {
    x.fillStyle = p[0]; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { x.fillStyle = p[Math.floor(r() * 4)]; if (r() < .5) x.fillRect(r() * W * .8, r() * H * .8, 20 + r() * 70, 20 + r() * 60); else { x.beginPath(); x.arc(r() * W, r() * H, 10 + r() * 30, 0, 7); x.fill(); } }
    x.strokeStyle = '#1a1410'; x.lineWidth = 4; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(r() * W, 0); x.lineTo(r() * W, H); x.stroke(); }
  }
  strokes(140, [p[0], p[1], p[2], '#ffffff', '#000000']);
  const vg = x.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(30,20,10,.35)'); x.fillStyle = vg; x.fillRect(0, 0, W, H);
}
const KINDS = ['land', 'portrait', 'sea', 'still', 'abstract', 'city', 'mount', 'flowers', 'portrait', 'land', 'sea', 'still', 'flowers', 'abstract', 'portrait', 'mount'];
let ATLAS = null;
export function artAtlas() {
  if (ATLAS) return ATLAS; const CW = 256, CH = 200;
  const tex = canvasTex(CW * 4, CH * 4, (x) => { for (let i = 0; i < 16; i++) { x.save(); x.translate((i % 4) * CW, Math.floor(i / 4) * CH); x.beginPath(); x.rect(0, 0, CW, CH); x.clip(); paint(x, CW, CH, KINDS[i], rng32(1000 + i * 77)); x.restore(); } });
  ATLAS = { tex, mat: new THREE.MeshLambertMaterial({ map: tex }), kinds: KINDS }; return ATLAS;
}
export function pictureMesh(i, w, h) { const A = artAtlas(), g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, cx = i % 4, cy = 3 - Math.floor(i / 4);
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + .02 + uv.getX(k) * .96) / 4, (cy + .02 + uv.getY(k) * .96) / 4); const m = new THREE.Mesh(g, A.mat); m.receiveShadow = true; return m; }
// salon hang: frames packed in rows over a wall rectangle. plane 'z' (wall at z = at, facing +dir z) or 'x'. avoid = [[u0,v0,u1,v1]].
export function artWall(parent, o) {
  const r = rng32(o.seed ?? 11), G = group({ parent }), frames = [toon('#c8a050'), toon('#d9a93a'), toon('#2a1c14'), toon('#6a4028'), toon('#e8dcc0')];
  const [u0, v0, u1, v1] = o.rect, avoid = o.avoid || [], dir = o.dir ?? 1, gap = o.gap ?? .16, placed = [];
  const free = (a, b, c, d) => !avoid.some(q => a < q[2] && c > q[0] && b < q[3] && d > q[1]);
  let v = v1, idx = Math.floor(r() * 16);
  while (v - .5 > v0) {
    const rh = Math.min(v - v0 - gap, .55 + r() * (o.maxH ?? .75)); if (rh < .35) break; let u = u0 + gap * (.5 + r());
    while (u < u1 - .4) {
      const fh = rh * (.7 + r() * .3), fw = Math.min(u1 - u - gap, fh * (.65 + r() * .8)); if (fw < .3) break;
      const cu = u + fw / 2, cv = v - rh / 2 - (rh - fh) * (r() - .5);
      if (free(u, cv - fh / 2, u + fw, cv + fh / 2)) {
        const b = .05 + r() * .05, F = group({ parent: G }), fm = frames[Math.floor(r() * frames.length)];
        mesh(rbox(fw + b * 2, fh + b * 2, .05), fm, { p: [0, 0, 0], parent: F }); const pic = pictureMesh(idx++ % 16, fw, fh); pic.position.z = .03; F.add(pic);
        if (o.plane === 'x') { F.position.set(o.at + dir * .045, cv, cu); F.rotation.y = dir * Math.PI / 2; } else { F.position.set(cu, cv, o.at + dir * .045); if (dir < 0) F.rotation.y = Math.PI; }
        placed.push([u, cv - fh / 2, u + fw, cv + fh / 2]);
      }
      u += fw + gap * (.6 + r() * .8);
    }
    v -= rh + gap;
  }
  G.userData.placed = placed; return G;
}

// ---------------------------------------------------------------------------------------------------------------- skylines + window views
export function skylineTex(o = {}) { const r = rng32(o.seed ?? 5); return canvasTex(2048, 512, (x, W, H) => {
  x.clearRect(0, 0, W, H);
  for (let layer = 0; layer < 3; layer++) { const col = (o.cols || ['#2a3460', '#1d2448', '#121733'])[layer], base = H * (.98 - layer * .0);
    let px = -20; while (px < W) { const bw = 40 + r() * 110, bh = H * (.25 + r() * .5) * (1 - layer * .18), top = base - bh; x.fillStyle = col; x.fillRect(px, top, bw, bh + 4);
      const roof = r(); if (roof < .18) { x.beginPath(); x.arc(px + bw / 2, top, bw * .32, Math.PI, 0); x.fill(); x.fillRect(px + bw / 2 - 2, top - bw * .32 - 18, 4, 18); }
      else if (roof < .34) { x.beginPath(); x.moveTo(px + bw * .3, top); x.lineTo(px + bw / 2, top - bh * .35); x.lineTo(px + bw * .7, top); x.fill(); }
      else if (roof < .5) { x.fillRect(px + bw * .2, top - 16, 10, 16); x.fillRect(px + bw * .7, top - 22, 8, 22); }
      else if (roof < .58) { x.fillRect(px + bw * .3, top - 30, bw * .4, 30); x.beginPath(); x.arc(px + bw / 2, top - 30, bw * .2, Math.PI, 0); x.fill(); }
      const lit = layer === 2 ? .45 : layer === 1 ? .3 : .16; for (let wy = top + 10; wy < base - 8; wy += 14) for (let wx = px + 6; wx < px + bw - 8; wx += 12) if (r() < lit) { x.fillStyle = r() < .8 ? '#ffd27a' : '#9fd0ff'; x.globalAlpha = .55 + r() * .45; x.fillRect(wx, wy, 5, 7); x.globalAlpha = 1; x.fillStyle = col; }
      px += bw + (r() < .2 ? r() * 30 : -2); } }
}); }
export function skyline(parent, o = {}) {
  const t = skylineTex(o), m = mesh(new THREE.PlaneGeometry(o.w ?? 60, o.h ?? 15), basic('#ffffff', { map: t, transparent: true, noInk: true, fog: false }), { p: o.p || [0, 7.5, -30], parent, cast: false });
  m.receiveShadow = false; m.renderOrder = -1; return m;
}
export function nightViewTex(o = {}) { const r = rng32(o.seed ?? 3); return canvasTex(512, 768, (x, W, H) => {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1030'); g.addColorStop(.7, '#24346a'); g.addColorStop(1, '#3a3a6a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,240,${.3 + r() * .7})`; x.fillRect(r() * W, r() * H * .6, 1.5 + r() * 1.5, 1.5 + r() * 1.5); }
  if (o.moon !== false) { x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(W * (.25 + r() * .5), H * .2, 26, 0, 7); x.fill(); x.fillStyle = 'rgba(255,246,216,.15)'; x.beginPath(); x.arc(W * .5, H * .2, 70, 0, 7); }
  for (let layer = 0; layer < 2; layer++) { let px = -10; while (px < W) { const bw = 30 + r() * 70, bh = H * (.15 + r() * .3) * (layer ? 1.25 : 1), top = H - bh; x.fillStyle = layer ? '#141a36' : '#222a52'; x.fillRect(px, top, bw, bh);
    for (let wy = top + 8; wy < H - 6; wy += 13) for (let wx = px + 5; wx < px + bw - 6; wx += 11) if (r() < (layer ? .4 : .25)) { x.fillStyle = '#ffd27a'; x.fillRect(wx, wy, 5, 7); } px += bw - 1; } }
}); }

// ---------------------------------------------------------------------------------------------------------------- things that move
// waving flag / banner hung from a pole on its left edge; update(t)
export function flag(parent, o = {}) {
  const w = o.w ?? 1.2, h = o.h ?? .8, geo = new THREE.PlaneGeometry(w, h, 16, 6); geo.translate(w / 2, 0, 0); const base = geo.attributes.position.array.slice();
  const tex = o.tex || canvasTex(256, 170, (x, W, H) => { x.fillStyle = o.color || '#8a1e2a'; x.fillRect(0, 0, W, H); x.fillStyle = o.ink || '#ffe08a'; x.font = 'bold 54px Tahoma'; x.textAlign = 'center'; x.fillText(o.text || '', W / 2, H * .62); });
  const m = mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), { p: o.p || [0, 0, 0], r: [0, o.ry || 0, 0], parent });
  if (o.pole !== false) mesh(new THREE.CylinderGeometry(.03, .03, (o.poleH ?? h + .6), 8), toon('#c8a050'), { p: [0, -(o.poleH ?? h + .6) / 2 + h / 2 + .05, 0], parent: m });
  const ph = o.phase ?? 0;
  m.userData.update = (t) => { const a = geo.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const x0 = base[i], u = x0 / w; a[i + 2] = Math.sin(x0 * 4.2 - t * 5.2 + ph) * .09 * u + Math.sin(x0 * 9 - t * 8.3 + ph) * .025 * u; a[i + 1] = base[i + 1] - .05 * u * u; }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  return m;
}
// a sagging string of bulbs between two points (set-local), twinkling; update(t)
export function stringLights(parent, a, b, o = {}) {
  const n = o.n ?? 14, sag = o.sag ?? .6, G = group({ parent }), bulbs = [], wire = [], cols = o.cols || ['#ffd27a', '#ffb860', '#fff0c8', '#ff8a5a'];
  const P = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)];
  for (let i = 0; i <= 24; i++) wire.push(new THREE.Vector3(...P(i / 24)));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: '#1a1410' })); line.userData.noInk = true; G.add(line);
  for (let i = 1; i < n; i++) { const m = mesh(new THREE.SphereGeometry(o.r ?? .06, 8, 6), basic(cols[i % cols.length], { noInk: true }), { p: P(i / n), parent: G, cast: false }); m.position.y -= .06; bulbs.push(m); }
  G.userData.update = (t) => bulbs.forEach((m, i) => { const k = .75 + .25 * Math.sin(t * (1.3 + (i % 5) * .37) + i * 2.1); m.material.color.set(cols[i % cols.length]).multiplyScalar(k * 1.6); });
  return G;
}
// candle flames on given points (set-local): small additive cones that flicker; update(t)
export function flames(parent, pts, o = {}) {
  const G = group({ parent }), F = pts.map((p, i) => { const m = mesh(new THREE.ConeGeometry(.018, .07, 8), basic(o.color || '#ffcf6a', { noInk: true, add: true, transparent: true, opacity: .95 }), { p, parent: G, cast: false }); m.userData.ph = i * 1.7; return m; });
  G.userData.update = (t) => F.forEach(m => { const f = .8 + .2 * Math.sin(t * 17 + m.userData.ph) + .1 * Math.sin(t * 31 + m.userData.ph * 2); m.scale.set(1, f, 1); m.rotation.z = .08 * Math.sin(t * 7 + m.userData.ph); });
  return G;
}

// ---------------------------------------------------------------------------------------------------------------- Blender vertex caches
// Blender bakes a simulation (cloth, soft body, any deforming mesh) to a vertex cache: blender/vcache_export.py writes
// { verts, frames, fps, index[], uv[], pos: base64 Float32 [frames][verts][3] } in engine coordinates. vcache(url) -> mesh + set(frame).
export async function vcache(parent, url, mat) {
  const J = await (await fetch(url)).json(); const bin = Uint8Array.from(atob(J.pos), c => c.charCodeAt(0)); const P = new Float32Array(bin.buffer);
  const g = new THREE.BufferGeometry(), V = J.verts, pos = new Float32Array(V * 3); pos.set(P.subarray(0, V * 3)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (J.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(J.uv, 2)); g.setIndex(J.index); g.computeVertexNormals();
  const m = mesh(g, mat || toon(J.color || '#d8d2c4', { side: THREE.DoubleSide, unique: true }), { parent }); m.frustumCulled = false;
  m.userData.frames = J.frames; m.userData.fps = J.fps || 30; let last = -1;
  m.userData.set = (f) => { f = clamp(f, 0, J.frames - 1); if (Math.abs(f - last) < 1e-4) return; last = f; const i = Math.floor(f), k = f - i, j = Math.min(J.frames - 1, i + 1), A = i * V * 3, B = j * V * 3;
    for (let q = 0; q < V * 3; q++) pos[q] = P[A + q] + (P[B + q] - P[A + q]) * k; g.attributes.position.needsUpdate = true; g.computeVertexNormals(); };
  return m;
}

// ---------------------------------------------------------------------------------------------------------------- coverage (faster cutting)
// Camera variants around the same subject for the stations inside one narration line (refs: ~6 camera moves per 10 s, glides of
// 18-40 frames, every hold pushes in, 3-5 deg rolls inside travels; motion.md of animated-shorts-skill, MIT).
// j = 1..3, s = +-1 (alternates per line). Returns [startKey, travelKey] keys for camPlan (at offsets added by the caller). roll in degrees (look()).
export function variantKeys(pos, look, fov, j, s) {
  const rel = [pos[0] - look[0], pos[1] - look[1], pos[2] - look[2]], r = Math.hypot(rel[0], rel[2]) || 1, a0 = Math.atan2(rel[0], rel[2]);
  const V = [null, { da: .55, dr: 1.0, dy: .5, df: 2, da2: .66, dr2: .92, roll: 3.5 }, { da: -.42, dr: 1.12, dy: -.45, df: 0, da2: -.32, dr2: 1.04, roll: -3 }, { da: .2, dr: .84, dy: .12, df: -4, da2: .24, dr2: .76, roll: 0 }][((j - 1) % 3) + 1];
  const at = (da, dr, dy) => [look[0] + Math.sin(a0 + s * da) * r * dr, Math.max(.55, pos[1] + dy), look[2] + Math.cos(a0 + s * da) * r * dr];
  return [{ pos: at(V.da, V.dr, V.dy), look: [...look], fov: fov + V.df, roll: 0 }, { pos: at(V.da2, V.dr2, V.dy * .8), look: [...look], fov: fov + V.df - 2, roll: s * V.roll }];
}

// ---------------------------------------------------------------------------------------------------------------- city canyons (refs 2026-11-25:
// long streets of tall terraced buildings packed with lit windows running into the distance, bunting across the street, a door that
// opens onto the city). terraceRow builds facades with painted brick + window canvases (lit windows glow through an emissive map).
const FAC = [];
function facadeMats(i) {
  if (FAC[i]) return FAC[i]; const r = rng32(500 + i * 31), bricks = ['#8a4a3a', '#7a5a48', '#9a6a4a', '#6a4a5a', '#8a7a5a', '#5a5a6a'][i % 6];
  const draw = (emit) => canvasTex(256, 512, (x, W, H) => {
    x.fillStyle = emit ? '#000' : bricks; x.fillRect(0, 0, W, H);
    if (!emit) { x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 1; for (let y = 0; y < H; y += 8) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
      x.fillStyle = 'rgba(255,240,210,.25)'; for (let y = 60; y < H; y += 96) x.fillRect(0, y, W, 6); x.fillStyle = 'rgba(30,20,20,.5)'; x.fillRect(0, 0, W, 14); }
    const cols = 3, rows = 5;
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
      const wx = 22 + cx * 78, wy = 28 + ry * 96, lit = r() < .62;
      if (!emit) { x.fillStyle = '#e8dcc0'; x.fillRect(wx - 4, wy - 4, 52, 72); }
      x.fillStyle = lit ? (emit ? '#ffb347' : '#ffcf7a') : (emit ? '#000' : '#1c2238'); x.fillRect(wx, wy, 44, 64);
      if (!emit && lit) { x.fillStyle = 'rgba(120,60,20,.35)'; x.fillRect(wx, wy, 44, 10); }
      if (!emit) { x.fillStyle = '#e8dcc0'; x.fillRect(wx + 20, wy, 4, 64); x.fillRect(wx, wy + 30, 44, 4); }
    }
    if (!emit) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, H - 40, W, 40); }
  });
  const map = draw(false), em = draw(true);
  FAC[i] = { face: new THREE.MeshLambertMaterial({ map, emissive: new THREE.Color('#ffffff'), emissiveMap: em, emissiveIntensity: .9 }), plain: new THREE.MeshLambertMaterial({ color: bricks }), roof: new THREE.MeshLambertMaterial({ color: '#2a2a34' }) };
  return FAC[i];
}
// side: +1 = buildings on the left (x = at, facing +x), -1 = on the right (facing -x). z0..z1 along the street.
export function terraceRow(parent, o) {
  const r = rng32(o.seed ?? 3), G = group({ parent }); let z = o.z0;
  while (z < o.z1) { const w = 3.2 + r() * 2.4, h = (o.hMin ?? 9) + r() * ((o.hMax ?? 15) - (o.hMin ?? 9)), d = 6, M = facadeMats(Math.floor(r() * 6));
    const mats = o.side > 0 ? [M.face, M.plain, M.roof, M.roof, M.plain, M.plain] : [M.plain, M.face, M.roof, M.roof, M.plain, M.plain];
    const b = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), mats); b.position.set(o.at - o.side * d / 2, h / 2, z + w / 2); b.receiveShadow = true; G.add(b);
    mesh(rbox(d + .3, .35, w + .05), toon('#e8dcc0'), { p: [o.at - o.side * d / 2 + o.side * .15, h + .1, z + w / 2], parent: G });
    if (r() < .7) mesh(rbox(.5, 1.2, .5), toon('#5a3a2a'), { p: [o.at - o.side * (1 + r() * 3), h + .6, z + w * r()], parent: G });
    z += w + .02; }
  return G;
}
export function cobbleTex() { return canvasTex(512, 512, (x, W, H) => { x.fillStyle = '#4a4a52'; x.fillRect(0, 0, W, H); const r = rng32(77);
  for (let y = 0; y < H; y += 20) for (let i = 0; i < W; i += 26) { const s = .75 + r() * .25; x.fillStyle = `rgb(${110 * s | 0},${108 * s | 0},${118 * s | 0})`; x.beginPath(); x.ellipse(i + (y / 20 % 2) * 13 + 12, y + 10, 11, 8, 0, 0, 7); x.fill(); } }); }
// coloured pennants on a sagging line, swaying; update(t)
export function bunting(parent, a, b, o = {}) {
  const n = o.n ?? 22, sag = o.sag ?? .8, G = group({ parent }), cols = o.cols || ['#c0283a', '#f2c94c', '#2a6ab0', '#2a9d6a', '#f2ead8'], F = [];
  const P = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)];
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 25 }, (_, i) => new THREE.Vector3(...P(i / 24)))), new THREE.LineBasicMaterial({ color: '#2a2018' })); line.userData.noInk = true; G.add(line);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-.18, 0, 0, .18, 0, 0, 0, -.42, 0], 3)); tri.computeVertexNormals();
  const dir = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize(), yaw = Math.atan2(dir.x, dir.z) - Math.PI / 2;
  for (let i = 1; i < n; i++) { const m = new THREE.Mesh(tri, new THREE.MeshLambertMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide })); m.position.set(...P(i / n)); m.rotation.y = yaw; m.userData.ph = i * .9; G.add(m); F.push(m); }
  G.userData.update = (t) => F.forEach(m => { m.rotation.x = .25 * Math.sin(t * 2.2 + m.userData.ph); });
  return G;
}
// what you see through an open front door: a lit night street with buildings, lamps and cobbles
export function streetViewTex(o = {}) { const r = rng32(o.seed ?? 4); return canvasTex(256, 512, (x, W, H) => {
  const g = x.createLinearGradient(0, 0, 0, H * .5); g.addColorStop(0, '#0b1030'); g.addColorStop(1, '#3a3a6a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(255,255,240,.8)'; x.fillRect(r() * W, r() * H * .25, 1.5, 1.5); }
  const vx = W * .5, vy = H * .5;
  for (const s of [-1, 1]) { x.fillStyle = s < 0 ? '#5a3a3a' : '#4a3a4a'; x.beginPath(); x.moveTo(vx + s * W * .5, 0); x.lineTo(vx + s * 12, vy - 40); x.lineTo(vx + s * 12, vy + 6); x.lineTo(vx + s * W * .5, H * .86); x.fill();
    for (let k = 0; k < 14; k++) { const u = k / 14, xx = vx + s * (W * .5 - u * (W * .5 - 14)) * .92, top = lerp(10, vy - 36, u), bot = lerp(H * .7, vy, u);
      for (let j = 0; j < 4; j++) { if (r() < .55) { x.fillStyle = '#ffcf7a'; const yy = lerp(top, bot, (j + .3) / 4.5); x.fillRect(xx - s * 3, yy, Math.max(2, 9 * (1 - u)), Math.max(2, 13 * (1 - u))); } } } }
  x.fillStyle = '#5a5a64'; x.beginPath(); x.moveTo(0, H * .86); x.lineTo(vx - 12, vy + 6); x.lineTo(vx + 12, vy + 6); x.lineTo(W, H * .86); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.strokeStyle = 'rgba(30,30,40,.35)'; for (let k = 0; k < 18; k++) { const y = lerp(vy + 8, H, Math.pow(k / 18, 1.6)); x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
  for (const [lx, ly, s] of [[W * .2, H * .55, 1], [W * .8, H * .55, 1], [W * .38, H * .5, .5], [W * .62, H * .5, .5]]) { x.fillStyle = '#1a1410'; x.fillRect(lx - 2 * s, ly, 4 * s, 120 * s); const rg = x.createRadialGradient(lx, ly, 2, lx, ly, 26 * s); rg.addColorStop(0, '#fff0c0'); rg.addColorStop(1, 'rgba(255,200,100,0)'); x.fillStyle = rg; x.fillRect(lx - 30, ly - 30, 60, 60); }
}); }
