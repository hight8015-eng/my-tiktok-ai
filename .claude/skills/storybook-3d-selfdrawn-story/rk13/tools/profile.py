"""profile.py: STORY PROFILES, the one band resolver every check tool reads (CB 2026-11-20 "yes", CB_RULES 11t).

Rick is the STRUCTURE, not an average to lock to: the STYLE bands (camera, visual, voice pace, sound, acting) follow the story's
profile, cut inside Rick's own film-to-film range; the CRAFT FLOORS never move. Profiles and the locked list:
references/measure/story_profiles.json.

A band = base gate (references/measure/gates_*.json or the tool's own classic number)
         -> the film's PROFILE overlay (film_head.json / film.json "profile", else INTAKE.md "PROFILE: <name>", else classic)
         -> the film's "story_overrides": {"<style key>": {"band": [lo, hi], "why": "<story reason>"}} (refused on a craft floor
            or without a why).
CLASSIC RICK has no overlay, so every tool gives exactly today's results.

In a tool (the import is by path: the standard library also has a module called "profile"):
    P = load_gate("gates_film.json", hint)     the gate file with the overlay applied (a deep copy; classic = the file as it is)
    b = band("plan.rests_10s", hint)           an inline band {"pass": [lo, hi], "warn": [lo, hi], "target": ..} or None (= keep
                                               the tool's own classic numbers)
hint = the film folder, its film.json, or any path inside the film; env RC_FILM_DIR (run_stretch.sh sets it) when no hint finds one.

CLI:
    python tools/profile.py show <episodes/<film> | film.json>    the profile, every band it moves (classic -> now) and the overrides
    python tools/profile.py list                                  the five profiles (the stop-1 buttons)
    python tools/profile.py sanity                                every non-classic band edge inside Rick's range; every Rick film
                                                                  passes under at least one profile (exit 1 when not)
"""
import os, sys, json, re, copy

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
MEAS = os.path.join(ROOT, "references", "measure"); PROFILES = os.path.join(MEAS, "story_profiles.json")
_cache = {}

# the tools' own classic numbers for the inline keys (written in the tools; listed here for 'show', overrides and the sanity check)
CLASSIC_INLINE = {
    "check.picture_changes_10s": {"pass": [None, 0.65], "warn": [None, 1.0]},
    "plan.pct_settled": {"pass": [30, None], "warn": [21, None]},
    "plan.rests_10s": {"pass": [2.2, 4.5], "warn": [0.9, None]},
    "plan.rest_p50": {"pass": [0.6, None], "warn": [0.45, None]},
    "plan.longest_travel": {"pass": [3.0, 7.0], "warn": [None, 9.5]},
    "plan.speed_p50": {"pass": [2.0, 6.1], "warn": [1.55, 8.1]},
    "plan.cuts_10s": {"pass": [None, 0.65], "warn": [None, 1.0]},
    "plan.face_pct": {"pass": [45, 68], "warn": [23, None]},
    "plan.world_led": {"pass": [22, 45], "warn": [None, None]},
    "plan.closeups_min": {"pass": [2.5, None], "warn": [1.5, None]},
    "plan.head_p90": {"pass": [18, None], "warn": [13, None]},
    "plan.pose_changes_10s": {"pass": [4, None], "warn": [3, None]},
    "plan.mood_changes_min": {"pass": [10, None], "warn": [4, None]},
    "camera.high_pct": {"pass": [15, None], "warn": [10, None]},
    "camera.low_pct": {"pass": [7, None], "warn": [4, None]},
    "voice.words_per_s": {"pass": [3.45, 3.90], "warn": [3.30, 4.05]},
    "sound.hits_min": {"pass": [None, 32.0], "warn": [None, 36.0]},
    "sound.gap_hits_min": {"pass": [None, 3.2], "warn": [None, 4.5]},
}
# hard limits no band may cross (the craft floor inside a style key): key -> (lowest allowed lo, highest allowed hi) for 'pass' and 'warn'
HARD = {"plan.head_p90": (13, None)}   # 2026-11-22 (CB_RULES 12x): the cut / picture-change ceiling moved to the style bands (an editing grammar, not a craft fault); the head floor stays (readability at phone size)


