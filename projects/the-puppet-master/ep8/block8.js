// ===================================================================== EP8 "ใครกันแน่ที่เป็นนักโทษ" (season 1 finale): the invitation, the glass throne, the burning city, SUBJECT 001
// L8S[i] = start of script line i (build: assemble8.py from timing.json); TEND = end.
const mv = (name, lt, t0, o) => { const m = moveAt(name, lt, t0, o); delete m.phase; delete m.still; return m; };
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = keys.map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const kk = (o.kick || []).map(k => typeof k[0] === 'number' ? [k[0] + b0, k[1]] : k);
  const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: kk, mode: o.mode }, lt, t, { caps: TM.caps });
  look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll); return c; };
const say = (t, a, b) => t >= a && t < b ? talkAt(t) : 0;
const DR = () => CHARS.director, ZR = () => CHARS.zero, VK = () => CHARS.victor;
await loadMocap('mocap/ual1.json');
const MO = (C, clip, lt, o = {}) => { const P = mocapPose(C, clip, lt, o); delete P.root; delete P.yaw; return P; };
const UPPER = (C, clip, lt, o = {}) => { const P = MO(C, clip, lt, o); delete P.fR; delete P.fL; delete P.hipY; return P; };
const L = (i) => L8S[i], LE = (i) => (i + 1 < L8S.length ? L8S[i + 1] : TEND);

// ---- sets: the tower top (spec ep8/specs/tower.json), the CCTV room + the archive (EP7), the city + plaza + scrapyard (EP6)
const SETS = {}; for (const [k, u, p] of [['tower', 'sets/ep8_tower.glb', [2000, 45, 1030]], ['sky', 'sets/ep6_skyline.glb', [2000, 0, 1000]], ['cctv', 'sets/ep7_cctv.glb', [2000, 0, 500]], ['under', 'sets/ep7_underground.glb', [2000, 0, 0]], ['plaza', 'sets/ep6_plaza.glb', [2000, 0, 1600]], ['scrap', 'sets/ep6_scrapyard.glb', [2000, 0, 2100]]]) SETS[k] = await loadSet(scene, u, { pos: p, ink: true });
const TOW = SETS.tower.root, SKY = SETS.sky.root, CTV = SETS.cctv.root, UND = SETS.under.root, PLZ = SETS.plaza.root, SCR = SETS.scrap.root;
TOW.traverse(o => { if (o.isMesh && /throne_seat/.test(o.name)) o.visible = false; });   // the baked solid seat block reached his hips: his coat hung through it. Replaced by a thin seat on two side panels
{ const gm = new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: .45, depthWrite: false }); const TH = group({ parent: TOW }); TH.position.set(0, .22, -5.0);
  for (const [w, h, d, x, y, z] of [[1.1, .05, .8, 0, .47, 0], [.06, .5, .8, -.55, .25, 0], [.06, .5, .8, .55, .25, 0], [.06, .2, .8, -.55, .62, 0], [.06, .2, .8, .55, .62, 0]]) { const m = mesh(rbox(w, h, d), gm, { p: [x, y, z], parent: TH, cast: false }); m.renderOrder = -2; }
  mesh(rbox(1.16, .5, .05), toon('#14161c'), { p: [0, .22, .42], parent: TH }); mesh(rbox(1.18, .04, .07), basic('#bfe6ff'), { p: [0, .48, .42], parent: TH, cast: false }); }   // a solid front under the seat: the seated body reads as seated
let BURN = 0, ALARM = 0;
const RIGP = {
  tower: { dir: [-.3, .7, .5], cel: .58, base: 1.0, key: ['#cfe0ff', .4], keySide: -1, fill: ['#2a3a6a', .24], top: ['#e8f0ff', .14], rim: ['#7fd8ff', .5], rimDir: [1, .3], rim2: ['#ff7a3a', .35], shadow: .16, rimW: .007 },
  under: { dir: [-.2, .8, .5], cel: .58, base: 1.0, key: ['#ffcf90', .42], keySide: -1, fill: ['#3a4a7a', .22], top: ['#ffe0b0', .14], rim: ['#7fd8ff', .45], rimDir: [1, .3], rim2: ['#ffb35c', .3], shadow: .18, rimW: .007 },
  cctv: { dir: [-.3, .6, .7], cel: .58, base: 1.0, key: ['#bfe0ff', .4], keySide: -1, fill: ['#2a4a7a', .25], top: ['#e8f6ff', .14], rim: ['#ff3a4a', .5], rimDir: [1, .3], rim2: ['#ffa03a', .3], shadow: .16, rimW: .007 },
  street: { dir: [-.5, .6, .5], cel: .55, base: 1.02, key: ['#ffb070', .4], keySide: -1, fill: ['#3a2a5a', .22], top: ['#ffd8a0', .14], rim: ['#ff5a2a', .6], rimDir: [1, .3], rim2: ['#5fe8ff', .3], shadow: .15, rimW: .007 } };
