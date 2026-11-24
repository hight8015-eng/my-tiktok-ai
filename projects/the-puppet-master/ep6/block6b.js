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
const SGL = Wd.glowSprite('#cfe0ff', .8, { opacity: 0 }); SWORD.add(SGL);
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

// ---- EP6 v2: four Blender-baked sets (sets/ep6_*.glb, built by blender/make_ep6_sets.py), each with its own look
const SETS = {}; for (const [k, u, p] of [['plaza', 'sets/ep6_plaza.glb', [2000, 0, 0]], ['shrine', 'sets/ep6_shrine.glb', [2000, 0, 500]], ['scrap', 'sets/ep6_scrapyard.glb', [2000, 0, 1000]], ['sky', 'sets/ep6_skyline.glb', [2000, 0, 1500]]]) SETS[k] = await loadSet(scene, u, { pos: p, ink: true });
const PLZ = SETS.plaza.root, SHR = SETS.shrine.root, SCR = SETS.scrap.root, SKY = SETS.sky.root;
const nodeOf = (root, name) => { let f = null; root.traverse(o => { if (!f && o.name === name) f = o; }); return f; };
const BA = nodeOf(PLZ, 'bld_a'), BB = nodeOf(PLZ, 'bld_b');
const bldSplit = (k) => { if (BA) { BA.position.set(-1.8 * k, -.1 * k, 0); } if (BB) { BB.position.set(1.8 * k, -.7 * k, 0); } };   // the skeleton parts down the middle
const MICE = Array.from({ length: 16 }, (_, i) => { const s = Wd.glowSprite(i % 5 === 0 ? '#ff5a6a' : '#eaf2ff', .55, { opacity: 0 }); scene.add(s); return s; });
function p6resetAll() { p6reset(); SMEARS.forEach(s => { s.visible = false; }); Object.values(SETS).forEach(s => { s.root.visible = false; }); bldSplit(0); MICE.forEach(m => { m.material.opacity = 0; }); }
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
// ---- v3 sword: it is HELD by the hand (engine attachHeld = a "Child Of" constraint: it follows the real hand every frame, with inertia lag).
//      rot = orientation relative to the hand (deg); the blade runs along the sword's local +y.
const SWORD_BASE = [0, 0, 0];
function swordAt(C, a = 15, len = 1, o = {}) {
  // old calls pass a = 15 (held low) or 160+ (pointing down): mapped to a relaxed low carry / a point-down carry. raw:true passes the angle through (180 = the blade continues the forearm line, 150 = tilted forward 30 deg)
  const rx = o.raw ? a : (a < 60 ? 148 : 172);
  C._hold = { R: { obj: SWORD, off: o.off || [0, -.02, 0], rot: [rx, o.ry ?? 0, o.rz ?? 0], wrist: o.wrist || 0, mass: o.mass ?? .35, noClip: o.noClip ?? false } };
  SWORD.visible = len > .02; BLADE.scale.set(3.4, len, 2.2); BLADE.position.y = .1 + .52 * len; SGL.position.set(0, .1 + 1.04 * len, 0); SGL.material.opacity = o.glow ?? .35 * Math.min(1, len); }
