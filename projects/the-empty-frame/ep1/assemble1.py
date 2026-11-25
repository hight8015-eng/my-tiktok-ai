# builds ep7/shots.js: ep4 engine-side prefix (world, props, helpers, p4reset) + LT (line starts from timing.json) + block7.js + a cover.
import json
SRC = r'E:/Claude Animate/projects/the-empty-frame/lib/prefix_shots.js'; OUT = r'E:/Claude Animate/projects/the-empty-frame/ep1/shots.js'
s = open(SRC, encoding='utf-8').read(); blk = open(r'E:/Claude Animate/projects/the-empty-frame/ep1/block1.js', encoding='utf-8').read()
T = json.load(open(r'E:/Claude Animate/projects/the-empty-frame/ep1/timing.json', encoding='utf-8'))
LT = [round(i[0], 3) for i in T['islands']]
s = s.replace("import { LK, CHARS,", "import { attachHeld, LK, CHARS,", 1)
s = s.replace("import { camPlan } from './camplan.js';", "import { camPlan, wordTime } from './camplan.js';" + chr(10) + "import { loadSet } from './blendset.js';" + chr(10) + "import { loadMocap, mocapPose } from './mocap.js';", 1)
a = s.index("// ===================================================================== v3 (studio v8)"); b = s.index("export function initShots")
head = f"const L1S = {json.dumps(LT)}, TEND = {T['end']}, CAPT1 = {json.dumps([round(c[0], 3) for c in T['caps']])};\n"
s = s[:a] + head + blk + "\n" + s[b:]
c = s.index("export const COVER = "); d = s.index("export const BENCH = ")
cover = """export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); efReset(); MIND = 0; HALL.visible = true; PT.userData.set(o.pic || 'empty'); crowd(.5, o.crowdEx || 'surprised', { face: o.face ?? 180 });
  if (o.det !== false) { put(DET(), HALL, { p: o.dp || [.6, .3, -4.0], ry: o.dry ?? 200, ex: o.ex || 'focused' }); holdIt(DET(), MAG); }
  if (o.own) put(OWN(), HALL, { p: [-1.6, .3, -4.3], ry: 20, ex: 'dread' }); setLight('hall'); scene.updateMatrixWorld(true); attachHeld(DET());
  const c = o.cam || [1.6, 1.9, -1.2], g = o.tgt || [0, 1.8, -5]; look(V(...c).add(HALL.position), V(...g).add(HALL.position), o.fov || 46); } };
"""
s = s[:c] + cover + s[d:]
open(OUT, 'w', encoding='utf-8').write(s); print('assembled', len(s.splitlines()), 'lines,', len(LT), 'line starts, end', T['end'])