def _json(p):
    if p not in _cache: _cache[p] = json.load(open(p, encoding="utf-8"))
    return _cache[p]


def profiles(): return _json(PROFILES)


def _read(p):
    try: return open(p, encoding="utf-8").read()
    except Exception: return ""


def film_dir(hint=None):
    """the film folder for a hint (film folder, film.json, a stretch file, a frame inside out/...), else env RC_FILM_DIR, else None"""
    for h in ([hint] if hint else []) + ([os.environ.get("RC_FILM_DIR")] if os.environ.get("RC_FILM_DIR") else []):
        d = os.path.abspath(h)
        if os.path.isfile(d) or not os.path.isdir(d): d = os.path.dirname(d)
        best = None
        while d and len(d) > 3 and os.path.abspath(d) != os.path.abspath(ROOT):   # ours: films live outside the kit folder (was len(d) > len(ROOT))
            if any(os.path.exists(os.path.join(d, f)) for f in ("film_head.json", "film.json", "INTAKE.md")):
                best = d
                if _declared(d)[0]: return d
            nd = os.path.dirname(d)
            if nd == d: break
            d = nd
        if best: return best
    return None


def _declared(d):
    """(profile name or None, source, overrides dict) declared in one folder"""
    name, src, ov = None, None, {}
    for f in ("film.json", "film_head.json"):                       # film_head.json is read last, so it wins
        p = os.path.join(d, f)
        if os.path.exists(p):
            try: J = _json(p)
            except Exception: continue
            if isinstance(J, dict):
                if J.get("profile"): name, src = str(J["profile"]).lower(), f
                ov.update(J.get("story_overrides") or {})
    if not name:
        m = re.search(r"^\s*PROFILE:\s*([A-Za-z/ _-]+)", _read(os.path.join(d, "INTAKE.md")), re.M)
        if m: name, src = m.group(1).strip().lower(), "INTAKE.md"
    return name, src, ov


def _norm(name):
    if not name: return None
    n = name.lower().strip(); P = profiles()["profiles"]
    if n in P: return n
    for k, v in P.items():
        if n == v["label"].lower() or n.split("/")[0].strip() in (k, v["label"].lower().split("/")[0].strip()): return k
    return None


def resolve(hint=None):
    """dict(name, label, source, dir, overrides, refused)"""
    d = film_dir(hint); name, src, ov = (None, None, {})
    if d:
        chain = []; x = d
        while x and len(x) > 3 and os.path.abspath(x) != os.path.abspath(ROOT):   # ours: films outside the kit folder
            chain.append(x); nx = os.path.dirname(x)
            if nx == x: break
            x = nx
        for x in reversed(chain):                                     # outer folders first, the film's own folder wins
            n_, s_, o_ = _declared(x)
            if n_: name, src = n_, os.path.join(x, s_).replace("\\", "/")
            ov.update(o_)
    key = _norm(name) or profiles()["default"]
    if name and not _norm(name): src = "unknown profile '%s' -> classic" % name
    keys = profiles()["style_keys"]; good, refused = {}, {}
    for k, o in ov.items():
        if k.startswith("_"): continue
        if k not in keys: refused[k] = "craft floor or unknown key: only style keys move (tools/profile.py show lists them)"
        elif not isinstance(o, dict) or not isinstance(o.get("band"), list) or len(o["band"]) != 2: refused[k] = "needs \"band\": [lo, hi]"
        elif not str(o.get("why", "")).strip(): refused[k] = "needs a written \"why\" (the story reason)"
        else: good[k] = o
    return dict(name=key, label=profiles()["profiles"][key]["label"], source=src or "default", dir=d, overrides=good, refused=refused)


def _floor_locked(key):
    v = profiles()["style_keys"].get(key); return isinstance(v, dict) and v.get("floor_locked")


def _widen(w, b):
    if not isinstance(w, list): return list(b)
    lo = None if (w[0] is None or b[0] is None) else min(w[0], b[0]); hi = None if (w[1] is None or b[1] is None) else max(w[1], b[1])
    return [lo, hi]


