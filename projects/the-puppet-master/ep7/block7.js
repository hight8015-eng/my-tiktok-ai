// ===================================================================== EP7 "เมืองที่ถูกสร้างขึ้น": the archive under ZERO CITY, SUBJECT 047, the Director watching
// L7S[i] = start of script line i (written by build7.py from timing.json); every shot is placed on the line it illustrates.
const mv = (name, lt, t0, o) => { const m = moveAt(name, lt, t0, o); delete m.phase; delete m.still; return m; };
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = keys.map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const kk = (o.kick || []).map(k => typeof k[0] === 'number' ? [k[0] + b0, k[1]] : k);
  const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: kk, mode: o.mode }, lt, t, { caps: TM.caps });
  look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll); return c; };
const say = (t, a, b) => t >= a && t < b ? talkAt(t) : 0;
const DR = () => CHARS.director;
await loadMocap('mocap/ual1.json');
const MO = (C, clip, lt, o = {}) => { const P = mocapPose(C, clip, lt, o); delete P.root; delete P.yaw; return P; };
const UPPER = (C, clip, lt, o = {}) => { const P = MO(C, clip, lt, o); delete P.fR; delete P.fL; delete P.hipY; return P; };   // upper body only (legs from the rig: sitting / standing)

// ---- sets (Blender-baked): the archive (spec ep7/specs/underground.json), the CCTV control room (pilot B), the city skyline (EP6)
const SETS = {}; for (const [k, u, p] of [['under', 'sets/ep7_underground.glb', [2000, 0, 0]], ['cctv', 'sets/ep7_cctv.glb', [2000, 0, 500]], ['sky', 'sets/ep6_skyline.glb', [2000, 0, 1000]]]) SETS[k] = await loadSet(scene, u, { pos: p, ink: true });
const UND = SETS.under.root, CTV = SETS.cctv.root, SKY = SETS.sky.root;
const RIGP = {
  under: { dir: [-.2, .8, .5], cel: .58, base: 1.0, key: ['#ffcf90', .42], keySide: -1, fill: ['#3a4a7a', .22], top: ['#ffe0b0', .14], rim: ['#7fd8ff', .45], rimDir: [1, .3], rim2: ['#ffb35c', .3], shadow: .18, rimW: .007 },
  cctv: { dir: [-.3, .6, .7], cel: .58, base: 1.0, key: ['#bfe0ff', .4], keySide: -1, fill: ['#2a4a7a', .25], top: ['#e8f6ff', .14], rim: ['#38ffb0', .5], rimDir: [1, .3], rim2: ['#ffa03a', .3], shadow: .16, rimW: .007 },
  sky: { dir: [-.5, .6, .5], cel: .55, base: 1.02, key: ['#9fc0ff', .34], keySide: -1, fill: ['#ff9a4a', .22], top: ['#d8e8ff', .14], rim: ['#5fe8ff', .6], rimDir: [1, .3], rim2: ['#ff9a4a', .35], shadow: .15, rimW: .007 } };
let SCREEN_ON = 0;                                                    // the terminal's glow (0..1), drives a cool light on Aren's face
function setLight(key) {
  const R = SETS[key].root, W = (x, y, z) => R.localToWorld(V(x, y, z)); setRig(RIGP[key]);
  if (key === 'under') { nightCity({ hemiI: 1.4, sunI: .1, fog: '#0c0f16', fogN: 14, fogF: 60, stars: 0, moon: 0, glowAmt: .25 }); neonPt(0, W(0, 3, -2), '#ffcf90', 5, 8); neonPt(1, W(0, 3, 3), '#ffcf90', 4, 8); neonPt(2, W(-.4, 1.3, -6.9), '#7fd8ff', 1 + 4 * SCREEN_ON, 5); }
  else if (key === 'cctv') { nightCity({ hemiI: 1.6, sunI: .15, fog: '#090d16', fogN: 25, fogF: 120, stars: 0, moon: 0, glowAmt: .2 }); neonPt(0, W(0, 2.4, -5.0), '#7fd8ff', 7, 12); neonPt(1, W(-4.5, 3.9, -2.2), '#d8e8ff', 4, 9); neonPt(2, W(4.5, 3.9, -2.2), '#d8e8ff', 4, 9); }
  else nightCity({ hemiI: 1.8, sunI: .9, fog: '#0d1230', fogN: 30, fogF: 150, stars: .5, moon: .9, glowAmt: .25 });
  Wd.setShadowFocus(R.position.x, 1, R.position.z, 12); }

