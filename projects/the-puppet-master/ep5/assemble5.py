# builds ep5/shots.js from the ep4 engine-side prefix (world, props, helpers, rain3d, p4reset) + the EP5 block (block5.js) + an EP5 cover
import re
SRC = r'E:/Claude Animate/projects/the-puppet-master/ep4/shots.js'
OUT = r'E:/Claude Animate/projects/the-puppet-master/ep5/shots.js'
s = open(SRC, encoding='utf-8').read(); blk = open(r'E:/Claude Animate/projects/the-puppet-master/ep5/block5.js', encoding='utf-8').read()
s = s.replace("import { camPlan } from './camplan.js';", "import { camPlan, wordTime } from './camplan.js';", 1)
s = s.replace("// shots.js: THE PUPPET MASTER ep 3", "// shots.js: THE PUPPET MASTER ep 5 (prefix from ep 4/ep 3)", 1)
a = s.index("// ===================================================================== v3 (studio v8)"); b = s.index("export function initShots")
s = s[:a] + blk + "\n" + s[b:]
c = s.index("export const COVER = "); d = s.index("export const BENCH = ")
cover = """export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(55); p5reset(); HIDE.visible = true; NOW = 55; hideLight({ door: 6 }); MIND = 0; mono(o.mono ?? .45);
  put(AR(), HIDE, { p: [P5.aren[0], FL, P5.aren[1]], ry: 70, ex: o.aex || 'calm' }); put(TL(), HIDE, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: o.tex || 'grinTeeth', lean: 14, head: [12, 0, 0] });
  scene.updateMatrixWorld(true); clash(o.lt ?? .85, -.5, .6, 1.0, headW(AR(), .15), headW(TL(), .1));
  const cm = o.cam || [-1.5, 1.35, -2.4], g = o.tgt || [.3, 2.25, -4.8]; look(V(...cm).add(HIDE.position), V(...g).add(HIDE.position), o.fov || 46); } };
"""
s = s[:c] + cover + s[d:]
open(OUT, 'w', encoding='utf-8').write(s); print('assembled', len(s.splitlines()), 'lines')