function setLight(key) {
  const R = SETS[key].root, W = (x, y, z) => R.localToWorld(V(x, y, z)), al = ALARM * (.5 + .5 * Math.sin(NOW * 9));
  if (key === 'tower') { setRig(RIGP.tower); nightCity({ hemiI: 1.6, sunI: .3, fog: '#0b1020', fogN: 30, fogF: 220, stars: .5, moon: .8, glowAmt: .25 + .3 * BURN }); neonPt(0, W(0, 4.2, -3.5), '#e8f0ff', 6, 10); neonPt(1, W(-7.4, 2, 0), '#7fd8ff', 3 + 3 * WALL.on, 8); neonPt(2, W(0, 1, -7.5), '#ff6a2a', 4 * BURN + 3 * al, 14); }
  else if (key === 'under') { setRig(RIGP.under); nightCity({ hemiI: 1.4, sunI: .1, fog: '#0c0f16', fogN: 14, fogF: 60, stars: 0, moon: 0, glowAmt: .25 }); neonPt(0, W(0, 3, -2), '#ffcf90', 5, 8); neonPt(1, W(0, 3, 3), '#ffcf90', 4, 8); neonPt(2, W(-.4, 1.3, -6.9), '#7fd8ff', 1 + 4 * SCREEN_ON, 5); }
  else if (key === 'cctv') { setRig(RIGP.cctv); nightCity({ hemiI: 1.6, sunI: .15, fog: '#090d16', fogN: 25, fogF: 120, stars: 0, moon: 0, glowAmt: .2 }); neonPt(0, W(0, 2.4, -5.0), '#7fd8ff', 7, 12); neonPt(1, W(0, 3.9, -2.2), '#ff3a4a', 2 + 6 * al, 12); }
  else { setRig(RIGP.street); nightCity({ hemiI: 1.8, sunI: .8, fog: '#1a1018', fogN: 20, fogF: 150, stars: .3, moon: .5, glowAmt: .25 + .35 * BURN }); neonPt(0, W(-6, 6, 8), '#ff8a3a', 4 + 5 * BURN, 16); neonPt(1, W(5, 3, -8), '#ff5a2a', 3 + 4 * BURN, 12); neonPt(2, W(0, 3, 2), '#ff3a4a', 4 * al, 10); }
  Wd.setShadowFocus(R.position.x, R.position.y + 1, R.position.z, 12); }

// ---- the city burns: flickering fire glows at street level + alarm light (opacity from BURN)
const FIRES = []; { const r = rng(8); for (let i = 0; i < 40; i++) { const s = Wd.glowSprite(i % 3 ? '#ff6a2a' : '#ffb040', 4 + r() * 6, { opacity: 0 }); s.position.set((r() - .5) * 90, 1 + r() * 3, -10 - r() * 70); SKY.add(s); FIRES.push([s, r() * 7, r()]); } }
function burnAt(k) { for (const [s, ph, b] of FIRES) s.material.opacity = k * (.35 + .25 * b) * (.75 + .25 * Math.sin(NOW * (5 + b * 4) + ph)); }
// ---- screens: the archive terminal (Aren's screen), the tower's left screen wall, the CCTV wall (canvas overlays on the baked screens)
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return [x, tx]; };
const img = (src) => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
const AREN_IMG = await img('sprites/C01-F-head.png'), S001_IMG = await img('sprites/C08-F-head.png');
const TERM = group({ parent: UND }); TERM.position.set(-.45, .79, -7.55); mesh(rbox(.46, .38, .36), toon('#c9c2ae'), { p: [0, .19, 0], parent: TERM });
const [tctx, TERMTEX] = mkCanvas(512, 384); const TSCR = mesh(new THREE.PlaneGeometry(.36, .27), new THREE.MeshBasicMaterial({ map: TERMTEX, toneMapped: false }), { p: [0, .21, .181], parent: TERM, cast: false }); TSCR.userData.noInk = true;
let SCREEN_ON = 0, TKEY = '';
const INVITE = [['ยินดีด้วย', '#ffd36a', 50], ['หมายเลข 047', '#ffd36a', 50], ['ขอเชิญเข้าร่วม', '#bff3ff', 30], ['การประเมินขั้นสุดท้าย', '#bff3ff', 30], ['ที่หอคอยกลางเมือง', '#ff8a6a', 30]];
function termAt(n, k, on = 1) { const key = [n, Math.round(k * 30), Math.round(on * 10)].join(); if (key === TKEY) return; TKEY = key; const x = tctx;
  x.fillStyle = on > .05 ? '#06161a' : '#0a0c0e'; x.fillRect(0, 0, 512, 384);
  if (on > .05) { x.globalAlpha = on; x.fillStyle = 'rgba(120,255,230,.06)'; for (let y = 0; y < 384; y += 6) x.fillRect(0, y, 512, 2); x.textBaseline = 'top'; let y = 26;
    for (let i = 0; i <= Math.min(n, INVITE.length - 1); i++) { const [s, c, f] = INVITE[i]; const m = i < n ? s.length : Math.floor(s.length * k); x.font = `bold ${f}px Tahoma, sans-serif`; x.fillStyle = c; if (m > 0) x.fillText(s.slice(0, m), 24, y); y += f + 14; } x.globalAlpha = 1; }
  TERMTEX.needsUpdate = true; }