// ---- the old terminal on the archive desk (left of the CRT) + its screen text (typed in: SUBJECT 047 ...)
const TERM = group({ parent: UND }); TERM.position.set(-.45, .79, -7.55);
mesh(rbox(.46, .38, .36), toon('#c9c2ae'), { p: [0, .19, 0], parent: TERM }); mesh(rbox(.4, .04, .24), toon('#b8b19c'), { p: [0, .02, .26], parent: TERM });
const TXT = []; const termCanvas = document.createElement('canvas'); termCanvas.width = 512; termCanvas.height = 384; const tctx = termCanvas.getContext('2d');
const TERMTEX = new THREE.CanvasTexture(termCanvas); TERMTEX.colorSpace = THREE.SRGBColorSpace;
const TSCR = mesh(new THREE.PlaneGeometry(.36, .27), new THREE.MeshBasicMaterial({ map: TERMTEX, toneMapped: false }), { p: [0, .21, .181], parent: TERM, cast: false }); TSCR.userData.noInk = true;
const TERM_LINES = [['SUBJECT 047', '#ffd36a'], ['สถานะ: ผู้เข้าทดลองพิเศษ', '#bff3ff'], ['ความสามารถ: PUPPET MASTER', '#bff3ff'], ['ผลการประเมิน: รอการปลดล็อก', '#ff6a6a']];
let TERM_KEY = '';
function termAt(n, k, on = 1, glitch = 0) {      // n full lines + k (0..1) of the next one, typed; on = power (0 = dark glass)
  const key = [n, Math.round(k * 40), Math.round(on * 20), Math.round(glitch * 10)].join(); if (key === TERM_KEY) return; TERM_KEY = key;
  const x = tctx, W = 512, H = 384; x.fillStyle = on > .05 ? `rgba(6,22,26,${on})` : '#0a0c0e'; x.fillRect(0, 0, W, H);
  if (on > .05) { x.globalAlpha = on; x.fillStyle = 'rgba(120,255,230,.06)'; for (let y = 0; y < H; y += 6) x.fillRect(0, y, W, 2);
    x.font = 'bold 40px Tahoma, sans-serif'; x.textBaseline = 'top';
    for (let i = 0; i <= Math.min(n, TERM_LINES.length - 1); i++) { const [s, c] = TERM_LINES[i]; const m = i < n ? s.length : Math.floor(s.length * k); if (m <= 0) continue;
      x.fillStyle = c; x.font = (i === 0 ? 'bold 58px' : 'bold 30px') + ' Tahoma, sans-serif'; x.fillText(s.slice(0, m), 26 + (glitch ? (Math.random() - .5) * 14 * glitch : 0), i === 0 ? 40 : 100 + i * 62); }
    if (n < TERM_LINES.length) { x.fillStyle = '#bff3ff'; x.fillRect(30, 330, 18, 30); } x.globalAlpha = 1; }
  TERMTEX.needsUpdate = true; }
