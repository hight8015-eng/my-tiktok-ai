# builds ep6/shots.js: ep4 engine-side prefix (world, props, helpers, rain3d, p4reset) + block6b.js + a cover.  Run build6b.py first.
SRC = r'E:/Claude Animate/projects/the-puppet-master/ep4/shots.js'; OUT = r'E:/Claude Animate/projects/the-puppet-master/ep6/shots.js'
s = open(SRC, encoding='utf-8').read(); blk = open(r'E:/Claude Animate/projects/the-puppet-master/ep6/block6b.js', encoding='utf-8').read()
s = s.replace("import { LK, CHARS,", "import { attachHeld, LK, CHARS,", 1)
s = s.replace("import { camPlan } from './camplan.js';", "import { camPlan, wordTime } from './camplan.js';" + chr(10) + "import { loadSet } from './blendset.js';", 1)
a = s.index("// ===================================================================== v3 (studio v8)"); b = s.index("export function initShots")
s = s[:a] + blk + "\n" + s[b:]
c = s.index("export const COVER = "); d = s.index("export const BENCH = ")
cover = """export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); p6resetAll(); PLZ.visible = true; setLight('plaza'); MIND = 0;
  if (o.hold) { PLZ.visible = true; setLight('plaza'); put(ZR(), PLZ, { p: [0, 0, ZZ], ry: o.ry ?? 0, ex: 'stoic', ...(o.K ? slashPose(o.lt, o.K) : (o.pose || {})) }); swordAt(ZR(), o.a ?? 168, 1, o.so || { raw: true, mass: .5 }); scene.updateMatrixWorld(true); attachHeld(ZR()); look(V(...(o.cam || [-1.4, 1.2, ZZ + 3.2])).add(PLZ.position), V(...(o.tgt || [0, 1.0, ZZ])).add(PLZ.position), o.fov || 40); return; }
  if (o.set === 'shrine') { SHR.visible = true; setLight('shrine'); put(ZR(), SHR, { p: [0, 0, -8], ry: 0, ex: 'angry' }); swordAt(ZR(), 150, 1); scene.updateMatrixWorld(true); attachHeld(ZR()); const c2 = o.cam || [-1.0, 1.25, -4.6], g2 = o.tgt || [0, 1.85, -8]; look(V(...c2).add(SHR.position), V(...g2).add(SHR.position), o.fov || 44); rain3d(SHR, 30, .4); return; }
  if (o.set === 'scrap') { SCR.visible = true; setLight('scrap'); put(ZR(), SCR, { p: [0, 0, -1], ry: 0, ex: 'angry' }); swordAt(ZR(), 110, 1); scene.updateMatrixWorld(true); attachHeld(ZR()); split(PIPE, SCR, [1.7, 0, -.4], 1, .3, .1); cutFlash(SCR, [1.7, 1.0, -.4], .1, 1.2); for (let i = 0; i < 9; i++) sparkAt(SCR.localToWorld(V(1.7 + (hs(i) - .5) * .5, .9 + hs(i + 5) * .5, -.4)), .8, .6); const c3 = o.cam || [-1.4, 1.3, 2.4], g3 = o.tgt || [.6, 1.5, -.8]; look(V(...c3).add(SCR.position), V(...g3).add(SCR.position), o.fov || 44); rain3d(SCR, 30, .5); return; }
  put(ZR(), PLZ, { p: [0, 0, ZZ], ry: 0, ex: 'angry' }); swordAt(ZR(), 150, 1); bldSplit(1); scene.updateMatrixWorld(true); attachHeld(ZR()); put(AR(), PLZ, { p: [-1.1, 0, ZZ + 3.6], ry: 200, ex: 'calm' });
  const cm = o.cam || [-2.2, 1.3, ZZ + 8], g = o.tgt || [-.3, 2.0, ZZ - .5]; look(V(...cm).add(PLZ.position), V(...g).add(PLZ.position), o.fov || 46); rain3d(PLZ, 30, .5); } };
"""
s = s[:c] + cover + s[d:]
open(OUT, 'w', encoding='utf-8').write(s); print('assembled', len(s.splitlines()))