// a wall of tiled faces + a headline: mode 'aren' (wanted), '001' (SUBJECT 001), or off
function wallCanvas(W_, H_) { const [x, tx] = mkCanvas(W_, H_); return { x, tx, key: '' }; }
function drawWall(Wc, mode, t, lines, cols, rows) { const k = [mode, Math.floor(t * 4), lines.join('|')].join(); if (k === Wc.key) return; Wc.key = k; const x = Wc.x, W_ = x.canvas.width, H_ = x.canvas.height;
  x.fillStyle = '#05080c'; x.fillRect(0, 0, W_, H_); if (mode === 'off') { Wc.tx.needsUpdate = true; return; }
  const im = mode === '001' ? S001_IMG : AREN_IMG, cw = W_ / cols, ch = H_ / rows, tint = mode === '001' ? 'rgba(255,40,60,.22)' : 'rgba(255,60,60,.16)';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x0 = c * cw + 3, y0 = r * ch + 3; x.fillStyle = mode === '001' ? '#140608' : '#160a0c'; x.fillRect(x0, y0, cw - 6, ch - 6);
    if (im) { const h = ch * .9, w = h * im.width / im.height; x.drawImage(im, x0 + (cw - 6 - w) / 2, y0 + ch * .1, w, h); }
    if (mode === '001') { x.strokeStyle = '#1a0a0c'; x.lineWidth = Math.max(2, ch * .03); x.beginPath(); x.arc(x0 + (cw - 6) / 2, y0 + ch * .62, ch * .12, .25, Math.PI - .25); x.stroke(); }   // the thin smile
    x.fillStyle = tint; x.fillRect(x0, y0, cw - 6, ch - 6); }
  x.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < H_; y += 5) x.fillRect(0, y, W_, 2);
  if (lines.length) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x0 = c * cw + 3, y0 = r * ch + 3, fs = ch * .11; x.textAlign = 'center';   // every tile carries the text (a wall is never seen whole up close)
    lines.forEach((s, k) => { const yy = y0 + ch * .78 + k * fs * 1.25; x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(x0 + 4, yy - fs, cw - 14, fs * 1.22); x.fillStyle = k === 0 ? '#ffd36a' : '#ff4a5a'; let f = k === 0 ? fs : fs * .8; x.font = `bold ${f}px Tahoma, sans-serif`; const mw = x.measureText(s).width; if (mw > cw - 24) { f *= (cw - 24) / mw; x.font = `bold ${f}px Tahoma, sans-serif`; } x.fillText(s, x0 + (cw - 6) / 2, yy); /* shrink to fit the tile */ }); x.textAlign = 'left'; }
  Wc.tx.needsUpdate = true; }
const TW = wallCanvas(1536, 420); const WALL = mesh(new THREE.PlaneGeometry(8.8, 2.4), new THREE.MeshBasicMaterial({ map: TW.tx, toneMapped: false, transparent: true, opacity: 1 }), { p: [-7.9, 2.0, .2], r: [0, 90, 0], parent: TOW, cast: false }); WALL.userData.noInk = true; WALL.on = 0;
const CW = wallCanvas(1792, 470); const CWALL = mesh(new THREE.PlaneGeometry(13.7, 3.6), new THREE.MeshBasicMaterial({ map: CW.tx, toneMapped: false, transparent: true }), { p: [0, 2.44, -6.94], parent: CTV, cast: false }); CWALL.userData.noInk = true;
// ---- Zero's katana (held), the alarm beacon in the tower
const SWORD8 = group({ parent: scene }); mesh(rbox(.016, 1.05, .034), basic('#eef4ff'), { p: [0, .62, 0], parent: SWORD8, cast: false }); mesh(new THREE.CylinderGeometry(.018, .02, .26, 8), toon('#1a1420'), { p: [0, -.05, 0], parent: SWORD8, cast: false }); SWORD8.visible = false;
function p8resetAll() { p4reset(); Object.values(SETS).forEach(s => { s.root.visible = false; }); SWORD8.visible = false; SCREEN_ON = 0; termAt(0, 0, 0); BURN = 0; ALARM = 0; burnAt(0); WALL.on = 0; }
const PS = (id, t0, key, fn, o = {}) => S(id, t0, 'cut', SETS[key].root, (lt, t) => { p8resetAll(); SETS[key].root.visible = true; fn(lt, t); if (key === 'tower') { SKY.visible = true; burnAt(BURN); } else if (key === 'sky' || key === 'plaza' || key === 'scrap') burnAt(BURN); setLight(key === 'sky' || key === 'plaza' || key === 'scrap' ? key : key); }, { push: 0, rain: 0, ...o });
const burnK = (t) => clamp((t - L(30)) / 4);                                 // the city burns from line 30 on
const alarmK = (t) => (t > L(29) ? 1 : 0);
// people in the tower: the Director on the glass throne (feet on the dais), Aren standing before it
const DTH = (lt, extra = {}) => ({ p: [0, .22, -4.72], ry: 0, sitK: 1, seat: .5, ex: 'sinister', ...UPPER(DR(), 'Sitting_Talking_Loop', lt, { loop: true }), ...extra });
const ATW = (lt, extra = {}) => live(lt, 1, { p: [0, 0, -1.4], ry: 180, ex: 'stoic', ...extra }, .7);
const ARU = (lt, extra = {}) => live(lt, 1, { p: [0, 0, -6.7], ry: 180, ex: 'stoic', ...extra }, .8);
const AWALK = (t, t0, z0, z1, dur) => walkAlong(t, (u) => [0, lerp(z0, z1, clamp((u - t0) / dur))], { stride: .21, LK, s: AR().spec.s, t0, id: 'aren' });
const wallMode = (t) => (t >= L(48) ? '001' : t >= L(23) ? 'aren' : 'off');
const wallLines = (t) => t >= L(53) ? ['SUBJECT 001', 'ABSOLUTE CONTROL'] : t >= L(52) ? ['SUBJECT 001'] : t >= L(26) && t < L(48) ? ['ผู้ต้องขังหมายเลข 047', 'กำจัดเป้าหมาย เพื่อรับอิสรภาพ'] : t >= L(25) && t < L(48) ? ['ผู้ต้องขังหมายเลข 047'] : [];
const walls = (t) => { const m = wallMode(t); const g = (t > L(48) - .1 && t < L(48) + .35) ? 'off' : m; drawWall(TW, g, t, wallLines(t), 6, 2); drawWall(CW, g, t, wallLines(t), 10, 3); WALL.on = m === 'off' ? 0 : 1; };
const T_ = (lt, t, fn) => { BURN = burnK(t); ALARM = alarmK(t); walls(t); fn(); };

