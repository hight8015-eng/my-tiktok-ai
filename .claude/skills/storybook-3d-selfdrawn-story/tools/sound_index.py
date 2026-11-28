# python tools/sound_index.py            -> projects/sound_index.csv (kind, licence, name, tags, dur, path)
# python tools/sound_index.py find door slam [--music] [--any] [--n 15]
# v9.6 (2026-11-28, after the Ricks Clips V1.3 sound kit): one searchable index over every sound folder, WITH a licence column.
# Folders and their licence status live in projects/sound_sources.json. "cc0" / "own" / "licensed" can be used in a film;
# "unverified" (e.g. the CB Sound Pack: Epidemic / Artlist / commercial songs) is listed only with --any and must be cleared
# by the user (their own subscription or purchase) before it goes into a monetised video.
import csv, json, re, subprocess, sys
from pathlib import Path
REPO = Path(__file__).resolve().parents[4]; PROJ = REPO / 'projects'; SRC = PROJ / 'sound_sources.json'; IDX = PROJ / 'sound_index.csv'
EXT = {'.wav', '.mp3', '.ogg', '.flac', '.m4a', '.aif', '.aiff'}
DEFAULT = {'_help': 'folder (relative to projects/) -> kind (sfx|music|auto) + licence (cc0|own|licensed|unverified)',
           'sfx_library': {'kind': 'sfx', 'licence': 'cc0'}, 'music_library': {'kind': 'music', 'licence': 'cc0'},
           'sound_packs/CB Sound Pack/ALL SOUND EFFECTS': {'kind': 'sfx', 'licence': 'unverified'},
           'sound_packs/CB Sound Pack/BACKGROUND MUSIC': {'kind': 'music', 'licence': 'unverified'}}
OK = {'cc0', 'own', 'licensed'}
def tags(name): return ' '.join(t for t in re.split(r'[^a-z0-9]+', name.lower()) if len(t) > 1 and not t.isdigit())
def build():
    if not SRC.exists(): SRC.write_text(json.dumps(DEFAULT, indent=1), encoding='utf-8')
    cfg = json.loads(SRC.read_text(encoding='utf-8')); rows = []
    for rel, o in cfg.items():
        if rel.startswith('_'): continue
        base = PROJ / rel
        if not base.exists(): print('missing', base); continue
        for f in sorted(base.rglob('*')):
            if f.suffix.lower() not in EXT: continue
            rows.append(dict(kind=o['kind'], licence=o['licence'], name=f.stem, tags=tags(f.stem + ' ' + f.parent.name), dur='', path=str(f.relative_to(PROJ)).replace('\\', '/')))
    with IDX.open('w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=['kind', 'licence', 'name', 'tags', 'dur', 'path']); w.writeheader(); w.writerows(rows)
    by = {}
    for r in rows: by[(r['kind'], r['licence'])] = by.get((r['kind'], r['licence']), 0) + 1
    print(f'{len(rows)} files -> {IDX}'); [print(f'  {k[0]:5s} {k[1]:10s} {n}') for k, n in sorted(by.items())]
def find(q, music=False, any_=False, n=15):
    rows = list(csv.DictReader(IDX.open(encoding='utf-8'))); qs = [t for t in re.split(r'\s+', q.lower()) if t]; hits = []
    for r in rows:
        if (r['kind'] == 'music') != music: continue
        if not any_ and r['licence'] not in OK: continue
        s = sum(2 if t in r['tags'].split() else 1 if t in r['tags'] else 0 for t in qs)
        if s: hits.append((s, r))
    hits.sort(key=lambda x: -x[0])
    for s, r in hits[:n]: print(f"{s:2d} [{r['licence']}] {r['path']}")
    if not hits: print('no match' + ('' if any_ else ' (licensed only; --any includes unverified packs)'))
if __name__ == '__main__':
    A = sys.argv[1:]
    if A and A[0] == 'find':
        g = lambda k, d: int(A[A.index(k) + 1]) if k in A else d
        words = [x for i, x in enumerate(A[1:], 1) if not x.startswith('--') and A[i - 1] != '--n']
        find(' '.join(words), '--music' in A, '--any' in A, g('--n', 15))
    else: build()