termAt(0, 0, 0);
// ---- the hero screen of the CCTV wall: the live feed of Aren (his own head sprite, green-tinted, REC dot, 047)
const feed = document.createElement('canvas'); feed.width = 512; feed.height = 296; const fx = feed.getContext('2d'); const FEEDTEX = new THREE.CanvasTexture(feed); FEEDTEX.colorSpace = THREE.SRGBColorSpace;
const arenImg = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = 'sprites/C01-F-head.png'; });
function feedAt(t, stare = 0) { fx.fillStyle = '#0e1a16'; fx.fillRect(0, 0, 512, 296);
  if (arenImg) { const s = 1.0 + .25 * stare; const w = 300 * s, h = w * arenImg.height / arenImg.width; fx.globalAlpha = .9; fx.drawImage(arenImg, 256 - w / 2, 150 - h * .55, w, h); fx.globalAlpha = 1; }
  fx.fillStyle = 'rgba(80,255,170,.18)'; fx.fillRect(0, 0, 512, 296); fx.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < 296; y += 5) fx.fillRect(0, y, 512, 2);
  fx.font = 'bold 30px Tahoma, sans-serif'; fx.fillStyle = '#eaffef'; fx.fillText('CAM 12 · SUBJECT 047', 16, 36); if (Math.floor(t * 2) % 2 === 0) { fx.fillStyle = '#ff3344'; fx.beginPath(); fx.arc(480, 26, 10, 0, 7); fx.fill(); }
  FEEDTEX.needsUpdate = true; }
const FEED = mesh(new THREE.PlaneGeometry(.9, .52), new THREE.MeshBasicMaterial({ map: FEEDTEX, toneMapped: false }), { p: [.49, 2.74, -6.95], parent: CTV, cast: false }); FEED.userData.noInk = true; feedAt(0);
// ---- a sealed file (red seal) and a ceiling security camera in the archive (procedural props)
const FILE = group({ parent: UND }); mesh(rbox(.32, .025, .42), toon('#c8a96a'), { parent: FILE }); const SEAL = mesh(rbox(.1, .028, .1), toon('#b3262e'), { p: [0, .002, 0], parent: FILE }); FILE.visible = false;
const SCAM = group({ parent: UND }); SCAM.position.set(2.0, 3.35, 4.8); mesh(rbox(.12, .1, .3), toon('#d6d8de'), { p: [0, 0, -.1], parent: SCAM }); mesh(new THREE.CylinderGeometry(.04, .05, .08, 12), toon('#15171c'), { p: [0, 0, .07], r: [90, 0, 0], parent: SCAM });
const LED = Wd.glowSprite('#ff3344', .12, { opacity: .9 }); LED.position.set(.04, .05, .06); SCAM.add(LED); SCAM.rotation.set(-.45, -2.6, 0);
const STATIC = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthTest: false, toneMapped: false }), { parent: camera, p: [0, 0, -.3], cast: false }); STATIC.userData.noInk = true; STATIC.renderOrder = 9;
// ---- the Director's chair: high-backed, in the aisle facing the screen wall (the baked operator chairs face the other way)
const XCH = group({ parent: CTV }); XCH.position.set(0, 0, -3.0);
mesh(rbox(.6, .1, .58), toon('#17181d'), { p: [0, .44, 0], parent: XCH }); mesh(rbox(.62, .95, .1), toon('#17181d'), { p: [0, .95, .3], parent: XCH }); mesh(rbox(.08, .08, .5), toon('#2a2c33'), { p: [-.33, .66, 0], parent: XCH }); mesh(rbox(.08, .08, .5), toon('#2a2c33'), { p: [.33, .66, 0], parent: XCH });
mesh(new THREE.CylinderGeometry(.04, .04, .36, 10), toon('#2a2c33'), { p: [0, .22, 0], parent: XCH }); mesh(new THREE.CylinderGeometry(.3, .3, .05, 5), toon('#2a2c33'), { p: [0, .03, 0], parent: XCH });
function p7resetAll() { p4reset(); Object.values(SETS).forEach(s => { s.root.visible = false; }); FILE.visible = false; STATIC.material.opacity = 0; SCREEN_ON = 0; termAt(0, 0, 0); }
const PS = (id, t0, tr, key, fn, o = {}) => S(id, t0, tr, SETS[key].root, (lt, t) => { p7resetAll(); SETS[key].root.visible = true; fn(lt, t); setLight(key); }, { push: 0, rain: key === 'sky' ? .35 : 0, ...o });
const AWALK = (t, t0, z0, z1, dur) => walkAlong(t, (u) => [0, lerp(z0, z1, clamp((u - t0) / dur))], { stride: .21, LK, s: AR().spec.s, t0, id: 'aren' });
const ARU = (lt, extra = {}) => live(lt, 1, { p: [0, 0, -6.7], ry: 180, ex: 'stoic', ...extra }, .8);         // Aren at the archive desk, facing the terminal
const DIRP = (lt, extra = {}) => ({ p: [0, 0, -3.45], ry: 180, sitK: 1, seat: .5,   // chair sit: hips on the seat (rig pushes them .47 m back from p, onto the cushion)
  ex: 'sinister', ...UPPER(DR(), 'Sitting_Talking_Loop', lt, { loop: true }), ...extra });   // the Director in the centre chair