// ======================================================================== shots
// 0-1 tonight the whole city wants my head... and that is my plan
PS('F00', L(0), 'sky', (lt, t) => T_(lt, t, () => { MIND = 0; camK(SKY, [{ at: 0, pos: [0, 30, 50], look: [0, 6, -40], fov: 50 }, { at: .1, glide: 80, pos: [0, 26, 38], look: [0, 4, -40], fov: 48 }], lt, t); }));
PS('F01', L(1), 'under', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), UND, live(lt, 1, { p: [0, 0, 1.0], ry: 160, ex: 'mocking' }, .6)); camK(UND, [{ at: 0, pos: [-.4, 1.55, -1.0], look: [0, 1.55, 1.0], fov: 32 }, { at: .1, glide: 40, pos: [-.3, 1.56, -.7], look: [0, 1.57, 1.0], fov: 28 }], lt, t); }));
// 2-4 a message pops up on my screen: the invitation (typed)
PS('F02', L(2), 'under', (lt, t) => T_(lt, t, () => { MIND = 1.4; SCREEN_ON = clamp((lt - .5) / .4); termAt(0, 0, SCREEN_ON); put(AR(), UND, ARU(lt, { ry: lt < .7 ? 160 : 200, ex: lt < .7 ? 'stoic' : 'focused' })); camK(UND, [{ at: 0, pos: [2.1, 1.55, -6.0], look: [-.3, 1.1, -7.3], fov: 44 }, { at: .1, glide: 50, pos: [1.9, 1.5, -6.3], look: [-.3, 1.05, -7.35], fov: 40 }], lt, t); }));
PS('F03', L(3), 'under', (lt, t) => T_(lt, t, () => { MIND = 0; SCREEN_ON = 1; termAt(lt < .9 ? 0 : 1, clamp((lt % .9) / .7), 1); camK(UND, [{ at: 0, pos: [-.45, 1.0, -6.2], look: [-.45, 1.0, -7.37], fov: 40 }, { at: .1, glide: 30, pos: [-.45, 1.0, -6.3], look: [-.45, 1.0, -7.37], fov: 38 }], lt, t, { kick: [[.05, .5]] }); }));
PS('F04', L(4), 'under', (lt, t) => T_(lt, t, () => { MIND = 0; SCREEN_ON = 1; const n = 2 + Math.min(2, Math.floor(lt / 1.3)); termAt(n, clamp((lt % 1.3) / 1.0), 1); camK(UND, [{ at: 0, pos: [-.3, 1.02, -6.25], look: [-.45, .98, -7.37], fov: 41 }, { at: .1, glide: 40, pos: [-.35, 1.0, -6.35], look: [-.45, .98, -7.37], fov: 39 }], lt, t); }));
// 5-7 they think I'll walk into the trap... but I have a gift for them too
PS('F05', L(5), 'under', (lt, t) => T_(lt, t, () => { MIND = 1.7; SCREEN_ON = 1; termAt(5, 1, 1); put(AR(), UND, ARU(lt, { ex: 'focused' })); camK(UND, [{ at: 0, pos: [-.5, 1.55, -7.25], look: [0, 1.6, -6.7], fov: 32 }, { at: .1, glide: 40, pos: [-.4, 1.56, -7.15], look: [0, 1.62, -6.7], fov: 27 }], lt, t); }));
PS('F06', L(6), 'under', (lt, t) => T_(lt, t, () => { MIND = 1.7; SCREEN_ON = 1; termAt(5, 1, 1); put(AR(), UND, ARU(lt, { ex: 'mocking' })); camK(UND, [{ at: 0, pos: [-.25, 1.66, -7.15], look: [0, 1.66, -6.7], fov: 24 }], lt, t); }));
PS('F07', L(7), 'under', (lt, t) => T_(lt, t, () => { MIND = 1.6; put(AR(), UND, { p: [0, 0, lerp(-5.5, -1.0, clamp(lt / 2.6))], ry: 0, ex: 'mocking', ...AWALK(t, L(7), -5.5, -1.0, 2.6) }); camK(UND, [{ at: 0, pos: [.5, 1.4, 1.6], look: [0, 1.4, -6], fov: 42 }, { at: .1, glide: 50, pos: [.4, 1.4, 1.2], look: [0, 1.4, -6], fov: 40 }], lt, t); }));
// 8-10 on top of the tower, the Director waits behind the glass throne (the city below through the glass)
PS('F08', L(8), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(DR(), TOW, DTH(lt)); camK(TOW, [{ at: 0, pos: [0, 3.6, 6.4], look: [0, 1.0, -7], fov: 52 }, { at: .1, glide: 70, pos: [0, 3.0, 5.2], look: [0, 1.2, -7], fov: 50 }], lt, t); }));
PS('F09', L(9), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(DR(), TOW, DTH(lt)); camK(TOW, [{ at: 0, pos: [.7, 1.35, -1.6], look: [0, 1.3, -4.7], fov: 36 }, { at: .1, glide: 40, pos: [.6, 1.35, -1.9], look: [0, 1.32, -4.7], fov: 33 }], lt, t); }));
PS('F10', L(10), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(DR(), TOW, DTH(lt)); camK(TOW, [{ at: 0, pos: [-1.6, .45, -1.4], look: [0, 1.4, -5.2], fov: 46 }, { at: .1, glide: 50, pos: [-1.3, .5, -1.8], look: [0, 1.5, -5.2], fov: 44 }], lt, t); }));
// 11-13 "at last we meet, number 047" (Aren walks in)
PS('F11', L(11), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(DR(), TOW, DTH(lt, { talk: say(t, L(12), L(14)) })); put(AR(), TOW, { p: [0, 0, lerp(5.0, -1.4, clamp((t - L(11)) / 4.2))], ry: 180, ex: 'stoic', ...AWALK(t, L(11), 5.0, -1.4, 4.2) });
  camK(TOW, [{ at: 0, pos: [-.6, 1.3, -2.6], look: [0, 1.25, -4.7], fov: 34 }, { at: 1.2, glide: 60, pos: [2.6, 1.6, 1.4], look: [0, 1.3, -3.4], fov: 46 }], lt, t); }));
