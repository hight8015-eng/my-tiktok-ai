# block1 v3 (engine v9, user notes 2026-11-25): stations = faster cuts/angles, sight-line culling, doors that open, chairs to sit on and
# swivel, a Blender cloth pull, full set dressing (art walls, night window views, skyline, shop signs, flags, string lights, candles).
p = 'block1.js'; s = open(p, encoding='utf-8').read()
def R(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:90]); s = s.replace(a, b)

# ---- header + v9 camera (stations, capped glides, culling)
R("""const mv = (name, lt, t0, o) =>""", """import * as V9 from './v9.js'; import { sitMove } from './acting.js';
// v3 (engine v9): every line is split into camera STATIONS at its caption chunks (>= 1.2 s each): a hard cut to a new angle around the same
// subject, then a fast glide (18-40 f) and a push-in (refs: ~6 camera moves per 10 s). Props between lens and subject are culled.
let CV = 0, CVS = 1, CVT = 0;
const mv = (name, lt, t0, o) =>""")
R("""const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = keys.map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));""",
"""const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  let ks = keys.map(k => ({ ...k, glide: Math.max(18, Math.min(k.glide ?? 24, 40)) }));
  if (CV > 0 && !o.noVar && !keys.some(k => typeof k.at === 'number' && k.at > .5)) { const lk = ks[ks.length - 1], [k0, k1] = V9.variantKeys(lk.pos, lk.look, lk.fov ?? 44, CV, CVS), a0 = CVT - b0; ks = [{ ...k0, at: a0 }, { ...k1, at: a0 + .04, glide: 26 }]; }
  ks = ks.map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));""")
R("const c = camPlan({ keys: ks, push: o.push ?? .1, punch: o.punch, kick: kk, mode: o.mode }, lt, t, { caps: TM.caps });",
  "const c = camPlan({ keys: ks, push: o.push ?? .22, punch: o.punch, kick: kk, mode: o.mode }, lt, t, { caps: TM.caps });")
R("look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll); return c; };",
  """look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll);
  const cr = CULL[Object.keys(SETS).find(k => SETS[k].root === set)]; if (cr) { const T = [V(...c.look).add(set.position)]; for (const C of Object.values(CHARS)) if (C.g && C.g.parent === set && C.g.visible) T.push(C.g.getWorldPosition(V()).add(V(0, 1.2 * (C.spec.s || .85), 0))); cr.test(camera.position, T); }
  return c; };""")

# ---- hides (baked pieces our engine props replace) + one sight-line culler per set
R("hideNear(HALL, 'fancy_picture_frame_01', 0, -5.4); hideNear(LAB, 'fancy_picture_frame_01', 0, -2.6);   // our own animated paintings take their place",
  """hideNear(HALL, 'fancy_picture_frame_01', 0, -5.4); hideNear(LAB, 'fancy_picture_frame_01', 0, -2.6);   // our own animated paintings take their place
const hideName = (root, re) => root.traverse(o => { if (o.isMesh && re.test(o.name)) o.visible = false; });
hideName(HALL, /^win-?\\d+_emit/); hideName(REC, /^win_emit/);                                              // flat navy windows -> painted night views
hideNear(REC, 'painted_wooden_chair_02', 0, -1.45, .7); hideNear(CCT, 'SchoolChair_01', 0, -1.2, .7);           // static chairs -> chairs that move
const CULL = {}; for (const k of Object.keys(SETS)) CULL[k] = V9.makeCuller(SETS[k].root);""")

