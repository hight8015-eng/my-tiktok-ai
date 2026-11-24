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
const ZZ = -3.2, AZ0 = 8.4, AZ1 = 2.6;                    // Zero stands at z -14.2 facing the camera side; Aren walks from -8 to -11.3 (facing -z)
const AWALK6 = (t) => walkAlong(t, (u) => [0, lerp(AZ0, AZ1, clamp((u - 18.98) / 4.2))], { stride: .21, LK, s: AR().spec.s, t0: 18.98, id: 'aren' });
const AP = (t) => t < 23.1 ? { p: [0, 0, lerp(AZ0, AZ1, clamp((t - 18.98) / 4.2))], ry: 180, ...AWALK6(t) } : { p: [0, 0, AZ1], ry: 180 };
const ZP = (lt, extra = {}) => live(lt, 31, { p: [0, 0, ZZ], ry: 0, ex: 'stoic', ...extra }, .7);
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

// ---- EP6 v2: four Blender-baked sets (sets/ep6_*.glb, built by blender/make_ep6_sets.py), each with its own look
const SETS = {}; for (const [k, u, p] of [['plaza', 'sets/ep6_plaza.glb', [2000, 0, 0]], ['shrine', 'sets/ep6_shrine.glb', [2000, 0, 500]], ['scrap', 'sets/ep6_scrapyard.glb', [2000, 0, 1000]], ['sky', 'sets/ep6_skyline.glb', [2000, 0, 1500]]]) SETS[k] = await loadSet(scene, u, { pos: p, ink: true });
const PLZ = SETS.plaza.root, SHR = SETS.shrine.root, SCR = SETS.scrap.root, SKY = SETS.sky.root;
const nodeOf = (root, name) => { let f = null; root.traverse(o => { if (!f && o.name === name) f = o; }); return f; };
const BA = nodeOf(PLZ, 'bld_a'), BB = nodeOf(PLZ, 'bld_b');
const bldSplit = (k) => { if (BA) { BA.position.set(-1.8 * k, -.1 * k, 0); } if (BB) { BB.position.set(1.8 * k, -.7 * k, 0); } };   // the skeleton parts down the middle
const MICE = Array.from({ length: 16 }, (_, i) => { const s = Wd.glowSprite(i % 5 === 0 ? '#ff5a6a' : '#eaf2ff', .55, { opacity: 0 }); scene.add(s); return s; });
function p6resetAll() { p6reset(); Object.values(SETS).forEach(s => { s.root.visible = false; }); bldSplit(0); MICE.forEach(m => { m.material.opacity = 0; }); }
const RIGP = {
  plaza: { dir: [-.5, .6, .5], cel: .55, base: 1.02, key: ['#9fc0ff', .34], keySide: -1, fill: ['#ff9a4a', .22], top: ['#d8e8ff', .14], rim: ['#5fe8ff', .6], rimDir: [1, .3], rim2: ['#ff9a4a', .35], shadow: .15, rimW: .007 },
  shrine: { dir: [-.4, .5, .6], cel: .58, base: 1.0, key: ['#ffb060', .46], keySide: -1, fill: ['#5a6aff', .22], top: ['#ffd8a0', .12], rim: ['#ff3a5a', .6], rimDir: [1, .3], rim2: ['#9fb0ff', .35], shadow: .18, rimW: .007 },
  scrap: { dir: [-.5, .7, .4], cel: .55, base: 1.02, key: ['#cfeaff', .4], keySide: -1, fill: ['#2a8a94', .24], top: ['#e8f6ff', .14], rim: ['#ff8a3a', .6], rimDir: [1, .25], rim2: ['#5fe8ff', .3], shadow: .15, rimW: .007 } };
