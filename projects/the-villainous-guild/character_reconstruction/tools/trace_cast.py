# python tools/trace_cast.py [names...]   (default: all 12)
# v2 reconstruction (user, VERSION 4.0: "too geometric, not a drawing"): every character's real shapes are traced from the user's own
# reference into smooth Bezier paths, colour by colour (vtracer spline mode), so the hair locks, faces, folds and the hand-drawn ink keep
# their organic geometry. Steps per character:
#   1. crop (box from CAST), upscale 4x (Lanczos) and clean the JPEG noise (bilateral filter: edges stay sharp)
#   2. figure / background split: background = background-coloured pixels (teal / navy / near-black, bluish or greenish) connected to the
#      crop border; the black ink outline stops the fill, so the coat (neutral black) stays figure. Specks (stars) are dropped: they are
#      redrawn as vector glows in the background layer. The name label stays (traced, so its storybook lettering is exact).
#   3. vtracer: colour, stacked, spline -> svg/<name>.svg (4x units) + references/<name>_reference.png (1x crop)
import json, os, sys
import numpy as np, cv2, vtracer
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CAST = [('ren', 0, 225), ('ren_s1', 225, 418), ('liora', 418, 606), ('kaine', 606, 793), ('mira', 793, 966), ('rook', 966, 1128),
        ('elen', 1128, 1296), ('venn', 1296, 1472), ('lyra', 1472, 1657), ('darius', 1657, 1853), ('sylas', 1853, 2052), ('nia', 2052, 2272)]