# ---- motes -> v9 dust; then the v9 dressing
i0 = s.index("const MOTES = {}; for (const [k, R0, b, col, n] of"); i1 = s.index("const PT = makePainting(HALL);")
s = s[:i0] + """const MOTES = {}; for (const [k, R0, b, col, n] of [['hall', HALL, [-7, .4, -6, 7, 5.5, 6], '#ffe0a0', 360], ['storage', STO, [-4, .3, -4, 4, 3.5, 4], '#ffd9a0', 260], ['lab', LAB, [-3, .4, -3, 3, 3.1, 3], '#c8a8ff', 200], ['records', REC, [-3, .4, -3, 3, 3.1, 3], '#ffe0b0', 160], ['street', STR, [-6, .4, -9, 6, 7, 9], '#fff0c8', 140], ['cctv', CCT, [-3, .4, -2.6, 3, 3, 2.6], '#cfe4ff', 120]]) MOTES[k] = V9.dustMotes(R0, b, { n, color: col, seed: n });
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
const HDOOR = V9.makeDoor(HALL, { p: [0, 0, 7.985], ry: 180, w: 2.0, h: 3.3, leaves: 2, pediment: true, color: '#4a2c1c', panel: '#5a3826', glass: true, wall: '#5a4030' });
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
for (const z of [-6.8, -3.2, .4, 4.0]) TICK.street.push(V9.stringLights(STR, [-8.05, 5.7, z], [8.05, 5.7, z + .9], { n: 18, sag: .9 }).userData.update);
TICK.hall.push(V9.flames(HALL, [[-1.3, 1.68, -5.1], [1.3, 1.68, -5.1]]).userData.update);
const SHEETG = group({ parent: STO, p: [2.2, 0, -4.3], r: [0, -.9 / D2R, 0] }); const SHEET = await V9.vcache(SHEETG, 'sets/sheet_pull.json'); SHEET.visible = false;   // Blender cloth: the dust sheet pulled off the original
""" + s[i1:]
R("const SPO = makePainting(STO, .9, .7); SPO.position.set(2.2, .55, -4.3); SPO.rotation.set(-.12, -.9, 0); SPO.visible = false;",
  "const SPO = makePainting(STO, .9, .7); SPO.position.set(2.2, .55, -4.3); SPO.rotation.order = 'YXZ'; SPO.rotation.set(-.12, -.9, 0); SPO.visible = false;")
R("PT.userData.set('real'); PT.visible = true; PB2.visible = false; SPO.visible = false;",
  "PT.userData.set('real'); PT.visible = true; PB2.visible = false; SPO.visible = false; SHEET.visible = false; HDOOR.userData.set(0); RDOOR.userData.set(0); SDOOR.userData.set(0); CHR.userData.pose({ p: RCH0, ry: 180 }); CHC.userData.pose({ p: GCH, ry: 180 });")

# ---- PS with stations
R("const PS = (id, t0, tr, key, fn, o = {}) => S(id, t0, tr, SETS[key].root, (lt, t) => { efReset(); SETS[key].root.visible = true; fn(lt, t); setLight(key); MOTES[key]?.(t); }, { push: 0, rain: 0, ...o });",
"""const STN = (t0, t1) => { const out = []; let last = t0; for (const c of TM.caps) { const tc = c[0]; if (tc < t0 + 1.2 || tc > t1 - 1.0 || tc - last < 1.2) continue; out.push(tc); last = tc; } return out; };
const PS = (id, t0, tr, key, fn, o = {}) => { const li = L1S.indexOf(t0), t1 = li >= 0 ? LE(li) : t0 + 3, side = li % 2 ? -1 : 1, so = { push: 0, rain: 0, ...o };
  const run = (j, tc) => (lt0, t) => { efReset(); CULL[key].reset(); CV = j; CVS = side; CVT = tc; SETS[key].root.visible = true; fn(t - t0, t); CV = 0; setLight(key); MOTES[key]?.(t); (TICK[key] || []).forEach(u => u(t)); };
  S(id, t0, tr, SETS[key].root, run(0, t0), so);
  if (o.split !== false) STN(t0, t1).forEach((tc, j) => S(`${id}_${j + 1}`, tc, 'cut', SETS[key].root, run(j + 1, tc), so)); };
const seatDet = (lt, ry, ex, extra = {}) => { CHR.userData.pose({ p: RCH1, ry }); put(DET(), REC, live(lt, 1, { ...V9.seatPut(RCH1, ry, DET().spec.s), sitK: 1, seat: CHR.userData.seatH, ex, ...extra }, .5)); };
const guardSeat = (lt, ry, ex = 'calm', extra = {}) => { CHC.userData.pose({ p: GCH, ry }); put(GRD(), CCT, live(lt, 20, { ...V9.seatPut(GCH, ry, GRD().spec.s), sitK: 1, seat: CHC.userData.seatH, ex, ...extra }, .5)); };""")

# ---- the audience: two guests sit in the back row (seat centres of the baked chairs), the rest mingle near the stage
R("function crowd(lt, ex = 'calm', o = {}) { GUESTS.forEach((id, i) => { const [x, y, z, ry] = GP[id]; const C = CHARS[id]; if (!C) return; put(C, HALL, live(lt, 10 + i, { p: [x, y, z], ry: (o.face ?? ry), ex: typeof ex === 'function' ? ex(i) : ex, ...(o.mocap ? MO(C, o.mocap, lt + i * .37, { loop: true }) : {}) }, .7)); }); }",
  "const SEATED = { lady4: [-5.07, 4.3], gent4: [5.07, 4.3] };\nfunction crowd(lt, ex = 'calm', o = {}) { GUESTS.forEach((id, i) => { const [x, y, z, ry] = GP[id]; const C = CHARS[id]; if (!C) return; const E = typeof ex === 'function' ? ex(i) : ex;\n  if (SEATED[id]) { put(C, HALL, live(lt, 10 + i, { ...V9.seatPut(SEATED[id], 180, C.spec.s), sitK: 1, seat: .46, ex: E, head: [0, .12, 0] }, .5)); return; }\n  put(C, HALL, live(lt, 10 + i, { p: [x, y, z], ry: (o.face ?? ry), ex: E, ...(o.mocap ? MO(C, o.mocap, lt + i * .37, { loop: true }) : {}) }, .7)); }); }")

