# python tools/shotsheet.py <render_root> <out_prefix> [--shots N01,N02] [--per 5] [--n 4] [--cpu]
# v8.3 (2026-11-24): contact sheets of the PLAN as pictures: per shot n frames (start, ..., end) from `render.js stills` (GPU by default:
# a whole episode in seconds), rows of shots, labelled with shot id + time. Used for the storyboard check and every review round.
import argparse, json, os, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ap = argparse.ArgumentParser(); ap.add_argument('root'); ap.add_argument('out'); ap.add_argument('--shots'); ap.add_argument('--per', type=int, default=5)
ap.add_argument('--n', type=int, default=4); ap.add_argument('--cpu', action='store_true'); ap.add_argument('--w', type=int, default=200); a = ap.parse_args()
R = Path(a.root).resolve(); env = dict(os.environ)
if not a.cpu: env['GPU'] = '1'
env.setdefault('TEMP', 'E:/Claude Animate/render/tmp'); env.setdefault('TMP', env['TEMP'])
r = subprocess.run(['node', 'src/render.js', 'list', 'x'], cwd=R, capture_output=True, text=True, env=env)
line = [l for l in r.stdout.splitlines() if l.startswith('[[')]
if not line: sys.exit('no SHOTLIST:\n' + r.stdout[-800:] + r.stderr[-800:])
shots = json.loads(line[-1]); end = shots[-1][2]
want = set(a.shots.split(',')) if a.shots else None
rows = []; times = []
for sid, t0, t1 in shots:
    if want and sid not in want: continue
    d = t1 - t0; ts = [round(t0 + .06 + (d - .16) * k / (a.n - 1), 2) for k in range(a.n)]; rows.append((sid, t0, t1, ts)); times += ts
d_out = R / 'out' / 'ss'; d_out.mkdir(parents=True, exist_ok=True)
for f in d_out.glob('t*.jpg'): f.unlink()
r = subprocess.run(['node', 'src/render.js', 'stills', str(d_out)] + [str(t) for t in times], cwd=R, capture_output=True, text=True, env=env)
if r.returncode or 'PAGEERR' in r.stdout + r.stderr: sys.exit('stills failed:\n' + (r.stdout + r.stderr)[-1500:])
W = a.w; H = int(W * 16 / 9); fnt = ImageFont.truetype(str(R / 'src/fonts/Prompt-SemiBold.ttf'), 16)
for si in range(0, len(rows), a.per):
    chunk = rows[si:si + a.per]; S = Image.new('RGB', (a.n * W + (a.n - 1) * 4, len(chunk) * (H + 22)), (20, 18, 26)); dr = ImageDraw.Draw(S)
    for ri, (sid, t0, t1, ts) in enumerate(chunk):
        y = ri * (H + 22); dr.text((4, y + 2), f'{sid}  {t0:.2f}-{t1:.2f} s', font=fnt, fill=(236, 231, 241))
        for k, t in enumerate(ts):
            p = d_out / f't{t:.2f}.jpg'
            if p.exists(): S.paste(Image.open(p).convert('RGB').resize((W, H)), (k * (W + 4), y + 22))
    S.save(f'{a.out}_{si // a.per + 1}.jpg', quality=88)
print(f'{len(rows)} shots -> {a.out}_*.jpg')