def _clip(key, b):
    if key not in HARD or not isinstance(b, list): return b
    lo, hi = HARD[key]; b = list(b)
    if lo is not None and (b[0] is None or b[0] < lo): b[0] = lo
    if hi is not None and (b[1] is None or b[1] > hi): b[1] = hi
    return b


def _apply(base, ov, key, label, why=None):
    """one band (profile entry {"pass", "warn", "rick"} or an override converted to {"pass": band}) onto the base value"""
    fl = _floor_locked(key); leaf = key.split(":", 1)[-1].split(".")[-1]
    if isinstance(base, dict):
        out = dict(base)
        for k in ("pass", "warn"):
            if k not in ov: continue
            v = ov[k]
            if isinstance(base.get(k), list) or base.get(k) is None and isinstance(v, list):
                if fl and isinstance(base.get(k), list) and isinstance(v, list): v = [base[k][0], v[1]]
                out[k] = _clip(key, list(v))
            elif isinstance(v, list): out[k] = v[0] if v[0] is not None else v[1]
            else: out[k] = v
            if fl and k == "warn" and not isinstance(base.get(k), list) and base.get(k) is not None: out[k] = base[k]
        if why is not None and isinstance(out.get("pass"), list): out["warn"] = _widen(out.get("warn"), out["pass"])
        if "target" in out or "text" in out:
            p_ = out.get("pass"); txt = (_fmt(p_) if isinstance(p_, list) else ">= %s" % p_)
            out["target"] = "%s (%s%s)" % (txt, label, ("; " + ov["rick"]) if ov.get("rick") else ("; why: " + why) if why else "")
        return out
    if isinstance(base, list):
        v = ov.get("pass", base); v = [base[0], v[1]] if fl else list(v); return v
    if isinstance(base, (int, float)):
        v = ov.get("pass")
        if not isinstance(v, list): return v if v is not None else base
        if leaf.endswith("_max"): return v[1] if v[1] is not None else base
        return v[0] if v[0] is not None else base
    return base


def _fmt(b):
    if not isinstance(b, list): return str(b)
    lo, hi = b
    if lo is None and hi is None: return "any"
    if lo is None: return "<= %s" % hi
    if hi is None: return ">= %s" % lo
    return "%s-%s" % (lo, hi)


def _get(d, path):
    for p in path.split("."):
        if not isinstance(d, dict) or p not in d: return None
        d = d[p]
    return d


def _set(d, path, v):
    ps = path.split(".")
    for p in ps[:-1]: d = d.setdefault(p, {})
    d[ps[-1]] = v


def load_gate(fname, hint=None):
    """the gate file references/measure/<fname> with the film's profile and overrides applied (classic: the file unchanged)"""
    G = _json(os.path.join(MEAS, fname)); R = resolve(hint); prof = profiles()["profiles"][R["name"]]["bands"]
    mine = [(k, v, None) for k, v in prof.items() if k.startswith(fname + ":")] + \
           [(k, {"pass": o["band"]}, o["why"]) for k, o in R["overrides"].items() if k.startswith(fname + ":")]
    if not mine: return G
    G = copy.deepcopy(G); lab = R["label"]
    for k, v, why in mine:
        path = k.split(":", 1)[1]; base = _get(G, path)
        if base is None and why is None: continue
        _set(G, path, _apply(base, v, k, lab + (" override" if why else ""), why))
    return G


def band(key, hint=None):
    """an inline band for a tool's own numbers, or None when classic and no override (the tool keeps its own code)"""
    R = resolve(hint); pb = profiles()["profiles"][R["name"]]["bands"].get(key); o = R["overrides"].get(key)
    if pb is None and o is None: return None
    base = dict(CLASSIC_INLINE.get(key, {"pass": [None, None], "warn": [None, None]}), target="")
    b = _apply(base, pb, key, R["label"]) if pb else base
    if o: b = _apply(b, {"pass": o["band"]}, key, R["label"] + " override", o["why"])
    b["pass"] = _clip(key, b.get("pass")); b["warn"] = _clip(key, b.get("warn")); return b


def inside(v, b):
    if v is None: return False
    if not isinstance(b, list): return True
    return (b[0] is None or v >= b[0]) and (b[1] is None or v <= b[1])


