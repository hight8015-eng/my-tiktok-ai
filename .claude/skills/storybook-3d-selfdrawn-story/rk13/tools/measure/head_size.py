"""HEAD SIZE: are the faces as close as Rick's? (CB 2026-11-19, "ok please fix these mention issue all and update the full rule",
gap 5 of the Rick comparison: his biggest head p90 21.3 % of the frame height, ours about 17 %). CB_RULES 11p5.

Finds the drawn heads per frame (the white-face detector of tools/face_harvest.py heads(), the probe of
references/reports/other_creator_2026-11-19/face_size.py) and reads the BIGGEST head as a share of the frame height.

  python tools/measure/head_size.py <video.mp4 | frames folder | frame files...> [--every 1.0] [--stretch] [--json out.json]

Numbers:  head_p50 / head_p90  biggest head per frame with a face, % of frame height
          closeup_pct          frames whose biggest head is over 15 % of the height
          closeups             CLOSE-UP MOMENTS: separate runs of frames with a head of 18 % or more (a gap under 1 s joins them)
Calibrated on Rick's 8 films (dragon jar + 7 newest, 1 frame per second, references/measure/gates_head.json):
  head p90 13.9-24.0 % (median 21.3); close-up moments 0-4.6 per minute (median 3.5: about one every 17 s, 2-3 per 30 s);
  ours (firelight, traffic, braking, elevator, goldrush): p90 14.9 / 13.8 / 17.0 / 22.2 / 30.1, moments 0 / 0 / 2.4 / 3.3 / 6.0 per minute.
Gates:  whole film  head p90 >= 18 PASS, 13-18 WARN, < 13 FAIL (under every Rick film); close-up moments >= 2.5 per minute PASS, else WARN
        --stretch   close-up moments >= 1 PASS, 0 WARN (a stretch under 8 s only reports). The PLAN gate that blocks is in
                    tools/film_plan.py check ("close-up moments per minute", FAIL under 1.5 in a film of 30 s or more).
Exit 1 on a FAIL.
"""
import os, sys, glob, json, subprocess, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile"); CB_RULES 11t
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)
HINT = next((x for i, x in enumerate(sys.argv[1:]) if not x.startswith("--") and (i == 0 or sys.argv[i] in ("--film", "--mix") or not sys.argv[i].startswith("--"))), None)
for _k in ("--film", "--mix"):
    if _k in sys.argv[:-1] and sys.argv[sys.argv.index(_k) + 1].endswith(".json"): HINT = sys.argv[sys.argv.index(_k) + 1]   # a film.json names the film


def heads(img):
    """(top, left, height, width) of every drawn face: a white blob with holes (eyes, mouth) and a dark outline ring"""
    f = img.astype(np.int16); mn, mx = f.min(2), f.max(2); luma = f.mean(2)
    white = (luma > 188) & (mn > 140) & (mx - mn < 62); dark = luma < 95
    lab, n = ndi.label(white, np.ones((3, 3))); out = []
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        if sl is None: continue
        hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if hh < 26 or ww < 26 or hh * ww > img.shape[0] * img.shape[1] * .3 or not (.6 < hh / ww < 1.6): continue
        comp = lab[sl] == i; fill = ndi.binary_fill_holes(comp); a = fill.sum()
        if not (.5 < a / (hh * ww) < .92): continue
        holes = (fill & ~comp).sum() / a
        if not (.015 < holes < .4): continue
        y0, x0 = max(0, sl[0].start - 4), max(0, sl[1].start - 4); y1, x1 = min(img.shape[0], sl[0].stop + 4), min(img.shape[1], sl[1].stop + 4)
        big = np.zeros((y1 - y0, x1 - x0), bool); big[sl[0].start - y0:sl[0].start - y0 + hh, sl[1].start - x0:sl[1].start - x0 + ww] = fill
        ring = ndi.binary_dilation(big, iterations=3) & ~big
        if ring.sum() == 0 or dark[y0:y1, x0:x1][ring].mean() < .35: continue
        if ndi.label(dark[sl] & ndi.binary_erosion(fill, iterations=2))[1] < 1: continue
        out.append((sl[0].start, sl[1].start, hh, ww))
    return out


