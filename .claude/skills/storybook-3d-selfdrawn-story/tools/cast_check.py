# python tools/cast_check.py [src/project.json]   (v9.5, reference/CHARACTER_SHAPES.md)
# Cast variety check: body types, faces, heights. Warns when the cast reads as clones (same silhouette + same face) or
# has too little variety; exit 1 on a warning so make_ep can stop before the render.
import json, sys
from collections import Counter
BUILD_H = {'standard': 1, 'tall': 1.13, 'stocky': .87, 'heavy': .93, 'slim': 1.09, 'strong': .98, 'lanky': 1.25, 'big': .86, 'round': .84,
           'child': .74, 'elder': .93, 'hourglass': 1.1, 'pear': .97}
P = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'src/project.json', encoding='utf-8'))
cast = P.get('cast', []); warn = []
def bt(c): b = c.get('build'); return (b if isinstance(b, str) else (b or {}).get('type')) or 'standard'
def ft(c): f = c.get('face'); return (f if isinstance(f, str) else (f or {}).get('type')) or 'plain'
seen = set(); uniq = []                                   # costume variants of one person (aaren_s1 next to aaren) count once
for c in cast:
    base = c['id'].split('_')[0]
    if base not in seen: seen.add(base); uniq.append(c)
rows = [(c['id'], bt(c), ft(c), c.get('s', .6) * BUILD_H.get(bt(c), 1)) for c in uniq]
for r in rows: print(f'{r[0]:12s} build={r[1]:10s} face={r[2]:8s} height~{r[3]:.2f}')
nb = len({r[1] for r in rows})
if len(rows) >= 4 and nb < 3: warn.append(f'only {nb} body type(s) in a cast of {len(rows)}: give the cast at least 3 silhouettes')
for (b, f), n in Counter((r[1], r[2]) for r in rows).items():
    if n > 1: warn.append(f'{n} characters share build {b} + face {f}: clones')
adults = [r[3] for r in rows if r[1] != 'child']
if len(adults) >= 3 and max(adults) / min(adults) < 1.15: warn.append(f'height range {max(adults) / min(adults):.2f} < 1.15: vary heights (tall, lanky, stocky, round)')
print('\n' + ('\n'.join('WARN ' + w for w in warn) if warn else 'cast variety OK'))
sys.exit(1 if warn else 0)