def status(v, b):
    """PASS / WARN / FAIL of a value against a band dict"""
    return "PASS" if inside(v, b.get("pass")) else "WARN" if inside(v, b.get("warn", b.get("pass"))) else "FAIL"


def note(hint=None):
    """one line for tool output; empty for classic without overrides (so classic output stays exactly as before)"""
    R = resolve(hint)
    if R["name"] == profiles()["default"] and not R["overrides"] and not R["refused"]: return ""
    s = "STORY PROFILE: %s (%s)" % (R["label"], R["source"])
    if R["overrides"]: s += "; overrides: " + ", ".join("%s %s (%s)" % (k, _fmt(o["band"]), o["why"]) for k, o in R["overrides"].items())
    if R["refused"]: s += "; OVERRIDE REFUSED: " + ", ".join("%s (%s)" % (k, v) for k, v in R["refused"].items())
    return s


def devices(hint=None):
    """the story-device rule of the film's profile: {"classic": True} or {"required": [...], "min_of_menu": N, "menu": {...}}"""
    R = resolve(hint); D = dict(profiles()["profiles"][R["name"]].get("devices", {"classic": True}))
    D["menu"] = profiles()["devices"]["menu"]; D["label"] = R["label"]; return D


def board_lines(hint=None):
    """the light-board header: profile, its device rule, every override with its why"""
    R = resolve(hint); P = profiles()["profiles"][R["name"]]; D = P.get("devices", {})
    L = ["PROFILE: %s (%s): %s" % (R["label"], os.path.basename(R["source"]), P.get("fits", ""))]
    L.append("Devices: " + ("classic fixed counts (11k, 11g, 11f)" if D.get("classic") else "required %s + at least %d of the menu" % (", ".join(D.get("required", [])), D.get("min_of_menu", 0))))
    moved = len(P["bands"]); L.append("Style bands moved by the profile: %d (python tools/profile.py show <film>)" % moved)
    for k, o in R["overrides"].items(): L.append("OVERRIDE %s -> %s: %s" % (k, _fmt(o["band"]), o["why"]))
    for k, v in R["refused"].items(): L.append("OVERRIDE REFUSED %s: %s" % (k, v))
    return L


# ---------------------------------------------------------------- CLI
def _classic_of(key):
    if key in CLASSIC_INLINE: return CLASSIC_INLINE[key]
    f, path = key.split(":", 1); return _get(_json(os.path.join(MEAS, f)), path)


def _short(v):
    if isinstance(v, dict): return "pass %s warn %s" % (_fmt(v.get("pass")) if isinstance(v.get("pass"), list) else v.get("pass"), _fmt(v.get("warn")) if isinstance(v.get("warn"), list) else v.get("warn"))
    if isinstance(v, list): return _fmt(v)
    return str(v)


def show(hint):
    R = resolve(hint); P = profiles()["profiles"][R["name"]]
    print("FILM: %s" % (os.path.relpath(R["dir"], ROOT).replace("\\", "/") if R["dir"] else "(none found: classic)"))
    for l in board_lines(hint): print(l)
    keys = sorted(set(P["bands"]) | set(R["overrides"]))
    if not keys: print("All style bands = CLASSIC RICK (today's gates)."); return 0
    print("%-48s %-34s %s" % ("band", "classic", "this film"))
    for k in keys:
        if ":" in k: f = k.split(":", 1)[0]; now = _get(load_gate(f, hint), k.split(":", 1)[1])
        else: now = band(k, hint)
        print("%-48s %-34s %s" % (k, _short(_classic_of(k)), _short(now)))
    print("Locked craft floors (never move): " + "; ".join(profiles()["locked"]["list"][:4]) + " ... (story_profiles.json locked)")
    return 1 if R["refused"] else 0