def frames_of(src, every):
    if len(src) == 1 and src[0].lower().endswith((".mp4", ".mov", ".mkv", ".webm")):
        d = tempfile.mkdtemp(prefix="head_size_")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src[0], "-vf", "fps=%g,scale=540:960" % (1.0 / every), os.path.join(d, "f_%04d.png")], check=True)
        return sorted(glob.glob(os.path.join(d, "*.png"))), every
    if len(src) == 1 and os.path.isdir(src[0]):
        return sorted(f for f in glob.glob(os.path.join(src[0], "*")) if f.lower().endswith((".png", ".jpg", ".jpeg"))), every
    return list(src), every


def measure(files, every):
    big = []
    for p in files:
        im = Image.open(p).convert("RGB")
        if im.size != (540, 960): im = im.resize((540, 960), Image.LANCZOS)
        hs = heads(np.asarray(im)); big.append(max(h[2] for h in hs) / 960.0 * 100 if hs else 0.0)
    b = np.array(big); have = b[b > 0]; join = max(1, int(round(1.0 / every)))
    runs = 0; last = -10 ** 9
    for i, v in enumerate(b):
        if v >= 18:
            if i - last > join: runs += 1
            last = i
    dur = len(b) * every
    return dict(frames=len(b), seconds=round(dur, 1), head_p50=round(float(np.median(have)), 1) if len(have) else 0.0,
                head_p90=round(float(np.percentile(have, 90)), 1) if len(have) else 0.0, frames_with_face=round(100.0 * len(have) / max(1, len(b))),
                closeup_pct=round(100.0 * float((b > 15).sum()) / max(1, len(b))), closeups=runs, closeups_per_min=round(60.0 * runs / max(1e-6, dur), 1))


if __name__ == "__main__":
    A = sys.argv[1:]
    if not A: print(__doc__); sys.exit(0)
    get = lambda k, d=None: A[A.index(k) + 1] if k in A else d
    every = float(get("--every", 1.0)); out = get("--json"); stretch = "--stretch" in A
    src = [a for i, a in enumerate(A) if not a.startswith("--") and (i == 0 or A[i - 1] not in ("--every", "--json"))]
    files, every = frames_of(src, every); M = measure(files, every); fails = 0
    print("HEAD SIZE over %d frames (%.0f s): biggest head p50 %.1f %% / p90 %.1f %% of the height (Rick p90 median 21.3) | close-up frames %d %% | close-up moments %d (%.1f per min, Rick median 3.5)"
          % (M["frames"], M["seconds"], M["head_p50"], M["head_p90"], M["closeup_pct"], M["closeups"], M["closeups_per_min"]))
    if stretch:
        c = M["closeups"]
        if M["seconds"] < 8: st = "PASS"; print("  (stretch under 8 s: report only)")   # st set: NameError fixed (CB 2026-11-19 "The top 5", B5)
        else:
            st = "PASS" if c >= 1 else "WARN"
            print("  %s close-up moments in the stretch: %d (target about 1 per stretch, 2-3 per 30 s: a head of 18 %% of the height or more, on the words that carry feeling)" % (st, c))
    else:
        GH = PROF.load_gate("gates_head.json", HINT)["gate"]; hp_, hw_, cp_ = GH["film_head_p90"]["pass"], GH["film_head_p90"]["warn"], GH["film_closeups_per_min"]["pass"]   # STORY PROFILE (11t); classic 18 / 13 / 2.5
        if PROF.note(HINT): print("  " + PROF.note(HINT))
        p = M["head_p90"]; st = "PASS" if p >= hp_ else "WARN" if p >= hw_ else "FAIL"; fails += st == "FAIL"
        print("  %s biggest head p90 %.1f %% (target >= %s; Rick 13.9-24.0, median 21.3)" % (st, p, hp_))
        cm = M["closeups_per_min"]; s2 = "PASS" if cm >= cp_ else "WARN"; st = st if s2 == "PASS" else ("FAIL" if st == "FAIL" else "WARN")
        print("  %s close-up moments %.1f per minute (target >= %s; Rick median 3.5)" % (s2, cm, cp_))
    if st != "PASS": print("  FIX: plan 2-3 real close-ups per 30 s (about one per stretch): push in to a head of 20-30 % of the frame height on the reaction, the reveal and the mocker's line; the camera stays within the camsafe 10 degrees on a close face")
    if out: json.dump(M, open(out, "w"), indent=1)
    sys.exit(1 if fails else 0)
