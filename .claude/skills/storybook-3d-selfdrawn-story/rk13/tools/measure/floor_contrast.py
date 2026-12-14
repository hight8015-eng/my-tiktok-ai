"""floor_contrast.py (2026-11-24, pitch-1123; the user: "i dont like that the floor is also brown. can you make another color so we have more
contrast", "it will look more depth and not monoton", "please fix is in the skill also").

A set whose floor has the colour of its walls reads flat: the ground plane does not separate from what stands on it, and the picture loses
depth. This measures it on PICTURES (stills or the frames of a stretch), with no knowledge of the set:

    python tools/measure/floor_contrast.py <dir of frames | image | contact sheet> [--tile WxH] [--every N] [--json out.json]

Per frame: the FLOOR BAND is the bottom 20 % of the picture, the STANDING BAND is the part from 32 % to 62 % down (walls, props, the far
ground). Both are reduced to their dominant colour (the median in CIE Lab of the pixels that are not near-white card or near-black ink, so a
white robe or a caption does not count), and the distance between the two is taken: dE (CIE76), the lightness part dL and the colour part dC.
A frame whose floor band is mostly sky, water or one huge face says nothing about the floor and is skipped (it needs 35 % usable pixels).

Verdict on the MEDIAN over the frames (measured on pitch-1123 stills: the sand floor under sand walls read dE 22.7 with a colour part of
only 8.9, so it differed in lightness alone and got a WARN; the same film with a blue-grey basalt floor read dE 36.3, colour part 34.3, PASS):
    PASS  dE >= 18 and dC >= 10     the floor is its own colour
    WARN  dE >= 12                  close: a lighter or darker floor of the same colour family
    FAIL  below                     the floor has the colour of the walls: give the ground its own hue family or a clearly different value
        (stone quay under sand buildings: blue-grey basalt; wooden room: a rug or a painted floor; green field: a pale path)
Exit code 1 on FAIL. --tile WxH cuts a contact sheet into frames first."""
import sys, os, glob, json
import numpy as np
from PIL import Image

def lab(rgb):
    a = rgb.astype(np.float64) / 255.0; a = np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]); xyz = a @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116.0)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def dominant(px):
    L = lab(px.reshape(-1, 3)); keep = (L[:, 0] > 14) & ~((L[:, 0] > 90) & (np.hypot(L[:, 1], L[:, 2]) < 9))   # no ink lines, no white cards or caption letters
    if keep.mean() < 0.35: return None
    return np.median(L[keep], 0)

def measure(im):
    a = np.asarray(im.convert("RGB")); h = a.shape[0]
    fl = dominant(a[int(h * .80):]); st = dominant(a[int(h * .32):int(h * .62)])
    if fl is None or st is None: return None
    d = fl - st; return {"dE": float(np.linalg.norm(d)), "dL": float(abs(d[0])), "dC": float(np.hypot(d[1], d[2]))}

def frames(src, tile, every):
    if os.path.isdir(src):
        fs = sorted(glob.glob(os.path.join(src, "*.png")) + glob.glob(os.path.join(src, "*.jpg")))[::every]
        for f in fs: yield os.path.basename(f), Image.open(f)
    else:
        im = Image.open(src)
        if not tile: yield os.path.basename(src), im; return
        w, h = tile
        for y in range(0, im.size[1] - h + 1, h):
            for x in range(0, im.size[0] - w + 1, w):
                t = im.crop((x, y, x + w, y + h))
                if np.asarray(t.convert("L")).std() > 6: yield "tile_%d_%d" % (y // h, x // w), t

def main(A):
    src = A[0]; tile = tuple(int(v) for v in A[A.index("--tile") + 1].lower().split("x")) if "--tile" in A else None; every = int(A[A.index("--every") + 1]) if "--every" in A else 1
    rows = [(n, measure(im)) for n, im in frames(src, tile, every)]; ok = [r for n, r in rows if r]
    if not ok: print("FLOOR CONTRAST: no frame with a readable floor band -> NOT ASSESSED"); return 0
    med = {k: float(np.median([r[k] for r in ok])) for k in ("dE", "dL", "dC")}
    v = "PASS" if med["dE"] >= 18 and med["dC"] >= 10 else "WARN" if med["dE"] >= 12 else "FAIL"
    print("FLOOR CONTRAST (%d of %d frames with a floor band): floor against what stands on it  dE %.1f  (lightness %.1f, colour %.1f)  target dE >= 18 and colour >= 10  -> %s%s" % (
        len(ok), len(rows), med["dE"], med["dL"], med["dC"], v, "" if v == "PASS" else "  FIX: the floor has the colour of the walls: give the ground its own hue family or a clearly different value (steps/02_PLAN.md, GROUND COLOUR)"))
    if "--json" in A: json.dump({"median": med, "verdict": v, "frames": [dict(name=n, **(r or {})) for n, r in rows]}, open(A[A.index("--json") + 1], "w"), indent=1)
    return 1 if v == "FAIL" else 0

if __name__ == "__main__":
    if len(sys.argv) < 2: print(__doc__); sys.exit(2)
    sys.exit(main(sys.argv[1:]))