function setLight(key) {
  const R = SETS[key].root, W = (x, y, z) => R.localToWorld(V(x, y, z)); setRig(RIGP[key] || RIGP.plaza);
  if (key === 'plaza') { nightCity({ hemiI: 2.0, sunI: .9, fog: '#141a2e', fogN: 16, fogF: 80, stars: .3, moon: .5, glowAmt: .2 }); neonPt(0, W(-6, 6, 8), '#9fc0ff', 7, 14); neonPt(1, W(5, 3, -8), '#ffa04a', 5, 10); neonPt(2, W(0, 2.5, 4), '#5fe8ff', 3, 8); }
  else if (key === 'shrine') { nightCity({ hemiI: 1.8, sunI: .8, fog: '#171a36', fogN: 14, fogF: 70, stars: .4, moon: .8, glowAmt: .15 }); neonPt(0, W(-3.4, 1.6, -4), '#ffb35c', 6, 9); neonPt(1, W(3.4, 1.6, -4), '#ffb35c', 6, 9); neonPt(2, W(0, 3, -13), '#ff3a5a', 4, 10); }
  else if (key === 'scrap') { nightCity({ hemiI: 1.9, sunI: .8, fog: '#101c26', fogN: 12, fogF: 60, stars: .3, moon: .5, glowAmt: .15 }); neonPt(0, W(-9, 8, 11), '#cfeaff', 7, 16); neonPt(1, W(-6.5, 1.6, -1), '#ff8a3a', 6, 8); neonPt(2, W(9, 8, -10), '#cfeaff', 5, 14); }
  else nightCity({ hemiI: 1.8, sunI: .9, fog: '#0d1230', fogN: 30, fogF: 150, stars: .5, moon: .9, glowAmt: .25 });
  Wd.setShadowFocus(R.position.x, 1, R.position.z, 12); }
const PS = (id, t0, tr, key, fn, o = {}) => S(id, t0, tr, SETS[key].root, (lt, t) => { p6resetAll(); SETS[key].root.visible = true; setLight(key); fn(lt, t); }, { push: 0, rain: key === 'sky' ? .35 : (key === 'shrine' ? .4 : .5), ...o });
const ZPS = (lt, extra = {}) => live(lt, 31, { p: [0, 0, -8], ry: 0, ex: 'stoic', ...extra }, .7);          // Zero at the torii
const ZPC = (lt, extra = {}) => live(lt, 31, { p: [0, 0, -1], ry: 0, ex: 'stoic', ...extra }, .7);          // Zero in the scrapyard lane

// ======================================================================== shots (plaza)
PS('X06', 14.82, 'cut', 'plaza', (lt, t) => { MIND = 1.7; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ0], ry: 170, ex: 'suspicious' }, .8));
  camK(PLZ, [{ at: 0, pos: [.55, 1.62, AZ0 - 2.2], look: [0, 1.62, AZ0], fov: 34 }, { at: .1, glide: 40, pos: [.4, 1.62, AZ0 - 1.8], look: [0, 1.64, AZ0], fov: 31 }], lt, t); }, { push: 0 });
PS('X08', 18.98, 'cut', 'plaza', (lt, t) => { MIND = 2.4; put(AR(), PLZ, { ...AP(t), ex: 'calm' }); put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [-.5, 1.5, AZ0 + 3.2], look: [0, 1.5, AZ0 - 2.5], fov: 40 }, { at: .1, glide: 60, pos: [-.3, 1.4, AZ0 + 1.2], look: [0, 1.5, AZ0 - 4.5], fov: 38 }], lt, t); }, { push: 0 });
PS('X09', 20.34, 'cut', 'plaza', (lt, t) => { MIND = 1.4; put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); const d = U(lt - .5, .25); swordAt(ZR(), 160 - 70 * d, .1 + .12 * d); tintAt('#dfe8ff', Math.max(0, .35 * (1 - (lt - .75) * 3)) * (lt > .7 ? 1 : 0));
  camK(PLZ, [{ at: 0, pos: [-.7, 1.25, ZZ + 1.9], look: [.2, 1.1, ZZ], fov: 36 }, { at: .1, glide: 50, pos: [-.5, 1.2, ZZ + 1.6], look: [.2, 1.1, ZZ], fov: 30 }], lt, t, { kick: [[.75, .7]] }); }, { push: 0 });
