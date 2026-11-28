# python tools/assemble_lineup.py  -> svg/full_character_lineup.svg (viewBox 0 0 2272 464)
# Background = the reference's own atmosphere (teal mist, glows, stars) with the figures painted out (OpenCV inpaint) and embedded as a
# JPEG layer (hybrid raster texture, brief v4.0 point 9: mist and pigment cannot be reproduced faithfully as flat vector shapes).
# Characters = the 12 traced vector SVGs (svg/<name>.svg, 4x units), each placed at its crop origin with scale(.25).
import base64, io, json, os, re
import numpy as np, cv2
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
crops = json.load(open(os.path.join(ROOT, 'specifications', 'crops.json')))
ref = Image.open(os.path.join(ROOT, 'references', 'original_reference.jpg')).convert('RGB'); W, H = ref.size
mask = np.zeros((H, W), np.uint8)
for name, (x0, x1) in crops.items():
    a = np.asarray(Image.open(os.path.join(ROOT, 'renders', 'individual', f'{name}_cut.png')).split()[3].resize((x1 - x0, H), Image.BILINEAR))
    mask[:, x0:x1] = np.maximum(mask[:, x0:x1], (a > 40).astype(np.uint8) * 255)
mask = cv2.dilate(mask, np.ones((7, 7), np.uint8))
# no aura (user 2026-11-28): a clean teal-to-dark gradient from the reference's own corner colours + soft vignette + small stars
yy, xx = np.mgrid[0:H, 0:W].astype(float); top = np.array([31, 50, 57.]); mid = np.array([28, 40, 52.]); bot = np.array([14, 26, 26.])
t = (yy / H)[..., None]; bg = np.where(t < .5, top + (mid - top) * (t / .5), mid + (bot - mid) * ((t - .5) / .5))
v = np.clip(((xx / W - .5) ** 2 * 1.2 + (yy / H - .45) ** 2), 0, 1)[..., None]; bg = bg * (1 - .45 * v)
rng = np.random.default_rng(7)
for _ in range(70):
    x, y = int(rng.uniform(0, W)), int(rng.uniform(0, H * .85)); r = rng.choice([1, 1, 1, 2])
    if mask[y, x] == 0: cv2.circle(bg, (x, y), r, (225, 232, 240), -1, cv2.LINE_AA)
bg = cv2.GaussianBlur(bg.astype(np.float32), (0, 0), .6).clip(0, 255).astype(np.uint8)
buf = io.BytesIO(); Image.fromarray(bg).save(buf, 'JPEG', quality=90); uri = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
Image.fromarray(bg).save(os.path.join(ROOT, 'renders', 'final', 'background.jpg'), quality=92)
parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
         '  <!-- THE VILLAINOUS GUILD cast line-up: traced from the user\'s reference (reconstruction v2) -->',
         f'  <image href="{uri}" x="0" y="0" width="{W}" height="{H}"/>']
for name, (x0, x1) in crops.items():
    s = open(os.path.join(ROOT, 'svg', f'{name}.svg'), encoding='utf-8').read()
    inner = s[s.index('>', s.index('<svg')) + 1:s.rindex('</svg>')]
    parts.append(f'  <g id="{name}" transform="translate({x0} 0) scale(.25)">{inner}</g>')
for name, (x0, x1) in crops.items():   # names typed, not traced: they follow renames (Aaren -> Sorin)
    parts.append(f'  <text x="{(x0 + x1) / 2:.0f}" y="452" text-anchor="middle" font-family="Palatino Linotype, Book Antiqua, Georgia, serif" font-size="34" font-weight="600" fill="#efece4">{name}</text>')
parts.append('</svg>')
out = os.path.join(ROOT, 'svg', 'full_character_lineup.svg'); open(out, 'w', encoding='utf-8').write('\n'.join(parts))
print('lineup', out, round(os.path.getsize(out) / 1e6, 1), 'MB')
