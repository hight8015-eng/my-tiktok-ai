"""cine_look.py: the CINEMATIC LOOK gate (CB 2026-11-10). Measures a rendered film, or the look frames of stage 9, against what
five of Rick's films measure (references/remeasure/compare_2026-11-10: Railroads, Roller Coasters, Drivers, Pink Prison, Storm Oil).
It checks what the camera gates cannot see: vignette, shadow tint, haze, sky against ground, fine surface detail, glints, colour
strength of lit surfaces, sharpness, and how much the light changes across the film.

    python tools/measure/cine_look.py <video.mp4 | folder of frames | frame files...> [--interior] [--out <folder>]

A video is sampled at one frame per second. --interior skips the two outdoor gates (haze, sky against ground).
--mood day|dark|mid (CB 2026-11-19 "The top 5", BURGER_SUITE B7; bands references/measure/gates_mood.json): the stretch's mood from
film_head. DAY: Ymean .39-.66, deep shade median < .25. DARK: Ymean .18-.30 (FAIL > .32), deep shade median >= .33, haze off,
dark_p90 >= .40 is a FAIL gate (11k5 on the dark-tagged stretch). mid (or none) = the old bands.
Writes <out>/cine_look.md + cine_look.json. Exit code 1 on any FAIL. Bands: references/measure/gates_cine.json.
"""
import os, sys, json, glob, subprocess
import numpy as np
from PIL import Image
from scipy import ndimage as ni
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
import grade_metrics as GM, look_3d as L3, quality_metrics as QM
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile"); CB_RULES 11t
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)
HINT = next((x for i, x in enumerate(sys.argv[1:]) if not x.startswith("--") and (i == 0 or sys.argv[i] in ("--film", "--mix") or not sys.argv[i].startswith("--"))), None)
for _k in ("--film", "--mix"):
    if _k in sys.argv[:-1] and sys.argv[sys.argv.index(_k) + 1].endswith(".json"): HINT = sys.argv[sys.argv.index(_k) + 1]   # a film.json names the film