PS('X10', 23.0, 'cut', 'plaza', (lt, t) => { MIND = 1.0; const r = eOut(clamp((lt - .4) / .5)), o = U(lt - .6, 1.4);
  FLOORCRACK.visible = FLOORCRACKD.visible = true; const L = 7.5 * r; for (const m of [FLOORCRACK, FLOORCRACKD]) { m.scale.set(m === FLOORCRACK ? 1 + 1.2 * o : .5 + 2.2 * o, L, 1); m.position.copy(PLZ.localToWorld(V(0, .04, AZ1 - L / 2 + 1))); } FLOORCRACK.material.opacity = .9 * (1 - .4 * o);
  dustAt(PLZ.localToWorld(V(0, .3, AZ1 + 1.6)), (lt - .5) / 1.4, 1.4);
  put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1 - 1.9], ry: 175, ex: 'shocked' }, .6));
  camK(PLZ, [{ at: 0, pos: [-1.0, 1.1, AZ1 + 4.9], look: [0, .2, AZ1 - .8], fov: 46 }, { at: .1, glide: 60, pos: [-.7, .9, AZ1 + 4.3], look: [0, .2, AZ1 - 1.2], fov: 42 }], lt, t, { kick: [[.45, .9]] }); }, { push: 0 });
PS('X11', 26.76, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 26.76, 29.1) })); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [-.55, 1.2, ZZ + 2.9], look: [0, 1.7, ZZ], fov: 38 }, { at: .2, glide: 40, pos: [-.4, 1.25, ZZ + 2.6], look: [0, 1.74, ZZ], fov: 34 }], lt, t); }, { push: 0 });
PS('X12', 29.5, 'cut', 'plaza', (lt, t) => { MIND = 1.0; put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 12 + 3 * Math.sin(lt * 2), 1);
  camK(PLZ, [{ at: 0, pos: [-.6, 1.5, ZZ + 1.9], look: [.15, 1.35, ZZ], fov: 36 }, { at: .1, glide: 40, pos: [-.5, 1.4, ZZ + 1.5], look: [.15, 1.3, ZZ], fov: 30 }], lt, t); }, { push: 0 });
PS('X13', 31.42, 'cut', 'plaza', (lt, t) => { MIND = 1.7; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 170, ex: 'calm', talk: say(t, 31.42, 34.7) }, .8));
  camK(PLZ, [{ at: 0, pos: [-.6, 1.62, AZ1 - 2.3], look: [0, 1.62, AZ1], fov: 34 }, { at: .2, glide: 50, pos: [-.4, 1.64, AZ1 - 1.9], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
PS('X14', 34.94, 'cut', 'plaza', (lt, t) => { MIND = 2.0; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 180, ex: 'focused', talk: say(t, 34.94, 37.5) }, .8)); put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [.9, 1.75, AZ1 + 1.7], look: [-.2, 1.6, ZZ + .6], fov: 36 }, { at: .2, glide: 60, pos: [.7, 1.72, AZ1 + 1.4], look: [-.1, 1.62, ZZ + .4], fov: 33 }], lt, t); }, { push: 0 });
PS('X15', 37.72, 'cut', 'plaza', (lt, t) => { MIND = 0.9; put(ZR(), PLZ, ZP(lt, { ex: lt < .9 ? 'stoic' : 'shocked', head: [0, 0, 0] }));
  camK(PLZ, [{ at: 0, pos: [.3, 1.78, ZZ + 1.9], look: [0, 1.74, ZZ], fov: 30 }, { at: .1, glide: 40, pos: [.2, 1.76, ZZ + 1.5], look: [0, 1.75, ZZ], fov: 26 }], lt, t, { kick: [[.9, .6]] }); }, { push: 0 });
PS('X16', 40.64, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 40.64, 42) })); swordAt(ZR(), 25, 1);
  camK(PLZ, [{ at: 0, pos: [-.7, 1.4, ZZ + 2.6], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [-.5, 1.45, ZZ + 2.3], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
PS('X17', 42.28, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 172, ex: 'stoic' }, .8));
  camK(PLZ, [{ at: 0, pos: [.5, 1.62, AZ1 - 2.1], look: [0, 1.62, AZ1], fov: 33 }], lt, t, { push: .3 }); }, { push: 0 });
