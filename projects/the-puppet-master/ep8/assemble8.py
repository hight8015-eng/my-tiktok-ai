# builds ep8/shots.js: ep4 engine-side prefix (world, props, helpers, p4reset) + LT (line starts from timing.json) + block7.js + a cover.
import json
SRC = r'E:/Claude Animate/projects/the-puppet-master/ep4/shots.js'; OUT = r'E:/Claude Animate/projects/the-puppet-master/ep8/shots.js'
s = open(SRC, encoding='utf-8').read(); blk = open(r'E:/Claude Animate/projects/the-puppet-master/ep8/block8.js', encoding='utf-8').read()
T = json.load(open(r'E:/Claude Animate/projects/the-puppet-master/ep8/timing.json', encoding='utf-8'))
LT = [round(i[0], 3) for i in T['islands']]
s = s.replace("import { LK, CHARS,", "import { attachHeld, LK, CHARS,", 1)
s = s.replace("import { camPlan } from './camplan.js';", "import { camPlan, wordTime } from './camplan.js';" + chr(10) + "import { loadSet } from './blendset.js';" + chr(10) + "import { loadMocap, mocapPose } from './mocap.js';", 1)
a = s.index("// ===================================================================== v3 (studio v8)"); b = s.index("export function initShots")
head = f"const L8S = {json.dumps(LT)}, TEND = {T['end']};\n"
s = s[:a] + head + blk + "\n" + s[b:]
c = s.index("export const COVER = "); d = s.index("export const BENCH = ")
cover = """export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); p8resetAll(); MIND = 0; const tt = o.t ?? L(60) + 1; BURN = 1; ALARM = 0; walls(tt);
  TOW.visible = true; SKY.visible = true; burnAt(1); put(AR(), TOW, { p: [-5.4, 0, -.9], ry: o.ry ?? 270, ex: o.ex || 'sinister' }); if (o.dir) put(DR(), TOW, { p: [0, .22, -4.4], ry: 0, ex: 'sinister' }); setLight('tower');
  const c = o.cam || [-3.4, 1.5, .9], g = o.tgt || [-7.9, 1.9, -1.0]; look(V(...c).add(TOW.position), V(...g).add(TOW.position), o.fov || 46); } };
"""
s = s[:c] + cover + s[d:]
open(OUT, 'w', encoding='utf-8').write(s); print('assembled', len(s.splitlines()), 'lines,', len(LT), 'line starts, end', T['end'])