// ======================================================================== shots
// 0-1 the city: not a prison, a laboratory
PS('E00', L7S[0], 'cut', 'sky', (lt, t) => { MIND = 0; camK(SKY, [{ at: 0, pos: [0, 34, 60], look: [0, 6, -40], fov: 50 }, { at: .1, glide: 80, pos: [0, 30, 46], look: [0, 4, -40], fov: 48 }], lt, t); });
PS('E01', L7S[1], 'cut', 'sky', (lt, t) => { MIND = 0; camK(SKY, [{ at: 0, pos: [-18, 14, 20], look: [0, 2, -10], fov: 44 }, { at: .1, glide: 60, pos: [-12, 9, 12], look: [0, 1, -12], fov: 40 }], lt, t, { kick: [[.6, .3]] }); });
// 2-4 down into the old room under the city
PS('E02', L7S[2], 'cut', 'under', (lt, t) => { MIND = 1.6; put(AR(), UND, { p: [0, 0, lerp(8.2, 4.6, clamp(lt / 3))], ry: 180, ex: 'stoic', ...AWALK(t, L7S[2], 8.2, 4.6, 3) });
  camK(UND, [{ at: 0, pos: [.5, 1.4, 1.2], look: [0, 1.3, 8], fov: 44 }, { at: .1, glide: 50, pos: [.4, 1.4, 1.8], look: [0, 1.3, 8], fov: 42 }], lt, t); });
PS('E03', L7S[3], 'cut', 'under', (lt, t) => { MIND = 0; put(AR(), UND, { p: [0, 0, lerp(4.6, 2.2, clamp(lt / 3))], ry: 180, ex: 'suspicious', ...AWALK(t, L7S[3], 4.6, 2.2, 3) });
  camK(UND, [{ at: 0, pos: [0, 3.0, -7.5], look: [0, 1.0, 4], fov: 52 }, { at: .1, glide: 60, pos: [0, 2.6, -6.2], look: [0, 1.0, 3], fov: 50 }], lt, t); });
PS('E04', L7S[4], 'cut', 'under', (lt, t) => { MIND = 1.7; put(AR(), UND, live(lt, 1, { p: [0, 0, 2.2], ry: 165, ex: lt < .6 ? 'stoic' : 'dread', ...MO(AR(), 'Idle_Loop', lt, { loop: true }) }, .6));
  camK(UND, [{ at: 0, pos: [-.5, 1.5, -.3], look: [0, 1.5, 2.2], fov: 36 }, { at: .1, glide: 40, pos: [-.4, 1.52, .1], look: [0, 1.52, 2.2], fov: 33 }], lt, t, { kick: [[.6, .5]] }); });
// 5 ZERO CITY was built to watch people survive: Aren pulls files along the racks
PS('E05', L7S[5], 'cut', 'under', (lt, t) => { MIND = 1.4; put(AR(), UND, { p: [-1.0, 0, -1.6], ry: -90, ex: 'focused', ...MO(AR(), 'Interact', lt % 1.6) });
  camK(UND, [{ at: 0, pos: [-.9, 1.35, 1.4], look: [-1.3, 1.3, -1.8], fov: 42 }, { at: .1, glide: 90, pos: [-.8, 1.4, .8], look: [-1.4, 1.3, -2.2], fov: 40 }], lt, t); });