// ---- slash effects, from the references: a crescent that appears at full size in 1-2 frames, white core + cyan edge, thick in the middle and tapered, gone in ~4 frames
const SMEARS = [];
function mkSmear() { const N = 40, g = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 2 * 3), uv = new Float32Array((N + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= N; i++) { uv.set([i / N, -1, i / N, 1], i * 4); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uHead: { value: 1 }, uTail: { value: 0 }, uCol: { value: new THREE.Color('#4fd8ff') }, uA: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uHead, uTail, uA; uniform vec3 uCol; varying vec2 vUv; void main(){ float u = vUv.x, c = 1. - abs(vUv.y); float w = smoothstep(uTail - .02, uTail + .12, u) * (1. - smoothstep(uHead - .06, uHead, u)); if (w * c < .01) discard; vec3 col = mix(uCol, vec3(1.), smoothstep(.25, .8, c)); gl_FragColor = vec4(col * (.55 + c * 1.3), w * pow(c, .55) * uA); }' }));
  m.frustumCulled = false; m.renderOrder = 12; m.userData.noInk = true; m.userData.outlineParameters = { visible: false, keepAlive: true }; m.visible = false; postScene.add(m); SMEARS.push(m); return m; }
for (let i = 0; i < 4; i++) mkSmear();
// smear(i, set, local centre, radius (m), arc a0..a1 (deg, in the screen plane), roll (deg), age (s since the stroke started), thickness (m), colour): the stroke draws in over `draw` s, the tail leaves after `hold` s
function smear(i, set, c, R, a0, a1, roll, age, th = .22, col = '#4fd8ff', draw = .06, life = .2) {
  const m = SMEARS[i]; if (age < 0 || age > life + .02) { m.visible = false; return; } m.visible = true; m.material.uniforms.uCol.value.set(col);
  m.material.uniforms.uHead.value = Math.min(1.02, age / draw); m.material.uniforms.uTail.value = Math.max(0, (age - draw * .6) / (life - draw * .6)); m.material.uniforms.uA.value = 1 - Math.max(0, (age - life * .6) / (life * .4)) * .6;
  const p = m.geometry.attributes.position, N = 40; for (let k = 0; k <= N; k++) { const u = k / N, a = (a0 + (a1 - a0) * u) * D2R, w = th * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), .7), r1 = R - w / 2, r2 = R + w / 2; p.setXYZ(k * 2, Math.cos(a) * r1, Math.sin(a) * r1, 0); p.setXYZ(k * 2 + 1, Math.cos(a) * r2, Math.sin(a) * r2, 0); }
  p.needsUpdate = true; m.position.copy(set.localToWorld(V(...c))); m.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll * D2R)); }
// hit-stop: the action holds on the contact frame for `dur` s (the camera keeps running)
const HST = (lt, hit, dur = .1) => lt < hit ? lt : (lt < hit + dur ? hit : lt - dur);

// ---- slash pose: wind-up (slow, body coils) -> apex hold -> strike (3 frames, accelerating) -> [hit-stop is done by the caller with HST] -> follow-through (overshoot, settle)
// K: a (wind-up start) b (strike start) c (impact) e (end of follow-through); rest/apex/to/rest2 = hand targets [x, y, z] in torso space; lean* / hip* / tw* = body at apex (A) and at impact (B)
function slashPose(lt, K) {
  const rest = K.rest || [.3, .2, .07], u1 = clamp((lt - K.a) / (K.b - K.a)), u2 = clamp((lt - K.b) / (K.c - K.b)), u3 = clamp((lt - K.c) / (K.e - K.c)); let h, lean, hip, tw;
  if (lt < K.b) { const u = eIO(u1); h = lp(rest, K.apex, u); lean = lerp(0, K.leanA, u); hip = lerp(0, K.hipA ?? 0, u); tw = lerp(0, K.twA ?? 0, u); if (u1 >= 1) h = h.map((v, i) => v + (i === 1 ? .012 : .008) * Math.sin(lt * 61 + i)); }
  else if (lt < K.c) { const u = u2 * u2 * (1.4 - .4 * u2); h = lp(K.apex, K.to, u); h[1] += (K.arc ?? 0) * Math.sin(Math.PI * u); lean = lerp(K.leanA, K.leanB, u); hip = lerp(K.hipA ?? 0, K.hipB ?? 0, u); tw = lerp(K.twA ?? 0, K.twB ?? 0, u); }
  else { const u = eOut(u3); h = lp(K.to, K.rest2 || rest, u * .75); lean = lerp(K.leanB, K.leanB * .3, u); hip = lerp(K.hipB ?? 0, 0, u); tw = lerp(K.twB ?? 0, 0, u); }
  const P = { hR: h, lean, hipY: hip, twist: tw }; if (K.two) { const S = [.22, .72, 0], d = [h[0] - S[0], h[1] - S[1], h[2] - S[2]], L = Math.hypot(...d) || 1, g = K.grip ?? .13; P.hL = [h[0] - d[0] / L * g - .02, h[1] - d[1] / L * g, h[2] - d[2] / L * g]; } return P; }
const flash = (lt, c, a = .5, d = .1) => tintAt('#eaf2ff', lt >= c && lt < c + d ? a * (1 - (lt - c) / d) : 0);
// scabbard for the draw: a dark sheath at Zero's hip (screen-right), mouth at M, running along +x; the blade hides inside it
const SCAB = group({ parent: scene }); SCAB.visible = false; mesh(rbox(1.12, .055, .055), toon('#14101c'), { p: [.56, 0, 0], parent: SCAB, cast: false }); mesh(rbox(.05, .075, .075), toon('#c9a24a'), { p: [.01, 0, 0], parent: SCAB, cast: false }); mesh(rbox(.06, .05, .05), toon('#b3262e'), { p: [.5, 0, 0], parent: SCAB, cast: false });

