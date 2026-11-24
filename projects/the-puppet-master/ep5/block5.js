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