// 6-9 every fight / betrayal / decision -> recorded: the wall of screens, then the camera
PS('E06', L7S[6], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t); camK(CTV, [{ at: 0, pos: [-3.5, 1.9, -3.0], look: [-3.5, 2.3, -7], fov: 38 }, { at: .1, glide: 60, pos: [-3.0, 1.9, -3.6], look: [-3.0, 2.3, -7], fov: 34 }], lt, t); });
PS('E07', L7S[7], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t); camK(CTV, [{ at: 0, pos: [3.6, 2.6, -3.2], look: [3.2, 2.0, -7], fov: 38 }, { at: .1, glide: 60, pos: [3.0, 2.6, -3.6], look: [2.8, 2.0, -7], fov: 34 }], lt, t); });
PS('E08', L7S[8], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t); camK(CTV, [{ at: 0, pos: [-6.4, 1.6, -1.6], look: [-7.9, 1.8, -3.6], fov: 40 }, { at: .1, glide: 60, pos: [-6.6, 1.6, -2.2], look: [-7.9, 1.8, -3.8], fov: 36 }], lt, t); });
PS('E09', L7S[9], 'cut', 'under', (lt, t) => { MIND = 0; camK(UND, [{ at: 0, pos: [1.4, 2.9, 3.9], look: [2.0, 3.3, 4.8], fov: 30 }, { at: .1, glide: 40, pos: [1.5, 3.0, 4.2], look: [2.0, 3.35, 4.8], fov: 26 }], lt, t, { kick: [[.5, .4]] }); });
// 10-11 even the powers were not an accident
PS('E10', L7S[10], 'cut', 'under', (lt, t) => { MIND = 1.4; put(AR(), UND, live(lt, 1, { p: [0, 0, -1.0], ry: 180, ex: 'focused', ...MO(AR(), 'Spell_Simple_Idle_Loop', lt, { loop: true }) }, .5));
  camK(UND, [{ at: 0, pos: [.7, 1.5, -2.8], look: [0, 1.3, -1.0], fov: 38 }, { at: .1, glide: 40, pos: [.6, 1.45, -2.4], look: [0, 1.3, -1.0], fov: 34 }], lt, t); });
PS('E11', L7S[11], 'cut', 'under', (lt, t) => { MIND = 1.7; put(AR(), UND, live(lt, 1, { p: [0, 0, -1.0], ry: 180, ex: 'suspicious' }, .7));
  camK(UND, [{ at: 0, pos: [.25, 1.62, -2.7], look: [0, 1.62, -1.0], fov: 32 }, { at: .1, glide: 40, pos: [.2, 1.62, -2.4], look: [0, 1.63, -1.0], fov: 28 }], lt, t); });
// 12-13 he searches for his own file: only a sealed document
PS('E12', L7S[12], 'cut', 'under', (lt, t) => { MIND = 1.4; put(AR(), UND, { p: [1.1, 0, -4.0], ry: 90, ex: 'focused', ...MO(AR(), 'Interact', lt % 1.6) });
  camK(UND, [{ at: 0, pos: [1.0, 1.35, -1.4], look: [1.5, 1.3, -4.3], fov: 40 }, { at: .1, glide: 60, pos: [1.0, 1.38, -1.9], look: [1.5, 1.3, -4.3], fov: 38 }], lt, t); });
PS('E13', L7S[13], 'cut', 'under', (lt, t) => { MIND = 0; put(AR(), UND, ARU(lt, { ex: 'surprised' })); FILE.visible = true; FILE.position.set(.15, .815, -7.3); FILE.rotation.set(0, .2, 0);
  camK(UND, [{ at: 0, pos: [1.25, 1.55, -7.3], look: [.1, .85, -7.35], fov: 40 }, { at: .1, glide: 40, pos: [1.1, 1.45, -7.3], look: [.1, .85, -7.35], fov: 36 }], lt, t); });
