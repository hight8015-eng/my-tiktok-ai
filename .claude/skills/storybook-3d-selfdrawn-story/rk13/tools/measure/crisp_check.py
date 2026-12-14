"""CRISP + VIVID: colour and crispness floor per stretch (CB 2026-11-26, after comparing our King film with Rick's Clips and ToddsOdds:
"Color need to be clear vibrant. Everything looks more crisp and clear"). CB_RULES 11z.

Measured on CB's 12 reference frames (phone screenshots, Rick's Clips + ToddsOdds): vivid share (C* > 40) median 28 %, base chroma 24.6,
picture L 56, clean whites 5 %, edge gradient 16. Our finals (from the files, 540 px): vivid 7-34 %, L 35-52, whites 0.4-2.7 %, gradient 6-14;
the King film's grey siege day: base chroma 12, vivid 6 %. A phone screenshot reads about 1.4x sharper than the file, so the file floor is 11.

FLOORS (median of the stretch's frames, rendered frames scaled to 540 px wide; FAIL blocks):
  vivid  >= 15 %   share of pixels with clear colour (Lab C* > 40)
  base_C >= 18     median chroma of the big surfaces (a grey day keeps colour: blue-grey sky, green grass, coloured costumes)
  grad   >= 11     mean edge gradient: the picture is crisp, not soft (post.grade "vivid" + post.sharpen, dof/vignette/haze small)
REPORT: L (brightness; Rick-style day ~50-60), white (clean highlights %), black.
A story that truly needs a drained picture (a storm, a dream) carries post.crisp_waiver = "<CB's own words>" in film.json: FAIL -> WARN.

  python tools/measure/crisp_check.py <frames...> [--film film.json] [--json out.json]
"""
import sys, os, json, io
import numpy as np
from PIL import Image

FLOOR = {"vivid": 15.0, "base_C": 18.0, "grad": 11.0}
HINT = {"vivid": "too little clear colour: colour the big surfaces (grass green, sky blue, costumes from 4+ colour families), grade 'vivid_plus'",
        "base_C": "grey picture: no grey-lilac light_over or ambient flood, mud/stone under 40 % of the frame, a dull day = cool light, not drained colour",
        "grad": "soft picture: post.grade 'vivid_plus' + post.sharpen .65, dof <= .4, vignette <= .3, haze only where the story needs air"}


def lab(rgb):
    c = np.where(rgb > .04045, ((rgb + .055) / 1.055) ** 2.4, rgb / 12.92)
    M = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]])
    xyz = c @ M.T / np.array([.9505, 1., 1.089])
    f = np.where(xyz > .008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def measure(p):
    im = Image.open(p).convert("RGB"); im = im.resize((540, max(1, int(540 * im.size[1] / im.size[0]))), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255; L = lab(a); y = a @ np.array([.2126, .7152, .0722])
    h = a.shape[0]; keep = y > .07; keep[int(.62 * h):int(.78 * h)] = False          # ink lines and the caption band are not surfaces
    C = np.hypot(L[..., 1], L[..., 2]); g = np.asarray(im.convert("L")).astype(np.float32)
    grad = float(np.abs(np.diff(g, axis=1)).mean() + np.abs(np.diff(g, axis=0)).mean())
    return {"vivid": float((C[keep] > 40).mean() * 100), "base_C": float(np.median(C[keep])), "grad": grad, "L": float(L[..., 0].mean()),
            "white": float((y > .92).mean() * 100), "black": float((y < .06).mean() * 100)}


def main():
    A = sys.argv[1:]; js = A[A.index("--json") + 1] if "--json" in A else None; fj = A[A.index("--film") + 1] if "--film" in A else None
    files = [x for i, x in enumerate(A) if not x.startswith("--") and (i == 0 or A[i - 1] not in ("--json", "--film")) and os.path.exists(x)]
    if not files: print("CRISP: ERROR no frames"); sys.exit(3)
    waiver = None
    if fj and os.path.exists(fj):
        try: waiver = (json.load(io.open(fj, encoding="utf-8")).get("post") or {}).get("crisp_waiver")
        except Exception: waiver = None
    if isinstance(waiver, dict):   # OPT-IN (f1_downforce_v2 2026-11-27, CB "Waive it for stretch 3 only"): {"words": "<CB's words>", "frames": [a, b]} waives only a run whose frames all lie in [a, b]
        import re as _re; _fr = [int(m.group(1)) for m in (_re.search(r"(\d+)\.\w+$", os.path.basename(x)) for x in files) if m]; _rs = waiver.get("ranges") or ([waiver["frames"]] if waiver.get("frames") else [])   # "ranges": [[a, b], ...] (several stretches, each in the user's words)
        waiver = waiver.get("words") if (_rs and _fr and any(all(a <= n <= b for n in _fr) for a, b in _rs)) else None
    R = [measure(f) for f in files]; med = {k: float(np.median([r[k] for r in R])) for k in R[0]}
    fails = [k for k, v in FLOOR.items() if med[k] < v]
    for k in ("vivid", "base_C", "grad", "L", "white", "black"):
        st = ("FAIL" if not waiver else "WARN") if k in fails else ("PASS" if k in FLOOR else "info")
        print("  %-5s %-7s %6.1f%s" % (st, k, med[k], "   floor %.0f" % FLOOR[k] if k in FLOOR else ""))
        if k in fails: print("         fix: " + HINT[k])
    worst = min(R, key=lambda r: r["vivid"]); print("  weakest frame: %s (vivid %.1f, base_C %.1f, grad %.1f)" % (os.path.basename(files[R.index(worst)]), worst["vivid"], worst["base_C"], worst["grad"]))
    res = "FAIL" if fails and not waiver else "WARN" if fails else "PASS"
    print("CRISP: %s (%d frames)%s" % (res, len(files), (" waiver: " + str(waiver)) if fails and waiver else ""))
    if js: json.dump({"median": med, "fails": fails, "status": res, "frames": R}, open(js, "w"), indent=1)
    sys.exit(1 if res == "FAIL" else 0)


if __name__ == "__main__":
    main()