PS('F13', L(13), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(DR(), TOW, DTH(lt, { talk: say(t, L(13), L(14)) })); put(AR(), TOW, ATW(lt)); camK(TOW, [{ at: 0, pos: [3.2, 1.6, .6], look: [0, 1.3, -3.2], fov: 46 }], lt, t, { push: .2 }); }));
// 14-16 Aren: "I want to know who sent me here"
PS('F14', L(14), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), TOW, ATW(lt, { ex: 'focused', talk: say(t, L(15), L(17)) })); put(DR(), TOW, DTH(lt)); camK(TOW, [{ at: 0, pos: [.5, 1.6, -3.4], look: [0, 1.6, -1.4], fov: 32 }, { at: .1, glide: 40, pos: [.4, 1.6, -3.1], look: [0, 1.61, -1.4], fov: 29 }], lt, t); }));
// 17-19 Director: "does that matter... you should thank me"
PS('F17', L(17), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(DR(), TOW, DTH(lt, { talk: say(t, L(18), L(20)) })); put(AR(), TOW, ATW(lt)); camK(TOW, [{ at: 0, pos: [-.55, 1.6, -.6], look: [0, 1.25, -4.7], fov: 34 }, { at: .1, glide: 40, pos: [-.5, 1.55, -1.0], look: [0, 1.27, -4.7], fov: 31 }], lt, t); }));
PS('F19', L(19), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(DR(), TOW, DTH(lt, { talk: say(t, L(19), L(20)) })); camK(TOW, [{ at: 0, pos: [-.25, 1.3, -2.4], look: [0, 1.28, -4.7], fov: 26 }, { at: .1, glide: 40, pos: [-.2, 1.3, -2.6], look: [0, 1.29, -4.7], fov: 23 }], lt, t); }));
// 20-22 Aren: "then you must have prepared well"
PS('F20', L(20), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), TOW, ATW(lt, { ex: 'mocking', talk: say(t, L(21), L(23)) })); put(DR(), TOW, DTH(lt)); camK(TOW, [{ at: 0, pos: [-.4, 1.62, -3.3], look: [0, 1.62, -1.4], fov: 30 }, { at: .1, glide: 40, pos: [-.3, 1.62, -3.0], look: [0, 1.63, -1.4], fov: 26 }], lt, t); }));
// 23-26 suddenly every screen in the city shows my face: "prisoner 047 / eliminate the target to be free"
PS('F23', L(23), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(AR(), TOW, ATW(lt, { ry: 230, ex: 'surprised' })); put(DR(), TOW, DTH(lt)); camK(TOW, [{ at: 0, pos: [2.8, 1.7, 3.6], look: [-7.9, 2.0, -.5], fov: 50 }, { at: .1, glide: 40, pos: [2.4, 1.7, 3.0], look: [-7.9, 2.0, -.5], fov: 48 }], lt, t, { kick: [[.3, .6]] }); }));
PS('F24', L(24), 'cctv', (lt, t) => T_(lt, t, () => { MIND = 0; camK(CTV, [{ at: 0, pos: [0, 2.2, 3.6], look: [0, 2.3, -7], fov: 52 }, { at: .1, glide: 70, pos: [0, 2.2, 1.6], look: [0, 2.4, -7], fov: 48 }], lt, t); }));
PS('F25', L(25), 'cctv', (lt, t) => T_(lt, t, () => { MIND = 0; camK(CTV, [{ at: 0, pos: [0, 2.6, -2.6], look: [0, 2.5, -7], fov: 46 }, { at: .1, glide: 50, pos: [0, 2.6, -3.4], look: [0, 2.5, -7], fov: 42 }], lt, t, { kick: [[L(26) - L(25), .5]] }); }));
// 27-28 Director: "now everyone in the city wants you dead"
PS('F27', L(27), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(DR(), TOW, DTH(lt, { talk: say(t, L(28), L(29)) })); put(AR(), TOW, ATW(lt)); camK(TOW, [{ at: 0, pos: [.7, 1.45, -1.6], look: [0, 1.3, -4.7], fov: 34 }, { at: .1, glide: 40, pos: [.6, 1.45, -1.9], look: [0, 1.32, -4.7], fov: 30 }], lt, t); }));
// 29-34 alarm; the city burns; Victor gathers his men; Noah hunts me; Zero heads for the tower
PS('F29', L(29), 'sky', (lt, t) => T_(lt, t, () => { MIND = 0; camK(SKY, [{ at: 0, pos: [-18, 14, 20], look: [0, 2, -10], fov: 44 }, { at: .1, glide: 60, pos: [-12, 9, 12], look: [0, 1, -12], fov: 40 }], lt, t, { kick: [[.2, .4]] }); }));
PS('F30', L(30), 'sky', (lt, t) => T_(lt, t, () => { MIND = 0; camK(SKY, [{ at: 0, pos: [10, 40, 40], look: [0, 0, -30], fov: 50 }, { at: .1, glide: 60, pos: [6, 34, 30], look: [0, 0, -32], fov: 48 }], lt, t); }));
PS('F31', L(31), 'plaza', (lt, t) => T_(lt, t, () => { MIND = 1.8; put(VK(), PLZ, { p: [0, 0, -3.2], ry: 0, ex: 'rage', talk: say(t, L(31), L(32)), ...MO(VK(), 'Idle_Talking_Loop', lt, { loop: true, speed: 1.3 }) }); camK(PLZ, [{ at: 0, pos: [-.6, .9, -.2], look: [0, 1.7, -3.2], fov: 42 }, { at: .1, glide: 40, pos: [-.5, .9, -.6], look: [0, 1.75, -3.2], fov: 38 }], lt, t); }));
PS('F32', L(32), 'scrap', (lt, t) => T_(lt, t, () => { MIND = 1.6; const z = lerp(-6, 3, clamp(lt / 2.0)); put(NO(), SCR, { p: [0, 0, z], ry: 0, ex: 'menace', ...MO(NO(), 'Sprint_Loop', lt, { loop: true }) }); camK(SCR, [{ at: 0, pos: [1.6, 1.0, 5.5], look: [0, 1.2, -2], fov: 40 }, { at: .1, glide: 30, pos: [1.4, 1.0, 5.0], look: [0, 1.2, 0], fov: 40 }], lt, t); }));
PS('F33', L(33), 'plaza', (lt, t) => T_(lt, t, () => { MIND = 1.6; const z = lerp(-7, -2.5, clamp((t - L(33)) / 3.2)); put(ZR(), PLZ, { p: [0, 0, z], ry: 0, ex: 'stoic', ...walkAlong(t, (u) => [0, lerp(-7, -2.5, clamp((u - L(33)) / 3.2))], { stride: .2, LK, s: ZR().spec.s, t0: L(33), id: 'zero' }) });
  SWORD8.visible = true; ZR()._hold = { R: { obj: SWORD8, off: [0, -.02, 0], rot: [168, 0, 0], mass: .4 } };
  camK(PLZ, [{ at: 0, pos: [.9, 1.0, 2.6], look: [0, 1.4, -5], fov: 40 }, { at: .1, glide: 40, pos: [.8, 1.0, 2.0], look: [0, 1.5, -4], fov: 38 }], lt, t); }));