// 14 a message comes up on the screen
PS('E14', L7S[14], 'cut', 'under', (lt, t) => { MIND = 1.4; FILE.visible = true; FILE.position.set(.15, .815, -7.3); SCREEN_ON = clamp((lt - .6) / .5); termAt(0, 0, SCREEN_ON); put(AR(), UND, ARU(lt, { ry: lt < .9 ? 160 : 200, ex: lt < .9 ? 'stoic' : 'surprised' }));
  camK(UND, [{ at: 0, pos: [2.1, 1.55, -6.0], look: [-.3, 1.1, -7.3], fov: 44 }, { at: .1, glide: 50, pos: [1.9, 1.5, -6.3], look: [-.3, 1.05, -7.35], fov: 40 }], lt, t); });
// 15-18 SUBJECT 047 / status / ability / evaluation: the terminal types it in
for (const [i, n] of [[15, 0], [16, 1], [17, 2], [18, 3]]) PS('E' + i, L7S[i], 'cut', 'under', (lt, t) => { MIND = 0; SCREEN_ON = 1; termAt(n, clamp(lt / .9), 1, n === 3 && lt > 1.2 ? .4 : 0);
  const cam = [[-.45, 1.0, -6.2], [-.25, 1.06, -6.28], [-.68, .97, -6.26], [-.45, 1.02, -6.32]][n]; camK(UND, [{ at: 0, pos: cam, look: [-.45, 1.0, -7.37], fov: 35 }, { at: .1, glide: 30, pos: [cam[0], cam[1], cam[2] - .05], look: [-.45, 1.0, -7.37], fov: 32 }], lt, t, { kick: n === 0 ? [[.05, .6]] : [] }); });
// 19-21 he stares; "special subject?"; not sent here by chance
PS('E19', L7S[19], 'cut', 'under', (lt, t) => { MIND = 1.7; SCREEN_ON = 1; termAt(4, 1, 1); put(AR(), UND, ARU(lt, { ex: 'focused' }));
  camK(UND, [{ at: 0, pos: [-.5, 1.55, -7.25], look: [0, 1.6, -6.7], fov: 32 }, { at: .1, glide: 40, pos: [-.4, 1.56, -7.15], look: [0, 1.62, -6.7], fov: 27 }], lt, t); });
PS('E20', L7S[20], 'cut', 'under', (lt, t) => { MIND = 1.7; SCREEN_ON = 1; termAt(4, 1, 1); put(AR(), UND, ARU(lt, { ex: 'surprised' }));
  camK(UND, [{ at: 0, pos: [-.25, 1.66, -7.15], look: [0, 1.66, -6.7], fov: 24 }], lt, t, { kick: [[.1, .5]] }); });
PS('E21', L7S[21], 'cut', 'under', (lt, t) => { MIND = 0; SCREEN_ON = 1; termAt(4, 1, 1); put(AR(), UND, ARU(lt, { ex: 'suspicious' }));
  camK(UND, [{ at: 0, pos: [0, 2.2, -.5], look: [0, 1.0, -7], fov: 44 }, { at: .1, glide: 70, pos: [0, 1.9, -2.5], look: [0, 1.1, -7], fov: 42 }], lt, t); });
// 22-24 elsewhere in the city: a man watching hundreds of screens; the centre screen = Aren
PS('E22', L7S[22], 'cut', 'sky', (lt, t) => { MIND = 0; camK(SKY, [{ at: 0, pos: [20, 18, 24], look: [0, 4, -20], fov: 46 }, { at: .1, glide: 60, pos: [14, 15, 18], look: [0, 3, -20], fov: 44 }], lt, t); });
PS('E23', L7S[23], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t); put(DR(), CTV, DIRP(lt));
  camK(CTV, [{ at: 0, pos: [0, 2.2, 3.6], look: [0, 1.9, -7], fov: 48 }, { at: .1, glide: 80, pos: [0, 2.0, 1.6], look: [0, 2.0, -7], fov: 44 }], lt, t); });
PS('E24', L7S[24], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t, clamp(lt / 2)); put(DR(), CTV, DIRP(lt));
  camK(CTV, [{ at: 0, pos: [.3, 2.5, -3.6], look: [.49, 2.74, -7], fov: 40 }, { at: .1, glide: 50, pos: [.45, 2.7, -5.0], look: [.49, 2.74, -7], fov: 34 }], lt, t); });
