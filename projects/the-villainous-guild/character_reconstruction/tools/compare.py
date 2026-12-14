# python tools/compare.py <name> [scale=3]
# references/<name>_reference.png vs renders/individual/<name>.png -> renders/comparisons/<name>_compare.png
# (reference | SVG | 50 % overlay | difference heat map) + numbers: mean colour difference, silhouette IoU (figure vs background),
# and per-region differences (head / torso / legs) so the next correction knows where to look.
import sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
name = sys.argv[1]; sc = int(sys.argv[2]) if len(sys.argv) > 2 else 3
ref = Image.open(f'references/{name}_reference.png').convert('RGB'); ref = ref.resize((ref.width * sc, ref.height * sc), Image.LANCZOS)
svg = Image.open(f'renders/individual/{name}.png').convert('RGB').resize(ref.size, Image.LANCZOS)
A, B = np.asarray(ref).astype(float), np.asarray(svg).astype(float)
def fig(a):   # figure mask: far from the dark background colour (sampled from the corners)
    bg = np.median(np.concatenate([a[:20, :20].reshape(-1, 3), a[:20, -20:].reshape(-1, 3)]), 0); return np.sqrt(((a - bg) ** 2).sum(2)) > 60
mA, mB = fig(A), fig(B); iou = (mA & mB).sum() / max(1, (mA | mB).sum())
d = np.abs(A - B).mean(2); H = A.shape[0]
regions = {'head': (0, int(H * .31)), 'torso': (int(H * .31), int(H * .7)), 'legs': (int(H * .7), int(H * .92)), 'label': (int(H * .92), H)}
reg = {k: round(float(d[a:b].mean()), 1) for k, (a, b) in regions.items()}
heat = Image.fromarray(np.clip(d * 3, 0, 255).astype(np.uint8)).convert('RGB')
over = Image.blend(ref, svg, .5)
W = ref.width; out = Image.new('RGB', (W * 4 + 30, ref.height + 40), (20, 20, 24)); dr = ImageDraw.Draw(out)
for i, (im, t) in enumerate([(ref, 'reference'), (svg, 'SVG'), (over, '50% overlay'), (heat, 'difference')]):
    out.paste(im, (i * (W + 10), 40)); dr.text((i * (W + 10) + 6, 10), t, fill=(240, 240, 240))
out.save(f'renders/comparisons/{name}_compare.png')
res = dict(name=name, mean_diff=round(float(d.mean()), 1), silhouette_iou=round(float(iou), 3), regions=reg)
json.dump(res, open(f'renders/comparisons/{name}_compare.json', 'w'), indent=1); print(json.dumps(res))