// 35-38 but nobody knew: I gave each side a different set of information; every road ends in this room
PS('F35', L(35), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), TOW, ATW(lt, { ry: 0, ex: 'stoic' })); camK(TOW, [{ at: 0, pos: [.3, 1.62, .4], look: [0, 1.62, -1.4], fov: 30 }, { at: .1, glide: 40, pos: [.25, 1.62, .1], look: [0, 1.63, -1.4], fov: 27 }], lt, t); }));
PS('F36', L(36), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(AR(), TOW, { p: [-2.6, 0, -6.2], ry: 180, ex: 'mocking', ...MO(AR(), 'Idle_Loop', lt, { loop: true }) }); put(DR(), TOW, DTH(lt)); camK(TOW, [{ at: 0, pos: [-1.2, 1.5, -2.6], look: [-3.2, 1.2, -9], fov: 46 }, { at: .1, glide: 60, pos: [-1.5, 1.5, -3.2], look: [-3.4, 1.0, -9], fov: 44 }], lt, t); }));
PS('F38', L(38), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(AR(), TOW, { p: [-2.6, 0, -6.2], ry: 70, ex: 'mocking' }); put(DR(), TOW, DTH(lt, { ex: 'annoyed' })); camK(TOW, [{ at: 0, pos: [0, 4.2, 5.6], look: [-1.2, .8, -5], fov: 50 }, { at: .1, glide: 50, pos: [0, 3.6, 4.6], look: [-1.2, .9, -5], fov: 48 }], lt, t); }));
// 39-40 Director (on his feet): "what have you done"
PS('F39', L(39), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.6; put(DR(), TOW, { p: [0, .22, -4.4], ry: 0, ex: 'rage', talk: say(t, L(40), L(41)), ...MO(DR(), 'Idle_Talking_Loop', lt, { loop: true, speed: 1.4 }) }); camK(TOW, [{ at: 0, pos: [.4, .8, -1.8], look: [0, 1.6, -4.4], fov: 40 }, { at: .1, glide: 40, pos: [.35, .85, -2.1], look: [0, 1.65, -4.4], fov: 36 }], lt, t, { kick: [[.1, .5]] }); }));
// 41-43 Aren: "I did nothing. I just gave everyone what they wanted"
PS('F41', L(41), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), TOW, { p: [-1.4, 0, -2.2], ry: 160, ex: 'mocking', talk: say(t, L(42), L(44)), ...MO(AR(), 'Idle_Talking_Loop', lt, { loop: true }) }); camK(TOW, [{ at: 0, pos: [-1.0, 1.55, -4.0], look: [-1.4, 1.55, -2.2], fov: 32 }, { at: .1, glide: 40, pos: [-1.05, 1.56, -3.7], look: [-1.4, 1.57, -2.2], fov: 29 }], lt, t); }));
// 44-47 Director: "you think you've won? you know nothing about this city" -> he presses the button
PS('F44', L(44), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(DR(), TOW, { p: [0, .22, -4.4], ry: 0, ex: 'sinister', talk: say(t, L(45), L(47)), ...MO(DR(), 'Idle_Talking_Loop', lt, { loop: true }) }); camK(TOW, [{ at: 0, pos: [-.5, 1.62, -2.2], look: [0, 1.6, -4.4], fov: 32 }, { at: .1, glide: 40, pos: [-.45, 1.62, -2.45], look: [0, 1.61, -4.4], fov: 28 }], lt, t); }));
PS('F47', L(47), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.4; put(DR(), TOW, { p: [0, .22, -4.4], ry: 0, ex: 'sinister', ...MO(DR(), 'Interact', clamp(lt, 0, 1.5)) }); camK(TOW, [{ at: 0, pos: [1.2, 1.2, -3.0], look: [.2, 1.1, -4.4], fov: 34 }], lt, t, { push: .2 }); }));
// 48-53 every screen becomes one man... the thin smile... the man in the black coat. SUBJECT 001 / ABSOLUTE CONTROL
PS('F48', L(48), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(AR(), TOW, ATW(lt, { ry: 235, ex: 'dread' })); camK(TOW, [{ at: 0, pos: [2.0, 1.8, 3.0], look: [-7.9, 2.0, -.3], fov: 50 }, { at: .1, glide: 60, pos: [1.0, 1.8, 2.4], look: [-7.9, 2.0, -.3], fov: 46 }], lt, t, { kick: [[.15, .6]] }); }));
PS('F50', L(50), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; camK(TOW, [{ at: 0, pos: [-5.6, 2.1, -.9], look: [-7.9, 2.15, -.9], fov: 34 }, { at: .1, glide: 50, pos: [-6.0, 2.1, -.9], look: [-7.9, 2.15, -.9], fov: 30 }], lt, t); }));
PS('F51', L(51), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), TOW, ATW(lt, { ry: 235, ex: 'realize' })); camK(TOW, [{ at: 0, pos: [-1.6, 1.62, -2.6], look: [0, 1.62, -1.4], fov: 30 }, { at: .1, glide: 40, pos: [-1.4, 1.62, -2.5], look: [0, 1.63, -1.4], fov: 26 }], lt, t); }));
PS('F52', L(52), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; camK(TOW, [{ at: 0, pos: [-3.4, 2.0, .2], look: [-7.9, 2.0, .2], fov: 52 }, { at: .1, glide: 40, pos: [-3.8, 2.0, .2], look: [-7.9, 2.0, .2], fov: 50 }], lt, t, { kick: [[.05, .6], [L(53) - L(52), .5]] }); }));
// 54-56 Director: "you are not the first with the puppet-master power, nor the only one playing this game"
PS('F54', L(54), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(DR(), TOW, { p: [-1.2, .22, -4.2], ry: 30, ex: 'sinister', talk: say(t, L(55), L(57)), ...MO(DR(), 'Idle_Talking_Loop', lt, { loop: true }) }); camK(TOW, [{ at: 0, pos: [-.2, 1.5, -1.8], look: [-1.2, 1.55, -4.2], fov: 36 }, { at: .1, glide: 50, pos: [-.4, 1.5, -2.1], look: [-1.2, 1.57, -4.2], fov: 32 }], lt, t); }));
// 57-59 I thought I controlled the game... someone was above me all along (a high camera looking down on him)
PS('F57', L(57), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), TOW, ATW(lt, { ry: 200, ex: 'thinking' })); camK(TOW, [{ at: 0, pos: [.4, 1.62, -3.1], look: [0, 1.62, -1.4], fov: 30 }, { at: .1, glide: 40, pos: [.35, 1.62, -2.9], look: [0, 1.63, -1.4], fov: 27 }], lt, t); }));
PS('F58', L(58), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(AR(), TOW, ATW(lt, { ry: 200, ex: 'stoic' })); camK(TOW, [{ at: 0, pos: [0, 4.6, .6], look: [0, 0, -1.4], fov: 46 }, { at: .1, glide: 60, pos: [0, 4.7, 1.4], look: [0, 0, -1.4], fov: 52 }], lt, t); }));
// 60-62 I stare at the screen, the man stares back, and we both say the same sentence
PS('F60', L(60), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(AR(), TOW, { p: [-5.4, 0, -.9], ry: 270, ex: 'focused' }); camK(TOW, [{ at: 0, pos: [-3.6, 1.65, .4], look: [-7.9, 1.9, -1.2], fov: 42 }, { at: .1, glide: 40, pos: [-3.9, 1.65, .2], look: [-7.9, 1.9, -1.2], fov: 40 }], lt, t); }));
PS('F61', L(61), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; camK(TOW, [{ at: 0, pos: [-6.4, 2.1, -.9], look: [-7.9, 2.15, -.9], fov: 30 }, { at: .1, glide: 40, pos: [-6.7, 2.1, -.9], look: [-7.9, 2.15, -.9], fov: 26 }], lt, t); }));
PS('F62', L(62), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), TOW, { p: [-5.4, 0, -.9], ry: 270, ex: 'sinister' }); camK(TOW, [{ at: 0, pos: [-7.1, 1.62, -.7], look: [-5.4, 1.62, -.9], fov: 32 }, { at: .1, glide: 40, pos: [-6.9, 1.62, -.75], look: [-5.4, 1.63, -.9], fov: 28 }], lt, t); }));
// 63-64 "good... finally someone interesting" (both): Aren's smile, then him against the wall of 001 faces
PS('F63', L(63), 'tower', (lt, t) => T_(lt, t, () => { MIND = 1.7; put(AR(), TOW, { p: [-5.4, 0, -.9], ry: 270, ex: 'sinister', talk: say(t, L(63), TEND - 2) }); camK(TOW, [{ at: 0, pos: [-6.6, 1.65, -.85], look: [-5.4, 1.66, -.9], fov: 22 }], lt, t, { push: .1 }); }));
PS('F64', L(64), 'tower', (lt, t) => T_(lt, t, () => { MIND = 0; put(AR(), TOW, { p: [-5.4, 0, -.9], ry: 270, ex: 'sinister', talk: say(t, L(64), L(65)) }); camK(TOW, [{ at: 0, pos: [-1.6, 1.3, 2.6], look: [-7.9, 1.8, -1.2], fov: 48 }, { at: .1, glide: 80, pos: [-3.0, 1.4, 1.2], look: [-7.9, 1.9, -1.2], fov: 44 }], lt, t); }));
// 65 end of season 1: the burning city, pulling away
PS('F65', L(65), 'sky', (lt, t) => T_(lt, t, () => { MIND = 0; camK(SKY, [{ at: 0, pos: [0, 26, 40], look: [0, 6, -40], fov: 50 }, { at: .1, glide: 80, pos: [0, 38, 66], look: [0, 8, -40], fov: 52 }], lt, t); }));
SHOTS.sort((a, b) => a.t0 - b.t0);