// 25-30 the Director: "047 is doing better than expected" / radio / he smiles / "let him play" / "...just a puppet"
PS('E25', L7S[25], 'cut', 'cctv', (lt, t) => { MIND = 1.6; feedAt(t); put(DR(), CTV, DIRP(lt, { talk: say(t, L7S[25], L7S[26]) }));
  camK(CTV, [{ at: 0, pos: [-.7, 1.2, -5.7], look: [0, 1.12, -3.0], fov: 36 }, { at: .1, glide: 40, pos: [-.6, 1.2, -5.5], look: [0, 1.14, -3.0], fov: 33 }], lt, t); });
PS('E26', L7S[26], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t); put(DR(), CTV, DIRP(lt));
  camK(CTV, [{ at: 0, pos: [-1.6, 1.25, -4.3], look: [-2.3, .95, -5.4], fov: 34 }, { at: .1, glide: 30, pos: [-1.7, 1.2, -4.5], look: [-2.3, .95, -5.4], fov: 30 }], lt, t); });
PS('E27', L7S[27], 'cut', 'cctv', (lt, t) => { MIND = 1.7; feedAt(t); put(DR(), CTV, DIRP(lt, { ex: lt < .4 ? 'stoic' : 'sinister' }));
  camK(CTV, [{ at: 0, pos: [-.25, 1.2, -5.6], look: [0, 1.15, -3.0], fov: 26 }, { at: .1, glide: 40, pos: [-.2, 1.2, -5.45], look: [0, 1.16, -3.0], fov: 23 }], lt, t); });
PS('E28', L7S[28], 'cut', 'cctv', (lt, t) => { MIND = 1.6; feedAt(t); put(DR(), CTV, DIRP(lt, { talk: say(t, L7S[28], L7S[29]) }));
  camK(CTV, [{ at: 0, pos: [.8, 1.2, -5.6], look: [0, 1.12, -3.0], fov: 34 }, { at: .1, glide: 40, pos: [.7, 1.2, -5.4], look: [0, 1.14, -3.0], fov: 31 }], lt, t); });
PS('E29', L7S[29], 'cut', 'cctv', (lt, t) => { MIND = 1.6; feedAt(t); const st = lt < 1.0; put(DR(), CTV, st ? DIRP(lt, { talk: say(t, L7S[29], L7S[30]) }) : { p: [0, 0, lerp(-3.4, -4.4, clamp((lt - 1) / 2.5))], ry: 180, ex: 'sinister', talk: say(t, L7S[29], L7S[30]), ...MO(DR(), 'Idle_Talking_Loop', lt, { loop: true }) });
  camK(CTV, [{ at: 0, pos: [-1.8, 1.4, .2], look: [0, 1.4, -3.6], fov: 40 }, { at: .1, glide: 60, pos: [-1.5, 1.45, -.4], look: [0, 1.45, -4.0], fov: 37 }], lt, t); });
PS('E30', L7S[30], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t, 1); put(DR(), CTV, { p: [0, 0, -5.9], ry: 180, ex: 'sinister', talk: say(t, L7S[30], L7S[31]), ...MO(DR(), 'Idle_Talking_Loop', lt, { loop: true }) });
  camK(CTV, [{ at: 0, pos: [.3, .5, -1.2], look: [0, 2.0, -7], fov: 50 }, { at: .1, glide: 50, pos: [.3, .55, -1.9], look: [0, 2.1, -7], fov: 46 }], lt, t); });
// 31-34 he switches the screen off; now he understands; someone is watching; they forgot one thing
PS('E31', L7S[31], 'cut', 'under', (lt, t) => { MIND = 1.4; SCREEN_ON = lt < .7 ? 1 : 0; termAt(4, 1, SCREEN_ON); put(AR(), UND, { p: [0, 0, -6.7], ry: 180, ex: 'stoic', ...MO(AR(), 'Interact', clamp(lt, 0, 1.4)) });
  camK(UND, [{ at: 0, pos: [-1.2, 1.3, -5.5], look: [-.3, 1.05, -7.3], fov: 40 }], lt, t, { push: .15 }); });
