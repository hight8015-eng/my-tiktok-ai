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
