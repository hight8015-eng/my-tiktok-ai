# builds ep7/shots.js: ep4 engine-side prefix (world, props, helpers, p4reset) + LT (line starts from timing.json) + block7.js + a cover.
import json
SRC = r'E:/Claude Animate/projects/the-puppet-master/ep4/shots.js'; OUT = r'E:/Claude Animate/projects/the-puppet-master/ep7/shots.js'
s = open(SRC, encoding='utf-8').read(); blk = open(r'E:/Claude Animate/projects/the-puppet-master/ep7/block7.js', encoding='utf-8').read()
T = json.load(open(r'E:/Claude Animate/projects/the-puppet-master/ep7/timing.json', encoding='utf-8'))
LT = [round(i[0], 3) for i in T['islands']]
s = s.replace("import { LK, CHARS,", "import { attachHeld, LK, CHARS,", 1)
s = s.replace("import { camPlan } from './camplan.js';", "import { camPlan, wordTime } from './camplan.js';" + chr(10) + "import { loadSet } from './blendset.js';" + chr(10) + "import { loadMocap, mocapPose } from './mocap.js';", 1)
a = s.index("// ===================================================================== v3 (studio v8)"); b = s.index("export function initShots")
head = f"const L7S = {json.dumps(LT)}, TEND = {T['end']};\n"
s = s[:a] + head + blk + "\n" + s[b:]
c = s.index("export const COVER = "); d = s.index("export const BENCH = ")
cover = """export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); p7resetAll(); MIND = 0;
  if (o.set === 'cctv') { CTV.visible = true; feedAt(1, 1); put(DR(), CTV, DIRP(.5, { ex: 'smirk' })); setLight('cctv'); const c = o.cam || [.2, .6, -2.2], g = o.tgt || [0, 2.0, -7]; look(V(...c).add(CTV.position), V(...g).add(CTV.position), o.fov || 48); return; }
  UND.visible = true; SCREEN_ON = 1; termAt(4, 1, 1); put(AR(), UND, ARU(.5, { ex: o.ex || 'focused' })); setLight('under');
  const c = o.cam || [-.55, 1.5, -7.2], g = o.tgt || [0, 1.55, -6.7]; look(V(...c).add(UND.position), V(...g).add(UND.position), o.fov || 34); } };
"""
s = s[:c] + cover + s[d:]
open(OUT, 'w', encoding='utf-8').write(s); print('assembled', len(s.splitlines()), 'lines,', len(LT), 'line starts, end', T['end'])