PS('E32', L7S[32], 'cut', 'under', (lt, t) => { MIND = 1.7; put(AR(), UND, ARU(lt, { ry: 0, ex: 'focused' }));
  camK(UND, [{ at: 0, pos: [.3, 1.62, -5.0], look: [0, 1.62, -6.7], fov: 32 }, { at: .1, glide: 40, pos: [.25, 1.62, -5.3], look: [0, 1.63, -6.7], fov: 28 }], lt, t); });
PS('E33', L7S[33], 'cut', 'under', (lt, t) => { MIND = 0; put(AR(), UND, { p: [0, 0, 1.0], ry: 20, ex: 'suspicious', head: [0, 0, 0], ...MO(AR(), 'Idle_Loop', lt, { loop: true }) });
  camK(UND, [{ at: 0, pos: [1.9, 3.25, 4.6], look: [0, 1.1, 1.0], fov: 46 }, { at: .1, glide: 40, pos: [1.9, 3.2, 4.5], look: [0, 1.2, 1.0], fov: 40 }], lt, t); });
PS('E34', L7S[34], 'cut', 'under', (lt, t) => { MIND = 1.7; put(AR(), UND, live(lt, 1, { p: [0, 0, 1.0], ry: 20, ex: 'focused' }, .6));
  camK(UND, [{ at: 0, pos: [.7, 1.6, 2.7], look: [0, 1.62, 1.0], fov: 32 }, { at: .1, glide: 40, pos: [.6, 1.62, 2.4], look: [0, 1.63, 1.0], fov: 28 }], lt, t); });
// 35-36 the experiment only works while the experimenter is in control: the Director watching / the feed stares back
PS('E35', L7S[35], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t); put(DR(), CTV, DIRP(lt));
  camK(CTV, [{ at: 0, pos: [-.8, 1.6, -.6], look: [0, 1.9, -7], fov: 44 }, { at: .1, glide: 60, pos: [-.6, 1.6, -1.2], look: [0, 2.0, -7], fov: 40 }], lt, t); });
PS('E36', L7S[36], 'cut', 'cctv', (lt, t) => { MIND = 0; feedAt(t, 1); put(DR(), CTV, DIRP(lt));
  camK(CTV, [{ at: 0, pos: [.49, 2.74, -6.0], look: [.49, 2.74, -7], fov: 40 }, { at: .1, glide: 40, pos: [.49, 2.74, -6.4], look: [.49, 2.74, -7], fov: 36 }], lt, t, { kick: [[1.0, .4]] }); });
// 37-39 "then..." he looks into the camera; "I will change the rules of this game" -> he walks at it and strikes; static; title
PS('E37', L7S[37], 'cut', 'under', (lt, t) => { MIND = 0; put(AR(), UND, live(lt, 1, { p: [0, 0, 2.6], ry: 25, ex: 'mocking', head: [-.15, 0, 0] }, .6));
  camK(UND, [{ at: 0, pos: [1.95, 3.2, 4.65], look: [0, 1.5, 2.6], fov: 34 }], lt, t, { push: .2 }); });
PS('E38', L7S[38], 'cut', 'under', (lt, t) => { MIND = 0; const hit = TEND - L7S[38] - .45, k = clamp((lt - hit) / .12);
  put(AR(), UND, lt < hit - .9 ? { p: [lerp(0, 1.1, clamp(lt / (hit - .9))), 0, lerp(2.6, 3.6, clamp(lt / (hit - .9)))], ry: 25, ex: 'angry', ...AWALK(t, L7S[38], 2.6, 3.6, hit - .9) } : { p: [1.1, 0, 3.6], ry: 25, ex: 'angry', ...MO(AR(), 'Punch_Cross', lt - (hit - .9)) });
  STATIC.material.opacity = k; camK(UND, [{ at: 0, pos: [1.95, 3.2, 4.65], look: [.6, 1.5, 3.2], fov: 38 }], lt, t, { push: .5, kick: [[hit, 1.0]] }); });
SHOTS.sort((a, b) => a.t0 - b.t0);