# ---- shots
R("camK(STR, [{ at: 0, pos: [0, 8.8, 13], look: [0, 5.2, -10], fov: 50 }, { at: .05, glide: 90, pos: [1.2, 2.6, 7.2], look: [0, 2.8, -9.5], fov: 48 }], lt, t, { noPunch: true }); });",
  "camK(STR, [{ at: 0, pos: [0, 11.5, 14], look: [0, 9.5, -10], fov: 52 }, { at: .05, glide: 40, pos: [1.2, 2.8, 7.4], look: [0, 4.6, -9.5], fov: 50 }], lt, t, { noPunch: true }); }, { split: false });")
R("camK(HALL, [{ at: 0, pos: [0, 2.6, 4.2], look: [0, 1.6, -5], fov: 50 }, { at: .1, glide: 60, pos: [0, 2.4, 3.2], look: [0, 1.6, -5], fov: 48 }], lt, t, { kick: [[.55, .5]] }); });",
  "camK(HALL, [{ at: 0, pos: [0, 2.6, 4.2], look: [0, 1.6, -5], fov: 50 }, { at: .1, glide: 60, pos: [0, 2.4, 3.2], look: [0, 1.6, -5], fov: 48 }], lt, t, { kick: [[.55, .5]] }); }, { split: false });")
R("camK(HALL, [{ at: 0, pos: [-1.6, 1.4, 1.0], look: [0, 1.4, -3], fov: 46 }, { at: .1, glide: 40, pos: [-1.4, 1.4, .6], look: [0, 1.45, -3.2], fov: 44 }], lt, t, { kick: [[.6, .4]] }); });",
  "camK(HALL, [{ at: 0, pos: [-1.6, 1.4, 1.0], look: [0, 1.4, -3], fov: 46 }, { at: .1, glide: 40, pos: [-1.4, 1.4, .6], look: [0, 1.45, -3.2], fov: 44 }], lt, t, { kick: [[.6, .4]] }); }, { split: false });")
R("camK(HALL, [{ at: 0, pos: [Math.sin(a) * 2.2, 1.85, -5.35 + Math.cos(a) * 2.2], look: [0, 1.86, -5.35], fov: 40 }], lt, t, { push: .05 }); });",
  "camK(HALL, [{ at: 0, pos: [Math.sin(a) * 2.2, 1.85, -5.35 + Math.cos(a) * 2.2], look: [0, 1.86, -5.35], fov: 40 }], lt, t, { push: .05 }); }, { split: false });")
R("camK(HALL, [{ at: 0, pos: [Math.sin(a) * 2.6, 1.9, -5.35 + Math.cos(a) * 2.6], look: [0, 1.86, -5.35], fov: 42 }], lt, t, { push: .04 }); });",
  "camK(HALL, [{ at: 0, pos: [Math.sin(a) * 2.6, 1.9, -5.35 + Math.cos(a) * 2.6], look: [0, 1.86, -5.35], fov: 42 }], lt, t, { push: .04 }); }, { split: false });")
# 13: the detective comes in through the hall's double doors (they swing open), the room turns to look
R("""PS('A13', L(13), 'whip', 'hall', (lt, t) => { PT.userData.set('empty'); crowd(lt, 'surprised', { face: 160 }); put(DET(), HALL, { ry: 180, ex: 'focused', ...detW(t, L(13), [0, 7.2], [0, 2.4], 1.9) }); MIND = 0;
  camK(HALL, [{ at: 0, pos: [.6, 1.2, -1.0], look: [0, 1.6, 7], fov: 46 }, { at: .1, glide: 60, pos: [.5, 1.25, -.4], look: [0, 1.6, 6], fov: 44 }], lt, t); });""",
"""PS('A13', L(13), 'whip', 'hall', (lt, t) => { PT.userData.set('empty'); HDOOR.userData.set(clamp(lt / .7)); crowd(lt, 'surprised', { face: 0 }); put(DET(), HALL, { ry: 180, ex: 'focused', ...detW(t, L(13) + .3, [0, 7.75], [0, 3.0], 3.2) }); MIND = 0;
  camK(HALL, [{ at: 0, pos: [1.4, 1.75, 1.6], look: [0, 1.8, 7.8], fov: 46 }, { at: .1, glide: 40, pos: [1.0, 1.7, 2.2], look: [0, 1.7, 7.4], fov: 46 }], lt, t); });""")
