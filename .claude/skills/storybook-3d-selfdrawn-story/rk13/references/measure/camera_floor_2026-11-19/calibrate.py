"""Per-window camera numbers (film_motion.py instrument) for Rick's clips, our finals and OddHeads (CB 2026-11-19 camera floor, "Yes, all six").
python calibrate.py <out.json> <label=video> ...   -> per video: windows of 10 s (step 5 s): median speed px/f, dead still % (< 0.3), settled % (< 2)"""
import sys, os, json, numpy as np
sys.path.insert(0, r"<skill folder>\tools\measure")
import film_motion as FM
out = sys.argv[1]; R = json.load(open(out)) if os.path.exists(out) else {}
for arg in sys.argv[2:]:
    lab, v = arg.split("=", 1)
    if lab in R: continue
    S = FM.series(FM.raw(v)); sp = np.array(S["sp"]); cut = np.array(S["cut"], bool); fps = S["fps"]; W = int(10 * fps); st = int(5 * fps)
    rows = []
    for a in range(0, max(1, len(sp) - W + 1), st):
        w = sp[a:a + W][~cut[a:a + W]]
        if len(w) < W * 0.6: continue
        rows.append(dict(t=round(a / fps, 1), p50=round(float(np.median(w)), 2), still=round(float((w < 0.3).mean() * 100), 1), settled=round(float((w < 2).mean() * 100), 1)))
    R[lab] = rows; json.dump(R, open(out, "w"), indent=0); print(lab, len(rows), "windows")
