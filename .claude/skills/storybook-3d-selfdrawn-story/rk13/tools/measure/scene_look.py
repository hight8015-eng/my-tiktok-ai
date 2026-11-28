"""SCENE LOOK: colour and depth per scene, measured against Rick (CB 2026-11-19 on the firecracker lab: "what cause the
environment visual to be so monoton. not like ricks?", then "leave this one. just for future projects. also it should look
more cinematic. to have better depth"). CB_RULES 11m. Runs on every stretch (tools/run_stretch.sh) so a monotone or flat set
is caught on the first render, not on the final.

Numbers per frame (540x960, caption band 62-78 % masked, ink lines left out):
  base_chroma   median Lab chroma C* of the frame: the BIG SURFACES. Magnitude alone cannot diagnose a monotonous palette.
  accent        p97 chroma: is there ONE loud accent at all (hero object, costume, rug)?
  hue_families  how many of 12 hue bins hold >= 5 % of the coloured pixels (C* >= 12). One material in one hue = 1-2.
  cool_share    share of coloured pixels with a cool hue (green-blue-violet): the cool counterweight to warm light.
  haze_lift     far band (rows 28-50 %) p10 luma minus near band (rows 80-100 %) p10 luma, x 100: the distance lifted
                into air (atmospheric perspective). Flat depth reads ~0.
  far_contrast  far band (p90-p10) / near band (p90-p10): the distance quieter than the foreground (< 1 = depth).
  depth_temp    far band mean b* minus near band mean b* (Lab): the distance cooler (negative) than the foreground.
Whole-film reference bands are diagnostic context only, not universal per-scene limits.
Outliers require artistic review against the approved palette, not automatic desaturation.

  python tools/measure/scene_look.py <frames folder | video | images...> [--every 1.0] [--json out.json]
  python tools/measure/scene_look.py --calibrate <folder of Rick frames>...   (writes references/measure/gates_scene.json)
Exit 0 after successful measurement. Warnings are not visual approval; artistic review remains required."""
import sys, os, glob, json, subprocess, tempfile
import numpy as np
from PIL import Image
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile"); CB_RULES 11t
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)
HINT = next((x for i, x in enumerate(sys.argv[1:]) if not x.startswith("--") and (i == 0 or sys.argv[i] in ("--film", "--mix") or not sys.argv[i].startswith("--"))), None)
for _k in ("--film", "--mix"):
    if _k in sys.argv[:-1] and sys.argv[sys.argv.index(_k) + 1].endswith(".json"): HINT = sys.argv[sys.argv.index(_k) + 1]   # a film.json names the film

try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
GATES = os.path.join(ROOT, "references", "measure", "gates_scene.json")
W, H = 540, 960; CAP = (int(.62 * H), int(.78 * H))
FIX = {"base_chroma": "review palette and focal hierarchy against the approved look; do NOT reduce saturation just to match this whole-film band",
       "hue_families": "review material separation; a deliberately limited palette is valid",
       "cool_share": "review motivated lighting; no mandatory cool-fill quota",
       "haze_lift": "review actual depth; screen rows are not depth measurements and do not justify adding fog",
       "far_contrast": "review focal readability; preserve detail and contrast when the scene requires them"}


