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
