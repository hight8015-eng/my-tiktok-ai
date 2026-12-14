"""ANGLE MIX: does the camera change its height and angle with the story, as Rick's does? (CB 2026-11-19: "his view angle is
also much different. is mostly slight down to top view ours is the opposite"). CB_RULES 11m3.

Measured 2026-11-19 (vanishing-line tilt estimate on 1 frame/s, checked against our baked cameras: within about 2 degrees):
  Rick, 8 films:  median about 2.5 degrees down; HIGH (looking down more than 8 degrees) 16-38 % of frames (all films 28 %),
                  LOW (looking up more than 3 degrees) 7-51 % (all films 22 %); eye level for talk.
  Our firecracker hook: HIGH 5 %, LOW 0 %: one mild angle at 1.3 m the whole time.
Reads the baked camera (out/plan/camera_baked.json, written by tools/film_plan.py bake) of one film.json or of every stretch:
  python tools/measure/angle_mix.py <film.json | episodes/<film>>     -> shares, camera heights, PASS/WARN
A whole film FAILS (exit 1) when HIGH < 15 % or LOW < 7 % (2026-11-19, CB "ok please fix these mention issue all": the WARN let
every film through at LOW 2 %); one stretch alone only reports (a talk stretch may stay level). tools/film_plan.py check gates the same
shares on the plan, and close faces looking down more than 10 degrees."""
import sys, os, json, glob, math
import numpy as np
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile"); CB_RULES 11t
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)

try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception: pass
a = sys.argv[1:]
if not a: print(__doc__); sys.exit(0)
t = a[0]
paths = [os.path.join(os.path.dirname(t), "out", "plan", "camera_baked.json")] if t.endswith(".json") else \
    glob.glob(os.path.join(t, "out", "plan", "camera_baked.json")) + glob.glob(os.path.join(t, "*", "out", "plan", "camera_baked.json"))
P, Hh = [], []
for p in paths:
    if not os.path.exists(p): continue
    for fr in json.load(open(p))["frames"]:
        q, m = fr["pos"], fr["aim"]
        P.append(math.degrees(math.atan2(m[2] - q[2], math.hypot(m[0] - q[0], m[1] - q[1])))); Hh.append(q[2])
if not P: sys.exit("no baked camera: run python tools/film_plan.py bake <film.json> first")
P = np.array(P); high = 100 * (P < -8).mean(); low = 100 * (P > 3).mean()
print(f"ANGLE MIX over {len(P)} frames from {len(paths)} plan(s): median {np.median(P):.1f} deg | HIGH (down > 8) {high:.0f} % "
      f"(Rick 16-38 %) | LOW (up > 3) {low:.0f} % (Rick 7-51 %) | camera height p10/p50/p90 {np.percentile(Hh, 10):.2f}/{np.median(Hh):.2f}/{np.percentile(Hh, 90):.2f} m")
whole = not t.endswith(".json")
BH, BL = PROF.band("camera.high_pct", t), PROF.band("camera.low_pct", t)      # STORY PROFILE (11t); classic = 15 / 7
HI_MIN = BH["pass"][0] if BH else 15; LO_MIN = BL["pass"][0] if BL else 7
if PROF.note(t): print("  " + PROF.note(t) + " | HIGH >= %s, LOW >= %s" % (HI_MIN, LO_MIN))
if whole and (high < HI_MIN or low < LO_MIN):
    print("  FAIL: the camera keeps one angle. Plan HIGH shots (camera raised above the set, looking down on wide, scale and place "
          "shots: the floor, rug or street as a design surface) and LOW shots (hero and power moments, looking up); eye level for talk. "
          "Close faces stay within the camsafe 10 degrees (CB_RULES 11m3).")
    sys.exit(1)
else: print("  PASS" if whole else "  (one stretch: report only; the whole film is judged)")
