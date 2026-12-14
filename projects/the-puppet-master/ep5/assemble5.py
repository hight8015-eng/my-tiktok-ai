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
cover = open(r'E:/Claude Animate/projects/the-puppet-master/ep5/cover5.js', encoding='utf-8').read()
s = s[:c] + cover + s[d:]
open(OUT, 'w', encoding='utf-8').write(s); print('assembled', len(s.splitlines()), 'lines')
