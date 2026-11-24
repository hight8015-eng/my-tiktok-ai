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
  SWORD.visible = len > .02; BLADE.scale.set(2.2, len, 1.7); BLADE.position.y = .1 + .52 * len; SGL.position.set(0, .1 + 1.04 * len, 0); SGL.material.opacity = o.glow ?? .35 * Math.min(1, len); }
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