def lab(rgb):
    c = np.where(rgb > .04045, ((rgb + .055) / 1.055) ** 2.4, rgb / 12.92)
    M = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]])
    xyz = c @ M.T / np.array([.9505, 1., 1.089])
    f = np.where(xyz > .008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def measure(path):
    a = np.asarray(Image.open(path).convert("RGB").resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    keep = np.ones((H, W), bool); keep[CAP[0]:CAP[1]] = False
    L = lab(a); y = a @ np.array([.2126, .7152, .0722], np.float32)
    keep &= y > .07                                            # ink lines and black outlines are not surfaces
    C = np.hypot(L[..., 1], L[..., 2]); hue = (np.degrees(np.arctan2(L[..., 2], L[..., 1])) + 360) % 360
    col = keep & (C >= 12)
    bins = np.histogram(hue[col], bins=12, range=(0, 360))[0]; share = bins / max(bins.sum(), 1)
    cool = ((hue > 150) & (hue < 320))[col].mean() if col.any() else 0.0
    fb = keep.copy(); fb[:int(.28 * H)] = False; fb[int(.50 * H):] = False
    nb = keep.copy(); nb[:int(.80 * H)] = False
    pf, pn = y[fb], y[nb]
    far_c = (np.percentile(pf, 90) - np.percentile(pf, 10)) / max(np.percentile(pn, 90) - np.percentile(pn, 10), 1e-3) if pf.size and pn.size else 1.0
    return {"base_chroma": float(np.median(C[keep])), "accent": float(np.percentile(C[keep], 97)), "hue_families": int((share >= .05).sum()),
            "cool_share": float(cool), "haze_lift": float((np.percentile(pf, 10) - np.percentile(pn, 10)) * 100) if pf.size and pn.size else 0.0,
            "far_contrast": float(far_c), "depth_temp": float(L[..., 2][fb].mean() - L[..., 2][nb].mean()) if fb.any() and nb.any() else 0.0}


def frames(args, every):
    out = []
    for a in args:
        if os.path.isdir(a): out += sorted(glob.glob(os.path.join(a, "*.png")) + glob.glob(os.path.join(a, "*.jpg")))
        elif a.lower().endswith((".mp4", ".mov", ".webm")):
            d = tempfile.mkdtemp(); subprocess.run(["ffmpeg", "-v", "error", "-i", a, "-vf", f"fps={1 / every},scale={W}:{H}", os.path.join(d, "f_%04d.png")], check=True)
            out += sorted(glob.glob(os.path.join(d, "*.png")))
        else: out.append(a)
    return out


KEYS = ["base_chroma", "accent", "hue_families", "cool_share", "haze_lift", "far_contrast", "depth_temp"]
RULE = {"base_chroma": "max", "hue_families": "min", "cool_share": "min", "haze_lift": "min", "far_contrast": "max"}


def main():
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help"): print(__doc__); sys.exit(0)
    every = float(a[a.index("--every") + 1]) if "--every" in a else 1.0
    jout = a[a.index("--json") + 1] if "--json" in a else None
    src = [x for i, x in enumerate(a) if not x.startswith("--") and (i == 0 or a[i - 1] not in ("--every", "--json"))]
    fs = frames(src, every)
    if not fs: sys.exit("no frames")
    rows = [measure(f) for f in fs]
    if "--calibrate" in a:
        g = {"_source": f"{len(rows)} Rick frames from {', '.join(os.path.basename(s.rstrip('/')) for s in src)}", "n": len(rows)}
        for k in KEYS:
            v = np.array([r[k] for r in rows]); g[k] = {"p10": round(float(np.percentile(v, 10)), 3), "p50": round(float(np.median(v)), 3), "p90": round(float(np.percentile(v, 90)), 3)}
        json.dump(g, open(GATES, "w"), indent=1); print("wrote", GATES); print(json.dumps(g, indent=1)); return
    g = PROF.load_gate("gates_scene.json", HINT)                   # STORY PROFILE (11t); classic = the file
    if PROF.note(HINT): print(PROF.note(HINT))
    med = {k: float(np.median([r[k] for r in rows])) for k in KEYS}; fails = []
    print(f"SCENE LOOK on {len(rows)} frames (Rick band p10-p90 from {g['n']} of his frames)")
    for k in KEYS:
        b = g[k]; v = med[k]; rule = RULE.get(k); F = g.get("_film_level", {})
        lim = {"base_chroma": F.get("base_chroma_max"), "hue_families": F.get("hue_families_min"), "cool_share": F.get("cool_share_min")}.get(k)
        if lim is None: rule = None                              # haze_lift, far_contrast: Rick's films spread too wide to judge (report only)
        bad = (rule == "max" and v > lim) or (rule == "min" and v < lim)
        muted = k in ("base_chroma", "accent") and v < b["p10"]
        if muted:
            print(f"  Review muted {k}: below the low end of the stored reference sample. Compare a scene-matched frame; check the largest visible surfaces, lit/shaded separation and final output transform.")
            bad = True
        tag = "WARN" if bad else "info"
        print(f"  {tag:4s} {k:13s} {v:7.2f}   Rick p10 {b['p10']:.2f} / p50 {b['p50']:.2f} / p90 {b['p90']:.2f}" + (f"\n         review: {FIX[k]}" if bad and not muted else ""))
        if bad: fails.append(k)
    print("SCENE LOOK: REPORT ONLY; artistic review required" + ("; outside whole-film bands: " + ", ".join(fails) if fails else ""))
    if jout: json.dump({"median": med, "fails": [], "warnings": fails, "status": "review_required", "frames": rows}, open(jout, "w"), indent=1)
    sys.exit(0)


if __name__ == "__main__":
    main()
