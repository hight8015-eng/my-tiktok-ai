"""DENSITY GATES (CB 2026-11-07: "maximum density, no empty space, maximum details for the whole world").
Per frame, PASS/FAIL on each measured gate (thresholds = the reference's measured medians, SKILL.md "DENSITY LAW"):
  G1 edge_density   >= 0.086          (detail_density.py; reference night median; all-light median is 0.117)
  G2 shapes         >= 736            (distinct flat-colour regions >= 30 px after 32-colour quantise)
  G3 empty cells    3d: at or below his median for that light (night 18.8 %, other lights 14.6 %); ink: == 0 (wide aerial: <= 2)   (empty_space.py 6x10 grid, caption band masked)
  G4 lit chroma     C* p90 in range (night 52-68, day 45-65)   (grade_metrics.py)
  G5 depth layers   3 of 3 frame thirds carry edge detail (>= 0.03)
QUALITY GATES (2026-11-07: "full" must also be "fine"; quality_metrics.py, bands from 317 reference night frames):
  G6 fine surface   hf_surface <= 0.343 (ref p75) AND lc_surface >= 1.10 (ref p10)
                    = surfaces carry painted variation but no pixel-level noise / blocky texels
  G7 depth haze     haze_lift >= 3.2 (ref median): the far band's black level is lifted toward the horizon colour
STYLES: --style 3d is the DEFAULT = the LOCKED LOOK, no world ink. --style ink = the old inked gates.
THE RICK DETAIL BAND (2026-11-19, CB "ok please fix these mention issue all and update the full rule"; CB_RULES 11i): the 3d gates were
re-measured on Rick's 8 newest whole films (references/measure/gates_detail.json). His frames hold about HALF our shapes (regions 681 vs
1,092, edge 0.10 vs 0.14, fine detail 0.35 vs 0.69), so the old floors (edge >= 0.14, shapes >= 702) asked for MORE than Rick. Now:
  per frame   G1 edge >= 0.035, G2 shapes >= 300 (floors against an empty frame only), G6 lc >= the reference and hf <= 0.80 (noise)
  MEDIAN BAND over all frames given (this is the gate, exit 1 on FAIL):
    one place or stretch (default): edge 0.05-0.21, shapes 420-1260, fine surface (hf) 0.20-0.63 (p5-p95 of Rick's 10 s windows)
    a whole film (--film, 1 frame/s): edge 0.06-0.19, shapes 450-1100, fine 0.20-0.58 (every Rick film inside; elevator v6 edge
    0.231, firelight v3 shapes 1,204, our five finals fine 0.53-0.86 are outside)
Usage: python density_check.py [--style 3d|ink] [--night|--day] [--aerial] [--film] img... [--json out.json]
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from detail_density import metrics as dd
from empty_space import metrics as es
from grade_metrics import frame_metrics
from quality_metrics import metrics as qm
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile"); CB_RULES 11t
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)
HINT = next((x for i, x in enumerate(sys.argv[1:]) if not x.startswith("--") and (i == 0 or sys.argv[i] in ("--film", "--mix") or not sys.argv[i].startswith("--"))), None)
for _k in ("--film", "--mix"):
    if _k in sys.argv[:-1] and sys.argv[sys.argv.index(_k) + 1].endswith(".json"): HINT = sys.argv[sys.argv.index(_k) + 1]   # a film.json names the film

T3D = {True: dict(edge=.035, shapes=300, empty=18.8, c=(26.3, 61.7), hf=.80, lc=1.508, haze=6.22), False: dict(edge=.035, shapes=300, empty=14.6, c=(24.7, 72.1), hf=.80, lc=1.364, haze=12.08)}
BAND = PROF.load_gate('gates_detail.json', HINT)        # STORY PROFILE (11t): the CEILING follows the story, the floor is locked
def target_text(k, night, style):
    if style == "ink": return {"G1_edge": ">= 0.086", "G2_shapes": ">= 736", "G3_empty": "0 %", "G4_chroma": "52-68" if night else "45-65", "G5_layers": "3", "G6_fine": "hf <= .343, lc >= 1.10", "G7_haze": ">= 3.2"}[k]
    t = T3D[night]; return {"G1_edge": f">= {t['edge']}", "G2_shapes": f">= {t['shapes']}", "G3_empty": f"<= {t['empty']} %", "G4_chroma": f"{t['c'][0]}-{t['c'][1]}", "G5_layers": "3", "G6_fine": f"hf <= {t['hf']}, lc >= {t['lc']}", "G7_haze": f">= {t['haze']}"}[k]

def check(path, night=True, aerial=False, style="3d"):
    im = Image.open(path)
    d = dd(im); e = es(im); q = qm(im)
    g = frame_metrics(np.asarray(im.convert("RGB")).astype(np.float32) / 255)
    c90 = g.get("litC_p90") or 0.0
    lo, hi = (52, 68) if night else (45, 65)
    if style == "3d":
        t = T3D[night]
        return {"G1_edge": (d["edge_density"], d["edge_density"] >= t["edge"]), "G2_shapes": (d["regions"], d["regions"] >= t["shapes"]),
                "G3_empty": (e["empty_pct"], e["max_empty_run"], e["empty_pct"] <= t["empty"]), "G4_chroma": (round(c90, 1), t["c"][0] <= c90 <= t["c"][1]),
                "G5_layers": (e["layers"], e["layers"] == 3), "G6_fine": (q["hf_surface"], q["lc_surface"], q["hf_surface"] <= t["hf"] and q["lc_surface"] >= t["lc"]),
                "G7_haze": (q["haze_masked"], q["haze_masked"] >= t["haze"])}
    gates = {
        "G1_edge": (d["edge_density"], d["edge_density"] >= 0.086),
        "G2_shapes": (d["regions"], d["regions"] >= 736),
        "G3_empty": (e["empty_pct"], e["max_empty_run"], (e["empty_pct"] == 0) if not aerial else (e["empty_pct"] <= 100 * 2 / 54)),
        "G4_chroma": (round(c90, 1), lo <= c90 <= hi),
        "G5_layers": (e["layers"], e["layers"] == 3),
        "G6_fine": (q["hf_surface"], q["lc_surface"], q["hf_surface"] <= 0.343 and q["lc_surface"] >= 1.10),
        "G7_haze": (q["haze_lift"], q["haze_lift"] >= 3.2),
    }
    return gates

if __name__ == "__main__":
    a = sys.argv[1:]
    night = "--day" not in a; aerial = "--aerial" in a; style = a[a.index("--style") + 1] if "--style" in a else "3d"
    out = a[a.index("--json") + 1] if "--json" in a else None
    files = [x for x in a if not x.startswith("--") and x != out and x != style]
    R = {}
    for f in files:
        g = check(f, night, aerial, style); R[f] = {k: list(v) for k, v in g.items()}
        n = sum(v[-1] for v in g.values())
        print(f.replace("\\", "/").split("/")[-1], f"{n}/{len(g)} PASS", " | ".join(f"{k} {v[:-1]} {'PASS' if v[-1] else 'FAIL'}" for k, v in g.items()))
    bad = 0
    if style == "3d" and R:
        med = lambda k, i=0: float(np.median([v[k][i] for v in R.values()]))
        m = dict(edge=med("G1_edge"), regions=med("G2_shapes"), hf=med("G6_fine")); BD = BAND["band_film" if "--film" in a else "band_scene"]
        parts = []
        for k, lab in (("edge", "edge"), ("regions", "shapes"), ("hf", "fine")):
            lo, hi = BD[k]; v = m[k]; st = "PASS" if lo <= v <= hi else ("FAIL_LOW" if v < lo else "FAIL_HIGH"); bad += st != "PASS"
            parts.append("%s %s %s (band %s-%s)" % (lab, round(v, 3), st, lo, hi))
        if PROF.note(HINT): print(PROF.note(HINT))
        print("DETAIL BAND %s (median of %d frames): " % ("FILM" if "--film" in a else "SCENE", len(R)) + " | ".join(parts) + (" -> PASS" if not bad else " -> FAIL"))
        if bad: print("  FIX: FAIL_HIGH = clutter: fewer, bigger shapes; plain big surfaces with one texture; a quiet area behind the faces (11m1); dressing at the edges and on the floor, not everywhere. FAIL_LOW = empty: dress the mid-ground (11i dressing step) or reframe against the sky")
        R["_band"] = dict(median=m, band=BD, fail=bad)
    if out: json.dump(R, open(out, "w"), indent=1, default=str)
    sys.exit(1 if bad else 0)