# 10, 18, 19, 21: the guard SITS at the CCTV desk; when the detective walks in he swivels his chair round to face him
R("PS('A10', L(10), 'sweep', 'cctv', (lt, t) => { MIND = 0; camK(CCT,", "PS('A10', L(10), 'sweep', 'cctv', (lt, t) => { MIND = 0; guardSeat(lt, 180); camK(CCT,")
R("""PS('A18', L(18), 'sweep', 'cctv', (lt, t) => { put(DET(), CCT, { ry: 180, ex: 'focused', ...detW(t, L(18), [.6, 1.8], [.15, -.9], 1.4) }); put(GRD(), CCT, live(lt, 20, { p: [-1.2, 0, -.6], ry: 160, ex: 'calm' }, .7)); MIND = 0;""",
  """PS('A18', L(18), 'sweep', 'cctv', (lt, t) => { put(DET(), CCT, { ry: 200, ex: 'focused', ...detW(t, L(18), [1.4, 2.0], [.95, -.45], 1.5) }); guardSeat(lt, lerp(180, 25, V9.smoother((lt - .6) / .8)), lt > 1.1 ? 'surprised' : 'calm'); MIND = 0;""")
R("""PS('A19', L(19), 'push', 'cctv', (lt, t) => { put(DET(), CCT, live(lt, 1, { p: [.15, 0, -.9], ry: 180, ex: 'focused' }, .6)); MIND = 0;""",
  """PS('A19', L(19), 'push', 'cctv', (lt, t) => { put(DET(), CCT, live(lt, 1, { p: [.95, 0, -.45], ry: 200, ex: 'focused' }, .6)); guardSeat(lt, lerp(25, 170, V9.smoother((lt - .4) / .7)), 'focused'); MIND = 0;""")
R("""PS('A21', L(21), 'dis', 'cctv', (lt, t) => { put(DET(), CCT, live(lt, 1, { p: [.15, 0, -.9], ry: 30, ex: 'suspicious', head: [-.08, 0, 0] }, .6)); MIND = 1.4;
  camK(CCT, [{ at: 0, pos: [1.2, 1.5, .9], look: [.15, 1.5, -.9], fov: 42 }, { at: .1, glide: 40, pos: [1.0, 1.5, .6], look: [.15, 1.52, -.9], fov: 40 }], lt, t); });""",
  """PS('A21', L(21), 'dis', 'cctv', (lt, t) => { put(DET(), CCT, live(lt, 1, { p: [.95, 0, -.45], ry: 30, ex: 'suspicious', head: [-.08, 0, 0] }, .6)); guardSeat(lt, 40, 'anxious'); MIND = 1.4;
  camK(CCT, [{ at: 0, pos: [1.9, 1.6, 1.6], look: [.6, 1.3, -.7], fov: 44 }, { at: .1, glide: 40, pos: [1.6, 1.55, 1.2], look: [.6, 1.32, -.7], fov: 42 }], lt, t); });""")
