#!/usr/bin/env python
"""FACE COLOUR FOLLOWS THE LIGHT (CB_RULES 5, CB 2026-11-20: "face color change by ambient and time ... more off white warm color and
if clean day light is more white normal"; CB 2026-11-21: "check the face color by night and by day").

Rick's faces, measured on his samurai film (references/faces_rick): never pure white (about 230-245) and they take the KEY light's colour:
  clean daylight        clean white          234 227 226   R-B  8-10
  bonfire / lamp / fire warm cream off-white 243 224 210   R-B 25-38
  lantern tent          slightly warm                      R-B 11-18
  moonlit night         neutral white                      R-B about 2
Never lilac, never pink, never cool blue: ours once measured 217 201 224 (a cool place tint + cool shade fill).

    python tools/measure/face_colour.py <frames or a folder> [--film film.json] [--light day|night|warm] [--json out.json]

A face = a bright, low-saturation, roundish blob with dark features (eyes, mouth) inside it, at 540x960; its skin colour = the median of
its brightest 60 % pixels (the drawn shade crescent is left out). Per face: R G B, R-B (warmth), M = (R+B)/2 - G (lilac / pink cast).
FAIL when   M > 9 (lilac or pink)   or   R-B < -12 (cool blue; Rick's own blue scenes reach about -10)   or the warmth is outside the band of the frame's light:
  day / morning  R-B -2..18     golden / warm key (fire, lamp, lantern, candle, brazier in key_source)  R-B 8..42     night (moon)  R-B -12..12
  interior       R-B -2..40 (a window by day or a lamp: both are right)
With --film the light comes from the place of each frame (camera_baked.json + places.<name>.light and key_source); frame files need their
number in the name (f_00123.png). Exit 1 when more than 10 % of the measured faces fail.
"""
import os, re, sys, glob, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd

BAND = {"day": (-2, 18), "morning": (-2, 18), "golden": (8, 42), "warm": (8, 42), "night": (-12, 12), "interior": (-2, 40), None: (-12, 42)}
WARM_WORDS = re.compile(r"fire|lamp|lantern|candle|brazier|bonfire|torch|coals|hearth|sunset|amber", re.I)


def faces(path):
    a = np.asarray(Image.open(path).convert("RGB").resize((540, 960)), float); mx, mn = a.max(2), a.min(2); lum = a @ [.2126, .7152, .0722]
    cand = (mx - mn < 62) & (mn > 135)
    lab, n = nd.label(nd.binary_opening(cand, iterations=2)); out = []
    for i, sl in enumerate(nd.find_objects(lab), 1):
        if sl is None: continue
        m = lab[sl] == i; area = m.sum(); h, w = m.shape
        if not (1200 <= area <= 70000) or not (0.6 <= w / float(h) <= 1.7): continue
        if area / float(h * w) < .5: continue                                   # a head fills its box; a wall panel or a sign rarely passes with eyes too
        box = a[sl]; dark = (box.max(2) < 75) & nd.binary_fill_holes(m)          # eyes, brows, mouth inside the head
        if dark.sum() < area * .004: continue
        px = box[m]; l = lum[sl][m]; skin = px[l >= np.percentile(l, 40)]
        r, g, b = np.median(skin, axis=0)
        out.append(dict(rgb=[int(round(r)), int(round(g)), int(round(b))], rb=round(float(r - b), 1), m=round(float((r + b) / 2 - g), 1), area=int(area)))
    return out


def main():
    A = sys.argv[1:]
    if not A: print(__doc__); return 2
    get = lambda k: A[A.index(k) + 1] if k in A else None
    film, light0, jout = get("--film"), get("--light"), get("--json")
    files = []
    for x in A:
        if x.startswith("--") or x in (film, light0, jout): continue
        files += sorted(glob.glob(os.path.join(x, "*.png")) + glob.glob(os.path.join(x, "*.jpg"))) if os.path.isdir(x) else [x]
    place_light = None
    if film:
        F = json.load(open(film, encoding="utf-8")); cb = os.path.join(os.path.dirname(os.path.abspath(film)), "out", "plan", "camera_baked.json")
        cam = json.load(open(cb))["frames"] if os.path.exists(cb) else []
        def place_light(fno):
            pl = F.get("places", {}).get(cam[fno]["place"], {}) if 0 <= fno < len(cam) else {}
            lt = pl.get("light", "day")
            if lt in ("night", "interior") and WARM_WORDS.search(pl.get("key_source", "")): return "warm"
            return lt
    rows = []; bad = 0
    for p in files:
        lt = light0
        if place_light:
            nums = re.findall(r"\d+", os.path.basename(p)); lt = place_light(int(nums[-1])) if nums else None
        lo, hi = BAND.get(lt, BAND[None])
        for fc in faces(p):
            why = []
            if fc["m"] > 9: why.append("lilac / pink cast %.0f" % fc["m"])
            if fc["rb"] < -12: why.append("cool blue %.0f" % fc["rb"])
            elif not (lo <= fc["rb"] <= hi): why.append("warmth R-B %.0f outside %d..%d for %s light" % (fc["rb"], lo, hi, lt))
            fc.update(file=os.path.basename(p), light=lt, fail="; ".join(why)); rows.append(fc); bad += bool(why)
    if not rows: print("FACE COLOUR: no face found in %d frames" % len(files)); return 0
    for r in rows:
        if r["fail"]: print("  FAIL %-22s %-8s face %3d %3d %3d  R-B %5.1f  cast %4.1f  -> %s" % (r["file"][:22], r["light"] or "-", *r["rgb"], r["rb"], r["m"], r["fail"]))
    med = lambda k: float(np.median([r[k] for r in rows])); rgb = [int(np.median([r["rgb"][i] for r in rows])) for i in range(3)]
    by = {}
    for r in rows: by.setdefault(r["light"] or "-", []).append(r)
    for k, v in by.items(): print("  %-8s %3d faces  median %s  R-B %.1f  cast %.1f" % (k, len(v), [int(np.median([r["rgb"][i] for r in v])) for i in range(3)], np.median([r["rb"] for r in v]), np.median([r["m"] for r in v])))
    ok = bad <= 0.10 * len(rows)
    print("FACE COLOUR: %s  %d faces in %d frames, %d fail | median %s  R-B %.1f  cast %.1f  (Rick: day 234 227 226, fire 243 224 210, moon neutral; never lilac)" % (
        "PASS" if ok else "FAIL", len(rows), len(files), bad, rgb, med("rb"), med("m")))
    if jout: json.dump(rows, open(jout, "w"), indent=1)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