PS('X19', 52.06, 'cut', 'plaza', (lt, t) => { MIND = 1.0; put(ZR(), PLZ, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 15 + 4 * U(lt, .6), 1);
  camK(PLZ, [{ at: 0, pos: [-.5, 1.3, ZZ + 1.8], look: [.2, 1.25, ZZ], fov: 34 }, { at: .1, glide: 50, pos: [-.4, 1.28, ZZ + 1.5], look: [.2, 1.25, ZZ], fov: 28 }], lt, t, { kick: [[.3, .4]] }); }, { push: 0 });
PS('X20', 53.84, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 53.84, 56.7) })); swordAt(ZR(), 20, 1);
  camK(PLZ, [{ at: 0, pos: [.6, 1.45, ZZ + 2.6], look: [0, 1.7, ZZ], fov: 36 }, { at: .2, glide: 60, pos: [.4, 1.5, ZZ + 2.2], look: [0, 1.72, ZZ], fov: 32 }], lt, t); }, { push: 0 });
PS('X21', 56.92, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 172, ex: lt < 1.6 ? 'stoic' : 'sly', talk: say(t, 56.92, 60.6) }, .8));
  camK(PLZ, [{ at: 0, pos: [-.5, 1.62, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .3, glide: 80, pos: [.5, 1.6, AZ1 - 1.9], look: [0, 1.64, AZ1], fov: 31 }], lt, t); }, { push: 0 });
PS('X22', 60.84, 'cut', 'plaza', (lt, t) => { MIND = 1.8; put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 15, 1); SGL.material.opacity = Math.min(1, lt * 1.2);
  camK(PLZ, [{ at: 0, pos: [.6, 1.0, ZZ + 3.2], look: [0, 1.5, ZZ], fov: 40 }, { at: .1, glide: 24, pos: [.3, .95, ZZ + 2.2], look: [0, 1.6, ZZ], fov: 34 }], lt, t); }, { push: 0 });
PS('X23', 62.08, 'cut', 'plaza', (lt, t) => { MIND = 1.0; const hit = .55, s = U(lt - .2, hit - .2, eIn); put(ZR(), PLZ, ZP(lt, { ex: 'angry', lean: lt > .2 ? 24 * s : 0, hR: [.3, .5, .1 + .3 * s] }));
  swordAt(ZR(), lt < .2 ? 15 : 15 + 160 * s, 1); if (lt > hit) { FLOORCRACK.visible = true; FLOORCRACK.material.opacity = Math.max(0, .9 - (lt - hit)); FLOORCRACK.scale.set(2.5, 6, 1); FLOORCRACK.position.copy(PLZ.localToWorld(V(0, .04, ZZ + 3))); impactAt(PLZ.localToWorld(V(0, .3, ZZ + .8)), (lt - hit) / .5, 1.3); dustAt(PLZ.localToWorld(V(0, .3, ZZ + 1)), (lt - hit) / 1.4, 1.6); }
  camK(PLZ, [{ at: 0, pos: [-1.1, .9, ZZ + 3.4], look: [0, 1.2, ZZ], fov: 42 }, { at: .1, glide: 50, pos: [-.8, .7, ZZ + 2.8], look: [0, .9, ZZ + .6], fov: 38 }], lt, t, { kick: [[hit, 1.2]] }); }, { push: 0 });
