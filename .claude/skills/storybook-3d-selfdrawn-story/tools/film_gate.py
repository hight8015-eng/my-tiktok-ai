# python tools/film_gate.py <video.mp4> [--root <render_root>] [--profile classic|comedy|mystery|epic|calm] [--light day|morning|golden|dusk|night|story] [--out <dir>]
# v9.6 (2026-11-28): the Ricks Clips V1.3 film gate (rk13/tools/check_film.py, MIT, measured on the reference Shorts) run on OUR video:
# camera rests / travels / speed / cuts / roll / whips, frozen spans, flickers, ending after the last word, the opening event.
# The STORY PROFILE moves the style bands only (craft floors never move): --profile, else <root>/src/project.json "profile", else classic.
# Words come from <root>/src/timing.json caps, so the ending checks work. Also runs the colour-cast check (one colour tinting
# the whole picture) on 6 frames against project.json "light" (default day). Exit 1 on any FAIL.
import argparse, json, os, subprocess, sys, tempfile
from pathlib import Path
SK = Path(__file__).resolve().parents[1]; RK = SK / 'rk13' / 'tools'
ap = argparse.ArgumentParser(); ap.add_argument('video'); ap.add_argument('--root', default='.'); ap.add_argument('--profile'); ap.add_argument('--light'); ap.add_argument('--out')
a = ap.parse_args(); root = Path(a.root); video = Path(a.video).resolve()
P = {}
pj = root / 'src' / 'project.json'
if pj.exists(): P = json.loads(pj.read_text(encoding='utf-8'))
prof = a.profile or P.get('profile') or 'classic'; light = a.light or P.get('light') or 'day'
out = Path(a.out or video.with_name(video.stem + '_gate')); out.mkdir(parents=True, exist_ok=True)
tmp = out / '_film'; tmp.mkdir(exist_ok=True)                                              # same drive as the kit (its relpath calls)
(tmp / 'INTAKE.md').write_text(f'PROFILE: {prof}\n', encoding='utf-8')                  # the kit reads the profile from the film folder
args = [sys.executable, '-I', '-X', 'utf8', str(RK / 'check_film.py'), str(video), '--out', str(out)]
tj = root / 'src' / 'timing.json'
if tj.exists():
    caps = json.loads(tj.read_text(encoding='utf-8')).get('caps') or []
    if caps:
        wj = tmp / 'words.json'; wj.write_text(json.dumps([dict(w=c[2], s=c[0], e=c[1]) for c in caps], ensure_ascii=False), encoding='utf-8'); args += ['--words', str(wj)]
env = dict(os.environ, RC_FILM_DIR=str(tmp), PYTHONUTF8='1')
print(f'profile {prof}  light {light}  video {video.name}')
r = subprocess.run(args, env=env, text=True, capture_output=True, encoding='utf-8', errors='replace')
lines = [l for l in r.stdout.splitlines() if l.strip()]
thai = (P.get('lang') or 'th') == 'th'; fails = 0
for l in lines:
    k = l.lstrip()
    if thai and 'words per second' in l: print('  INFO voice pace: not comparable for Thai (no word spaces); judge by ear'); continue
    if k.startswith(('FAIL', 'WARN', 'FIX', 'MANUAL', 'STORY PROFILE')): print(l)
    if k.startswith('FAIL'): fails += 1
if r.returncode not in (0, 1): print(r.stderr[-1500:])
# colour cast on 6 frames
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(video)], capture_output=True, text=True).stdout or 0)
frames = []
for i in range(6):
    f = tmp / f'cc_{i}.jpg'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{dur * (i + .5) / 6:.2f}', '-i', str(video), '-frames:v', '1', '-vf', 'scale=270:-2', str(f)])
    if f.exists(): frames.append(str(f))
cc = subprocess.run([sys.executable, '-I', '-X', 'utf8', str(RK / 'measure' / 'color_cast.py'), *frames, '--light', light, '--json', str(out / 'color_cast.json')], text=True, capture_output=True, encoding='utf-8', errors='replace')
print('colour cast:', (cc.stdout.strip().splitlines() or ['?'])[-1][:220])
print(f'RESULT: {fails} FAIL (profile {prof})')
sys.exit(1 if fails else 0)
