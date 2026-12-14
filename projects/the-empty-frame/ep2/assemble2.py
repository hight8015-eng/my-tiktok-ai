# builds ep2/shots.js: channel prefix (lib/prefix_shots.js, owned copy) + line starts + lib/direct.js (shared camera) + block2.js + a cover.
import json
R = r'E:/Claude Animate/projects/the-empty-frame/'
s = open(R + 'lib/prefix_shots.js', encoding='utf-8').read(); blk = open(R + 'lib/direct.js', encoding='utf-8').read() + '\n' + open(R + 'ep2/block2.js', encoding='utf-8').read()
T = json.load(open(R + 'ep2/timing.json', encoding='utf-8')); LT = [round(i[0], 3) for i in T['islands']]
s = s.replace("import { LK, CHARS,", "import { attachHeld, LK, CHARS,", 1)
s = s.replace("import { camPlan } from './camplan.js';", "import { camPlan, wordTime } from './camplan.js';\nimport { loadSet } from './blendset.js';\nimport { loadMocap, mocapPose } from './mocap.js';", 1)
a = s.index("// ===================================================================== v3 (studio v8)"); b = s.index("export function initShots")
head = f"const L1S = {json.dumps(LT)}, TEND = {T['end']}, CAPT1 = {json.dumps([round(c[0], 3) for c in T['caps']])};\n"
s = s[:a] + head + blk + "\n" + s[b:]
c = s.index("export const COVER = "); d = s.index("export const BENCH = ")
cover = """export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(30); lsReset(); MIND = 0; const key = o.set || 'bedroom', R0 = SETS[key].root; R0.visible = true; (TICK[key] || []).forEach(u => u(o.t ?? 34));
  if (o.deck) { DECK.userData.play = 1; PLUG.userData.on = 1; }
  if (o.det) put(DET(), R0, { p: o.dp || [1.6, 0, -.9], ry: o.dry ?? 200, ex: o.ex || 'suspicious', ...(o.mag ? holdP(DET(), MAG, 'mag') : {}) });
  if (o.wife) put(WIFE(), R0, { p: o.wp || [-.8, 0, -.4], ry: o.wry ?? 160, ex: o.wex || 'sinister' });
  flushHolds(); setLight(key); scene.updateMatrixWorld(true); Object.values(CHARS).forEach(attachHeld);
  const c = o.cam || [-.4, 1.4, .4], g = o.tgt || [1.45, .75, -2.55]; look(V(...c).add(R0.position), V(...g).add(R0.position), o.fov || 46); } };
"""
s = s[:c] + cover + s[d:]
open(R + 'ep2/shots.js', 'w', encoding='utf-8').write(s); print('assembled', len(s.splitlines()), 'lines,', len(LT), 'line starts, end', T['end'])
