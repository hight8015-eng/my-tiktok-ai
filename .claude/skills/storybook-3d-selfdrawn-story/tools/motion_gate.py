"""motion_gate.py (v9.2): does the clip MOVE like the best shorts?  Port of the Ricks Clips Style Kit's measurement + QA gate
(tools/study/motion.py + qa_motion.py, MIT, (c) 2026 @caesarscales; thresholds = what 75% of 19 measured Ricks videos achieve),
adapted to our 1080x1920 renders (caption band y 57-77% masked, our captions sit at y 1250/1920) and extended with the kit's
colour targets (docs/07 S2: brightness ~0.64, ~4 saturated hue families per frame).
Per frame: dense optical flow (Farneback) -> camera = affine fit (pan, zoom, roll); local motion = residual flow > 0.5 px.
  python tools/motion_gate.py clip.mp4 [--json out.json]        exit 1 when a hard gate fails
"""
import sys, subprocess, json, numpy as np, cv2
a = sys.argv[1:]; SRC = a[0]; OUT = a[a.index('--json') + 1] if '--json' in a else None
W, H, FPS = 180, 320, 30
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', SRC, '-vf', f'scale={W}:{H}:flags=area', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
ys, xs = np.mgrid[4:H - 4:6, 4:W - 4:6]; pts = np.stack([xs.ravel(), ys.ravel()], 1).astype(np.float32)
cap = np.zeros((H, W), bool); cap[int(.57 * H):int(.77 * H)] = True
keep = ~cap[ys, xs].ravel()
rows, hist, look = [], [], []; prev = None
while True:
    b = p.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    rgb = np.frombuffer(b, np.uint8).reshape(H, W, 3); f = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV); m = (~cap) & (hsv[..., 1] > 90) & (hsv[..., 2] > 70)
    fam = np.bincount((hsv[..., 0][m].astype(int) * 2 // 30) % 12, minlength=12) / max(1, (~cap).sum())   # 12 hue families of 30 deg
    look.append([float(rgb[~cap].mean() / 255), int((fam > .02).sum())])
    hist.append(np.concatenate([np.histogram(cv2.resize(rgb, (36, 64))[..., c], 16, (0, 256))[0] for c in range(3)]) / (36 * 64))
    if prev is None: prev = f; continue
    flow = cv2.calcOpticalFlowFarneback(prev, f, None, .5, 3, 15, 3, 5, 1.2, 0); fv = flow[ys, xs].reshape(-1, 2)
    A, inl = cv2.estimateAffinePartial2D(pts[keep], pts[keep] + fv[keep], method=cv2.RANSAC, ransacReprojThreshold=.8)
    if A is None: A = np.array([[1, 0, 0], [0, 1, 0]], np.float32)
    sc = float(np.hypot(A[0, 0], A[1, 0])); rot = float(np.degrees(np.arctan2(A[1, 0], A[0, 0])))
    X, Y = np.arange(W)[None, :], np.arange(H)[:, None]
    gx = A[0, 0] * X + A[0, 1] * Y + A[0, 2] - X; gy = A[1, 0] * X + A[1, 1] * Y + A[1, 2] - Y
    res = np.hypot(flow[..., 0] - gx, flow[..., 1] - gy); mov = (res > .5) & ~cap
    rows.append([float(np.mean(np.hypot(gx, gy))), sc, rot, float(mov.sum() / (~cap).sum())]); prev = f
R = np.array(rows); N = len(R); glob, scale, rot, loc = R[:, 0], R[:, 1], R[:, 2], R[:, 3]
cam = np.maximum(glob, np.abs(scale - 1) * 90); dead = (cam <= .08) & (loc <= .01); runs, r = [], 0
for x in dead: r = r + 1 if x else 0; runs.append(r)
Hs = np.array(hist); d1 = np.abs(Hs[1:] - Hs[:-1]).sum(1); d8 = np.abs(Hs[8:] - Hs[:-8]).sum(1); ev = []; i = 0
while i < len(d8):
    if d8[i] > .9:
        j = i
        while j < len(d8) and d8[j] > .9: j += 1
        seg = d1[i:j + 8]; ev.append('cut' if seg.max() / max(seg.sum(), 1e-6) > .5 else 'soft'); i = j + 8
    else: i += 1
dur = N / FPS; L = np.array(look)
gates = [('anything moving %', 100 * np.mean((cam > .08) | (loc > .01)), '>=', 95), ('local (non-camera) moving %', 100 * np.mean(loc > .01), '>=', 91),
         ('dead frames %', 100 * np.mean(dead), '<=', 4.5), ('longest dead stretch s', max(runs) / FPS, '<=', .7), ('avg moving area %', 100 * loc.mean(), '>=', 30),
         ('composition change every s', dur / max(len(ev), 1), '<=', 2.2), ('hard cuts', ev.count('cut'), '<=', 2)]
advis = [('camera moving %', 100 * np.mean(cam > .08), '>=', 83), ('camera roll frames %', 100 * np.mean(np.abs(rot) > .03), '>=', 25), ('pull-back frames %', 100 * np.mean(scale < .9992), '>=', 14),
         ('push-in frames %', 100 * np.mean(scale > 1.0008), '>=', 30), ('brightness (0-1)', float(np.median(L[:, 0])), '>=', .5), ('hue families / frame', float(np.median(L[:, 1])), '>=', 3.5)]
fails = 0; out = {}
for name, val, op, tgt in gates:
    good = val >= tgt if op == '>=' else val <= tgt; fails += not good; out[name] = round(float(val), 3)
    print(f"{'PASS' if good else 'FAIL'}  {name:30s} {val:8.2f}   (target {op} {tgt})")
for name, val, op, tgt in advis:
    out[name] = round(float(val), 3); print(f"{'ok  ' if val >= tgt else 'LOW '}  {name:30s} {val:8.2f}   (advisory {op} {tgt})")
print('\nRESULT:', 'PASS' if not fails else f'{fails} FAIL(S): add story actions, reactors, background life, parallax; change the picture more often (not more wiggle)')
if OUT: json.dump(out, open(OUT, 'w'), indent=1)
sys.exit(1 if fails else 0)