# 26-29: in through the records door, pull the chair out, sit, read; then swivel round to us
i0 = s.index("PS('A26', L(26)"); i1 = s.index("// 30-31 the storage room")
s = s[:i0] + """PS('A26', L(26), 'sweep', 'records', (lt, t) => { RDOOR.userData.set(clamp(lt / .6) * (1 - clamp((lt - 2.2) / .5))); MIND = 0;
  const pull = V9.smoother((lt - 2.3) / .8); CHR.userData.pose({ p: [lerp(RCH0[0], RCH1[0] + .08, pull), lerp(RCH0[1], RCH1[1], pull)], ry: 180 + 25 * Math.sin(Math.PI * pull) });
  if (lt < 2.3) put(DET(), REC, { ry: 160, ex: 'focused', ...detW(t, L(26) + .25, [-2.3, 3.2], [-.75, -1.0], 2.0) });
  else put(DET(), REC, { p: [-.75, 0, -1.0], ry: 120, ex: 'focused', ...MO(DET(), 'Interact', clamp(lt - 2.3, 0, 1.2)) });
  camK(REC, [{ at: 0, pos: [1.9, 1.7, -2.6], look: [-1.6, 1.3, 2.6], fov: 50 }, { at: .1, glide: 40, pos: [2.2, 1.7, -2.2], look: [-.6, 1.2, .2], fov: 48 }], lt, t); });
PS('A27', L(27), 'push', 'records', (lt, t) => { MIND = 0; CHR.userData.pose({ p: RCH1, ry: 180 }); const sp = V9.seatPut(RCH1, 180, DET().spec.s), st = V9.smoother(lt / .35);
  put(DET(), REC, { p: [lerp(-.75, sp.p[0], st), 0, lerp(-1.0, sp.p[2], st)], ry: lerp(120, 180, st), ex: 'focused', ...sitMove(lt, .4, 1.1, 'down', { seat: CHR.userData.seatH }) });
  camK(REC, [{ at: 0, pos: [2.1, 1.6, 1.0], look: [0, 1.0, -1.5], fov: 46 }, { at: .1, glide: 40, pos: [1.7, 1.5, .4], look: [0, .95, -1.6], fov: 44 }], lt, t); });
PS('A28', L(28), 'dis', 'records', (lt, t) => { MIND = 0; seatDet(lt, 180, lt > 2.2 ? 'realize' : 'focused', { head: [.12, 0, 0] });
  camK(REC, [{ at: 0, pos: [.35, 1.35, -1.85], look: [.05, .81, -2.35], fov: 38 }, { at: 2.4, glide: 40, pos: [1.4, 1.6, .2], look: [-.2, 1.2, -1.4], fov: 44 }], lt, t, { near: true, kick: [[.6, .5]] }); });
PS('A29', L(29), 'dis', 'records', (lt, t) => { RETURN_HI.material.opacity = .35 + .25 * Math.sin(lt * 6); MIND = 0; const sw = V9.smoother((lt - 1.3) / .9); seatDet(lt, lerp(180, 305, sw), lt > 1.6 ? 'suspicious' : 'focused');
  camK(REC, [{ at: 0, pos: [.05, 1.25, -1.75], look: [0, .81, -2.1], fov: 40 }, { at: 1.2, glide: 40, pos: [-1.6, 1.5, .4], look: [-.1, 1.1, -1.2], fov: 44 }], lt, t, { near: true }); });
""" + s[i1:]
# 30-31: through the storage door with a torch; he pulls the dust sheet (Blender cloth) off the original, the owner bursts in
R("""PS('A30', L(30), 'sweep', 'storage', (lt, t) => { put(DET(), STO, { ry: 180, ex: 'focused', ...detW(t, L(30), [0, 4.4], [.5, -.6], 2.2) }); holdIt(DET(), TORCH, [-80, 0, 0]); MIND = 0;""",
  """PS('A30', L(30), 'sweep', 'storage', (lt, t) => { SDOOR.userData.set(clamp(lt / .55)); SPO.visible = true; SHEET.visible = true; SHEET.userData.set(0); put(DET(), STO, { ry: 180, ex: 'focused', ...detW(t, L(30) + .2, [0, 4.75], [.5, -.6], 2.4) }); holdIt(DET(), TORCH, [-80, 0, 0]); MIND = 0;""")
R("""PS('A31', L(31), 'push', 'storage', (lt, t) => { SPO.visible = true; FOUND = clamp((lt - .8) / .5); put(DET(), STO, { p: [1.6, 0, -3.3], ry: 150, ex: lt > .9 ? 'surprised' : 'focused', ...(lt < 1.5 ? MO(DET(), 'Interact', lt) : {}) }); holdIt(DET(), TORCH, [-80, 0, 0]);
  put(OWN(), STO, { ry: 180, ex: 'dread', ...detW(t, L(31) + 1.6, [0, 4.6], [0, 3.0], 1.0, 'owner') }); MIND = 0;""",
  """PS('A31', L(31), 'push', 'storage', (lt, t) => { SPO.visible = true; SHEET.visible = true; SHEET.userData.set(clamp((lt - .35) * 30, 0, 59)); FOUND = clamp((lt - 1.3) / .5);
  put(DET(), STO, { p: [1.35, 0, -3.55], ry: 128, ex: lt > 1.25 ? 'surprised' : 'focused', ...(lt < 1.7 ? MO(DET(), 'Interact', lt * .9) : {}) }); holdIt(DET(), TORCH, [-80, 0, 0]);
  SDOOR.userData.set(clamp((lt - 1.55) / .22)); put(OWN(), STO, { ry: 180, ex: 'dread', ...detW(t, L(31) + 1.7, [0, 4.75], [0, 3.0], 1.0, 'owner') }); MIND = 0;""")
open(p, 'w', encoding='utf-8').write(s); print('patched', s.count('\n'))
