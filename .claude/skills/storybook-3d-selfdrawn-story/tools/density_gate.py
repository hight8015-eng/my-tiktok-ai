"""density_gate.py (v9): is the picture FULL? Measures empty space on stills, so "the background is empty" is a number, not a feeling.
Adapted from the RicksClips animation skill, tools/measure/empty_space.py (CC BY 4.0, github.com/NurMohammadDuari/ricksclips-animation-skill):
the frame (540x960) is cut into a 6 x 10 grid with the caption band masked; a cell is EMPTY when it holds almost no drawn information
(Sobel edge density < 0.02 AND luma std < 0.035: a flat fill, a bare sky, a blank wall).
Gates (their reference medians for 3D-look frames): empty <= 18.8 % at night / 14.6 % other light, and 3 of 3 depth thirds carrying edges.
  python tools/density_gate.py [--day] [--cap 0.62,0.78] still.jpg ...      -> one line per still + a summary; exit 1 if any FAIL
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
W, H, GX, GY = 540, 960, 6, 10

def metrics(path, cap=(0.62, 0.78)):
    a = np.asarray(Image.open(path).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    Y = a @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    e = np.hypot(ndimage.sobel(Y, 1), ndimage.sobel(Y, 0)) / 4 > 0.08
    cw, ch = W // GX, H // GY; empty = np.zeros((GY, GX), bool); valid = np.ones((GY, GX), bool)
    for j in range(GY):
        y0, y1 = j * ch, (j + 1) * ch
        if y0 / H >= cap[0] - 0.02 and y1 / H <= cap[1] + 0.02: valid[j, :] = False; continue
        for i in range(GX):
            c = (slice(y0, y1), slice(i * cw, (i + 1) * cw)); empty[j, i] = e[c].mean() < 0.02 and Y[c].std() < 0.035
    lab, n = ndimage.label(empty & valid); run = int(np.bincount(lab.ravel())[1:].max()) if n else 0
    thirds = [e[int(k * H / 3):int((k + 1) * H / 3)].mean() for k in range(3)]
    return {'empty': round(float((empty & valid).sum() / valid.sum() * 100), 1), 'run': run, 'layers': int(sum(t >= 0.03 for t in thirds)), 'edge': round(float(e.mean()), 3)}

if __name__ == '__main__':
    a = sys.argv[1:]; day = '--day' in a; cap = (0.62, 0.78)
    if '--cap' in a: cap = tuple(float(v) for v in a[a.index('--cap') + 1].split(','))
    files = [x for x in a if not x.startswith('--') and ',' not in x]
    lim = 14.6 if day else 18.8; bad = 0; E = []
    for f in files:
        m = metrics(f, cap); ok = m['empty'] <= lim and m['layers'] == 3; bad += not ok; E.append(m['empty'])
        print(f"{f.replace(chr(92), '/').split('/')[-1]:28s} empty {m['empty']:5.1f}% (run {m['run']:2d})  layers {m['layers']}/3  edge {m['edge']:.3f}  {'PASS' if ok else 'FAIL'}")
    if E: print(f'-- {len(E) - bad}/{len(E)} PASS, median empty {np.median(E):.1f}% (gate <= {lim}%)')
    sys.exit(1 if bad else 0)