def extra(rgb):
    H, W = rgb.shape[:2]; Y = rgb @ np.array([.2126, .7152, .0722], np.float32); k = np.ones((H, W), bool); k[int(.62 * H):int(.78 * H)] = False; y = Y[k]
    r = dict(dark=float((y < .2).mean()), top_bot=float(Y[:H // 3].mean() / (Y[int(.8 * H):].mean() + 1e-6)))
    bs = 24; hb, wb = H // bs, W // bs; bl = lambda x: x[:hb * bs, :wb * bs].reshape(hb, bs, wb, bs).transpose(0, 2, 1, 3).reshape(hb, wb, -1)
    fine = bl(Y - ni.gaussian_filter(Y, 1.5)).std(-1); coarse = bl(ni.gaussian_filter(Y, 3) - ni.gaussian_filter(Y, 8)).std(-1); s = (coarse > .012) & (bl(k.astype(np.float32)).min(-1) > 0)
    r["sharp"] = float(np.median(fine[s] / coarse[s])) if s.sum() > 20 else None
    L, a, b = GM.srgb_to_lab(rgb); r["L"] = float(L[k].mean()); return r

def measure(files):
    rows = []
    for f in files:
        im = Image.open(f).convert("RGB").resize((540, 960), Image.LANCZOS); rgb = np.asarray(im, np.float32) / 255
        if rgb.mean() < .02: continue
        g = GM.frame_metrics(rgb); q = QM.metrics(im); e = extra(rgb)
        try: l3 = L3.m(f)
        except Exception: l3 = {}
        rows.append(dict(vignette=g["corner_over_centre"], shadow_b=g["dark_bstar_mean"], Ymean=g["Ymean"], haze=q["haze_masked"], hf=q["hf_surface"], spec=l3.get("spec"), litC=l3.get("litC50"), clip=l3.get("clip_pct"), **e))
    med = lambda k: (lambda v: round(float(np.median(v)), 3) if v else None)([r[k] for r in rows if r.get(k) is not None and np.isfinite(r[k])])
    M = {k: med(k) for k in ("vignette", "shadow_b", "Ymean", "haze", "top_bot", "hf", "spec", "litC", "clip", "sharp")}
    M["deep"] = med("dark")
    if len(rows) >= 10: M["L_spread"] = round(float(np.std([r["L"] for r in rows])), 2); M["dark_p90"] = round(float(np.percentile([r["dark"] for r in rows], 90)), 3)
    return M, len(rows)

if __name__ == "__main__":
    A = sys.argv[1:]; get = lambda k, d=None: A[A.index(k) + 1] if k in A else d; interior = "--interior" in A
    src = [a for i, a in enumerate(A) if not a.startswith("--") and (i == 0 or A[i - 1] not in ("--out", "--mood"))]
    out = get("--out", os.path.join(os.path.dirname(os.path.abspath(src[0])), "cine_look")); os.makedirs(out, exist_ok=True)
    if len(src) == 1 and src[0].lower().endswith((".mp4", ".mov", ".mkv", ".webm")):
        F = os.path.join(out, "frames"); os.makedirs(F, exist_ok=True)
        for f in glob.glob(os.path.join(F, "*.jpg")): os.remove(f)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src[0], "-vf", "fps=1,scale=540:960:flags=lanczos", "-q:v", "2", os.path.join(F, "f_%03d.jpg")], check=True); files = sorted(glob.glob(os.path.join(F, "*.jpg")))
    elif len(src) == 1 and os.path.isdir(src[0]): files = sorted(f for f in glob.glob(os.path.join(src[0], "*")) if f.lower().endswith((".png", ".jpg", ".jpeg")))
    else: files = src
    G = PROF.load_gate("gates_cine.json", HINT)["gate"]; M, n = measure(files)          # STORY PROFILE bands (11t); classic = the file
    mood = (get("--mood", "mid") or "mid").lower(); MB = PROF.load_gate("gates_mood.json", HINT).get(mood)
    if MB is None: print("unknown --mood %s (day | dark | mid)" % mood); sys.exit(2)
    if mood != "mid":                                       # MOOD BANDS (B7): the stretch's own band replaces the one-band gates
        G = dict(G); G["Ymean"] = dict(G["Ymean"], **{"pass": MB["Ymean"]["pass"], "warn": MB["Ymean"]["warn"]}, text="brightness, mean (%s band)" % mood.upper(),
                                     target="%.2f-%.2f (Rick %s frames)" % (MB["Ymean"]["pass"][0], MB["Ymean"]["pass"][1], mood.upper()))
        G["deep"] = dict(MB["deep"], text="deep shade (Y < .2) median share (%s band)" % mood.upper(), target=("< .25 (Rick DAY p90 .23)" if mood == "day" else ">= .33 (Rick DARK p10 .33, median .56)"),
                         fix=("a day stretch reads as night: lift the fill and the ambient, open the shadows" if mood == "day" else "a night that is not dark (firelight/moonrakers 0 dark frames): lower the world exposure and the ambient, keep one lit pool, faces stay lit"))
        if PROF.note(HINT) and isinstance(MB.get("deep"), dict) and isinstance(MB["deep"].get("pass"), list): G["deep"]["target"] = "%s (%s band, story profile)" % (PROF._fmt(MB["deep"]["pass"]), mood.upper())
        if not MB["haze"]: G.pop("haze", None)
        if MB["dark_p90_gate"]: G["dark_p90"] = dict(G["dark_p90"], warn=[0.4, None], text="deep shade p90 of the DARK-tagged stretch (11k5)", target=">= 0.40 on the stretch tagged dark")
    if PROF.note(HINT): print(PROF.note(HINT))
    band = lambda v, b: (b[0] is None or v >= b[0]) and (b[1] is None or v <= b[1]); R = []
    for k, g in G.items():
        if M.get(k) is None or (interior and g.get("exterior")): continue
        v = M[k]; st = "PASS" if band(v, g["pass"]) else "WARN" if band(v, g["warn"]) else "FAIL"
        R.append(dict(name=g["text"], value=v, status=st, target=g["target"], fix="" if st == "PASS" else g["fix"]))
        print("  %-4s %-58s %-8s target %s" % (st, g["text"], v, g["target"]))
        if st != "PASS": print("         FIX: " + g["fix"])
    nf = sum(r["status"] == "FAIL" for r in R); nw = sum(r["status"] == "WARN" for r in R)
    json.dump(dict(source=src, frames=n, values=M, gates=R), open(os.path.join(out, "cine_look.json"), "w"), indent=1)
    md = ["# Cinematic look check", "", "%d gates: %d pass, %d warn, %d fail. %d frames measured." % (len(R), len(R) - nf - nw, nw, nf, n), "", "| | Gate | Value | Target | Fix |", "|-|-|-|-|-|"] + ["| %s | %s | %s | %s | %s |" % (r["status"], r["name"], r["value"], r["target"], r["fix"]) for r in R]
    open(os.path.join(out, "cine_look.md"), "w", encoding="utf-8").write("\n".join(md) + "\n")
    print("RESULT: %d FAIL, %d WARN of %d gates -> %s" % (nf, nw, len(R), os.path.join(out, "cine_look.md"))); sys.exit(1 if nf else 0)