// ---- blade smear: the band between the blade's middle and its tip, swept along the SAME hand path slashPose drives (so the arc always matches the stroke and its direction)
function bladeSmear(i, C, K, lt, o = {}) {
  const m = SMEARS[i], life = o.life ?? .24, draw = o.draw ?? .06, age = lt - K.b; if (age < 0 || age > life + .02) { m.visible = false; return; } m.visible = true; m.quaternion.identity(); m.position.set(0, 0, 0);
  scene.updateMatrixWorld(true); const N = 40, p = m.geometry.attributes.position, sh = C.aR.up.getWorldPosition(V()), reach = o.reach ?? 1.05, inner = o.inner ?? .42, th = o.th ?? 1;
  for (let k = 0; k <= N; k++) { const u = k / N, tau = K.b + (K.c - K.b) * u, hh = slashPose(tau, K).hR, hw_ = C.torso.localToWorld(V(hh[0], hh[1], hh[2])), d = hw_.clone().sub(sh).normalize(), tip = hw_.clone().addScaledVector(d, reach), base = hw_.clone().addScaledVector(d, reach * inner), w = th * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), .55) + .02;
    const b2 = tip.clone().lerp(base, w); p.setXYZ(k * 2, b2.x, b2.y, b2.z); p.setXYZ(k * 2 + 1, tip.x, tip.y, tip.z); }
  p.needsUpdate = true; const U_ = m.material.uniforms; U_.uCol.value.set(o.col ?? '#4fd8ff'); U_.uHead.value = Math.min(1.02, age / draw); U_.uTail.value = Math.max(0, (age - draw * .6) / (life - draw * .6)); U_.uA.value = 1 - Math.max(0, (age - life * .6) / (life * .4)) * .6; }

