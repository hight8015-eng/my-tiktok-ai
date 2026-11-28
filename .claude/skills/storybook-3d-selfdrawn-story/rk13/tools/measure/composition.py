"""composition.py: does the picture have a hierarchy? Numbers about ONE still and its attention target (CB_RULES 12r).

Detail quantity is not quality: a frame can be full of objects and still look ordinary when everything has the same value, colour and
detail. This tool measures how the attention target stands against its surroundings. It does not judge beauty.

  value separation    |mean brightness of the target - of the ring round it| (0-100)        low = the subject sinks into the background
  colour separation   mean saturation of the target against the surroundings (ratio)         1.0 = no colour hierarchy
  detail focus        edge density inside the target against the rest of the frame (ratio)   under 1 = the background is busier than the subject
  big shapes          share of the picture's contrast that survives a heavy blur (0-1)       low = no clear large shapes, only small detail
  accent share        % of pixels with strong colour (S > 0.6, not dark)                     high = accents everywhere, none of them means anything
  quiet area          % of the frame with almost no detail                                   very low = nowhere for the eye to rest, nowhere for captions

    python tools/measure/composition.py <still.png> [--target x,y] [--radius r] [--compare other.png] [--json out.json]
      --target  the attention target as a share of width and height from the top-left (default 0.5,0.45)   --radius  share of the frame height (default 0.2)
The WARN limits are PROPOSED starting values of ours (not measured on a reference film) and are never a score to chase: a WARN means look at the frame.
"""
import json, sys
import numpy as np
from PIL import Image, ImageFilter
def measure(path, tx=0.5, ty=0.45, rad=0.2):
    im = Image.open(path).convert("RGB"); W, H = im.size; a = np.asarray(im).astype(np.float32) / 255.0
    L = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]; mx = a.max(axis=2); mn = a.min(axis=2); S = (mx - mn) / np.maximum(mx, 1e-4)
    yy, xx = np.mgrid[0:H, 0:W]; d = np.hypot((xx - tx * W), (yy - ty * H)) / H; cap = (yy > .62 * H) & (yy < .78 * H)
    T = (d <= rad) & ~cap; ring = (d > rad) & (d <= rad * 2.2) & ~cap; rest = (d > rad) & ~cap
    gx = np.abs(np.diff(L, axis=1, prepend=L[:, :1])); gy = np.abs(np.diff(L, axis=0, prepend=L[:1])); E = (gx + gy) > 0.06
    blur = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(H / 28.0))).astype(np.float32) / 255.0
    k = max(8, H // 60); blocks = E[: H // k * k, : W // k * k].reshape(H // k, k, W // k, k).mean(axis=(1, 3))
    return dict(value_separation=round(float(abs(L[T].mean() - L[ring].mean()) * 100), 1), colour_separation=round(float(S[T].mean() / max(S[rest].mean(), 1e-3)), 2),
                detail_focus=round(float(E[T].mean() / max(E[rest].mean(), 1e-4)), 2), big_shapes=round(float(blur.std() / max(L.std(), 1e-4)), 2),
                accent_share=round(float(100 * ((S > .6) & (mx > .35)).mean()), 1), quiet_area=round(float(100 * (blocks < 0.02).mean()), 1))
LIM = {"value_separation": (8, "the target is under 8 points from its surroundings in brightness: light it, or darken what is round it (post.attention, a darker wall, a rim of light)"),
       "detail_focus": (0.8, "the surroundings carry more detail than the target: simplify behind it or move the detail to it"),
       "big_shapes": (0.45, "little contrast survives a blur: the frame has no clear large shapes"), "quiet_area": (6, "almost no quiet area: nowhere to rest, nowhere for captions")}
def main():
    A = sys.argv[1:]
    if not A or A[0] in ("-h", "--help"): print(__doc__); return 2
    g = lambda k, d: A[A.index(k) + 1] if k in A else d
    tx, ty = [float(v) for v in g("--target", "0.5,0.45").split(",")]; rad = float(g("--radius", "0.2")); M = measure(A[0], tx, ty, rad); warns = []
    other = measure(g("--compare", None), tx, ty, rad) if "--compare" in A else None
    print("COMPOSITION %s  target %.2f,%.2f radius %.2f" % (A[0][-40:], tx, ty, rad))
    for k, v in M.items():
        w = k in LIM and v < LIM[k][0]; warns += [LIM[k][1]] if w else []
        print("  %-18s %7s%s%s" % (k, v, ("   (other: %s)" % other[k]) if other else "", "   WARN" if w else ""))
    if M["accent_share"] > 22: warns.append("strong colour on %.0f %% of the frame: accents everywhere mean nothing; reserve them" % M["accent_share"]); print("  accent_share WARN")
    for w in warns: print("WARN " + w)
    print("COMPOSITION: %d WARN (proposed limits; look at the frame, never chase the number)" % len(warns))
    if "--json" in A: json.dump(dict(still=A[0], target=[tx, ty], radius=rad, measures=M, compare=other, warns=warns), open(g("--json", "c.json"), "w"), indent=1)
    return 0
if __name__ == "__main__": sys.exit(main())
