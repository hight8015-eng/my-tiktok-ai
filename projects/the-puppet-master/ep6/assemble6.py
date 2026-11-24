# builds ep6/shots.js: ep4 engine-side prefix (world, props, helpers, rain3d, p4reset) + block6.js + a cover
SRC = r'E:/Claude Animate/projects/the-puppet-master/ep4/shots.js'; OUT = r'E:/Claude Animate/projects/the-puppet-master/ep6/shots.js'
s = open(SRC, encoding='utf-8').read(); blk = open(r'E:/Claude Animate/projects/the-puppet-master/ep6/block6.js', encoding='utf-8').read()
s = s.replace("import { camPlan } from './camplan.js';", "import { camPlan, wordTime } from './camplan.js';", 1)
a = s.index("// ===================================================================== v3 (studio v8)"); b = s.index("export function initShots")
s = s[:a] + blk + "\n" + s[b:]
c = s.index("export const COVER = "); d = s.index("export const BENCH = ")
cover = """export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); p6reset(); STREET.visible = true; ZC.zcAt(30, camera); ZC.streetAt(30); streetLight(0); MIND = 0;
  put(ZR(), STREET, { p: [0, .18, ZZ], ry: 0, ex: 'angry' }); swordAt(ZR(), 160, 1); split(BLD, STREET, [0, .18, ZZ - 8], 1, 1.7, .6); put(AR(), STREET, { p: [-1.1, .18, ZZ + 3.6], ry: 200, ex: 'calm' });
  const cm = o.cam || [-2.2, 1.3, ZZ + 8], g = o.tgt || [-.3, 2.0, ZZ - .5]; look(V(...cm).add(STREET.position), V(...g).add(STREET.position), o.fov || 46); rain3d(STREET, 30, .5); } };
"""
s = s[:c] + cover + s[d:]
open(OUT, 'w', encoding='utf-8').write(s); print('assembled', len(s.splitlines()))