// ---- soft light shafts (additive cones) from the floodlights / the shrine hall door: depth like the references (light shafts + haze)
function shaft(root, a, b, r, col, op) {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(.08, r, len, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  m.position.copy(A.clone().add(B).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); m.userData.noInk = true; m.userData.outlineParameters = { visible: false, keepAlive: true }; m.renderOrder = 3; root.add(m); return m; }
shaft(PLZ, [-14, 9, 4], [-3, 0, -2], 2.6, '#bfdcff', .075); shaft(PLZ, [14, 9, 4], [3, 0, -2], 2.6, '#bfdcff', .075); shaft(PLZ, [0, 9, 12], [0, 0, 3], 2.2, '#ffd8a0', .06);
shaft(SCR, [-9, 8, 11], [-2, 0, 3], 2.4, '#cfeaff', .08); shaft(SCR, [9, 8, -10], [2, 0, -3], 2.4, '#cfeaff', .08); shaft(SCR, [-1.5, 4.6, -6], [-1.5, 0, -6], 1.6, '#ffcf90', .07);
shaft(SHR, [0, 2.4, -24.6], [0, 0, -14], 3.2, '#ffcf90', .09); shaft(SHR, [-3.4, 1.6, 4], [-3.4, 0, 4], .9, '#ffb35c', .07); shaft(SHR, [3.4, 1.6, 4], [3.4, 0, 4], .9, '#ffb35c', .07);

// ======================================================================== shots (plaza)
PS('X06', 14.82, 'cut', 'plaza', (lt, t) => { MIND = 1.7; put(AR(), PLZ, live(lt, 1, { p: [0, 0, AZ0], ry: 170, ex: 'suspicious' }, .8));
  camK(PLZ, [{ at: 0, pos: [.55, 1.62, AZ0 - 2.2], look: [0, 1.62, AZ0], fov: 34 }, { at: .1, glide: 40, pos: [.4, 1.62, AZ0 - 1.8], look: [0, 1.64, AZ0], fov: 31 }], lt, t); }, { push: 0 });
PS('X08', 18.98, 'cut', 'plaza', (lt, t) => { MIND = 2.4; put(AR(), PLZ, { ...AP(t), ex: 'calm' }); put(ZR(), PLZ, ZP(lt)); swordAt(ZR(), 15, 1);
  camK(PLZ, [{ at: 0, pos: [-.5, 1.5, AZ0 + 3.2], look: [0, 1.5, AZ0 - 2.5], fov: 40 }, { at: .1, glide: 60, pos: [-.3, 1.4, AZ0 + 1.2], look: [0, 1.5, AZ0 - 4.5], fov: 38 }], lt, t); }, { push: 0 });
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
PS('X25', 67.6, 'cut', 'plaza', (lt, t) => { MIND = 1.6; put(ZR(), PLZ, ZP(lt, { ex: 'angry', talk: say(t, 67.6, 69.9) })); swordAt(ZR(), 150, 1);
  camK(PLZ, [{ at: 0, pos: [.7, 1.4, ZZ + 2.4], look: [0, 1.68, ZZ], fov: 36 }, { at: .2, glide: 40, pos: [.5, 1.45, ZZ + 2.1], look: [0, 1.7, ZZ], fov: 32 }], lt, t); }, { push: 0 });
PS('X26', 70.26, 'cut', 'plaza', (lt, t) => { MIND = 2.0; const u = clamp(lt / 2.2); put(ZR(), PLZ, ZP(lt, { ex: 'angry', ry: 0 })); swordAt(ZR(), 160, 1);
  put(AR(), PLZ, { p: [.7, 0, lerp(ZZ + 1.8, ZZ - 2.4, eIO(u))], ry: 180, ex: 'calm', ...walkAlong(t, (x) => [.7, lerp(ZZ + 1.8, ZZ - 2.4, eIO(clamp((x - 70.26) / 2.2)))], { stride: .21, LK, s: AR().spec.s, t0: 70.26, id: 'aren' }) });
  camK(PLZ, [{ at: 0, pos: [-1.9, 1.5, ZZ + 3.0], look: [.3, 1.5, ZZ - .6], fov: 40 }, { at: .1, glide: 70, pos: [-1.6, 1.5, ZZ + 2.2], look: [.5, 1.5, ZZ - 1.6], fov: 38 }], lt, t); }, { push: 0 });
PS('X27', 72.44, 'cut', 'plaza', (lt, t) => { MIND = 2.6; put(ZR(), PLZ, ZP(lt, { ex: 'stoic' })); swordAt(ZR(), 165, 1);
  put(AR(), PLZ, { p: [.7, 0, lerp(ZZ - 2.4, ZZ - 9, U(lt, 3.3, eIO))], ry: 180, ex: 'sly', ...walkAlong(t, (x) => [.7, lerp(ZZ - 2.4, ZZ - 9, eIO(clamp((x - 72.44) / 3.3)))], { stride: .21, LK, s: AR().spec.s, t0: 72.44, id: 'aren' }) });
  camK(PLZ, [{ at: 0, pos: [-.4, 1.5, ZZ + 2.4], look: [.4, 1.5, ZZ - 3], fov: 42 }, { at: .1, glide: 100, pos: [-.2, 1.7, ZZ + 3.4], look: [.5, 1.4, ZZ - 7], fov: 44 }], lt, t); }, { push: 0 });
PS('X29', 79.02, 'cut', 'plaza', (lt, t) => { MIND = 2.4; split(BLD, PLZ, [0, 0, ZZ - 8], 1, 1.7, .6); put(ZR(), PLZ, ZP(lt, { ex: 'angry' })); swordAt(ZR(), 165, 1); lightAt(PLZ.localToWorld(V(0, 1.7, ZZ + .6)), '#ff2a3a', 1.4, .8);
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
   // the shots were written place by place: keep them in time order


// ======================================================================== the sword shots (v3): sword in the hand, real slash
// X03 "นักดาบที่ตัดผ่านได้ทุกสิ่ง ถึงระดับอะตอม": scrapyard, a steel pipe; Zero's horizontal slash across the body; crescent smear; pipe parts at the cut
PS('X03', 6.08, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const K = { a: .2, b: .85, c: .97, e: 2.2, hs: .1, rest: [.3, .2, .07], apex: [-.4, .6, -.08], to: [.5, .55, .5], arc: .06, leanA: -8, leanB: 18, twA: -22, twB: 24, hipB: -.05, two: true }, L = HST(lt, K.c, K.hs), cut = lt - K.c;
  put(ZR(), SCR, ZPC(L, { ex: L < K.b ? 'focused' : 'angry', ...slashPose(L, K) })); swordAt(ZR(), 168, 1, { raw: true, mass: .5 }); const k = U(cut - .02, .6); split(PIPE, SCR, [1.15, 0, -.3], k, .22, .1); if (cut > 0) { cutFlash(SCR, [1.15, 1.0, -.3], cut, 1.1); for (let i = 0; i < 8; i++) sparkAt(SCR.localToWorld(V(1.15 + (hs(i) - .5) * .3, .9 + hs(i + 5) * .4, -.3)), 1 - clamp(cut / 1.4), .5); }
  camK(SCR, [{ at: 0, pos: [-.9, 1.4, 3.6], look: [.6, 1.1, -.4], fov: 44 }, { at: .1, glide: 90, pos: [-.6, 1.3, 3.0], look: [.6, 1.1, -.4], fov: 40 }], lt, t, { kick: [[K.c + K.hs, .8]] });
  bladeSmear(0, ZR(), K, lt, { col: '#4fd8ff', th: 1 }); bladeSmear(1, ZR(), K, lt - .02, { col: '#ffffff', th: .55, reach: 1.02 }); flash(lt, K.c + K.hs, .45); });
// X04 "ไม่มีเกราะไหนกันได้": a plate on the rack; a rising diagonal slash
PS('X04', 10.3, 'cut', 'scrap', (lt, t) => { MIND = 1.2; const K = { a: .05, b: .5, c: .6, e: 1.6, hs: .1, rest: [.3, .2, .07], apex: [-.35, -.1, .15], to: [.5, 1.0, .35], arc: -.05, leanA: 10, leanB: -6, twA: -24, twB: 26, hipA: -.08, hipB: .02, two: true }, L = HST(lt, K.c, K.hs), cut = lt - K.c;
  put(ZR(), SCR, ZPC(L, { ex: 'angry', ...slashPose(L, K) })); swordAt(ZR(), 168, 1, { raw: true, mass: .5 }); split(PLATE, SCR, [1.15, 1.0, -.3], U(cut - .02, .45), .3, .05); if (cut > 0) cutFlash(SCR, [1.15, 1.28, -.3], cut, .7);
  camK(SCR, [{ at: 0, pos: [.2, .55, 2.9], look: [.9, 1.25, -.3], fov: 44 }, { at: .1, glide: 60, pos: [.5, .75, 2.4], look: [.9, 1.25, -.3], fov: 38 }], lt, t, { kick: [[K.c + K.hs, .6]] });
  bladeSmear(0, ZR(), K, lt, { col: '#4fd8ff', th: 1 }); bladeSmear(1, ZR(), K, lt - .025, { col: '#ffffff', th: .5 }); flash(lt, K.c + K.hs, .35); });
// X05 "ไม่มีอาวุธไหนรับคมดาบเขาได้": a bundle of steel bars; a wide horizontal slash, the whole yard in frame
PS('X05', 11.92, 'cut', 'scrap', (lt, t) => { MIND = 1.4; const K = { a: .3, b: 1.1, c: 1.22, e: 2.6, hs: .12, rest: [.3, .2, .07], apex: [.6, .55, .25], to: [-.5, .45, .5], arc: .04, leanA: -4, leanB: 22, twA: 28, twB: -30, hipB: -.06, two: true }, L = HST(lt, K.c, K.hs), cut = lt - K.c;
  put(ZR(), SCR, ZPC(L, { ex: L < K.b ? 'focused' : 'angry', ...slashPose(L, K) })); swordAt(ZR(), 168, 1, { raw: true, mass: .5 }); split(BAR, SCR, [1.15, 0, -.3], U(cut - .02, .5), .2, .08); if (cut > 0) cutFlash(SCR, [1.15, .8, -.3], cut, .8);
  camK(SCR, [{ at: 0, pos: [-3.6, 2.2, 5.2], look: [.6, 1.0, -1.0], fov: 50 }, { at: .1, glide: 100, pos: [-2.8, 1.8, 4.0], look: [.7, 1.0, -.8], fov: 42 }], lt, t, { kick: [[K.c + K.hs, .8]] });
  bladeSmear(0, ZR(), K, lt, { col: '#4fd8ff', th: 1, reach: 1.1 }); bladeSmear(1, ZR(), K, lt - .03, { col: '#ffffff', th: .5 }); flash(lt, K.c + K.hs, .4); });
// X09 "เขาชักดาบออกมาแค่นิดเดียว": a real draw: the scabbard at his hip, his hand on the hilt pulls the blade out a hand's width, a flash
PS('X09', 20.34, 'cut', 'plaza', (lt, t) => { MIND = 1.0; const d = U(lt - .5, .25, eOut), C = ZR(), e = .02 + .16 * d; put(C, PLZ, ZP(lt, { ex: 'stoic', hR: [.1, .3, .28], lean: 3 * d })); scene.updateMatrixWorld(true);
  const M = C.torso.localToWorld(V(.2, .32, .3)), H = V(M.x - (e + .1), M.y, M.z); SCAB.visible = true; SCAB.position.copy(M);
  const hr = C.torso.worldToLocal(H.clone()); put(C, PLZ, ZP(lt, { ex: 'stoic', hR: [hr.x, hr.y, hr.z], lean: 3 * d })); scene.updateMatrixWorld(true);
  C._hold = null; SWORD.visible = true; SWORD.position.copy(H); SWORD.rotation.set(0, 0, -Math.PI / 2 + .05); SWORD.scale.setScalar(1); BLADE.scale.set(2, 1, 1.6); BLADE.scale.y = 1; BLADE.position.y = .62; SGL.position.set(0, .1, 0); SGL.material.opacity = Math.min(.5, e * 3);
  tintAt('#dfe8ff', lt > .75 ? Math.max(0, .3 * (1 - (lt - .75) * 3)) : 0);
  camK(PLZ, [{ at: 0, pos: [-1.0, 1.25, ZZ + 3.8], look: [.05, 1.2, ZZ + .3], fov: 38 }, { at: .1, glide: 50, pos: [-.7, 1.2, ZZ + 3.2], look: [.1, 1.15, ZZ + .3], fov: 33 }], lt, t, { kick: [[.75, .6]] }); });
// X10 "พื้นคอนกรีตตรงหน้าผม แยกเป็นสองซีกทันที": the crack runs from Zero's blade toward Aren; Aren senses it, crouches and leaps sideways out of its path, lands and recoils
PS('X10', 23.0, 'cut', 'plaza', (lt, t) => { MIND = 1.0; const c0 = .5, r = eOut(clamp((lt - c0) / .85)), o = U(lt - c0 - .3, 1.6), L = 9 * r, AZd = AZ1 + 2.4;
  FLOORCRACK.visible = FLOORCRACKD.visible = lt > c0; for (const m of [FLOORCRACK, FLOORCRACKD]) { m.scale.set(m === FLOORCRACK ? .8 + 1.2 * o : .35 + 1.5 * o, L, 1); m.position.copy(PLZ.localToWorld(V(0, .04, ZZ + .8 + L / 2))); } FLOORCRACK.material.opacity = .92 * (1 - .35 * o);
  const jt = 1.35, du = clamp((lt - jt) / .42), hop = Math.sin(Math.PI * du), x = -1.7 * eOut(du), cr = U(lt - (jt - .35), .3) * (lt < jt ? 1 : 0), land = U(lt - jt - .42, .6), arms = lt > jt - .1 && lt < jt + .6;
  put(AR(), PLZ, live(lt, 1, { p: [x, .45 * hop, AZd], ry: 180 - 30 * eOut(du), ex: lt < jt - .35 ? 'focused' : (lt < jt + .5 ? 'shocked' : 'calm'), hipY: -.1 * cr + (lt > jt + .42 ? -.06 * (1 - land) : 0), lean: 16 * cr - 10 * hop + (lt > jt + .42 ? 12 * (1 - land) : 0), side: -10 * du, ...(arms ? { hR: [.55, .55 + .3 * hop, .1], hL: [-.5, .5 + .25 * hop, .1] } : {}) }, .6));
  dustAt(PLZ.localToWorld(V(0, .3, AZd - .2)), (lt - jt - .35) / 1.2, 1.3); if (lt > jt + .4) dustAt(PLZ.localToWorld(V(-1.7, .2, AZd)), (lt - jt - .42) / .9, .8); if (lt > c0) shockAt(PLZ.localToWorld(V(0, .1, ZZ + 1)), (lt - c0) / .9, .5, '#ffb070');
  camK(PLZ, [{ at: 0, pos: [2.6, 2.8, AZd + 6.2], look: [-.8, .4, AZd - .8], fov: 54 }, { at: .1, glide: 60, pos: [2.2, 2.5, AZd + 5.6], look: [-.8, .4, AZd - .8], fov: 52 }], lt, t, { kick: [[c0, .9], [jt + .42, .6]] }); });
// X23 "เซโร่ฟันดาบลงบนพื้น": the chop, seen from the side: coil back, hold at the top, a 3-frame strike, hit-stop, the floor splits, follow-through
PS('X23', 62.08, 'cut', 'plaza', (lt, t) => { MIND = 1.0; const K = { a: .3, b: 1.1, c: 1.22, e: 2.1, hs: .12, rest: [.3, .2, .07], apex: [.1, 1.08, -.28], to: [.06, .02, .62], arc: .12, leanA: -16, leanB: 30, hipA: .03, hipB: -.11, two: true }, L = HST(lt, K.c, K.hs), ct = lt - K.c;
  put(ZR(), PLZ, ZP(L, { ex: L < K.b ? 'focused' : 'angry', ...slashPose(L, K) })); swordAt(ZR(), 168, 1, { raw: true, mass: .6 });
  if (ct > 0) { FLOORCRACK.visible = true; FLOORCRACK.material.opacity = Math.max(0, .95 - ct * .6); FLOORCRACK.scale.set(.5 + 2.4 * clamp(ct / .5), 7 * clamp(ct / .25), 1); FLOORCRACK.position.copy(PLZ.localToWorld(V(0, .04, ZZ + .6 + 3.5 * clamp(ct / .25)))); impactAt(PLZ.localToWorld(V(0, .3, ZZ + .8)), ct / .5, 1.4); dustAt(PLZ.localToWorld(V(0, .3, ZZ + 1)), ct / 1.4, 1.8); for (let i = 0; i < 8; i++) sparkAt(PLZ.localToWorld(V((hs(i) - .5) * .6, .2 + hs(i + 3) * .5, ZZ + .8 + hs(i + 7) * .6)), 1 - clamp(ct / 1.0), .6); }
  camK(PLZ, [{ at: 0, pos: [-2.4, 1.5, ZZ + 4.6], look: [0, 1.3, ZZ + .5], fov: 46 }, { at: .3, glide: 70, pos: [-5.6, 1.6, ZZ + 1.0], look: [0, 1.3, ZZ + .6], fov: 48 }], lt, t, { kick: [[K.c + K.hs, 1.3]] });
  bladeSmear(0, ZR(), K, lt, { col: '#4fd8ff', th: 1.1, reach: 1.15 }); bladeSmear(1, ZR(), K, lt - .025, { col: '#ffffff', th: .5 }); flash(lt, K.c + K.hs, .55); });
// X24 "แรงดาบผ่าอาคารด้านหลัง ออกเป็นสองท่อน": the shock runs on: a huge vertical crescent over the tower, which parts down the middle; dust; Zero small in front, sword down
PS('X24', 64.26, 'cut', 'plaza', (lt, t) => { MIND = 2.4; const k = eOut(clamp((lt - .45) / 2.2)); bldSplit(k); put(ZR(), PLZ, ZP(lt, { ex: 'angry', lean: 8 })); swordAt(ZR(), 150, 1, { mass: .5 });
  dustAt(PLZ.localToWorld(V(0, 1.5, ZZ - 6.6)), (lt - .45) / 2.6, 3.2); if (lt > .4 && lt < 1.4) cutFlash(PLZ, [0, 7, ZZ - 6.4], lt - .4, 2.6);
  camK(PLZ, [{ at: 0, pos: [-2.8, 1.2, ZZ + 5.0], look: [0, 6.0, ZZ - 9], fov: 64 }, { at: .1, glide: 90, pos: [-1.4, 1.4, ZZ + 3.6], look: [0, 6.0, ZZ - 9], fov: 60 }], lt, t, { kick: [[.4, 1.4]] });
  smear(0, PLZ, [0, 6.0, ZZ - 6.0], 7.5, 112, 68, 0, lt - .38, .7, '#4fd8ff', .08, .3); smear(1, PLZ, [0, 6.0, ZZ - 6.0], 7.2, 108, 72, 0, lt - .41, .3, '#ffffff', .07, .26); flash(lt, .4, .5, .12); });
SHOTS.sort((a, b) => a.t0 - b.t0);