def _rick_ranges():
    """key -> (lo, hi) of Rick's per-film values (p10-p90 where only percentiles exist, else min-max) for the sanity check"""
    F = _json(os.path.join(MEAS, "gates_film.json"))["metrics"]; S = _json(os.path.join(MEAS, "gates_scene.json"))["_film_level"]["rick_films"]
    D = _json(os.path.join(MEAS, "gates_detail.json"))["rick_film_medians"]; H = _json(os.path.join(MEAS, "gates_head.json"))["rick"]
    C = _json(os.path.join(MEAS, "gates_cine.json"))["films"]; ci = [i for i, n in enumerate(C["order"]) if not n.startswith("ours")]
    cr = lambda k: (min(C[k][i] for i in ci), max(C[k][i] for i in ci)); mm = lambda a: (min(a), max(a))
    R = {"gates_film.json:gate.%s" % k: (v["min"], v["max"]) for k, v in F.items()}
    R.update({"plan.pct_settled": R["gates_film.json:gate.pct_settled"], "plan.rests_10s": (F["holds_10s"]["min"], F["holds_10s"]["max"] + 1.0),
              "plan.rest_p50": (F["hold_p50"]["min"], F["hold_p50"]["max"]), "plan.longest_travel": (F["travel_p90"]["min"], F["travel_p90"]["max"]),
              "plan.speed_p50": (F["p50"]["min"], F["p50"]["max"]), "plan.cuts_10s": (0.0, 0.62), "check.picture_changes_10s": (0.0, 0.62),
              "plan.face_pct": (23, 66), "plan.world_led": (15, 55), "plan.closeups_min": mm(H["closeups_per_min"]), "plan.head_p90": mm(H["head_p90"]),
              "plan.pose_changes_10s": (3, 7), "plan.mood_changes_min": (3.9, 15.5), "camera.high_pct": (16, 38), "camera.low_pct": (7, 51),
              "gates_scene.json:_film_level.base_chroma_max": mm(S["base_chroma"]), "gates_scene.json:_film_level.cool_share_min": mm(S["cool_share"]),
              "gates_scene.json:_film_level.hue_families_min": mm(S["hue_families"]), "gates_cine.json:gate.litC": cr("litC"), "gates_cine.json:gate.haze": cr("haze"),
              "gates_cine.json:gate.dark_p90": (min(cr("dark_p90")[0], 0.23), max(cr("dark_p90")[1], 0.69)), "gates_cine.json:gate.Ymean": (0.18, 0.66),
              "gates_cine.json:gate.hf": cr("hf"), "gates_mood.json:dark.deep": (0.33, 0.73), "gates_mood.json:mid.Ymean": (0.18, 0.66),
              "gates_detail.json:band_scene.regions": mm(D["regions"]), "gates_detail.json:band_scene.hf": mm(D["hf"]),
              "gates_detail.json:band_film.regions": mm(D["regions"]), "gates_detail.json:band_film.hf": mm(D["hf"]),
              "gates_head.json:gate.film_head_p90": mm(H["head_p90"]), "gates_head.json:gate.film_closeups_per_min": mm(H["closeups_per_min"]),
              "voice.words_per_s": (F["words_per_s"]["min"], F["words_per_s"]["max"]), "sound.hits_min": (16, 31), "sound.gap_hits_min": (0, 3.1)})
    return R