UP = 4
def bg_like(a, tight=True):
    """v3 (one rule for all): background = any dim pixel that is not ink; the ink outline is thickened first so dim clothes cannot leak
    through small gaps. Ink = NEUTRAL black only (the greenish-black floor and the navy corners are background)."""
    r, g, b = [a[:, :, i].astype(int) for i in range(3)]; lum = (r + g + b) / 3
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    ink = (lum < 30) & (chroma < 30)   # measured: outline core < 20; the olive / navy background glows sit at 37-60
    ink = cv2.dilate(ink.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    return (lum < 128) & ~ink
def split(img, tight=False):
    """v4: the figure is what the black ink outline encloses (holes filled), so colours inside are never lost and
    glows / auras outside the outline are dropped. The name label (white text, no outline) is kept from the bottom band."""
    from scipy import ndimage as nd
    r, g, b = [img[:, :, i].astype(int) for i in range(3)]; lum = (r + g + b) / 3
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    ink = ((lum < 42) & (chroma < 34)).astype(np.uint8)
    inside = nd.binary_fill_holes(ink > 0)
    H, W = ink.shape
    n, lab, st, _ = cv2.connectedComponentsWithStats(inside.astype(np.uint8), 8); keep = np.zeros((H, W), np.uint8)
    for k in range(1, n):
        if st[k][4] > 4000: keep[lab == k] = 1                                            # the figure (and big outlined pieces)
    band = np.zeros_like(keep); band[int(H * .9):] = 1
    text = ((lum > 170) & band.astype(bool)).astype(np.uint8)                             # the white name label
    text = cv2.dilate(text, np.ones((5, 5), np.uint8))
    # v8: GrabCut decides figure vs background from colour models, seeded by the outline fill: the core of the filled figure is
    # sure figure, the crop edge is sure background, the rest is 'probably' either way. Glows (background-coloured) fall out;
    # clothes keep their colour even when it is close to the teal sky.
    gm = np.full((H, W), cv2.GC_PR_BGD, np.uint8)
    strict_bg = (lum < 112) & (((b - r) > 7) | ((g - r) > 7)) | (lum < 22)
    gm[~strict_bg & ~((lum < 95) & (chroma < 45))] = cv2.GC_PR_FGD                   # anything not sky-coloured may be figure (dim greyish glow: no)
    gm[keep > 0] = cv2.GC_PR_FGD
    wh = ((lum > 205) & (chroma < 40)).astype(np.uint8)                              # big white areas: faces, shirts, robes
    nw, lw_, sw, _ = cv2.connectedComponentsWithStats(cv2.erode(wh, np.ones((5, 5), np.uint8)), 8)
    for k in range(1, nw):
        if sw[k][4] > 3000: gm[lw_ == k] = cv2.GC_FGD
    core = cv2.erode(keep, np.ones((15, 15), np.uint8)); core[int(H * .6):] = 0     # sure figure only on the upper body; the lower body is
    gm[core > 0] = cv2.GC_FGD                                                     # judged by colour (a sealed floor block falls out)
    gm[:12] = gm[-12:] = cv2.GC_BGD; gm[:, :12] = gm[:, -12:] = cv2.GC_BGD
    low = int(H * .835); gm[low:][gm[low:] != cv2.GC_BGD] = cv2.GC_PR_BGD   # below the shoes: the floor, never a sealed block
    gm[text > 0] = cv2.GC_FGD
    small = cv2.resize(img, (W // 2, H // 2)); gms = cv2.resize(gm, (W // 2, H // 2), interpolation=cv2.INTER_NEAREST)
    bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(np.ascontiguousarray(small[:, :, ::-1]), gms, None, bgd, fgd, 4, cv2.GC_INIT_WITH_MASK)
    fg = np.isin(cv2.resize(gms, (W, H), interpolation=cv2.INTER_NEAREST), [cv2.GC_FGD, cv2.GC_PR_FGD])
    m = fg.astype(np.uint8); m[int(H * .9):] = 0                                      # labels are re-typed in the line-up (names change)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)                             # keep the figure: drop stray sparkles and edge strips
    if n > 1:
        big = 1 + int(np.argmax(st[1:, 4])); keep_ = np.zeros_like(m)
        for k in range(1, n):
            x, y, w, h, area = st[k]
            if k == big or (area > st[big][4] * .03 and x > 4 and x + w < W - 4): keep_[lab == k] = 1
        m = keep_
    return cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) * 255
def trace(name, x0, x1, opts):
    src = Image.open(os.path.join(ROOT, 'references', 'original_reference.jpg')).convert('RGB')
    crop = src.crop((x0, 0, x1, src.height)); crop.save(os.path.join(ROOT, 'references', f'{name}_reference.png'))
    up = np.asarray(crop.resize((crop.width * UP, crop.height * UP), Image.LANCZOS))
    up = cv2.bilateralFilter(up, 9, 28, 7)                                     # JPEG blocks out, ink edges kept
    m = split(up)
    rgba = np.dstack([up, m]); tmp = os.path.join(ROOT, 'renders', 'individual', f'{name}_cut.png'); Image.fromarray(rgba, 'RGBA').save(tmp)
    out = os.path.join(ROOT, 'svg', f'{name}.svg')
    o = opts   # keyword arguments crash vtracer 0.6 on Python 3.14 / Windows: pass them by position
    vtracer.convert_image_to_svg_py(tmp, out, 'color', 'stacked', 'spline', o['filter_speckle'], o['color_precision'], o['layer_difference'],
                                    o['corner_threshold'], o['length_threshold'], o['max_iterations'], o['splice_threshold'], o['path_precision'])
    s = open(out, encoding='utf-8').read(); print(name, 'paths', s.count('<path'), 'kB', len(s) // 1024)
OPTS = dict(filter_speckle=10, color_precision=6, layer_difference=10, corner_threshold=70, length_threshold=5.0, max_iterations=10, splice_threshold=45, path_precision=2)
if __name__ == '__main__':
    want = sys.argv[1:] or [c[0] for c in CAST]
    for name, x0, x1 in CAST:
        if name in want: trace(name, x0, x1, OPTS)
    json.dump({n: [a, b] for n, a, b in CAST}, open(os.path.join(ROOT, 'specifications', 'crops.json'), 'w'), indent=1)
