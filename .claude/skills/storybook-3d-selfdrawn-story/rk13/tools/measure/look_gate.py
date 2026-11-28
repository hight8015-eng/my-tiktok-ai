"""LOOK GATE (CB 2026-11-18, V1.3, from a premium member's review: "lighting too flat", "unnaturally dark patches on the
ground", "textures artificial and repetitive", "constantly floating glowing particles", "too much sky / empty space").
Picture numbers that density_check.py cannot see, all at 540x960 with the caption band (62-78 % H) masked, judged against
Rick's own frames (120 frames from his 10 newest Shorts: references/measure/gates_look.json, made with --calibrate).

  black_pct  % of the lower world (rows 50-100 %) with luminance < 0.05 in blobs >= 400 px = crushed-black shadow patches
             on the ground (thin ink lines do not count). Rick: 0 in 3 of 4 frames.     FAIL above 1.0
  tiling     texture repetition on the ground nearest the lens (below the caption band): max normalised autocorrelation of
             the high-passed luminance at a 24-200 px shift. Natural ground stays low.  FAIL above Rick p90 (0.431)
  flat_light luminance spread p95 - p5 of the frame: flat, even light reads low.        FAIL below Rick p10 (0.417)
  top_empty  % of the top band (rows 0-30 %) that is flat: REPORT ONLY. Rick's own openings range 0-78 % (night skies), so
             "too much sky" is judged with the hero size of the hook test and frame_checks --all-frames, not with this number.
  dust       (with --film) floating glow motes are a KIT SETTING, not a picture number (a pixel count cannot tell a mote from a
             highlight: Rick's frames hold ~150 small bright specks each). FAIL when film.json or a place sets post.dust > 0
             without a "dust_cause" (the light beam, the step, the fire that makes it).

PASS rule: a frame passes when black_pct, tiling and flat_light pass. A film passes when frame 0, the hook frames and at least
90 % of the sampled frames pass, and the dust check passes. Exit code 1 otherwise.

MOOD (CB 2026-11-19 "The top 5", BURGER_SUITE B7; references/measure/gates_mood.json): --mood day|dark|mid sets the band for all
inputs; with --film and a film_head.json beside it, each video frame takes its stretch's "mood". DARK: black_pct <= 12,
flat_light >= .29; DAY: black_pct <= 1, flat_light >= .42; mid (none) = the old limits. Tiling is the same for every mood.

Usage:
  python tools/measure/look_gate.py <video|folder|img>... [--film film.json] [--mood day|dark|mid] [--every 1.0] [--json out.json]
  python tools/measure/look_gate.py --calibrate <folder of Rick frames>   (rewrites references/measure/gates_look.json)
"""
import sys, os, json, glob, subprocess, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile"); CB_RULES 11t
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)
HINT = next((x for i, x in enumerate(sys.argv[1:]) if not x.startswith("--") and (i == 0 or sys.argv[i] in ("--film", "--mix") or not sys.argv[i].startswith("--"))), None)
for _k in ("--film", "--mix"):
    if _k in sys.argv[:-1] and sys.argv[sys.argv.index(_k) + 1].endswith(".json"): HINT = sys.argv[sys.argv.index(_k) + 1]   # a film.json names the film

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
GATES = os.path.join(ROOT, "references", "measure", "gates_look.json")
W, H = 540, 960
CAP = (int(.62 * H), int(.78 * H))
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def load(img):
    a = np.asarray(Image.open(img).convert("RGB").resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    return a @ LUMA


def metrics(path):
    Y = load(path)
    keep = np.ones((H, W), bool); keep[CAP[0]:CAP[1]] = False
    # black patches in the lower world
    low = np.zeros((H, W), bool); low[H // 2:] = True; low &= keep
    blk = (Y < .05) & low
    lab, n = ndimage.label(blk)
    sizes = ndimage.sum(blk, lab, range(1, n + 1)) if n else np.array([])
    black_pct = float(sizes[sizes >= 400].sum() / max(low.sum(), 1) * 100)
    # tiling in the lower world (below the caption band, the ground nearest the lens)
    g = Y[CAP[1]:, :]
    hp = g - ndimage.gaussian_filter(g, 6)
    hp = hp - hp.mean(); den = (hp ** 2).sum()
    tiling = 0.0
    if den > 1e-6:
        F = np.fft.rfft2(hp, s=(2 * hp.shape[0], 2 * hp.shape[1]))
        ac = np.fft.irfft2(F * np.conj(F))[:hp.shape[0], :hp.shape[1]] / den
        yy, xx = np.mgrid[:ac.shape[0], :ac.shape[1]]
        r = np.hypot(yy, xx)
        # overlap correction: autocorrelation at shift s only uses (h-dy)(w-dx) of the area
        ov = (hp.shape[0] - yy) * (hp.shape[1] - xx) / (hp.shape[0] * hp.shape[1])
        ring = (r >= 24) & (r <= 200) & (ov > .35)
        tiling = float((ac[ring] / ov[ring]).max()) if ring.any() else 0.0
    # empty top band
    T = Y[: int(.30 * H)]
    gx = np.hypot(ndimage.sobel(T, 1), ndimage.sobel(T, 0)) / 4
    e = gx > .08
    cw, ch = W // 6, T.shape[0] // 3
    flat = 0
    for j in range(3):
        for i in range(6):
            c = (slice(j * ch, (j + 1) * ch), slice(i * cw, (i + 1) * cw))
            if e[c].mean() < .02 and T[c].std() < .035:
                flat += 1
    top_empty = flat / 18 * 100
    flat_light = float(np.percentile(Y[keep], 95) - np.percentile(Y[keep], 5))
    return dict(black_pct=round(black_pct, 2), tiling=round(tiling, 3), top_empty=round(top_empty, 1), flat_light=round(flat_light, 3))


def frames_of(src, every):
    if os.path.isdir(src):
        return sorted(glob.glob(os.path.join(src, "*.png")) + glob.glob(os.path.join(src, "*.jpg")))
    if src.lower().endswith((".mp4", ".mov", ".webm", ".mkv")):
        d = tempfile.mkdtemp(prefix="lookgate_")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", f"fps=1/{every},scale={W}:{H}", os.path.join(d, "f_%04d.png")], check=True)
        return sorted(glob.glob(os.path.join(d, "*.png")))
    return [src]


def calibrate(folder):
    rows = [metrics(p) for p in sorted(glob.glob(os.path.join(folder, "*.png")))]
    out = {"_source": f"{len(rows)} Rick frames ({folder}), measured {__import__('datetime').date.today()}", "n": len(rows)}
    for k in ("black_pct", "tiling", "top_empty", "flat_light"):
        v = np.array([r[k] for r in rows], float)
        out[k] = {"p10": round(float(np.percentile(v, 10)), 3), "p50": round(float(np.percentile(v, 50)), 3), "p90": round(float(np.percentile(v, 90)), 3)}
    json.dump(out, open(GATES, "w"), indent=1)
    print(json.dumps(out, indent=1))


MOODS = PROF.load_gate("gates_mood.json", HINT)          # STORY PROFILE (11t); classic = the file


def judge(m, G, mood="mid"):
    f = {}; B = MOODS.get(mood) or MOODS["mid"]
    f["black_pct"] = m["black_pct"] <= B["black_pct"]
    f["tiling"] = m["tiling"] <= G["tiling"]["p90"]
    f["flat_light"] = m["flat_light"] >= (B["flat_light"] if B["flat_light"] is not None else G["flat_light"]["p10"])
    return f


def mood_at(film, t):
    """the mood of the stretch that holds second t (film_head.json beside film.json); 'mid' when untagged"""
    hp = os.path.join(os.path.dirname(os.path.abspath(film)), "film_head.json")
    if not os.path.exists(hp): return "mid"
    H = json.load(open(hp, encoding="utf-8")); fr = t * H.get("fps", 30)
    for s in H.get("stretches", []):
        if s["a"] <= fr <= s["b"]: return s.get("mood", "mid")
    return "mid"


def main():
    A = sys.argv[1:]
    if not A:
        print(__doc__); sys.exit(2)
    if A[0] == "--calibrate":
        calibrate(A[1]); return
    every = float(A[A.index("--every") + 1]) if "--every" in A else 1.0
    jout = A[A.index("--json") + 1] if "--json" in A else None
    film = A[A.index("--film") + 1] if "--film" in A else None
    srcs = [a for i, a in enumerate(A) if not a.startswith("--") and (i == 0 or A[i - 1] not in ("--every", "--json", "--film", "--mood"))]
    gmood = A[A.index("--mood") + 1] if "--mood" in A else None
    dust_ok, dust_msg = True, "dust: not checked (no --film)"
    if film:
        F = json.load(open(film, encoding="utf-8")); bad = []
        fp = F.get("post") if isinstance(F.get("post"), dict) else {}
        if (fp.get("dust", 0) or 0) > 0 and not fp.get("dust_cause"): bad.append(f"film post.dust={fp['dust']} without dust_cause (kit default is 0 since V1.3)")
        for k, pl in (F.get("places") or {}).items():
            pp = pl.get("post") if isinstance(pl.get("post"), dict) else {}
            if (pp.get("dust", 0) or 0) > 0 and not (pp.get("dust_cause") or fp.get("dust_cause")): bad.append(f"place {k} post.dust={pp['dust']} without dust_cause")
        dust_ok = not bad; dust_msg = "dust: PASS" if dust_ok else "dust: FAIL " + "; ".join(bad)
    G = json.load(open(GATES))
    res, nfail = [], 0
    for s in srcs:
        isvid = s.lower().endswith((".mp4", ".mov", ".webm", ".mkv"))
        for i, p in enumerate(frames_of(s, every)):
            mood = gmood or (mood_at(film, i * every) if (film and isvid) else "mid")
            m = metrics(p); f = judge(m, G, mood); ok = all(f.values()); nfail += not ok
            res.append(dict(frame=p, mood=mood, **m, fails=[k for k, v in f.items() if not v]))
            print(("PASS " if ok else "FAIL ") + os.path.basename(p) + f"  [{mood}]  " + "  ".join(f"{k} {m[k]}{'' if f.get(k, True) else ' <-'}" for k in m))
    share = 1 - nfail / max(len(res), 1)
    lim = {"black_pct": 1.0, "tiling": G["tiling"]["p90"], "flat_light": G["flat_light"]["p10"]}
    print(f"\nLOOK GATE: {len(res) - nfail}/{len(res)} frames pass ({share * 100:.0f} %, need 90 % + frame 0 + the hook). Limits: {lim}. top_empty is report only.")
    print(dust_msg)
    if jout:
        json.dump(dict(frames=res, pass_share=share, limits=lim, dust=dust_msg), open(jout, "w"), indent=1)
    sys.exit(0 if share >= .9 and dust_ok else 1)


if __name__ == "__main__":
    main()