def sanity():
    PR = profiles()["profiles"]; RR = _rick_ranges(); bad = []; tol = 1e-9
    # 1. every non-classic PASS edge sits inside Rick's per-film range, or equals the classic edge
    for name, P in PR.items():
        for k, v in P["bands"].items():
            if k not in profiles()["style_keys"]: bad.append("%s %s: not a style key" % (name, k)); continue
            rr = RR.get(k); cl = _classic_of(k); p = v.get("pass")
            if rr is None: bad.append("%s %s: no Rick range known" % (name, k)); continue
            edges = p if isinstance(p, list) else [p]
            cle = (cl.get("pass") if isinstance(cl, dict) else cl); cle = cle if isinstance(cle, list) else [cle]
            for e in edges:
                if e is None or e in cle: continue
                if _floor_locked(k) and isinstance(p, list) and e == p[0]: continue
                if not (rr[0] - tol <= e <= rr[1] + tol): bad.append("%s %s: edge %s outside Rick %s-%s" % (name, k, e, rr[0], rr[1]))
    # 2. every Rick film passes (no FAIL) under at least one profile, on the tools that keep per-film numbers
    def fails_under(name, vals):
        out = []
        for k, v in vals.items():
            if ":" in k:
                f, path = k.split(":", 1); old = os.environ.get("RC_FILM_DIR")
                g = _get(_json(os.path.join(MEAS, f)), path)
                pb = PR[name]["bands"].get(k)
                g = _apply(g, pb, k, name) if pb else g
            else: g = band_for(name, k)
            if isinstance(g, dict):
                w = g.get("warn", g.get("pass"))
                ok = inside(v, w) if isinstance(w, list) else (v >= w if w is not None else True)
            elif isinstance(g, list): ok = inside(v, g)
            else: ok = (v <= g) if k.endswith("_max") else (v >= g)
            if not ok: out.append("%s=%s" % (k.split(".")[-1], v))
        return out
    H = _json(os.path.join(MEAS, "gates_head.json"))["rick"]; C = _json(os.path.join(MEAS, "gates_cine.json"))["films"]
    S = _json(os.path.join(MEAS, "gates_scene.json"))["_film_level"]["rick_films"]; D = _json(os.path.join(MEAS, "gates_detail.json"))["rick_film_medians"]
    films = []
    for i, n in enumerate(H["films"]): films.append(("head: " + n, {"gates_head.json:gate.film_head_p90": H["head_p90"][i]}))
    for i, n in enumerate(C["order"]):
        if n.startswith("ours"): continue
        films.append(("cine: " + n, {"gates_cine.json:gate.%s" % k: C[k][i] for k in ("litC", "haze", "dark_p90", "Ymean", "hf")}))
    for i in range(len(S["base_chroma"])):
        films.append(("scene film %d" % (i + 1), {"gates_scene.json:_film_level.base_chroma_max": S["base_chroma"][i], "gates_scene.json:_film_level.cool_share_min": S["cool_share"][i], "gates_scene.json:_film_level.hue_families_min": S["hue_families"][i]}))
    for i in range(len(D["regions"])):
        films.append(("detail film %d" % (i + 1), {"gates_detail.json:band_film.regions": D["regions"][i], "gates_detail.json:band_film.hf": D["hf"][i]}))
    F = _json(os.path.join(MEAS, "gates_film.json"))["metrics"]
    films.append(("24 films median", {"gates_film.json:gate.%s" % k: F[k]["median"] for k in ("pct_settled", "holds_10s", "hold_p50", "travel_p90", "p50", "cuts_10s", "whips_min", "settled_at_longword", "words_per_s")}))
    for q in ("p10", "p90"):                                         # the 24 Shorts: per-metric spread p10-p90 (joint per-film values were not stored)
        for k in ("pct_settled", "holds_10s", "hold_p50", "travel_p90", "p50", "cuts_10s", "whips_min", "settled_at_longword", "words_per_s"):
            films.append(("24 films %s %s" % (k, q), {"gates_film.json:gate.%s" % k: F[k][q]}))
    print("Rick films and spreads under each profile (0 FAIL = passes):")
    for nm, vals in films:
        ok = [n for n in PR if not fails_under(n, vals)]
        if not ok: bad.append("%s fails every profile: %s" % (nm, fails_under("classic", vals)))
        print("  %-40s passes: %s" % (nm, ", ".join(ok) or "NONE"))
    for b in bad: print("  SANITY FAIL: " + b)
    print("SANITY: %s" % ("PASS" if not bad else "FAIL (%d)" % len(bad)))
    return 1 if bad else 0


def band_for(name, key):
    pb = profiles()["profiles"][name]["bands"].get(key); base = dict(CLASSIC_INLINE.get(key, {}), target="")
    return _apply(base, pb, key, name) if pb else base


if __name__ == "__main__":
    try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception: pass
    A = sys.argv[1:]
    if not A or A[0] in ("-h", "--help"): print(__doc__); sys.exit(0)
    if A[0] == "list":
        for k in profiles()["order"]:
            P = profiles()["profiles"][k]; print("%-8s %-18s %s | fits: %s" % (k, P["label"], P["button"], P["fits"]))
        sys.exit(0)
    if A[0] == "sanity": sys.exit(sanity())
    if A[0] == "show": sys.exit(show(A[1] if len(A) > 1 else None))
    print(__doc__); sys.exit(2)