PS('X24', 64.26, 'cut', 'plaza', (lt, t) => { MIND = 2.4; const k = eOut(clamp((lt - .4) / 2.4)); bldSplit(k); put(ZR(), PLZ, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 175, 1);
  dustAt(PLZ.localToWorld(V(0, 1.5, ZZ - 5.6)), (lt - .4) / 2.6, 3.2); if (lt > .4 && lt < 1.4) cutFlash(PLZ, [0, 7, ZZ - 5.5], lt - .4, 2.6);
  camK(PLZ, [{ at: 0, pos: [-2.4, 1.0, ZZ + 4.6], look: [0, 6.5, ZZ - 8], fov: 62 }, { at: .1, glide: 90, pos: [-1.2, 1.2, ZZ + 3.4], look: [0, 6.0, ZZ - 8], fov: 58 }], lt, t, { kick: [[.4, 1.2]] }); }, { push: 0 });
PS('X25', 67.6, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 67.6, 69.9) })); swordAt(ZR(), 150, 1);
  camK(PLZ, [{ at: 0, pos: [.7, 1.4, ZZ + 2.4], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [.5, 1.45, ZZ + 2.1], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
PS('X26', 70.26, 'cut', 'plaza', (lt, t) => { MIND = 2.0; const u = clamp(lt / 2.2); put(ZR(), PLZ, ZP(lt, { ex: 'angry', ry: 0 })); swordAt(ZR(), 160, 1);
  put(AR(), PLZ, { p: [.7, 0, lerp(ZZ + 1.8, ZZ - 2.4, eIO(u))], ry: 180, ex: 'calm', ...walkAlong(t, (x) => [.7, lerp(ZZ + 1.8, ZZ - 2.4, eIO(clamp((x - 70.26) / 2.2)))], { stride: .21, LK, s: AR().spec.s, t0: 70.26, id: 'aren' }) });
  camK(PLZ, [{ at: 0, pos: [-1.9, 1.5, ZZ + 3.0], look: [.3, 1.5, ZZ - .6], fov: 40 }, { at: .1, glide: 70, pos: [-1.6, 1.5, ZZ + 2.2], look: [.5, 1.5, ZZ - 1.6], fov: 38 }], lt, t); }, { push: 0 });
PS('X27', 72.44, 'cut', 'plaza', (lt, t) => { MIND = 2.6; put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 165, 1);
  put(AR(), PLZ, { p: [.7, 0, lerp(ZZ - 2.4, ZZ - 9, U(lt, 3.3, eIO))], ry: 180, ex: 'sly', ...walkAlong(t, (x) => [.7, lerp(ZZ - 2.4, ZZ - 9, eIO(clamp((x - 72.44) / 3.3)))], { stride: .21, LK, s: AR().spec.s, t0: 72.44, id: 'aren' }) });
  camK(PLZ, [{ at: 0, pos: [-.4, 1.5, ZZ + 2.4], look: [.4, 1.5, ZZ - 3], fov: 42 }, { at: .1, glide: 100, pos: [-.2, 1.7, ZZ + 3.4], look: [.5, 1.4, ZZ - 7], fov: 44 }], lt, t); }, { push: 0 });
PS('X29', 79.02, 'cut', 'plaza', (lt, t) => { MIND = 2.4; bldSplit(1); put(ZR(), PLZ, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 165, 1); lightAt(PLZ.localToWorld(V(0, 1.7, ZZ + .6)), '#ff2a3a', 1.4, .8);
  camK(PLZ, [{ at: 0, pos: [-1.2, .9, ZZ + 5.4], look: [0, 1.7, ZZ], fov: 46 }, { at: .1, glide: 110, pos: [-.4, 1.0, ZZ + 4.2], look: [0, 1.9, ZZ], fov: 40 }], lt, t); }, { push: 0 });
PS('X30', 83.16, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 170, ex: lt < 1.2 ? 'focused' : 'sly' }, .8));
  camK(PLZ, [{ at: 0, pos: [-.5, 1.62, AZ1 - 2.2], look: [0, 1.62, AZ1], fov: 34 }, { at: .2, glide: 60, pos: [-.3, 1.63, AZ1 - 1.8], look: [0, 1.64, AZ1], fov: 30 }], lt, t); }, { push: 0 });

