"""color_cast.py: how much ONE colour tints the whole picture (CB 2026-11-27: "what cause that i got coloring like this. why not clean like ricks clips").
The F1 film came out orange-pink all over (golden light + no sky + a strong colour boost). This measures the cast the eye sees as "the light is
coloured": the mean a* (green-red) and b* (blue-yellow) of the picture in CIELAB, over the mid-tones (very dark and very bright pixels left out).
A coloured LIGHT moves every pixel the same way; colourful OBJECTS mostly average out. LIMIT: one object that fills the frame (a wide blue sky,
a yellow beach) also moves the mean, so a daylight picture between PASS and FAIL is a WARN for a person to look at, never a stop. Only a strong
all-over tint FAILS. (Tried 2026-11-27 and dropped: near-white pixels only, the lower part only: each fixed one sample and broke another.)

    python tools/measure/color_cast.py <image> [<image> ...] [--light day|morning|golden|dusk|night|story] [--json out.json]

CAST = the length of (mean a*, mean b*). Bands per chosen light: day / morning PASS <= 9, WARN <= 20, FAIL over; golden / dusk / story PASS <= 18,
WARN <= 26 (warm is wanted, an orange-out is not); night PASS <= 18, WARN <= 30.
Measured 2026-11-27: Rick (references/blender_only/rick_latest4 sheets) 4.8-8.2; CB's F1 screenshot (golden light + vivid_plus + no sky) 19.8-47.0
toward orange / pink; the F1 film's later blue light 24.8-27.7; the light-choice samples 1.3-16.2 (the sky-heavy beach in daylight 13.9 = WARN).
"""
import sys, json, math
import numpy as np
from PIL import Image

BANDS = {"day": (9, 20), "morning": (9, 20), "golden": (18, 26), "dusk": (18, 26), "night": (18, 30), "story": (18, 26)}


def lab(img):
    a = np.asarray(img.convert("RGB").resize((320, int(320 * img.height / max(1, img.width)))), dtype=np.float64) / 255.0
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = a @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    L = 116 * f[..., 1] - 16; A = 500 * (f[..., 0] - f[..., 1]); B = 200 * (f[..., 1] - f[..., 2])
    return L, A, B


def cast(path):
    L, A, B = lab(Image.open(path)); m = (L > 15) & (L < 92)   # the mid-tones of the whole frame
    if m.sum() < 100: m = L > -1
    a, b = float(A[m].mean()), float(B[m].mean()); c = math.hypot(a, b)
    hue = (math.degrees(math.atan2(b, a)) + 360) % 360
    name = "neutral" if c < 4 else "orange" if 30 <= hue < 80 else "yellow" if 80 <= hue < 110 else "pink / red" if (hue < 30 or hue >= 330) else "green" if 110 <= hue < 200 else "blue" if 200 <= hue < 290 else "purple"
    return {"file": path, "a": round(a, 1), "b": round(b, 1), "cast": round(c, 1), "toward": name, "L": round(float(L[m].mean()), 1)}


def main(a):
    if not a or a[0] in ("-h", "--help"): print(__doc__); return 2
    light = a[a.index("--light") + 1] if "--light" in a else "day"; out = a[a.index("--json") + 1] if "--json" in a else None
    files = [x for i, x in enumerate(a) if not x.startswith("--") and (i == 0 or a[i - 1] not in ("--light", "--json"))]
    ok_, warn_ = BANDS.get(light, BANDS["day"]); rows = []; worst = 0
    for f in files:
        r = cast(f); r["status"] = "PASS" if r["cast"] <= ok_ else "WARN" if r["cast"] <= warn_ else "FAIL"; rows.append(r); worst = max(worst, {"PASS": 0, "WARN": 1, "FAIL": 2}[r["status"]])
        print("%-4s cast %5.1f toward %-10s (a* %+.1f, b* %+.1f, L %.0f)  %s" % (r["status"], r["cast"], r["toward"], r["a"], r["b"], r["L"], f))
    print("COLOR CAST (%s light, PASS <= %d, WARN <= %d): %s" % (light, ok_, warn_, ["PASS", "WARN", "FAIL"][worst]))
    if out: json.dump({"light": light, "rows": rows}, open(out, "w"), indent=1)
    return 1 if worst == 2 else 0


if __name__ == "__main__": sys.exit(main(sys.argv[1:]))
