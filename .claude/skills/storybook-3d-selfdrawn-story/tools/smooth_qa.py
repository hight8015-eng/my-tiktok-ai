"""smooth_qa.py (v9.1): is the clip SMOOTH? (user rule 2026-11-25: "camera movement not smooth, jerks in many scenes").
Measures every frame of a rendered clip:
  - camera motion: per-frame translation by sub-image phase correlation (216 x 384, caption band excluded); a JUMP is a speed change
    > 18 px/f (at 1080 wide) that is not at a cut or a dissolve; reports jumps, cuts per 10 s and shots shorter than 0.6 s
  - pops / black / frozen frames (idea and thresholds from animated-shorts-skill scripts/short_qa.py, MIT): frame-diff spikes > 3x the
    local median, frames darker than 4 %, frozen spans >= 12 f
  - loudness (ffmpeg ebur128 integrated LUFS + true peak)
  python tools/smooth_qa.py clip.mp4 [--max-jumps 0]       exit 1 when jumps exceed --max-jumps (default 6)
"""
import sys, subprocess, numpy as np
a = sys.argv[1:]; F = a[0]; MAXJ = int(a[a.index('--max-jumps') + 1]) if '--max-jumps' in a else 6
W, H = 216, 384
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', F, '-vf', f'scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32); n = len(fr)
win = np.outer(np.hanning(200), np.hanning(W)); crop = lambda q: q[20:220]
def shift(p, q):
    A = np.fft.fft2(crop(p) * win); B = np.fft.fft2(crop(q) * win); R = A * np.conj(B); R /= np.abs(R) + 1e-6
    r = np.fft.ifft2(R).real; y, x = np.unravel_index(r.argmax(), r.shape)
    if y > 100: y -= 200
    if x > W // 2: x -= W
    return x, y, r.max()
diff = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2)); V = []; PK = []
for i in range(1, n): x, y, pk = shift(fr[i], fr[i - 1]); V.append(np.hypot(x, y) * 5); PK.append(pk)
V = np.array(V); PK = np.array(PK)
cut = (diff > 22) | (PK < .08)
med = np.array([np.median(diff[max(0, i - 8):i + 9]) for i in range(len(diff))])
xfade = np.zeros(len(diff), bool)
for i in range(len(diff)):                                          # a dissolve = several consecutive frames with raised, smooth difference
    if diff[i] > 2.5 and abs(diff[i] - med[i]) < .6 * med[i] + .5 and PK[i] < .5: xfade[i] = True
acc = np.abs(np.diff(V, prepend=V[0])); near = np.convolve(cut | xfade, np.ones(3), 'same') > 0
jumps = [(i + 1) / 30 for i in range(len(V)) if acc[i] > 18 and not near[i]]
pops = [(i + 1) / 30 for i in range(len(diff)) if diff[i] > 3 * med[i] + 1.0 and not near[i]]
black = [i / 30 for i in range(n) if fr[i].mean() < 10]
frozen, run = [], None
for i in range(len(diff)):
    if diff[i] < .02: run = i if run is None else run
    else:
        if run is not None and i - run >= 12: frozen.append((run / 30, i / 30))
        run = None
cuts_t = [(i + 1) / 30 for i in np.where(cut)[0]]; gaps = np.diff([0] + cuts_t + [n / 30]) if cuts_t else np.array([n / 30])
e = subprocess.run(['ffmpeg', '-i', F, '-map', '0:a:0?', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8', errors='replace').stderr or ''
loud = ' | '.join(l.strip() for l in e[e.rfind('Summary:'):].splitlines() if l.strip().startswith(('I:', 'Peak:')))
print(f'frames {n} ({n / 30:.1f} s)  cuts {len(cuts_t)} ({len(cuts_t) / (n / 300):.1f} per 10 s)  shots < 0.6 s: {int((gaps < .6).sum())}')
print(f'camera speed median {np.median(V[~cut]):.1f} px/f, p95 {np.percentile(V[~cut], 95):.1f}')
print(f'JUMPS {len(jumps)}: ' + ' '.join(f'{t:.2f}' for t in jumps[:40]))
print(f'POPS {len(pops)}: ' + ' '.join(f'{t:.2f}' for t in pops[:40]))
print(f'black frames {len(black)}  frozen spans >= 12 f {frozen[:10]}')
print('LOUDNESS', loud or 'no audio')
sys.exit(1 if len(jumps) > MAXJ else 0)