// ======================================================================== shots (other places)
// X01 "ถ้าผมต้องสู้กับผู้ชายคนนี้ตรง ๆ… ผมตายแน่": plaza, wide and high: two tiny figures under the unfinished tower, then a push to Aren's face
PS('X01', 0, 'cut', 'plaza', (lt, t) => { MIND = 1.8; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ1], ry: 180, ex: lt < 2.6 ? 'calm' : 'focused' }, .7)); put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [4.5, 7.5, 13], look: [0, 3.4, -5], fov: 46 }, { at: 1.6, glide: 70, pos: [-.9, 1.7, AZ1 - 2.4], look: [0, 1.62, AZ1], fov: 34 }], lt, t); });
// X02 "ชื่อของเขาคือเซโร่": the shrine court, Zero in front of the red torii (low angle, lantern light)
PS('X02', 4.42, 'cut', 'shrine', (lt, t) => { MIND = 2.0; put(ZR(), SHR, ZPS(lt)); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [-2.2, .6, -3.6], look: [0, 1.8, -8], fov: 44 }, { at: .1, glide: 48, pos: [-1.3, .8, -4.6], look: [0, 1.85, -8], fov: 38 }], lt, t); });
// X03 "นักดาบที่ตัดผ่านได้ทุกสิ่ง ถึงระดับอะตอม": the scrapyard, a steel pipe stands before Zero; one stroke and it parts; sparks
PS('X03', 6.08, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const k = U(lt - 1.3, .7), sw = U(lt - 1.15, .14); put(ZR(), SCR, ZPC(lt, { ex: 'stoic' })); swordAt(ZR(), 15 + 130 * Math.sin(Math.PI * sw), 1);
  split(PIPE, SCR, [1.7, 0, -.4], k, .22, .1); cutFlash(SCR, [1.7, 1.0, -.4], lt - 1.3, 1.1);
  if (lt > 1.3) for (let i = 0; i < 8; i++) sparkAt(SCR.localToWorld(V(1.7 + (hs(i) - .5) * .3, .9 + hs(i + 5) * .4, -.4)), 1 - clamp((lt - 1.3) / 1.6), .5);
  camK(SCR, [{ at: 0, pos: [4.2, 1.4, 2.6], look: [1.5, 1.0, -.6], fov: 40 }, { at: .1, glide: 90, pos: [3.4, 1.1, 1.4], look: [1.6, 1.0, -.5], fov: 32 }], lt, t, { kick: [[1.3, .6]] }); });
// X04 "ไม่มีเกราะไหนกันได้": an armour plate on the rack parts
PS('X04', 10.3, 'cut', 'scrap', (lt, t) => { MIND = 1.2; const k = U(lt - .5, .5); put(ZR(), SCR, ZPC(lt)); swordAt(ZR(), 15 + 150 * Math.sin(Math.PI * U(lt - .4, .14)), 1); split(PLATE, SCR, [1.5, 1.0, -.3], k, .3, .05); cutFlash(SCR, [1.5, 1.28, -.3], lt - .5, .6);
  camK(SCR, [{ at: 0, pos: [1.5, 1.6, 1.5], look: [1.5, 1.28, -.3], fov: 32 }, { at: .1, glide: 60, pos: [1.5, 1.45, 1.0], look: [1.5, 1.28, -.3], fov: 28 }], lt, t, { kick: [[.5, .5]] }); });
// X05 "ไม่มีอาวุธไหนรับคมดาบเขาได้": a bundle of steel bars parts; wide with the whole yard
PS('X05', 11.92, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const k = U(lt - 1.6, .5); put(ZR(), SCR, ZPC(lt)); swordAt(ZR(), 15 + 150 * Math.sin(Math.PI * U(lt - 1.5, .14)), 1); split(BAR, SCR, [1.3, 0, -.3], k, .2, .08); cutFlash(SCR, [1.3, .8, -.3], lt - 1.6, .8);
  camK(SCR, [{ at: 0, pos: [-4.5, 2.6, 6], look: [.6, 1.0, -1.5], fov: 50 }, { at: .1, glide: 100, pos: [-3.2, 1.9, 4.2], look: [.9, 1.0, -.8], fov: 40 }], lt, t, { kick: [[1.6, .5]] }); });
// X07 "เขาไม่เคยเข้าร่วมกับกลุ่มไหนเลย": the shrine court, Zero alone at the torii, lanterns, rain; the camera drifts in from the far end
PS('X07', 15.82, 'cut', 'shrine', (lt, t) => { MIND = 2.6; put(ZR(), SHR, ZPS(lt)); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [3.2, 3.4, 9], look: [0, 1.5, -8], fov: 46 }, { at: .2, glide: 130, pos: [1.2, 2.0, 1], look: [0, 1.6, -8], fov: 40 }], lt, t); });
// X18a/b/c "ทำไมคนที่แข็งแกร่งขนาดนี้ ถึงรับงานสังหาร โดยไม่เคยถามว่าใครอยู่เบื้องหลัง": three places in three beats (plaza circle, scrapyard, shrine)
PS('X18a', 43.36, 'cut', 'plaza', (lt, t) => { MIND = 2.0; put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 15, 1); const a = -.8 + .9 * U(lt, 3.5, eSine); camK(PLZ, [{ at: 0, pos: [3.4 * Math.sin(a), 1.5, ZZ + 3.4 * Math.cos(a)], look: [0, 1.5, ZZ], fov: 38 }], lt, t, { push: 0 }); });
PS('X18b', 46.9, 'cut', 'scrap', (lt, t) => { MIND = 1.8; put(ZR(), SCR, ZPC(lt, { ex: 'stoic', ry: 20 })); swordAt(ZR(), 15, 1);
  camK(SCR, [{ at: 0, pos: [-6, 2.4, 6.5], look: [.5, 1.2, -1.5], fov: 50 }, { at: .1, glide: 80, pos: [-5, 2.0, 5], look: [.5, 1.3, -1.2], fov: 44 }], lt, t); });
PS('X18c', 49.6, 'cut', 'shrine', (lt, t) => { MIND = 1.8; put(ZR(), SHR, ZPS(lt, { ry: 180 })); swordAt(ZR(), 15, 1);
  camK(SHR, [{ at: 0, pos: [-2.6, 1.6, -3.2], look: [0, 1.7, -8], fov: 42 }, { at: .1, glide: 70, pos: [-1.8, 1.5, -4.2], look: [0, 1.7, -8], fov: 38 }], lt, t); });
// X28 "วันนั้น ผมไม่ได้ได้พันธมิตรมา": Aren alone under the torii, lantern light, rain
PS('X28', 76.16, 'cut', 'shrine', (lt, t) => { MIND = 2.0; put(AR(), SHR, live(lt, 1, { p: [0, 0, -3.6], ry: 0, ex: 'calm' }, .8));
  camK(SHR, [{ at: 0, pos: [1.0, 1.55, -.6], look: [0, 1.6, -3.6], fov: 36 }, { at: .2, glide: 90, pos: [.5, 1.6, -1.2], look: [0, 1.62, -3.6], fov: 33 }], lt, t); });
// X31 "มีคนกำลังใช้นักโทษทั้งเมือง เป็นหนูทดลอง": the maze city from high above: small lights run the streets (the mice), red eyes watch from the towers
PS('X31', 85.9, 'cut', 'sky', (lt, t) => { MIND = 0;
  MICE.forEach((m, i) => { const ph = i * 1.7, x = Math.sin(t * .35 + ph) * 18 + Math.sin(t * .8 + ph * 2) * 3, z = Math.cos(t * .27 + ph * .8) * 18; m.position.copy(SKY.localToWorld(V(x, .9, z))); m.material.opacity = .9 * clamp(lt / .6); });
  camK(SKY, [{ at: 0, pos: [0, 30, 34], look: [0, 0, -2], fov: 50 }, { at: .1, glide: 150, pos: [-6, 17, 24], look: [0, 3, -4], fov: 52 }], lt, t); });
SHOTS.sort((a, b) => a.t0 - b.t0);   // the shots were written place by place: keep them in time order
