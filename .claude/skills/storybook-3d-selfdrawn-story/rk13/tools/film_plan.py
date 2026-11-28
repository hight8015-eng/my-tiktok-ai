"""film_plan.py: ONE film file, baked once, checked before anything renders.

    python tools/film_plan.py check episodes/<name>/film.json     gates on the plan + writes out/plan/*.json + plan_report.md
    python tools/film_plan.py bake  episodes/<name>/film.json     only write the baked files
    python tools/film_plan.py where episodes/<name>/film.json <frame> "x,y,z" [<cast> ...]   where a point lands in the picture: in or out, how big (writes nothing)
    python tools/film_plan.py flights episodes/<name>/film.json   what each "flights" entry becomes: pass points, landing, length, speed (writes nothing)

film.json is the single table every stage reads (shot blueprint + camera + acting + sound cues). This module turns it into
per-frame data that BOTH the three.js film and the Blender look pass read, so the camera, the character positions and the
timing can never drift between the two:
    out/plan/camera_baked.json       per frame: pos, aim, roll, lens_mm, fov_v, state (rest / travel), take, station
    out/plan/performance_baked.json  per character: run-length states (view, dir, pose, face, mouth, blink, prop, pos)
    out/plan/sound_events.json       [{t, name}] for the mix, from the same word anchors
    out/plan/plan_report.md / .json  every gate with value, target, PASS / WARN / FAIL and the fix

Pure Python (math + json only) so Blender's Python can import it:  import film_plan as FP; F = FP.load(path); cam = FP.bake_camera(F)

Coordinates: metres, Z up, Y forward (Blender). three.js converts (x, y, z) -> (x, z, -y).
Time values anywhere in film.json:  12 (frame)  |  ["word", n, offset_frames]  = T(word, n) + offset  |  {"s": 1.5} (seconds)
Gate numbers come from 24 of Rick's Shorts, same instruments as tools/check_film.py (references/measure/gates_film.json).
"""
import os, sys, json, math, hashlib, re
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile")
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.abspath(__file__)), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)

FPS = 30
PXW, PXH = 720, 1280                 # the measuring size used by every motion number in the skill
CORNER = 734.0                       # zoom fraction/f -> px/f at the frame corner (motion.md def A)
SETTLED = 2.0                        # px/f: under this the camera is "at rest" (a slow creep still counts)
CAPTION_BAND = (0.58, 0.76)          # of frame height: no face centre in here
D = dict(lead=5, hold=0.7, min_hold=0.45, travel_max=3.0, travel_min=0.35, lens=24.0, sensor=36.0, peak=26.0)
REST_PX = dict(C=0.6, M=1.3, W=1.6, P=1.8, O=1.6)   # how fast the picture drifts while the camera "rests", px/f as measured, by framing: under the 2 px/f rest line, above the 0.7 line that reads as frozen (Rick is dead still on only 9 % of frames)

# ------------------------------------------------------------------ small vector maths
def vsub(a, b): return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
def vadd(a, b): return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
def vmul(a, k): return [a[0] * k, a[1] * k, a[2] * k]
def vdot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def vlen(a): return math.sqrt(vdot(a, a))
def vnorm(a):
    l = vlen(a); return [a[0] / l, a[1] / l, a[2] / l] if l > 1e-9 else [0.0, 1.0, 0.0]
def vcross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def vlerp(a, b, u): return [a[i] + (b[i] - a[i]) * u for i in range(3)]
def smoother(u):
    u = max(0.0, min(1.0, u)); return u * u * u * (u * (6 * u - 15) + 10)     # zero speed AND zero acceleration at both ends
WALK_MIN = 0.25   # m: a place change longer than this is walked, not glided (CB 2026-11-20)


def path_at(move, u):
    """point at share u (0..1) of the path length of a move tuple (f0, dur, pts, to, walk, lin, seg)"""
    pts, seg = move[2], move[6]; tot = sum(seg) or 1e-9; d = max(0.0, min(1.0, u)) * tot
    for i, L in enumerate(seg):
        if d <= L or i == len(seg) - 1: return vlerp(pts[i], pts[i + 1], 0.0 if L <= 1e-9 else min(1.0, d / L))
        d -= L
    return list(pts[-1])


def path_next(move, pos):
    """the waypoint a walker heads for next (the end of the segment it is on)"""
    pts = move[2]
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]; ab = vsub(b, a); L2 = vdot(ab, ab) or 1e-9
        t = vdot(vsub(pos, a), ab) / L2
        if t < 0.999 and vlen(vsub(pos, b)) > 0.02: return list(b)
    return list(pts[-1])


def fast_in(u, k=3.2):
    """character moves: 60-70 % of the way in the first third, then a slow settle, no overshoot (Rick, measured)"""
    u = max(0.0, min(1.0, u)); return 1 - (1 - u) ** k
def pct(v, q):
    if not v: return 0.0
    s = sorted(v); i = (len(s) - 1) * q / 100.0; a = int(math.floor(i)); b = min(len(s) - 1, a + 1); return s[a] + (s[b] - s[a]) * (i - a)
def fov_v(lens, sensor=36.0): return 2 * math.degrees(math.atan(sensor / 2 / lens))     # portrait frame: Blender fits the sensor to the long (vertical) side
def rnd(key, lo, hi):
    h = int(hashlib.md5(str(key).encode()).hexdigest()[:8], 16) / 0xffffffff; return lo + (hi - lo) * h

# ------------------------------------------------------------------ load + time
def load(path):
    F = json.load(open(path, encoding="utf-8")); F["_dir"] = os.path.dirname(os.path.abspath(path)); F.setdefault("fps", FPS)
    wp = os.path.join(F["_dir"], F.get("words", "voice/words.json"))
    F["_words"] = json.load(open(wp, encoding="utf-8")) if os.path.exists(wp) else []
    for w in F["_words"]: w["_k"] = w["w"].strip(" .,?!\"';:-").lower()
    F["_end"] = fr(F, F["end"]) if "end" in F else int(round((F["_words"][-1]["e"] + 0.6) * F["fps"])) if F["_words"] else 300
    try: expand_sequences(F)                                                    # "seq:faint" | "seq:stumble" | "seq:recoil": a staged phrase, never one pose swap (defined below)
    except Exception as e: print("WARN sequences: " + str(e))
    try: F["_mark_bad"] = expand_marks(F)                                       # "marks": wipe / write / paint / cut along the hand's path (defined below)
    except Exception as e: F["_mark_bad"] = ["marks: " + str(e)]
    try: F["_action_bad"] = expand_actions(F)                                   # "actions": whole-body action phrases, hand on the thing, camera on the contact (defined below)
    except Exception as e: F["_action_bad"] = ["actions: " + str(e)]
    try: F["_chain_bad"] = expand_chain(F)                                      # "chain": its people steps become reactions (defined below)
    except Exception as e: F["_chain_bad"] = ["chain: " + str(e)]
    try: expand_reactions(F)                                                    # "reactions": bystanders feel the moment (defined below)
    except KeyError as e: print("WARN reactions: " + str(e))
    return F
def T(F, word, n=1):
    hits = [w["s"] for w in F["_words"] if w["_k"] == word.lower()]
    if len(hits) < n: raise KeyError("word %r (#%d) is not in words.json" % (word, n))
    return int(round(hits[n - 1] * F["fps"]))
def fr(F, t):
    if isinstance(t, (int, float)): return int(round(t))
    if isinstance(t, dict): return int(round(t["s"] * F["fps"]))
    return T(F, t[0], t[1] if len(t) > 1 else 1) + (t[2] if len(t) > 2 else 0)

def place_vis_at(F, w, t):
    """(place, visible) of cast member w at frame t from w's own hand-written acts (2026-11-23, pitch-test findings 28 + 34: people hidden in
    another place reacted, and the frozen-bystander gate counted them). place None = not stated."""
    pl_, vis_ = None, True
    for a in sorted((a for a in F.get("acts", []) if a.get("who") == w and not a.get("_reaction") and a.get("at") is not None), key=lambda a: fr(F, a["at"])):
        try:
            if fr(F, a["at"]) > t: break
        except Exception: continue
        if a.get("place"): pl_ = a["place"]
        if "visible" in a: vis_ = bool(a["visible"])
    return pl_, vis_


# ------------------------------------------------------------------ bystanders feel the moment
# EVERYONE FEELS THE MOMENT (CB 2026-11-21: "add also bystander like if dangerous their body shake or face expression change. all characters need to
# have feel the moment. mostly all in a funny comedy way"; CB_RULES 5). film.json "reactions": [{ at, kind, from, who, except, s, big, why }]
#   kind: danger | shock | funny | win | awkward | fail      from: who or what causes it (they look at it)      s: seconds it lasts (default 1.3)
#   who: the people who react (default: everybody already on stage except `from`, `except`, and whoever has an act of his own within 0.4 s)
#   big: true = the faces may go to their BIG version where the role's palette allows a strong feeling of that kind
# One entry becomes one act per bystander: each a few frames after the one before (never all on one frame), each with a DIFFERENT body move
# (knocking knees, backing away, a jump, hiding behind the next person, laughing, a facepalm ...), each with a face from HIS OWN palette
# (cast "faces", tools/face_check.py), and each returns to his home face when the moment has passed. A person whose palette has no fitting
# feeling keeps his home face and only moves: the one who does not react is a gag too.
# 2026-11-23 (pitch-1123, tools/card_cut_check.mjs): cheer/A, react/dance, shrug/A and laugh/B reach past the 800 px card on wide characters or from
# behind (hands cut off); the rotation uses the versions that stay inside the card (cheer/C, cheer/B, shrug/C, laugh/C).
REACT = {
 "danger":  (["scared", "worried", "nervous", "shocked", "surprised", "uneasy"], [("m:react/knees", "front"), ("m:react/backaway", "side"), ("m:jump/B", "front"), ("m:react/hide", "side"), ("m:startle/A", "side")]),
 "shock":   (["shocked", "surprised", "confused", "scared", "awkward"], [("m:startle/A", "side"), ("m:jump/B", "front"), ("hand_mouth", None), ("m:react/backaway", "side")]),
 "funny":   (["laughing", "happy", "smug", "sly", "content", "excited"], [("m:laugh/A", "front"), ("m:laugh/C", "side"), ("hand_mouth", None), ("m:laugh/C", "front"), ("clap", None)]),
 "win":     (["excited", "happy", "proud", "laughing", "content", "surprised"], [("m:cheer/C", "front"), ("clap", None), ("m:cheer/B", "front"), ("m:jump/A", "side"), ("cheer", None)]),
 "awkward": (["awkward", "uneasy", "unimpressed", "confused", "skeptical", "nervous", "annoyed"], [("m:shrug/C", "front"), ("m:react/confused", "front"), ("m:phew/A", "front"), ("m:facepalm/C", "front"), ("shrug", None)]),
 "fail":    (["annoyed", "sad", "tired", "unimpressed", "pained", "worried"], [("m:facepalm/A", "front"), ("m:react/sigh", "34"), ("m:facepalm/B", "side"), ("m:react/sob", "side"), ("shrug", None)]),
}
BIGFACE = {"laughing": "hysterical", "shocked": "jawdrop", "scared": "terrified", "excited": "starstruck", "shouting": "rage", "angry": "rage", "sad": "wail", "disgusted": "disgust"}
# CHARACTER-SPECIFIC REACTIONS (CB 2026-11-21, CB_RULES 12f; proposed, not a reference measurement): a cast entry may carry "temper", and a reaction
# then comes out of WHO HE IS: which move he makes, how late he is, what he looks at. No temper = the neutral rotation above.
#   coward     first and biggest: hides, knees knock            authority  keeps his posture, a small late flinch he tries to hide
#   protector  turns to the thing he guards (cast "guards": prop or [x, y, z]) before anything else
#   slow       the delayed reaction: nothing, then a big late one     joker  laughs at what scares the others
#   curious    leans toward it instead of away                        stoic  does not react (the gag of the one who does not care)
# value: (extra delay in frames, {reaction kind: [moves]}, face feelings tried first)
TEMPER = {
 "coward":    (0,  {"danger": [("m:react/hide", "side"), ("m:react/knees", "front")], "shock": [("m:jump/B", "front")]}, ["scared", "terrified", "nervous"]),
 "authority": (9,  {"danger": [("hands_hips", None)], "shock": [("hands_hips", None)], "funny": [("hands_hips", None)], "awkward": [("hands_hips", None)]}, ["annoyed", "unimpressed", "nervous", "uneasy"]),
 "protector": (2,  {"danger": [("m:react/backaway", "side")], "shock": [("m:startle/A", "side")]}, ["worried", "scared", "nervous"]),
 "slow":      (22, {"danger": [("m:jump/B", "front")], "shock": [("m:startle/A", "side")], "funny": [("m:laugh/A", "front")]}, ["confused", "shocked", "surprised"]),
 "joker":     (5,  {"danger": [("m:laugh/A", "front")], "shock": [("m:laugh/C", "side")], "fail": [("m:laugh/B", "front")], "awkward": [("m:laugh/C", "side")]}, ["laughing", "smug", "happy"]),
 "curious":   (6,  {"danger": [("point_out", None)], "shock": [("point_out", None)], "awkward": [("m:react/confused", "front")]}, ["curious", "surprised", "confused"]),
}
def _last_pos(F, acts, who, t0):
    """where `who` stands at frame t0 as far as the acts say (the last act with a position at or before t0)"""
    best = None
    for a in acts:
        if a.get("who") == who and a.get("pos") and not a.get("_reaction"):
            try: t = fr(F, a["at"])
            except Exception: continue
            if t <= t0 and (best is None or t >= best[0]): best = (t, a["pos"])
    return best[1] if best else None
def _src_pos(F, acts, src, t0):
    if isinstance(src, list): return src
    if src in (F.get("props") or {}): return F["props"][src].get("pos")
    if src in (F.get("cast") or {}): return _last_pos(F, acts, src, t0)
    return None

def expand_reactions(F):
    """film.json "reactions" -> acts (added to F["acts"]; each carries "_reaction" so a tool can tell them from hand-written acts)."""
    R = F.get("reactions") or []
    if not R: return 0
    acts = F.setdefault("acts", []); cast = F.get("cast", {}); fps = F["fps"]; out = []
    first = {}; last_exit = {}
    for a in acts:
        try: t = fr(F, a["at"])
        except Exception: continue
        first[a["who"]] = min(first.get(a["who"], 10 ** 9), t)
        if a.get("exit"): last_exit[a["who"]] = t
    for ri, r in enumerate(R):
        t0 = fr(F, r["at"]); kind = r.get("kind", "shock"); feels, moves = REACT.get(kind, REACT["shock"]); hold = int(round(r.get("s", 1.3) * fps)); src = r.get("from")
        where = lambda w: place_vis_at(F, w, t0)   # finding 28: only visible people in the same place react
        rp = r.get("place") or (where(src)[0] if src else None)
        who = r.get("who") or [w for w in cast if w != src and w not in (r.get("except") or []) and first.get(w, 10 ** 9) <= t0 and not (w in last_exit and last_exit[w] <= t0)
                               and where(w)[1] and not (rp and where(w)[0] and where(w)[0] != rp)]
        busy = {a["who"] for a in acts if not a.get("_reaction") and (a.get("pose") or a.get("face")) and -int(.6 * fps) <= fr(F, a["at"]) - t0 <= int(.6 * fps)}       # acted by hand round this moment: the hand-written act wins, also for people named in "who"
        n = 0
        # DELIBERATE TIMING (CB_RULES 12f): the nearest to the cause reacts first; "wave": metres per second the news travels (default: a fixed 4-frame step);
        # "spread": seconds over which all reactions roll out; "delays": {who: frames} sets one person by hand; a temper adds its own lateness.
        sp = _src_pos(F, acts, src, t0); dist = {}
        for w in who:
            pw = _last_pos(F, acts, w, t0); dist[w] = math.hypot(pw[0] - sp[0], pw[1] - sp[1]) if (pw and sp) else None
        who = sorted(who, key=lambda w: (dist[w] is None, dist[w] or 0)); live = [w for w in who if w not in busy and w in cast]
        for w in who:
            if w in busy or w not in cast: continue
            C = cast[w] or {}; tm = TEMPER.get(C.get("temper")); P = C.get("faces") or {}; home = P.get("home"); own = [P.get("home")] + list(P.get("range", [])) + list(P.get("strong", []))
            if C.get("temper") == "stoic": continue
            feels_w = (tm[2] if tm else []) + list(feels)
            fe = next((x for x in feels_w if x in own and x != home), None) or next((x for x in feels_w if x in own), None); strong = bool(r.get("big")) and fe in (P.get("strong") or []) and fe in BIGFACE
            mv, view = (tm[1][kind][n % len(tm[1][kind])] if tm and kind in tm[1] else moves[(n + ri) % len(moves)])
            step = int(round(r["spread"] * fps / max(1, len(live) - 1))) if r.get("spread") and len(live) > 1 else 4
            at = t0 + 3 + (int(round(dist[w] / float(r["wave"]) * fps)) if r.get("wave") and dist[w] is not None else step * n) + (tm[0] if tm else 0)
            if w in (r.get("delays") or {}): at = t0 + int(r["delays"][w])
            a = dict(who=w, at=at, pose=mv, _reaction=kind, why=r.get("why") or ("reacts to " + str(src or kind)))
            if view: a["view"] = view
            if src: a["look"] = src if isinstance(src, list) else (F.get("props", {}).get(src, {}).get("pos") or src)
            if C.get("temper") == "protector" and C.get("guards"): g = C["guards"]; a["look"] = g if isinstance(g, list) else (F.get("props", {}).get(g, {}).get("pos") or a.get("look")); a["why"] = "protects " + (g if isinstance(g, str) else "his thing") + ": " + a["why"]
            if tm: a["_temper"] = C.get("temper")
            if fe and fe != home: a["face"] = BIGFACE[fe] if strong else "k:rick_" + fe
            if strong: a["strong"] = True
            own = [fr(F, x["at"]) for x in acts if x["who"] == w and not x.get("_reaction") and at < fr(F, x["at"]) <= at + hold + 6]
            if own: hold = max(6, min(own) - at - 2)                                                     # his own next act takes over: the reaction ends just before it, never on top of it
            back = dict(who=w, at=at + hold, pose="stand", _reaction="back", why="the moment has passed")
            if own: back = None
            if back and "face" in a and home: back["face"] = "standard" if home == "deadpan" else "k:rick_" + home
            if back and view: back["view"] = "34"
            out += [a] + ([back] if back else []); n += 1
        r["_n"] = n
    for a in out:
        if isinstance(a.get("look"), str) and a["look"] in cast: a.pop("look")            # looking at a person is the kit's own business (the card turns); a prop position stays
    acts.extend(out); return sum(1 for a in out if a.get("_reaction") != "back")

# ------------------------------------------------------------------ chain reactions (film.json "chain", CB_RULES 12g)
# cause -> first response -> propagated consequence -> aftermath, STAGED so the viewer can follow it.
# film.json "chain": [{ id, at, from, speed, gap, why, steps: [{ on | match | people, do, amount, s, stay, delay }] }]
#   from   who, a prop or [x, y, z]: where the cause is       speed  metres per second the effect travels (default 12)
#   gap    the least seconds between two step onsets (default 0.12): the staging that keeps it readable
#   steps  in the order the viewer should read them. on: an object name of the set, match: a part of many names ("banner"), people: a reaction kind
#          do: sway | shake | hop | swing | tip | slide (templates/threejs_film/chain.mjs); tip and slide STAY (an aftermath) unless "stay": false
CHAIN_DO = ("sway", "shake", "hop", "swing", "tip", "slide")
def expand_chain(F):
    """the "people" steps of a chain become "reactions" entries (so tempers, palettes and the frozen-bystander gate apply); returns problems"""
    bad = []; R = F.setdefault("reactions", [])
    for c in F.get("chain") or []:
        lab = "chain %s" % (c.get("id") or c.get("at"),)
        try: t0 = fr(F, c["at"])
        except Exception: bad.append(lab + ": \"at\" does not resolve to a frame"); continue
        if not str(c.get("why", "")).strip(): bad.append(lab + ": no \"why\" (what the viewer understands from the chain)")
        if c.get("from") is None: bad.append(lab + ": no \"from\" (the cause: who, a prop or a point)")
        S = c.get("steps") or []; gap = float(c.get("gap", 0.12))
        if len(S) < 2 and not c.get("_from_action"): bad.append(lab + ": a chain has at least two steps (first response, then a propagated consequence); one response is a plain reaction")
        if len(S) > 6: bad.append(lab + ": %d steps: more than six cannot be followed; keep the ones the story needs" % len(S))
        stays = False
        for i, st in enumerate(S):
            if st.get("people"):
                if not isinstance(st["people"], str): bad.append(lab + ": step %d: \"people\" is a reaction KIND (%s); name the persons with \"who\": [...] beside it" % (i + 1, " | ".join(REACT))); continue
                if st["people"] not in REACT: bad.append(lab + ": step %d: unknown reaction kind %r" % (i + 1, st["people"])); continue
                if not c.get("_expanded"): R.append({"at": t0 + int(round((st.get("delay", i * gap)) * F["fps"])), "kind": st["people"], "from": c.get("from"), "wave": c.get("speed", 12), "why": c.get("why", ""), "s": st.get("s", 1.3), "big": st.get("big", False), "_chain": c.get("id"), **({"who": st["who"]} if st.get("who") else {})})
                continue
            if not (st.get("on") or st.get("match")): bad.append(lab + ": step %d has no on / match / people" % (i + 1))
            if st.get("do") not in CHAIN_DO: bad.append(lab + ": step %d: do must be one of %s" % (i + 1, ", ".join(CHAIN_DO)))
            if st.get("do") in ("tip", "slide") and st.get("stay", True): stays = True
        if S and not stays and not str(c.get("aftermath", "")).strip(): bad.append(lab + ": nothing stays (no tip / slide step) and no \"aftermath\" text: what is different afterwards?")
        c["_expanded"] = True
    return bad

# ------------------------------------------------------------------ whole-body ACTIONS (film.json "actions", CB_RULES 12q)
# ROOT CAUSE this answers (test film 2026-11-22): a film could be planned entirely in static arm poses ("stand", "point_out", "hold_out": 53 of 53
# pose acts, 0 of the library's 200 whole-body moves), the camera sat on faces while a hand did the story, and no check asked whether the action reads.
# One entry is one ACTION PHRASE: notice -> prepare -> reach -> CONTACT -> exert -> follow through -> settle (templates/motion_styles/moves/operate_core.mjs).
#   "actions": [{ id, who, at, do, on, manner, support, result, critical, why }]
#   at       the frame or ["word", n] of the CONTACT (the hand lands ON the word); the planner starts the move early enough
#   do       press | pull | push | grab | twist | point (at a thing out of reach)            on   a prop of film.json "props", or a plan point [x, y, z]: the hand ends there
#   manner   calm | eager | scared (default from the cast "temper": coward -> scared, joker / curious -> eager, else calm)
#   support  grounded | seated | floating (default: cast "support", else grounded): what the body rests on decides the whole performance
#   result   what the thing does on contact, one chain step: { "on": "<object>", "do": "hop | slide | tip | swing | shake | sway", ... }: it STAYS (12i)
#   critical false = a small action that needs no camera on it (default true: the contact must be seen)
# A camera station may say "on_action": "<id>": it aims at the contact point, stands side-on to the reach, and ARRIVES before the contact.
OP_TIMES = {"calm": (26, 40, 56), "eager": (15, 24, 38), "scared": (46, 52, 70)}        # contact, exert ends, settled (frames; operate_core.mjs TIMES)
OP_DO = ("press", "pull", "push", "grab", "twist", "point"); OP_MOD = {"grounded": "operate", "seated": "operate_seat", "floating": "operate_float", "restrained": "operate_seat"}   # restrained = strapped in: acts from the seat (2026-11-22)
OP_BASE = {"grounded": "stand", "seated": "m:sit_chair/A", "floating": "m:operate_float/press_calm@=0", "restrained": "m:sit_chair/A"}
OP_MANNER = {"coward": "scared", "joker": "eager", "curious": "eager", "slow": "calm", "authority": "calm", "protector": "eager", "stoic": "calm"}
REACH_M = 0.85
# ------------------------------------------------------------------ contact-driven surface actions (CB 2026-11-22, CB_RULES 12x; runtime templates/threejs_film/marks.mjs)
# film.json "marks": [{ id, who, kind: wipe | write | paint | cut | scratch, from, to, path: [[x, y, z], ...] on the surface, normal | "table" | "floor",
#                       width (m), color, area: [w, h], pose }]. The hand of "who" follows the path (hand_at, one target every 2 frames, eased along the
# path's length) so the drawn hand is ON the stroke; the surface changes only where the tool has been, and stays changed. The act at "from" puts him
# in a reaching pose (default the calm press held at its contact, or the seated / floating one for his support) looking at the path.
# STAGED PHRASES (CB 2026-11-22, CB_RULES 12y): an act whose pose is "seq:<name>" becomes several library moves in time: a faint loses balance, falls
# and stays down (with a lying aftermath); a stumble trips and recovers; a recoil jumps back and settles. Frame offsets are OUR proposal.
SEQ = {"faint":   [(0, "m:react/knees", {}), (16, "m:fall/C", {}), (36, "m:lie/B", {"lie": "back"})],
       "stumble": [(0, "m:startle/A", {}), (10, "m:fall/A", {}), (30, "m:phew/A", {})],
       "recoil":  [(0, "m:startle/A", {}), (14, "m:react/backaway", {}), (36, "stand", {})]}
def expand_sequences(F):
    out = []
    for a in F.get("acts") or []:
        p = str(a.get("pose") or "")
        if not p.startswith("seq:") or p[4:] not in SEQ: out.append(a); continue
        f0 = fr(F, a["at"])
        for k, (df, pose, extra) in enumerate(SEQ[p[4:]]):
            b = dict(a) if k == 0 else {"who": a["who"]}; b.update(at=f0 + df, pose=pose, _seq=p[4:], **extra); out.append(b)
    F["acts"] = out
MARK_KINDS = ("wipe", "write", "paint", "cut", "scratch")
MARK_WIDTH = {"wipe": .09, "write": .012, "paint": .03, "cut": .006, "scratch": .004}
def expand_marks(F):
    bad = []; F["_marks"] = []; acts = F.setdefault("acts", []); cast = F.get("cast", {})
    for m in F.get("marks") or []:
        lab = "mark %s" % m.get("id", "?")
        if m.get("kind") not in MARK_KINDS: bad.append(lab + ": kind is one of " + ", ".join(MARK_KINDS)); continue
        if m.get("who") not in cast: bad.append(lab + ": who is not in the cast"); continue
        P = m.get("path") or []
        if len(P) < 2 or any(not (isinstance(p, list) and len(p) == 3) for p in P): bad.append(lab + ": path needs 2+ plan points [x, y, z] on the surface"); continue
        try: a, b = fr(F, m["from"]), fr(F, m["to"])
        except Exception: bad.append(lab + ": from / to do not resolve to frames"); continue
        if b <= a: bad.append(lab + ": to must come after from"); continue
        L = [0.0]
        for i in range(1, len(P)): L.append(L[-1] + vlen(vsub(P[i], P[i - 1])))
        tot = L[-1] or 1.0
        def at(u):
            d = smoother(u) * tot
            for i in range(1, len(P)):
                if d <= L[i] or i == len(P) - 1:
                    k = (d - L[i - 1]) / max(1e-6, L[i] - L[i - 1]); return [round(P[i - 1][j] + (P[i][j] - P[i - 1][j]) * min(1.0, max(0.0, k)), 4) for j in range(3)]
        pts = [[f] + at((f - a) / float(b - a)) for f in range(a, b + 1)]
        who = m["who"]; pw = _last_pos(F, acts, who, a) or [P[0][0], P[0][1] - .5, 0]
        nm = m.get("normal")
        if nm in ("table", "floor"): nm = [0, 0, 1]
        if not (isinstance(nm, list) and len(nm) == 3): c0 = [sum(p[i] for p in P) / len(P) for i in range(3)]; v = [pw[0] - c0[0], pw[1] - c0[1], 0]; L2 = vlen(v) or 1.0; nm = [v[0] / L2, v[1] / L2, 0]
        xs = [p[1] for p in pts]; ys = [p[2] for p in pts]; zs = [p[3] for p in pts]; c = [(min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2]
        w = float(m.get("width", MARK_WIDTH[m["kind"]])); span = max(max(xs) - min(xs), max(ys) - min(ys)); spz = max(zs) - min(zs)
        area = m.get("area") or [round(span + w * 3, 3), round((spz if abs(nm[2]) < .5 else span) + w * 3, 3)]
        F["_marks"].append(dict(id=str(m.get("id", "m%d" % len(F["_marks"]))), kind=m["kind"], who=who, place=m.get("place"), **{"from": a, "to": b}, pts=pts, normal=nm, center=c, size=area, width=w, color=m.get("color"), dirt=m.get("dirt")))
        if not m.get("_expanded"):
            sup = (cast.get(who) or {}).get("support") or "grounded"; base = {"seated": "m:operate_seat/press_calm@=0.87", "restrained": "m:operate_seat/press_calm@=0.87", "floating": "m:operate_float/press_calm@=0.87"}.get(sup, "m:operate/press_calm@=0.87")
            acts.append(dict(who=who, at=max(0, a - 4), pose=m.get("pose") or base, look=c, view="side", _mark=m.get("id"), why=m.get("why", "the tool on the surface")))
            if not any(x.get("who") == who and x.get("pose") and b < fr(F, x["at"]) <= b + 30 for x in acts): acts.append(dict(who=who, at=b + 3, pose=OP_BASE.get(sup, "stand"), _mark=m.get("id"), why="the stroke is done"))
            for f, x, y, z in pts[::2]: F.setdefault("hand_at", []).append(dict(who=who, f0=f, f1=f + 1, at=[x, y, z], _mark=m.get("id")))
            m["_expanded"] = True
    return bad
def expand_actions(F):
    bad = []; acts = F.setdefault("acts", []); cast = F.get("cast", {}); fps = F["fps"]; F["_actions"] = []
    for a in F.get("actions") or []:
        lab = "action %s" % (a.get("id") or a.get("at"),)
        try: C = fr(F, a["at"])
        except Exception: bad.append(lab + ": \"at\" (the contact) does not resolve to a frame"); continue
        who = a.get("who")
        if who not in cast: bad.append(lab + ": who %r is not in the cast" % who); continue
        if a.get("do") not in OP_DO: bad.append(lab + ": do must be one of " + ", ".join(OP_DO)); continue
        on = a.get("on"); vpart = isinstance(on, str) and on.startswith("vehicle:") and on.count(":") >= 2   # 2026-11-23 (flood-getaway): a lever on a riding vehicle
        P = (a.get("point") if vpart else on if isinstance(on, list) else (F.get("props", {}).get(on, {}) or {}).get("pos"))
        if vpart and not a.get("point"): bad.append(lab + ": a vehicle part needs \"point\": [x, y, z] (where the part is at the contact, for the camera and reach checks)"); continue
        if vpart: a.setdefault("grip", on.split(":", 2)[2])   # the hand follows the part as the vehicle moves (film.js hand_at grip)
        if not P: bad.append(lab + ": \"on\" must be a prop of film.json \"props\", a plan point [x, y, z], or \"vehicle:<id>:<part>\" with \"point\" (where the hand lands)"); continue
        if not str(a.get("why", "")).strip(): bad.append(lab + ": no \"why\" (the objective: what he wants to happen)")
        C_ = cast[who] or {}; sup = a.get("support") or C_.get("support") or "grounded"; man = a.get("manner") or OP_MANNER.get(C_.get("temper"), "calm")
        if sup not in OP_MOD or man not in OP_TIMES: bad.append(lab + ": support grounded | seated | floating, manner calm | eager | scared"); continue
        c, e, st = OP_TIMES[man]; start = max(0, C - c); end = C + (st - c)
        pw = None if vpart else _last_pos(F, acts, who, C)   # a rider's reach comes from his seat, not his last standing position
        if pw:
            d = math.hypot(pw[0] - P[0], pw[1] - P[1])
            if d > REACH_M and sup != "floating" and a["do"] != "point": bad.append(lab + ": %s stands %.2f m from the thing; an arm reaches about %.2f m: move him (an act with \"pos\" before it) or the prop" % (who, d, REACH_M))
        mv = a.get("move") or "m:%s/%s_%s" % (OP_MOD[sup], a["do"], man)
        if not a.get("_expanded"):
            if not (vpart and not a.get("move")): acts.append(dict(who=who, at=start, pose=mv, look=list(P), view="side", _action=a.get("id"), why=a.get("why", "")))   # a rider keeps his seat and ride act
            U = fr(F, a["follow_until"]) if a.get("follow_until") is not None else None   # 13j: the hand STAYS on the moving part (a lever, a handle) until it settles
            end2 = max(end, U) if U is not None else end
            later = [fr(F, x["at"]) for x in acts if x.get("who") == who and not x.get("_action") and start < fr(F, x["at"]) <= end2 + 4 and x.get("pose")]
            if not later and not (vpart and not a.get("move")): acts.append(dict(who=who, at=end2 + 2, pose=a.get("then") or OP_BASE[sup], _action=a.get("id"), why="settles after " + str(a.get("id") or a["do"])))
            F.setdefault("hand_at", []).append(dict(who=who, f0=start, f1=end2, at=list(P), contact=C, until=U if U is not None else C + (e - c), _action=a.get("id"), **({"grip": a["grip"]} if a.get("grip") else {})))   # contact .. until = when the hand must BE on it (the checks)
            if a.get("result"): F.setdefault("chain", []).append(dict(id=str(a.get("id")) + "_result", at=C + 1, **{"from": list(P)}, speed=99, gap=0, why=a.get("why", ""), aftermath=a.get("aftermath", "the thing stays as he left it"), steps=[dict(a["result"])], _from_action=True))
            for tk in F.get("takes", []):                                           # a camera station on this action: aim at the contact, side-on to the reach, there before the hand
                for s2 in tk.get("stations", []):
                    if s2.get("on_action") != a.get("id"): continue
                    s2["aim"] = [P[0], P[1], P[2]] if (s2.get("detail") or not pw) else [round(P[0] * .82 + pw[0] * .18, 3), round(P[1] * .82 + pw[1] * .18, 3), round(P[2] * .85 + (pw[2] + 1.2) * .15, 3)]   # 13q: aimed at the ACTION (was 60/40 toward the body: the person won the frame)
                    if s2.get("detail"):   # 13q: an insert on the contact: the hand and the thing fill the frame; the actor may be cut by the edge (a planned crop), the contact may not
                        s2.setdefault("framing", "O"); s2.setdefault("lens", 40); s2.setdefault("distance", 0.9); s2.setdefault("must_see", [P[0], P[1], P[2]]); s2.setdefault("crop", {"allow": [who], "why": "insert on the action: " + str(a.get("do", a.get("id")))})   # "detail": true = an insert on the contact alone; else the hand AND the body that drives it
                    s2.setdefault("at", C - int(s2.get("arrive_before", 10))); s2.setdefault("lens", 35); s2.setdefault("framing", "C"); s2.setdefault("subject", who); s2["hold"] = max(float(s2.get("hold", 0)), (C + (e - c) - fr(F, s2["at"])) / float(fps) + 0.4); s2["_until"] = C + (e - c) + 8; s2.setdefault("travel", 1.2)   # the camera stays until the effort is over, whenever it arrived
                    if "pos" not in s2 and pw:
                        dx, dy = P[0] - pw[0], P[1] - pw[1]; L = math.hypot(dx, dy) or 1.0; nx, ny = -dy / L, dx / L; dist = float(s2.get("distance", 1.7)); mx0, my0 = (P[0] * .65 + pw[0] * .35), (P[1] * .65 + pw[1] * .35)
                        side = (-1 if s2["side"] == "left" else 1) if s2.get("side") else (1 if math.hypot(mx0 + nx * dist, my0 + ny * dist) <= math.hypot(mx0 - nx * dist, my0 - ny * dist) else -1)   # no side given: the one nearer the middle of the place (the acting floor is centred on the origin), so the camera does not end up behind a wall
                        mx, my = (P[0] * .65 + pw[0] * .35), (P[1] * .65 + pw[1] * .35); s2["pos"] = [round(mx + side * nx * dist, 3), round(my + side * ny * dist, 3), round(P[2] + 0.12, 3)]
            a["_expanded"] = True
        F["_actions"].append(dict(grip=a.get("grip"), follow_until=a.get("follow_until"), id=a.get("id"), who=who, contact=C, start=start, end=end, point=list(P), critical=a.get("critical", True), support=sup, do=a["do"], manner=man, on=on if isinstance(on, str) else None, until=C + (e - c), result=a.get("result"), state_change=a.get("state_change")))   # typed evidence for the shot trace (Codex P1)
    for tk in F.get("takes", []):                                                   # the station AFTER an action station may not pull the camera away before the effort is over
        S = sorted(tk.get("stations", []), key=lambda x: fr(F, x["at"]) if "at" in x else 0)
        for i in range(1, len(S)):
            if S[i - 1].get("_until") is not None:
                room = (fr(F, S[i]["at"]) - S[i - 1]["_until"]) / float(fps)
                if room > 0.3: S[i]["travel"] = min(float(S[i].get("travel", 9)), room)
    return bad
STATIC_OK = ("stand",)
# INVENTED FOR THE SCENE, SMOOTH FRAME BY FRAME (CB 2026-11-27: "is rule to invent position and movement match to the scene? dont take from the premade
# movement", then "yes and everything is move frame by frame smooth / nothing that make a snap feel"). CB_RULES: INVENTED MOTION, NO SNAP.
# LIBRARY FIRST (CB 2026-11-27, later the same day: "for 10 i said only if the libary dont have it. should invent new matchinhg position or movement to
# match the camera angle"): a library move that FITS the person's support and the shot is fine; a move is invented only where the library has none
# that fits (a standing move on a seated, riding or lying person FAILS). Strict (FAIL) for films with "motion_rules"; older films WARN.
LOCOMOTION = ("walk", "walk2", "walk_front", "run", "run_front", "climb", "crawl", "stand", "idle", "turn", "slide", "slip")   # step cycles a scene move may use as a part
SEATED_LIB = ("sit", "seat", "drive", "ride", "bike", "desk", "kneel", "crouch", "squat", "cockpit")   # library families drawn sitting / riding
LYING_LIB = ("lie", "lying", "bed", "sleep", "nap", "fall", "tumble")                                  # library families drawn lying


def _support_at(F, who, t):
    """-> "seated" | "lying" | "" for who at frame t (the acts so far + the cast entry)"""
    a = _act_state(F, who, t); cast = (F.get("cast") or {}).get(who) or {}
    pz = str(a.get("pose") or "").lower(); sup = a.get("support") or cast.get("support") or ""
    if sup == "lying" or any(k in pz for k in ("lie", "lying", "bed")): return "lying"
    if sup in ("seated", "restrained") or a.get("ride") or a.get("mount") or cast.get("in_vehicle"): return "seated"
    return ""


def check_invented_motion(F, fps):
    acts = F.get("acts") or []; premade, nowhy, fast, libok = [], [], [], 0
    last = {}
    for a in sorted(acts, key=lambda x: (fr(F, x.get("at", 0)) if not isinstance(x.get("at"), (int, float)) else x.get("at", 0))):
        who = a.get("who"); pz = str(a.get("pose") or "")
        if pz.startswith("m:"):
            mid = pz[2:].split("@")[0].split("+")[0]
            if not mid.startswith(".."):                                  # m:../../<film>/moves/... = the film's own move; anything else is the library
                fam = mid.split("/")[0].split("#")[0].lower()
                if fam not in LOCOMOTION:
                    try: sup = _support_at(F, who, fr(F, a.get("at", 0)))
                    except Exception: sup = ""
                    fits = (sup == "seated" and any(k in fam for k in SEATED_LIB)) or (sup == "lying" and any(k in fam for k in LYING_LIB)) or sup == ""
                    if fits: libok += 1
                    else: premade.append("%s f%s %s (a %s person; the library move is drawn %s)" % (who, a.get("at"), pz, sup, "standing" if not any(k in fam for k in SEATED_LIB + LYING_LIB) else "for another support"))
        if a.get("pos") is not None and not str(a.get("why") or a.get("note") or "").strip(): nowhy.append("%s f%s" % (who, a.get("at")))
        if a.get("pos") is not None and who:
            p0 = last.get(who); vis = a.get("visible", True)
            if p0 and vis is not False and p0[1] is not False and not (a.get("via") or a.get("fly") or a.get("glide") or a.get("ride") or a.get("mount") or a.get("teleport")):
                d = ((a["pos"][0] - p0[0][0]) ** 2 + (a["pos"][1] - p0[0][1]) ** 2) ** .5; sec = float(a.get("move_s", .5))
                if d > .05 and d / max(sec, 1e-3) > 5.0: fast.append("%s f%s %.1f m in %.2f s (%.0f m/s)" % (who, a.get("at"), d, sec, d / max(sec, 1e-3)))
            last[who] = (a["pos"], a.get("visible", True))
    tw = F.get("tween") or {}; twf = int(tw.get("frames", 0) or 0)
    return {"premade": premade, "nowhy": nowhy, "fast": fast, "tween": twf, "libok": libok}


# THE POSE IS INVENTED FOR THE CAMERA ANGLE (CB 2026-11-27, the Corrigan cockpit: "if it take the standard position it will looks like it stands inside
# the cockpit; with the invent position and movement match camera angle it will avoid making mistakes"; War Wolf: "invent a better sitting position ... he
# need to looks afraid and shaking"). Every station whose subject is SEATED / RIDING / LYING, or whose camera looks down or up more than 30 degrees at
# the subject, needs a pose drawn for THAT angle: the station names its proof still ("pose_proof": "<still at the shot camera>"), made from the film's
# own move or pose. Strict films FAIL without it; older films get the list as WARN.
SEATED_POSE = ("sit", "seat", "drive", "cockpit", "kneel", "lie", "lying", "bed", "ride", "crouch", "squat")


def _act_state(F, who, t):
    st = {}
    for a in sorted([a for a in F.get("acts") or [] if a.get("who") == who], key=lambda x: fr(F, x.get("at", 0))):
        if fr(F, a.get("at", 0)) > t: break
        st.update({k: v for k, v in a.items() if k in ("pos", "pose", "ride", "mount", "support", "visible", "why")})
    return st


def angle_shots(F, d):
    import math
    cast = F.get("cast") or {}; need, standing, missing, proven = [], [], [], set()
    for tk in F.get("takes") or []:
        for st in tk.get("stations") or []:
            who = st.get("subject")
            if who not in cast or not st.get("pos") or not st.get("aim"): continue
            t = fr(F, st.get("at", 0)); a = _act_state(F, who, t)
            if a.get("visible") is False or not a.get("pos"): continue
            pz = str(a.get("pose") or "stand").lower(); sup = a.get("support") or (cast[who] or {}).get("support") or ""
            seated = sup in ("seated", "restrained") or bool(a.get("ride") or a.get("mount") or (cast[who] or {}).get("in_vehicle"))
            lying = "lie" in pz or "lying" in pz or "bed" in pz or sup == "lying"
            H = float((cast[who] or {}).get("height", 1.7)); head = [a["pos"][0], a["pos"][1], (a["pos"][2] if len(a["pos"]) > 2 else 0) + (0.55 if seated else 0.15 if lying else 0.9) * H]
            c = st["pos"]; hz = math.hypot(c[0] - head[0], c[1] - head[1]); el = math.degrees(math.atan2(c[2] - head[2], max(.05, hz)))
            why = [x for x, on in (("seated / riding", seated), ("lying", lying), ("camera %+.0f deg (looks %s)" % (el, "down" if el > 0 else "up"), abs(el) > 30)) if on]
            if not why: continue
            lab = "%s at f%d (%s)" % (who, t, ", ".join(why)); need.append(lab)
            band = "high" if el > 30 else "low" if el < -30 else "level"; key = (who, pz, "seated" if seated else "lying" if lying else "", band)
            if seated and not any(k in pz for k in SEATED_POSE) and not pz.startswith("m:.."): standing.append("%s at f%d: pose %r is a standing pose in a seat" % (who, t, pz))
            pp = st.get("pose_proof")
            if pp and (os.path.exists(os.path.join(d, pp)) if d else False): proven.add(key)
            else: missing.append((key, lab))
    # ONE PROOF PER POSE AND VIEW (CB 2026-11-27 "yes please fix ... 11"): a proof still covers every shot of the same person, pose, support and view band
    # (level / high / low); only a NEW pose or a NEW view of it needs its own still, never every shot.
    missing = [lab for key, lab in missing if key not in proven]
    return need, standing, missing


def check_acting(F, cam, perf):
    """numbers about whether the ACTION reads (they do not prove good acting; they catch the test film's faults)"""
    out = {}; fps = F["fps"]; n = len(cam); acts = [a for a in F.get("acts", []) if a.get("pose") and not a.get("_reaction")]
    lib = [a for a in acts if str(a["pose"]).startswith("m:")]; stat = [a for a in acts if not str(a["pose"]).startswith("m:") and a["pose"] not in STATIC_OK]
    out["static_share"] = (100.0 * len(stat) / max(1, len(lib) + len(stat)), len(stat), len(lib))
    # the contact of every critical action: in frame, clear of the caption band, big enough, and the camera already there
    cr = []
    for a in F.get("_actions") or []:
        if not a["critical"] or not (0 <= a["contact"] < n): continue
        c = cam[a["contact"]]; uv = project(c, a["point"]); why = None
        if not uv or not (0.06 <= uv[0] <= 0.94 and 0.06 <= uv[1] <= 0.94): why = "the contact point is not in the frame"
        elif 0.61 <= uv[1] <= 0.79: why = "the contact sits in the caption band"
        else:
            size = 0.30 / (2.0 * uv[2] * math.tan(math.radians(c["fov_v"]) / 2.0))                 # how tall 30 cm at the contact is, as a share of the frame height
            if size < 0.06: why = "the contact is small: 30 cm there is %.0f %% of the frame height (under 6): move in, or give it a station with \"on_action\"" % (100 * size)
            elif any(cam[g].get("state") != "rest" for g in range(max(0, a["contact"] - 5), a["contact"] + 1)): why = "the camera is still travelling on the contact: let it arrive at least 6 frames before the hand"
        if why: cr.append("%s f%d: %s" % (a["id"] or a["do"], a["contact"], why))
    out["contact"] = cr
    # planted: on stage a long time, never a library move or an action, the root hardly moves
    pl = []
    for who, runs in perf.items():
        vis = [r for r in runs if r["state"].get("visible")]; frames = sum(r["f1"] - r["f0"] + 1 for r in vis)
        if frames < 8 * fps: continue
        xs = [r["state"]["pos"] for r in vis]; trav = sum(math.hypot(xs[i][0] - xs[i - 1][0], xs[i][1] - xs[i - 1][1]) for i in range(1, len(xs)))
        moved = any(str(r["state"].get("pose", "")).startswith("m:") for r in vis)
        if not moved and trav < 0.3: pl.append("%s (%.0f s on stage, %.1f m travelled, no whole-body move)" % (who, frames / float(fps), trav))
    out["planted"] = pl
    # support: a person whose support is seated or floating must not be drawn standing
    sp = []
    for who, C_ in (F.get("cast") or {}).items():
        sup = (C_ or {}).get("support")
        if sup in ("seated", "floating") and who in perf:
            bad = sum(r["f1"] - r["f0"] + 1 for r in perf[who] if r["state"].get("visible") and r["state"].get("pose") in ("stand", "hands_hips", "point_out", "finger_up"))
            if bad > fps: sp.append("%s is %s but stands for %.0f s (use %s as his base pose)" % (who, sup, bad / float(fps), OP_BASE[sup]))
    out["support"] = sp
    return out

# ------------------------------------------------------------------ the story shows on the body
# THE STORY SHOWS ON THE BODY (CB 2026-11-21: "body form can change like if he put money in the pocket and his body get more bigger filled with
# money. or other situation etc. add matching accessories to the situation on character"; CB_RULES 4).
# film.json "changes": [{ who, at, body, wear, drop, reset, s, why }]
#   body:  how wide his body is from here on, against his own normal body (1 = normal, 1.3 = stuffed, 1.7 = huge, 2.2 = about to burst: the gag goes far past real, CB_RULES 11g; 0.75-2.4)
#   wear:  situation items put on from here on (templates/vector2d_characters/code/state_wear.mjs: money, coins, medal, sash, napkin, soot, mud,
#          wet, patches; "face:<accessory>" = any face_gear accessory, e.g. face:plaster, face:eyePatchMed)      drop: items taken off again
#   reset: true = back to his normal body and costume        s: seconds the change takes (default 0.4; the kit adds a small overshoot)
#   why:   the cause the viewer SEES (required): a change without a cause is a continuity error, not a gag
# ------------------------------------------------------------------ the body layer (movement modes)
# THE BODY LAYER (CB 2026-11-22, CB_RULES 12t; runtime templates/threejs_film/body_layer.mjs). film.json "movement": "auto" | [ { who, from, to, mode, energy, why } ]
#   mode    quiet (attentive hold: breath, a held shift of weight) | buoyant (the graphic bob: dip, rise, small hop, lean; some beats skipped) |
#           seated (lean and head only) | float (literal weightlessness: slow drift and turn) | strain (pressed down, a tremble) | hold (nothing, on purpose)
#   from / to   a word ["word", n], seconds { "s": 3.2 } or a frame; default the whole film       energy 0..1 (default 0.5)       why: needed for every mode but quiet
# "auto" (and every gap between listed entries) gives each person the calm mode of his support: grounded -> quiet, seated -> seated, floating -> float.
# Size, period and phase come per CHARACTER (name seed, cast "temper"): two people never bob in step. Inside a contact window (film.json "hand_at",
# every "actions" entry) the runtime fades the layer out, so a hand stays on its control. The modes follow what was OBSERVED in the references
# (whole-body rise, drop and tilt with changing legs; long holds); every number is OUR proposal, the references' rigs and curves are unknown.
BODY_MODES = {"quiet": dict(amp=0, per=0.9, tilt=1.2), "buoyant": dict(amp=13, per=0.86, tilt=4.0, rest=0.25), "seated": dict(amp=0, per=1.0, tilt=1.2),
              "restrained": dict(amp=0, per=1.15, tilt=.7),   # strapped in: lean and head lag a little behind the seat and never leave it (runtime: the seated shape, smaller)
              "float": dict(amp=42, per=1.0, tilt=9.0), "strain": dict(amp=8, per=1.0, tilt=0), "hold": dict(amp=0, per=1.0, tilt=0)}
BODY_TEMPER = {"stoic": (.5, 1.25), "authority": (.6, 1.2), "slow": (.8, 1.3), "coward": (1.15, .85), "joker": (1.2, .9), "curious": (1.05, .95), "protector": (.9, 1.05)}   # (size, period)
BODY_CALM = {"grounded": "quiet", "seated": "seated", "floating": "float", "restrained": "restrained"}
def _name_seed(name): return (sum((i + 1) * ord(c) for i, c in enumerate(str(name))) % 9973) / 9973.0
def bake_body(F, n):
    mv = F.get("movement"); bad = []; warn = []
    if not mv: return None, bad, warn
    L = mv if isinstance(mv, list) else []; cast = F.get("cast", {}); seg = {}; still = {}
    if not isinstance(mv, list) and mv != "auto": bad.append("\"movement\" is \"auto\" or a list of { who, from, to, mode, why }"); return None, bad, warn
    for who, C in cast.items():
        C = C or {}; sup = C.get("support") or "grounded"; sd = _name_seed(who); ts, tp = BODY_TEMPER.get(C.get("temper"), (1.0, 1.0)); own = []
        for m in L:
            if m.get("who") != who: continue
            lab = "movement %s %s" % (who, m.get("mode"))
            if m.get("mode") not in BODY_MODES: bad.append(lab + ": mode is one of " + ", ".join(BODY_MODES)); continue
            try: f0 = max(0, fr(F, m["from"]) if "from" in m else 0); f1 = min(n - 1, fr(F, m["to"]) if "to" in m else n - 1)
            except Exception: bad.append(lab + ": \"from\" / \"to\" do not resolve to a frame"); continue
            if f1 - f0 < 6: bad.append(lab + ": shorter than 6 frames"); continue
            if m["mode"] != "quiet" and not str(m.get("why", "")).strip(): bad.append(lab + ": no \"why\" (what in the story makes him move, or hold, like this)")
            if m["mode"] == "float" and sup != "floating": bad.append(lab + ": float is literal weightlessness; his cast \"support\" is %s (buoyant is the graphic bob for people on the ground)" % sup)
            if m["mode"] in ("buoyant", "strain") and sup != "grounded": bad.append(lab + ": %s needs feet on the ground; his cast \"support\" is %s" % (m["mode"], sup))
            own.append((f0, f1, m))
        own.sort(key=lambda x: x[0]); out = []; cur = 0
        for i, (f0, f1, m) in enumerate(own):
            if f0 < cur: bad.append("movement %s: two entries overlap at f%d" % (who, f0)); f0 = cur
            if f0 - cur >= 12: out.append((cur, f0 - 1, dict(mode=BODY_CALM.get(sup, "quiet"))))
            out.append((f0, f1, m)); cur = f1 + 1
        if n - cur >= 12: out.append((cur, n - 1, dict(mode=BODY_CALM.get(sup, "quiet"))))
        S = []
        for k, (f0, f1, m) in enumerate(out):
            B = BODY_MODES[m["mode"]]; e = float(m.get("energy", 0.5)); ek = 0.5 + e
            S.append(dict(f0=f0, f1=f1, mode="seated" if m["mode"] == "restrained" else m["mode"], amp=round(float(m.get("amp", B["amp"] * ts * ek)), 1), per=round(float(m.get("per", B["per"] * (0.86 + 0.3 * sd) * tp / (0.8 + 0.4 * e))), 3),
                          ph=round((sd * 7.3 + k * 0.37) % 1.0, 3), tilt=round(float(m.get("tilt", B["tilt"] * (0.7 + 0.6 * e) * (ts if m["mode"] == "buoyant" else 1))), 2), seed=round(1 + sd * 97 + k, 2), rest=float(m.get("rest", B.get("rest", 0))), ramp=8))
        seg[who] = S; still[who] = [[fr(F, h["f0"]) , fr(F, h["f1"])] for h in F.get("hand_at", []) if h.get("who") == who]
        tot = sum(x["f1"] - x["f0"] + 1 for x in S) or 1; bu = sum(x["f1"] - x["f0"] + 1 for x in S if x["mode"] == "buoyant")
        if bu > 0.6 * tot: warn.append("%s bobs for %d %% of the film: buoyancy is for the beats that ask for it; give him holds (quiet, hold) in between" % (who, round(100.0 * bu / tot)))
    B = [(w, x) for w, S in seg.items() for x in S if x["mode"] == "buoyant"]
    for i in range(len(B)):
        for j in range(i + 1, len(B)):
            (w1, a), (w2, b) = B[i], B[j]
            if w1 != w2 and a["f0"] <= b["f1"] and b["f0"] <= a["f1"] and abs(a["per"] - b["per"]) < 0.04 * a["per"] and min(abs(a["ph"] - b["ph"]), 1 - abs(a["ph"] - b["ph"])) < 0.08:
                bad.append("%s and %s bob in step (same period and phase): give one of them another \"per\" or \"energy\"" % (w1, w2))
    return dict(seg=seg, still=still), bad, warn
def _wear_keys():
    import re
    code = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "templates", "vector2d_characters", "code"); keys = set()
    try:
        keys |= set(re.findall(r"^  (\w+): \{ label", open(os.path.join(code, "state_wear.mjs"), encoding="utf-8").read(), re.M))
        keys |= set("face:" + k for k in re.findall(r"^A\.(\w+)\s*=", open(os.path.join(code, "face_gear.mjs"), encoding="utf-8").read(), re.M))
    except IOError: pass
    return keys
def bake_changes(F):
    """film.json "changes" -> ({who: [{f, n, swell, wear}]}, problems). The state adds up: each entry starts from the one before."""
    out = {}; bad = []; keys = _wear_keys(); cast = F.get("cast", {})
    for c in sorted(F.get("changes") or [], key=lambda c: fr(F, c["at"])):
        w = c.get("who"); lab = "%s at %s" % (w, c.get("at"))
        if w not in cast: bad.append(lab + ": not in the cast"); continue
        if not str(c.get("why", "")).strip(): bad.append(lab + ": no \"why\" (the cause the viewer sees)")
        L = out.setdefault(w, []); cur = L[-1] if L else dict(swell=1.0, wear=[])
        sw = 1.0 if c.get("reset") else float(c.get("body", cur["swell"])); wear = [] if c.get("reset") else list(cur["wear"])
        if not 0.75 <= sw <= 2.4: bad.append(lab + ": body %.2f is outside 0.75-2.4" % sw); sw = min(2.4, max(0.75, sw))
        name = lambda it: it[0] if isinstance(it, list) else it
        for it in c.get("drop") or []: wear = [x for x in wear if name(x) != name(it)]
        for it in c.get("wear") or []:
            if keys and name(it) not in keys: bad.append(lab + ": unknown wear item %r" % (name(it),)); continue
            if name(it) not in [name(x) for x in wear]: wear.append(it)
        if sw == cur["swell"] and wear == cur["wear"]: bad.append(lab + ": changes nothing")
        L.append(dict(f=fr(F, c["at"]), n=max(1, int(round(c.get("s", 0.4) * F["fps"]))), swell=round(sw, 3), wear=wear))
    return out, bad

# ------------------------------------------------------------------ time shift (the whole light changes on the word)
LIGHT_KINDS = ("night", "morning", "day", "golden", "interior")
def check_time(F):
    """film.json "time": [{ place, at, to, via, s, lamps, why }] -> list of problems (templates/FX_RECIPES.md time_light_shift)."""
    bad = []
    for e in F.get("time") or []:
        lab = "time at %s" % (e.get("at"),)
        if e.get("place") and e["place"] not in F.get("places", {}): bad.append(lab + ": unknown place %r" % e["place"])
        if e.get("to") not in LIGHT_KINDS: bad.append(lab + ": \"to\" must be one of " + ", ".join(LIGHT_KINDS))
        if e.get("via") and e["via"] not in LIGHT_KINDS: bad.append(lab + ": unknown \"via\" %r" % e["via"])
        if not 0.2 <= float(e.get("s", 1.6)) <= 8: bad.append(lab + ": s outside 0.2-8 seconds")
        if not str(e.get("why", "")).strip(): bad.append(lab + ": no \"why\" (the words or the event that make time pass)")
        try: fr(F, e["at"])
        except Exception: bad.append(lab + ": \"at\" does not resolve to a frame")
    return bad

# ------------------------------------------------------------------ sound with perspective and planned quiet (CB_RULES 12m; PROPOSED design, no reference sound was listened to)
# film.json "sound" entries may carry: "material" (what touches what: wood on stone), "phase" (charge | impact | decay | ambience),
# "perspective" (near | mid | far | off = the cause is not in the picture). Perspective turns the cue down in sound_events.json (a starting value for the mix).
# film.json "quiet": [{ at, s, why }] = a planned drop of everything but the voice (before a big moment, or the beat after it).
PERSPECTIVE_DB = {"near": 0, "mid": -3, "far": -9, "off": -6}
def check_sound_plan(F):
    bad = []; Q = []
    for q in F.get("quiet") or []:
        try: a = fr(F, q["at"]); Q.append((a, a + int(round(float(q.get("s", 0.6)) * F["fps"]))))
        except Exception: bad.append("quiet at %s does not resolve to a frame" % (q.get("at"),)); continue
        if not str(q.get("why", "")).strip(): bad.append("quiet at %s: no \"why\" (what the silence sets up or lets land)" % (q.get("at"),))
    for e in F.get("sound") or []:
        if e.get("perspective") and e["perspective"] not in PERSPECTIVE_DB: bad.append("sound %s: perspective must be near, mid, far or off" % e.get("name"))
        if e.get("phase") and e["phase"] not in ("charge", "impact", "decay", "ambience"): bad.append("sound %s: phase must be charge, impact, decay or ambience" % e.get("name"))
        try: f = fr(F, e["at"])
        except Exception: continue
        if any(a < f < b for a, b in Q) and not e.get("in_quiet"): bad.append("sound %s at f%d falls inside a planned quiet (move it, or mark \"in_quiet\": true if it is the one sound the quiet is for)" % (e.get("name"), f))
    return bad

# ------------------------------------------------------------------ power sequences (film.json "power", CB_RULES 11x)
POWER_KINDS = ("face", "spiral_eyes", "energy", "aura", "rise", "ring", "rays", "sparks", "fly", "shadow", "cracks", "blocks")
def check_power(F):
    bad = []; cast = F.get("cast", {})
    for e in F.get("power") or []:
        lab = "power %s" % (e.get("id") or e.get("at"),)
        try: fr(F, e["at"])
        except Exception: bad.append(lab + ": \"at\" (the PEAK) does not resolve to a frame"); continue
        if e.get("who") and e["who"] not in cast: bad.append(lab + ": who %r is not in the cast" % e["who"])
        for k, why in (("trigger", "the act that causes it, on screen before the build-up"), ("why", "what the audience must understand")):
            if not str(e.get(k, "")).strip(): bad.append(lab + ": no \"%s\" (%s)" % (k, why))
        L = e.get("layers") or []
        if not L: bad.append(lab + ": no layers")
        for l in L:
            if l.get("kind") not in POWER_KINDS: bad.append(lab + ": unknown layer kind %r (kinds: %s)" % (l.get("kind"), ", ".join(POWER_KINDS)))
            if not isinstance(l.get("t", 0), (int, float)): bad.append(lab + ": layer %s: t is seconds relative to the peak" % l.get("kind"))
            if not (l.get("who") or e.get("who") or l.get("pos")): bad.append(lab + ": layer %s has no who and no pos" % l.get("kind"))
            if l.get("kind") == "energy" and l.get("headGap") is False and not str(l.get("why", "")).strip(): bad.append(lab + ": energy with headGap off needs a why (the face must stay readable)")
        if L and all((l.get("t", 0) or 0) >= 0 and l.get("kind") in ("ring", "rays") for l in L): bad.append(lab + ": only a flash on the peak: nothing stays and nothing moves afterwards (add what remains: fly, cracks, blocks, rise)")
    return bad

# ------------------------------------------------------------------ explanation views (film.json "views"; TEST FINDING 37: a wrong key did nothing and said nothing)
VIEW_KINDS = {"xray": ("on",), "cutaway": ("on",), "chart": ("bars",), "explode": ("on",), "path": ("points",)}
def check_views(F):
    bad = []
    for v in F.get("views") or []:
        lab = "view %s at %s" % (v.get("kind"), v.get("at"))
        if v.get("kind") not in VIEW_KINDS: bad.append(lab + ": kind must be one of " + ", ".join(VIEW_KINDS)); continue
        try: fr(F, v["at"])
        except Exception: bad.append(lab + ": \"at\" does not resolve to a frame")
        for k in VIEW_KINDS[v["kind"]]:
            if not v.get(k): bad.append(lab + ": needs \"%s\"" % k)
        if "on" in v and not isinstance(v["on"], str): bad.append(lab + ": \"on\" is ONE object name of the set (a string)")
        if "inside" in v and not (isinstance(v["inside"], str) or (isinstance(v["inside"], list) and all(isinstance(x, str) for x in v["inside"]))): bad.append(lab + ": \"inside\" is an object name or a list of names")
        if v.get("kind") == "xray" and not v.get("inside") and not v.get("wire"): bad.append(lab + ": an x-ray needs \"inside\" (the mechanism to read); a shell alone is unreadable (2026-11-22)")
        if v.get("kind") == "path" and len(v.get("points") or []) < 2: bad.append(lab + ": a path needs at least two plan points")
    return bad
# poses that put arms or a placeholder over the face (TEST FINDING 38): fine as a chosen gag, a fault on a face the story needs
FACE_COVER_POSES = ("flinch", "hold_out")

# ------------------------------------------------------------------ the look: particles per scene, grade, attention (CB_RULES 12r)
PARTICLE_KINDS = ("motes", "embers", "snow", "debris", "sparks"); GRADE_NAMES = ("classic", "soft", "crisp", "vivid", "vivid_plus")   # 2026-11-27: vivid / vivid_plus are the kit GRADES of CB_RULES 11z4 (film_head.json default); the list missed them
def check_look(F):
    bad = []; posts = [("film", F.get("post"))] + [(k, (v or {}).get("post")) for k, v in (F.get("places") or {}).items()]
    for where, P in posts:
        if not isinstance(P, dict): continue
        for e in P.get("particles") or []:
            if e.get("kind") not in PARTICLE_KINDS: bad.append("%s: particle kind must be one of %s" % (where, ", ".join(PARTICLE_KINDS)))
            if not str(e.get("cause", "")).strip(): bad.append("%s: %s particles without a \"cause\" (the beam, the fire, the storm): particles only where the scene needs them" % (where, e.get("kind")))
            if e.get("kind") in ("embers", "sparks") and not isinstance(e.get("at"), list): bad.append("%s: %s need \"at\": [x, y, z] (where they come from)" % (where, e.get("kind")))
            if float(e.get("density", 1)) > 2.5: bad.append("%s: %s density %.1f (over 2.5 reads as noise or dirt on the screen)" % (where, e.get("kind"), float(e.get("density", 1))))
        if where == "film" and P.get("particles"): bad.append("film: particles on the whole film: give them to the PLACES that need them (a sealed room has no drifting dust)")
        g = P.get("grade")
        if isinstance(g, str) and g not in GRADE_NAMES: bad.append("%s: grade %r is not one of %s (or give an object)" % (where, g, ", ".join(GRADE_NAMES)))
        at = P.get("attention")
        if isinstance(at, (int, float)) and at > 0.8: bad.append("%s: attention %.2f (over 0.8 turns the surroundings into a spotlight effect)" % (where, at))
    return bad

# ------------------------------------------------------------------ camera
def _basis(pos, aim, up_hint=None):
    f = vnorm(vsub(aim, pos)); up = up_hint or ([0, 1, 0] if abs(f[2]) > 0.97 else [0, 0, 1])   # top-down shots: keep "up" = world Y so the heading cannot spin
    r = vnorm(vcross(f, up)); u = vcross(r, f); return f, r, u
def _catmull(pts, u):
    """centripetal-ish Catmull-Rom through pts (no overshoot keys), u 0..1 over the whole chain"""
    if len(pts) == 2: return vlerp(pts[0], pts[1], u)
    n = len(pts) - 1; x = min(n - 1e-9, u * n); i = int(x); t = x - i
    p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n, i + 2)]
    return [0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t ** 3) for c in range(3)]

# ------------------------------------------------------------------ FLIGHTS (2026-11-23, reference study: Rick's flights are longer, ours hop)
# One long flowing move written as ONE short entry, instead of hand-placed pass points (the move library's tool gaps 1, 3 and 5).
# film.json "flights": [{
#   "id": "to_the_vault", "move": "M09", "why": "<what the viewer follows>", "take": "<take id>" (optional: the take running at "from"),
#   "from": <time>, "to": <time>,                 the camera leaves its rest at "from" and LANDS at "to" (a word time keeps CB's landing rule)
#   "through": [ <stop>, ... ],                   what the flight passes, in order; the camera never stops there
#   "follow": <target>, "offset": [right, back, up], "step": 0.5, "lead": 0.5      OR ride / track with a moving thing (M14, M15)
#   "land": { <stop> + "hold": 1.0, "word": ..., "subject": ... }                  where it comes to rest
# }]
# <target> = [x, y, z] | "<cast name>" | "<prop of film.json props>" | "vehicle:<id>" | "action:<id>" (the contact point of that action)
# <stop>   = a target, or {"see": <target>, "from": [x, y, z] (camera position, else worked out), "back": m, "side": m, "up": m,
#            "aim_up": m (look this much above the target's own point, e.g. a prop whose point is on the floor),
#            "lens": mm, "framing": "W|M|C|P|O", "place": "<room>", "place_at": 0..1, "roll": deg, "at": <time> (else evenly spaced)}
# It becomes ordinary stations (pass points with hold 0 + the landing with its travel time), so every check, the bake and the render
# read it like any other camera; the pass points carry no word, so nothing forces a stop on a noun in mid-flight.
FLIGHT_BACK = dict(C=1.6, M=2.6, W=4.5, P=3.5, O=1.0)     # camera distance from what it sees, m, when a stop gives no "from" / "back"


def _target_point(F, perf, t, f):
    if isinstance(t, str) and t.startswith("action:"):
        a = next((x for x in (F.get("actions") or []) if str(x.get("id")) == t[7:]), None)
        if not a: return None
        on = a.get("point") or a.get("on")
        return list(on) if isinstance(on, list) else ((F.get("props") or {}).get(on) or {}).get("pos")
    p = _focus_point(F, perf, t, f)
    return [float(v) for v in p] if p else None


def _flight_cam(P, prev, st, heading=None):
    """the camera position for a stop that sees point P, coming from prev (the path before it): back along the way it came, plus side and up"""
    if st.get("from"): return [float(v) for v in st["from"]]
    d = heading if heading else [prev[0] - P[0], prev[1] - P[1], 0.0]
    if math.hypot(d[0], d[1]) < 1e-3: d = [0.0, -1.0, 0.0]
    d = vnorm([d[0], d[1], 0.0]); r = [-d[1], d[0], 0.0]          # r = to the right of the view toward P
    back = float(st.get("back", FLIGHT_BACK.get(st.get("framing", "W"), 4.5))); side = float(st.get("side", 0.0)); up = float(st.get("up", 0.15))
    return [P[0] + d[0] * back + r[0] * side, P[1] + d[1] * back + r[1] * side, P[2] + up]


def expand_flights(F, perf):
    """film.json "flights" -> pass-point stations + a landing station in their take; returns the problems (a FAIL gate in check)"""
    bad = []; fps = F["fps"]; takes = F.get("takes") or []
    first = lambda tk: min([fr(F, s["at"]) for s in tk.get("stations", []) if not s.get("_flight")] or [0])
    for n, fl in enumerate(F.get("flights") or []):
        lab = "flight %s" % (fl.get("id") or n + 1)
        try: f0, f1 = fr(F, fl["from"]), fr(F, fl["to"])
        except Exception: bad.append(lab + ": \"from\" and \"to\" must resolve to frames"); continue
        if not str(fl.get("why", "")).strip(): bad.append(lab + ": no \"why\" (what the viewer follows through this flight)")
        land = dict(fl.get("land") or {}); lead = int(land.get("lead", D["lead"] if not isinstance(fl["to"], (int, float)) else 0)); arrive = f1 - lead
        if arrive - f0 < int(0.8 * fps): bad.append(lab + ": %d frames from \"from\" to the landing: a flight needs 0.8 s or more" % (arrive - f0)); continue
        tk = next((t for t in takes if str(t.get("id")) == str(fl.get("take"))), None) if fl.get("take") is not None else None
        if tk is None:
            c = [t for t in takes if first(t) <= f0]; tk = max(c, key=first) if c else (takes[0] if takes else None)
        if tk is None: bad.append(lab + ": the film has no take to fly in"); continue
        before = [s for s in tk.get("stations", []) if not s.get("_flight") and fr(F, s["at"]) <= f0]
        if not before: bad.append(lab + ": no station at or before \"from\" in take %s: the flight needs a rest to leave from" % tk.get("id", "?")); continue
        inside = [s for s in tk.get("stations", []) if not s.get("_flight") and f0 < fr(F, s["at"]) <= f1]
        if inside: bad.append(lab + ": %d hand-placed station(s) lie inside the flight (f%d-f%d): remove them or end the flight before them" % (len(inside), f0, f1)); continue
        prev = list(max(before, key=lambda s: fr(F, s["at"]))["pos"]); out = []; base = dict(move=fl.get("move"), _flight=fl.get("id") or n + 1)
        if fl.get("follow") is not None:                                   # ride / track with a moving thing: a pass point every "step" seconds
            tg = fl["follow"]; step = max(2, int(round(float(fl.get("step", 0.5)) * fps))); off = fl.get("offset") or [1.2, 2.5, 0.4]; ld = float(fl.get("lead", 0.5)); hd = None
            Tp = lambda f: _target_point(F, perf, tg, max(0, f))
            if Tp(f0) is None: bad.append(lab + ": \"follow\" target %r is not a cast member, a prop, a vehicle, an action or a point" % (tg,)); continue
            mv_ = vlen(vsub(Tp(arrive), Tp(f0)))
            if mv_ < 0.3: bad.append(lab + ": \"follow\" target %r moves %.2f m during the flight: nothing to ride with; use \"through\" for a still subject" % (tg, mv_)); continue
            def cam_at(f, hd):
                P = Tp(f); a, b = Tp(f - 3), Tp(f + 3); h = [b[0] - a[0], b[1] - a[1], 0.0]
                if math.hypot(h[0], h[1]) > 0.02: hd = vnorm(h)
                if hd is None: hd = vnorm([P[0] - prev[0], P[1] - prev[1], 0.0]) if math.hypot(P[0] - prev[0], P[1] - prev[1]) > 1e-3 else [0.0, 1.0, 0.0]
                r = [hd[1], -hd[0], 0.0]
                return [P[0] - hd[0] * off[1] + r[0] * off[0], P[1] - hd[1] * off[1] + r[1] * off[0], P[2] + off[2]], [P[0] + hd[0] * ld, P[1] + hd[1] * ld, P[2]], hd
            for f in range(f0 + step, arrive - step // 2, step):
                pos, aim, hd = cam_at(f, hd)
                out.append(dict(base, at=f, pos=[round(v, 3) for v in pos], aim=[round(v, 3) for v in aim], lens=fl.get("lens", 28), framing=fl.get("framing", "W"), hold=0,
                                subject=tg if isinstance(tg, str) and tg in (F.get("cast") or {}) else None, why="%s: with %s" % (fl.get("why", ""), tg)))
            if "pos" not in land:
                pos, aim, hd = cam_at(arrive, hd); land.setdefault("see", tg); land["pos"] = [round(v, 3) for v in pos]; land.setdefault("aim", [round(v, 3) for v in aim])
        else:
            stops = [x if isinstance(x, dict) else {"see": x} for x in (fl.get("through") or [])]
            if not stops and "pos" not in land and "see" not in land: bad.append(lab + ": give \"through\", \"follow\" or a \"land\" with \"see\" / \"pos\""); continue
            for i, st in enumerate(stops):
                f = fr(F, st["at"]) if "at" in st else int(round(f0 + (arrive - f0) * (i + 1) / float(len(stops) + 1)))
                P = _target_point(F, perf, st.get("see"), f)
                if P is None: bad.append(lab + ": stop %d sees %r, which is not a cast member, a prop, a vehicle, an action or a point" % (i + 1, st.get("see"))); out = None; break
                P = [P[0], P[1], P[2] + float(st.get("aim_up", 0.0))]; pos = _flight_cam(P, prev, st); prev = pos
                d = dict(base, at=f, pos=[round(v, 3) for v in pos], aim=[round(v, 3) for v in P], lens=st.get("lens", 26), framing=st.get("framing", "W"), hold=0,
                         subject=st["see"] if isinstance(st.get("see"), str) and st["see"] in (F.get("cast") or {}) else None, why="%s: past %s" % (fl.get("why", ""), st.get("see")))
                for k in ("place", "place_at", "roll", "up_vec"):
                    if k in st: d["up" if k == "up_vec" else k] = st[k]
                out.append(d)
            if out is None: continue
        if "pos" not in land:
            P = _target_point(F, perf, land.get("see"), arrive)
            if P is None: bad.append(lab + ": \"land\" needs \"pos\" + \"aim\", or \"see\": a cast member, a prop, a vehicle, an action or a point"); continue
            P = [P[0], P[1], P[2] + float(land.get("aim_up", 0.0))]; land.setdefault("framing", "M"); land["pos"] = [round(v, 3) for v in _flight_cam(P, prev, land)]; land.setdefault("aim", [round(v, 3) for v in P])
        if "aim" not in land: bad.append(lab + ": \"land\" has \"pos\" but no \"aim\""); continue
        if isinstance(land.get("see"), str) and land["see"] in (F.get("cast") or {}): land.setdefault("subject", land["see"])
        for k in ("see", "from", "back", "side", "aim_up"): land.pop(k, None)
        if isinstance(land.get("up"), (int, float)): land.pop("up")          # "up" metres is a stop key; a station's "up" is a vector
        L = dict(base, **land); L.update(at=fl["to"], lead=lead, travel=round((arrive - f0) / float(fps), 3)); L.setdefault("hold", 1.0); L.setdefault("lens", 30); L.setdefault("framing", "M")
        L.setdefault("why", fl.get("why", "")); out.append(L)
        prev_rest = max(before, key=lambda s: fr(F, s["at"]))
        if "min_hold" not in prev_rest and f0 - fr(F, prev_rest["at"]) < int(D2["hold"] * fps): prev_rest["min_hold"] = max(0.1, (f0 - fr(F, prev_rest["at"])) / float(fps))
        tk.setdefault("stations", []).extend(out)
    return bad


def _ensure_flights(F):
    if F.get("_flights_done") or not F.get("flights"): return
    F["_flights_done"] = True
    try: F["_flight_bad"] = expand_flights(F, F.get("_perf") or F.setdefault("_perf", bake_performance(F)))
    except Exception as e: F["_flight_bad"] = ["flights: %s: %s" % (type(e).__name__, e)]


def camera_segments(F, tv_fix=None):
    """Resolve every station to frames: arrive (at rest from here), depart (travel starts), and the travel into it."""
    _ensure_flights(F)
    if cam_v2(F): return _segments_v2(F, tv_fix)
    tv_fix = tv_fix or {}
    takes = []
    for ti, tk in enumerate(F["takes"]):
        S = []
        for s in tk["stations"]:
            a = fr(F, s["at"]); lead = s.get("lead", D["lead"] if s.get("word") or not isinstance(s["at"], (int, float)) else 0)
            far = F.get("places", {}).get(tk.get("place", ""), {}).get("backdrop", 12.0); d_aim = max(0.3, vlen(vsub(s["aim"], s["pos"])))
            S.append(dict(s, _at=a, _arrive=max(0, a - lead), _far=far))
        S.sort(key=lambda s: s["_arrive"]); takes.append(dict(tk, _i=ti, _S=S))
    takes.sort(key=lambda t: t["_S"][0]["_arrive"])
    for i, tk in enumerate(takes):
        tk["_f0"] = 0 if i == 0 else tk["_S"][0]["_arrive"]; tk["_S"][0]["_arrive"] = tk["_f0"]
        tk["_f1"] = (takes[i + 1]["_S"][0]["_arrive"] if i + 1 < len(takes) else F["_end"]) - 1
        S = tk["_S"]; fps = F["fps"]
        for j, s in enumerate(S):
            if j + 1 < len(S):
                nx = S[j + 1]; gap = nx["_arrive"] - s["_arrive"]
                want = int(round(nx.get("travel", D["travel_max"]) * fps)); hold = int(round(s.get("hold", D["hold"]) * fps))
                tv = max(1, min(want, gap - hold)) if gap - hold >= int(D["travel_min"] * fps) else max(1, min(want, gap // 2))   # too tight: split the gap, the gate will flag it
                if "travel" not in nx: tv = min(tv, int(D["travel_max"] * fps))
                tv = tv_fix.get((ti, nx["_at"]), tv); nx["_tv"] = tv; nx["_gap"] = gap
                s["_depart"] = nx["_arrive"] - tv
            else: s["_depart"] = tk["_f1"] + 1
        for j, s in enumerate(S): _rest_motion(s, S[j - 1] if j else None, takes[0]["_S"][0])
    return takes

def _rest_motion(s, prev, first):
    """How the camera stays alive while it rests at s. Default: a small push (at most PUSH of the distance per frame) plus a slow sideways
    slide round the subject, sized so the backdrop drifts REST_PX px/f as measured (a push alone would have to drive the lens into the
    subject to move a far wall). It keeps sliding the way the camera came from. A station with its own "drift" keeps that drift.
    CAMERA FLOOR (CB 2026-11-19, "Yes, all six", CB_RULES 11f REST IS NEVER PARKED): an own "creep" only sets the PUSH; it no longer
    switches the sideways slide off (firecracker v1 set creep 0 on its rests after a far-aim push drove the lens 8 m through the bonfire,
    and the camera stood dead still 52 % of the film). One rest's push is capped at PUSH_TOTAL_M metres, so a far aim can't run the lens
    through the set. Only "parked": true (with a "why") parks a rest; the plan check lists every parked rest.
    "ends": true = pos and aim are where the rest ENDS, not where it starts; "loop": true = it ends on the film's first frame."""
    if s.get("loop"): s["pos"] = list(first.get("_pos0", first["pos"])); s["aim"] = list(first.get("_aim0", first["aim"])); s["lens"] = first.get("lens", D["lens"]); s["ends"] = True
    s["_pos0"] = list(s["pos"]); s["_aim0"] = list(s["aim"])
    v = vsub(s["aim"], s["pos"]); d = max(0.3, vlen(v)); far = s["_far"]; want = REST_PX.get(s.get("framing", "W"), 1.4)
    parked = bool(s.get("parked"))
    own = "drift" in s or parked
    c0 = 0.0 if parked else (s["creep"] if "creep" in s else PUSH)
    kl = max(1, s.get("_depart", s.get("_arrive", 0) + 1) - s.get("_arrive", 0)); cmax = 1 - (1 - min(0.95, PUSH_TOTAL_M / d)) ** (1.0 / kl)
    s["_creep"] = min(c0, cmax) if c0 else 0.0                                                             # the whole rest pushes at most PUSH_TOTAL_M metres (far aims, long rests)
    s["_parked"] = parked
    if "drift" in s: s["_slide"] = vmul(s["drift"], 1.0 / FPS); s["_slide_aim"] = s.get("drift_aim", 0.0)
    elif own: s["_slide"] = [0.0, 0.0, 0.0]; s["_slide_aim"] = 0.0
    else:
        up = s.get("up") or [0, 0, 1]; r = vcross(v, up); r = vnorm(r) if vlen(r) > 1e-6 else [1.0, 0.0, 0.0]
        if prev is not None and not s.get("loop") and vdot(r, vsub(s["pos"], prev["_pos0"])) < 0: r = vmul(r, -1.0)    # a loop's last rest slides like the first one, so the join has no change of direction
        fpx = 0.5 / math.tan(math.radians(fov_v(s.get("lens", D["lens"]))) / 2) * PXH
        if far > 1.5 * d: m = want * d * far / (SEEN * fpx * (far - d)); s["_slide_aim"] = 0.0          # an arc round the aim
        else: m = want * far / (SEEN * fpx); s["_slide_aim"] = 1.0                                         # backdrop right behind the subject: a truck
        if s.get("_v2") and d < D2["truck_d"]:                                                             # camera v2: a close subject fills the frame, so an arc round it reads parked; truck so the subject itself drifts
            m = REST_PX2.get(s.get("framing", "W"), 1.4) * d / (SEEN * fpx); s["_slide_aim"] = 1.0
        elif s.get("_v2"): m *= REST_PX2.get(s.get("framing", "W"), 1.4) / want
        s["_slide"] = vmul(r, m)
    if s.get("ends"):                                                                                      # walk the rest backwards from its last frame
        k = max(0, s["_depart"] - s["_arrive"] - 1); c = s["_creep"]; dk = vmul(s["_slide"], k)
        a0 = vsub(s["aim"], vmul(dk, s["_slide_aim"])); p_push = vsub(s["pos"], dk)
        s["pos"] = vadd(a0, vmul(vsub(p_push, a0), 1.0 / (1 - c) ** k)) if c else p_push; s["aim"] = a0

def _rest_pose(s, k):
    """pose k frames into the rest at station s: a slow push toward the aim (creep) plus the sideways slide; parked only with "parked": true"""
    c = s.get("_creep", s.get("creep", PUSH)); pos = s["pos"]; aim = s["aim"]
    if c: pos = vadd(pos, vmul(vsub(aim, pos), 1 - (1 - c) ** k))
    if s.get("_slide"): d = vmul(s["_slide"], float(k)); pos = vadd(pos, d); aim = vadd(aim, vmul(d, s.get("_slide_aim", 0.0)))    # sideways slide; _slide_aim 1 = a pure truck, 0 = an arc around the aim
    return pos, aim, s.get("lens", D["lens"])

def bake_camera(F):
    """Bake, then give every travel that would run too fast more frames (taken from the rest before it, down to min_hold). Two passes."""
    if cam_v2(F): return _bake_camera_v2(F)
    fix = {}
    for _ in range(3):
        cam, takes = _bake(F, fix); sp = screen_speed(cam); changed = False; f2i = {c["f"]: i for i, c in enumerate(cam)}
        for tk in takes:
            S = tk["_S"]
            for j in range(len(S) - 1):
                nx = S[j + 1]; a, b = S[j]["_depart"], nx["_arrive"]; pk = max([sp[f2i[f]] for f in range(a, b + 1) if f in f2i] or [0])
                if pk > D["peak"] * 1.08 and "travel" not in nx:
                    room = nx["_gap"] - int(round(S[j].get("min_hold", D["min_hold"]) * F["fps"])); want = int(math.ceil(nx["_tv"] * pk / D["peak"]))
                    new = max(nx["_tv"], min(want, room, int(D["travel_max"] * F["fps"])))
                    if new > nx["_tv"]: fix[(tk["_i"], nx["_at"])] = new; changed = True
        if not changed: break
    apply_clings(F, cam); apply_looks(F, cam)
    return cam, takes

def _bake(F, tv_fix=None):
    takes = camera_segments(F, tv_fix); out = []; fps = F["fps"]
    perf = F.get("_perf") or F.setdefault("_perf", bake_performance(F))             # stations with "follow": the camera trucks with that character
    kicks = [(fr(F, k["at"]), k.get("amp", 1.5)) for k in F.get("kicks", [])]
    for tk in takes:
        S = tk["_S"]
        for f in range(tk["_f0"], tk["_f1"] + 1):
            j = max(i for i, s in enumerate(S) if s["_arrive"] <= f); s = S[j]; roll = s.get("roll", 0.0); state = "rest"
            if f < s["_depart"] or j + 1 >= len(S):
                pos, aim, lens = _rest_pose(s, f - s["_arrive"])
                if isinstance(s.get("follow"), str) and s.get("follow") in perf:                                            # tracking burst: keep the walker in frame, same offset as on arrival
                    d = vmul(vsub(perf_at(perf[s["follow"]], f)["pos"], perf_at(perf[s["follow"]], s["_arrive"])["pos"]), s.get("follow_k", 1.0)); pos = vadd(pos, d); aim = vadd(aim, d)
            else:
                nx = S[j + 1]; p0, a0, l0 = _rest_pose(s, s["_depart"] - s["_arrive"])
                if isinstance(s.get("follow"), str) and s.get("follow") in perf:
                    d = vmul(vsub(perf_at(perf[s["follow"]], s["_depart"])["pos"], perf_at(perf[s["follow"]], s["_arrive"])["pos"]), s.get("follow_k", 1.0)); p0 = vadd(p0, d); a0 = vadd(a0, d)
                u = smoother((f - s["_depart"]) / float(nx["_arrive"] - s["_depart"])); state = "travel"
                pos = _catmull([p0] + [list(v) for v in nx.get("via", [])] + [nx["pos"]], u); aim = _catmull([a0] + [list(v) for v in nx["aim_via"]] + [nx["aim"]], u) if nx.get("aim_via") else vlerp(a0, nx["aim"], u)   # aim_via (opt-in, 2026-11-16 elevator-mirror S2): the aim rides a curve too (a follow shot)
                lens = math.exp(math.log(l0) + (math.log(nx.get("lens", D["lens"])) - math.log(l0)) * u)        # zoom feels even in log focal length
                roll = s.get("roll", 0.0) + (nx.get("roll", 0.0) - s.get("roll", 0.0)) * u + nx.get("travel_roll", 0.0) * math.sin(math.pi * u) ** 2   # dutch only inside the move, back to level on landing
            for kf, amp in kicks:                                                                                  # impact kick: flips sign every frame, gone in 7
                if 0 <= f - kf < 7: roll += amp * (1 - (f - kf) / 7.0) * (1 if (f - kf) % 2 == 0 else -1); aim = vadd(aim, [0, 0, 0.012 * amp * (1 - (f - kf) / 7.0) * (1 if (f - kf) % 2 == 0 else -1)])
            kicked = any(0 <= f - kf < 8 for kf, amp in kicks)
            plc = _place_at(tk, S, j, (S[j + 1] if state == "travel" and j + 1 < len(S) else None), (f - s["_depart"]) / float(max(1, S[j + 1]["_arrive"] - s["_depart"])) if state == "travel" and j + 1 < len(S) else 0.0)
            out.append(dict(f=f, kick=kicked, take=tk.get("id", "t%d" % tk["_i"]), place=plc, backdrop=F.get("places", {}).get(plc, {}).get("backdrop", 12.0), station=j, state=state, cut=(f == tk["_f0"] and f > 0),
                            pos=[round(v, 4) for v in pos], aim=[round(v, 4) for v in aim], up=s.get("up"), roll=round(roll, 3), lens=round(lens, 2), fov_v=round(fov_v(lens), 2),
                            subject=s.get("subject"), framing=s.get("framing", "W"), shows=s.get("shows", [])))
    return out, takes

# ------------------------------------------------------------------ camera v2 (2026-11-16, episodes/_tests/camera_rules_2026-11-16/CAMERA_TEST_V2.md)
# Opt-in per film: film.json "camera": {"v2": true}. Without it nothing below runs and the bake is byte-identical to the v1 kit.
#  1 travel by distance: 1.5 s + 0.25 s per metre of path, capped at 6 s; the speed check may stretch it to that cap (and it works on every take)
#  2 speed model on the near subject: each frame carries "near" (aim or nearest visible cast distance); _depth mixes it with the backdrop
#  3 no halved snaps: a station that leaves under 0.8 s of travel (or has hold: 0) is FLOWED THROUGH as a via point, with a WARN naming it
#  4 rest drift by distance: a rest under 2.5 m from its aim trucks (the subject drifts), sized by that distance
#  5 whip: station key "whip": true (or a travel <= 0.4 s): 9 f, picture speed capped at 60 px/f (no motion blur in the kit, so it stretches)
#  6 picture-speed ease: the move is timed so the PICTURE speed follows smooth ramps (8-20 f up and down), not the metres
D2 = dict(hold=0.7, min_hold=0.45, whip_min_hold=0.2, travel_base=1.5, travel_per_m=0.25, travel_max=6.0, travel_warn=1.0, flow_min=0.8,
          peak=22.0, cap=60.0, whip_cap=46.0, whip_f=9, whip_auto=0.4, ramp_frac=0.2, ramp_min=8, ramp_max=20, whip_ramp=6, near_w=0.8, truck_d=2.5)
REST_PX2 = dict(C=1.0, M=1.3, W=1.6, P=1.8, O=1.6)   # v2 rest drift, px/f: a close-up gets 1.0 (v1 0.6 read as parked)

def cam_v2(F):
    c = F.get("camera"); return bool(isinstance(c, dict) and c.get("v2"))

def _is_whip(s): return bool(s.get("whip")) or ("travel" in s and s["travel"] <= D2["whip_auto"])

def _near(F, perf, c, f):
    """distance to what fills the picture: the aim point when the station has a subject (without one the aim is only a direction), or a
    visible cast member nearer than that (body centre in frame)"""
    far = c.get("backdrop") or 12.0; d = vlen(vsub(c["aim"], c["pos"])) if c.get("subject") else far
    for who, runs in (perf or {}).items():
        st = perf_at(runs, max(0, f))
        if not st.get("visible", True): continue
        H = F["cast"][who].get("height", 1.7); P = st["pos"]; p = project(c, [P[0], P[1], P[2] + 0.55 * H])
        if p and -0.1 <= p[0] <= 1.1 and -0.1 <= p[1] <= 1.1: d = min(d, p[2])
    return max(0.5, min(d, far))

def _want_v2(S, a, b, fps):
    """frames the travel from station a to b wants (hand-set travel, a 9 f whip, or 1.5 s + 0.25 s per metre of path up to 6 s), and the path length"""
    nx = S[b]; pts = [S[a]["pos"]]
    for c in S[a + 1:b + 1]: pts += [list(v) for v in c.get("via", [])] + [c["pos"]]
    dist = sum(vlen(vsub(q, p)) for p, q in zip(pts, pts[1:]))
    if "travel" in nx and not (_is_whip(nx) and not nx.get("whip")): return int(round(nx["travel"] * fps)), dist
    if _is_whip(nx): return D2["whip_f"], dist
    return int(round(min(D2["travel_max"], D2["travel_base"] + D2["travel_per_m"] * dist) * fps)), dist

def _segments_v2(F, tv_fix=None):
    _ensure_flights(F)
    tv_fix = tv_fix or {}; fps = F["fps"]; F["_cam_warn"] = W = []; takes = []
    hold_f = lambda s: int(round(s.get("hold", D2["hold"]) * fps))
    for ti, tk in enumerate(F["takes"]):
        S = []
        for s in tk["stations"]:
            a = fr(F, s["at"]); lead = s.get("lead", D["lead"] if s.get("word") or not isinstance(s["at"], (int, float)) else 0)
            far = F.get("places", {}).get(tk.get("place", ""), {}).get("backdrop", 12.0)
            S.append(dict(s, _at=a, _arrive=max(0, a - lead), _far=far, _v2=True, _pass=False))
        S.sort(key=lambda s: s["_arrive"]); takes.append(dict(tk, _i=ti, _S=S))
    takes.sort(key=lambda t: t["_S"][0]["_arrive"])
    for i, tk in enumerate(takes):
        tk["_f0"] = 0 if i == 0 else tk["_S"][0]["_arrive"]; tk["_S"][0]["_arrive"] = tk["_f0"]
        tk["_f1"] = (takes[i + 1]["_S"][0]["_arrive"] if i + 1 < len(takes) else F["_end"]) - 1
        S = tk["_S"]; name = tk.get("id", "t%d" % tk["_i"]); L = len(S)
        for j in range(1, L - 1):
            if S[j].get("hold") == 0 and not _is_whip(S[j]): S[j]["_pass"] = True; S[j].get("_flight") is None and W.append("%s station %d (f%d): hold 0, the camera flows through it as a via point" % (name, j, S[j]["_at"]))
        changed = True
        while changed:                                                    # too tight for a real travel: flow through, never halve the gap into a snap
            changed = False; R = [j for j in range(L) if not S[j]["_pass"]]
            for a, b in zip(R, R[1:]):
                s, nx = S[a], S[b]; room = nx["_arrive"] - s["_arrive"] - hold_f(s)
                if _is_whip(nx) or "travel" in nx or room >= max(D2["flow_min"] * fps, 0.6 * _want_v2(S, a, b, fps)[0]): continue
                k = b if b < L - 1 else a if a > 0 else None
                if k is None: continue
                S[k]["_pass"] = True; changed = True
                W.append("%s station %d (f%d): stations %d-%d leave room for a %d f travel where the move wants %d f; flowed through as a via point (space stations >= 2.5 s apart, or chain them with hold 0)" % (name, k, S[k]["_at"], a, b, max(0, room), _want_v2(S, a, b, fps)[0]))
                break
        R = [j for j in range(L) if not S[j]["_pass"]]; tk["_R"] = R
        for a, b in zip(R, R[1:]):
            s, nx = S[a], S[b]; chain = S[a + 1:b + 1]; gap = nx["_arrive"] - s["_arrive"]; hold = hold_f(s); whip = _is_whip(nx); want, dist = _want_v2(S, a, b, fps)
            if whip and not nx.get("whip"): W.append("%s station %d (f%d): travel %.2f s is read as a whip (write whip: true)" % (name, b, nx["_at"], nx["travel"]))
            room = gap - hold
            if room < (D2["flow_min"] * fps if not whip else 1): room = max(room, gap - int(round(s.get("min_hold", D2["whip_min_hold"] if whip else D2["min_hold"]) * fps)))
            tv = max(1, min(want, room))
            tv = tv_fix.get((tk["_i"], nx["_at"]), tv); nx["_tv"] = tv; nx["_gap"] = gap; nx["_chain"] = chain; nx["_whip"] = whip; nx["_dist"] = dist
            s["_depart"] = nx["_arrive"] - tv
        S[R[-1]]["_depart"] = tk["_f1"] + 1
        for j in range(L):
            if S[j]["_pass"]: S[j]["_depart"] = S[j]["_arrive"]
        for k, j in enumerate(R): _rest_motion(S[j], S[R[k - 1]] if k else None, takes[0]["_S"][0])
    return takes

def _v2_path(nx, chain, p0, a0, l0):
    """the travel as a function of u 0..1 -> (pos, aim, lens, how many chain stations are passed)"""
    if len(chain) == 1:
        P = [p0] + [list(v) for v in nx.get("via", [])] + [nx["pos"]]; A = ([a0] + [list(v) for v in nx["aim_via"]] + [nx["aim"]]) if nx.get("aim_via") else None; l1 = nx.get("lens", D["lens"])
        return lambda u: (_catmull(P, u), _catmull(A, u) if A else vlerp(a0, nx["aim"], u), math.exp(math.log(l0) + (math.log(l1) - math.log(l0)) * u), 0)
    K = [(p0, a0, l0, 0)]; pa, pl = a0, l0
    for ci, c in enumerate(chain):
        vs = c.get("via", []); l1 = c.get("lens", D["lens"])
        for vi, v in enumerate(vs):
            t = (vi + 1) / (len(vs) + 1.0); K.append((list(v), vlerp(pa, c["aim"], t), math.exp(math.log(pl) + (math.log(l1) - math.log(pl)) * t), ci))
        K.append((list(c["pos"]), list(c["aim"]), l1, ci + 1)); pa, pl = c["aim"], l1
    P = [k[0] for k in K]; A = [k[1] for k in K]; n = len(K) - 1
    def at(u):
        x = min(n - 1e-9, max(0.0, u) * n); i = int(x); t = x - i
        return _catmull(P, u), _catmull(A, u), math.exp(math.log(K[i][2]) + (math.log(K[i + 1][2]) - math.log(K[i][2])) * t), K[i][3]
    return at

def _v2_ease(F, perf, at, f0, N, whip, far, up=None, subj=lambda ci: None):
    """u for k = 0..N frames into the travel, so the picture speed (instrument model) rises over r frames, cruises, and falls over r frames"""
    if N <= 1: return [0.0, 1.0][:N + 1]
    M = max(120, 8 * N); C = []; prev = None
    for i in range(M + 1):
        u = i / float(M); pos, aim, lens, ci = at(u); c = dict(pos=pos, aim=aim, up=up, roll=0.0, fov_v=fov_v(lens), backdrop=far, cut=False, subject=subj(ci))
        c["near"] = _near(F, perf, c, int(f0 + u * N))
        if prev is not None: tx, ty, za = _step(prev, c); C.append(math.hypot(math.hypot(tx, ty), za * CORNER))
        prev = c
    fl = 0.03 * sum(C) / M + 1e-9; cum = [0.0]
    for x in C: cum.append(cum[-1] + max(x, fl))
    r = D2["whip_ramp"] if whip else max(D2["ramp_min"], min(D2["ramp_max"], round(D2["ramp_frac"] * N))); r = min(float(r), N / 2.0); tot = N - r
    def E(t):
        if t <= r: x = t / r; return r * (x ** 3 - x ** 4 / 2)
        if t >= N - r: y = (N - t) / r; return tot - r * (y ** 3 - y ** 4 / 2)
        return r / 2.0 + (t - r)
    out = []; i = 0
    for k in range(N + 1):
        g = E(k) / tot * cum[-1]
        while i < M - 1 and cum[i + 1] < g: i += 1
        out.append(min(1.0, (i + (g - cum[i]) / max(1e-12, cum[i + 1] - cum[i])) / M))
    out[0], out[-1] = 0.0, 1.0
    return out

def _place_at(tk, S, j, nxt, u):
    """13q ROOM TO ROOM IN ONE FLIGHT: a station may carry "place": "<room of the same set>"; from the middle of the flight into it (or its own
    "place_at": 0..1 of the flight, e.g. the door frame) the frames belong to that room: its light, its post, its people. Before: the last station's room."""
    cur = tk.get("place", "")
    for k in range(0, j + 1):
        if S[k].get("place"): cur = S[k]["place"]
    if nxt is not None and nxt.get("place") and u >= float(nxt.get("place_at", 0.5)): cur = nxt["place"]
    return cur


def _bake_v2(F, tv_fix=None):
    takes = _segments_v2(F, tv_fix); out = []
    perf = F.get("_perf") or F.setdefault("_perf", bake_performance(F))
    kicks = [(fr(F, k["at"]), k.get("amp", 1.5)) for k in F.get("kicks", [])]
    def fol(s, f, pos, aim):
        if isinstance(s.get("follow"), str) and s.get("follow") in perf:
            d = vmul(vsub(perf_at(perf[s["follow"]], f)["pos"], perf_at(perf[s["follow"]], s["_arrive"])["pos"]), s.get("follow_k", 1.0)); return vadd(pos, d), vadd(aim, d)
        return pos, aim
    for tk in takes:
        S = tk["_S"]; R = tk["_R"]; far = F.get("places", {}).get(tk.get("place", ""), {}).get("backdrop", 12.0)
        for f in range(tk["_f0"], tk["_f1"] + 1):
            ri = max(k for k in range(len(R)) if S[R[k]]["_arrive"] <= f); a = R[ri]; s = S[a]; j = a; roll = s.get("roll", 0.0); state = "rest"
            if f < s["_depart"] or ri + 1 >= len(R):
                pos, aim, lens = _rest_pose(s, f - s["_arrive"]); pos, aim = fol(s, f, pos, aim)
            else:
                nx = S[R[ri + 1]]
                if "_u" not in nx:
                    p0, a0, l0 = _rest_pose(s, s["_depart"] - s["_arrive"]); p0, a0 = fol(s, s["_depart"], p0, a0)
                    nx["_path"] = _v2_path(nx, nx["_chain"], p0, a0, l0); nx["_u"] = _v2_ease(F, perf, nx["_path"], s["_depart"], nx["_tv"], nx["_whip"], far, s.get("up"), lambda ci, a=a: S[a + ci].get("subject"))
                u = nx["_u"][f - s["_depart"]]; pos, aim, lens, ci = nx["_path"](u); j = a + ci; state = "travel"
                roll = s.get("roll", 0.0) + (nx.get("roll", 0.0) - s.get("roll", 0.0)) * u + nx.get("travel_roll", 0.0) * math.sin(math.pi * u) ** 2
            for kf, amp in kicks:
                if 0 <= f - kf < 7: roll += amp * (1 - (f - kf) / 7.0) * (1 if (f - kf) % 2 == 0 else -1); aim = vadd(aim, [0, 0, 0.012 * amp * (1 - (f - kf) / 7.0) * (1 if (f - kf) % 2 == 0 else -1)])
            kicked = any(0 <= f - kf < 8 for kf, amp in kicks); sj = S[j]
            plc = _place_at(tk, S, a, (S[R[ri + 1]] if state == "travel" else None), u if state == "travel" else 0.0)
            c = dict(f=f, kick=kicked, take=tk.get("id", "t%d" % tk["_i"]), place=plc, backdrop=F.get("places", {}).get(plc, {}).get("backdrop", far), station=j, state=state, cut=(f == tk["_f0"] and f > 0),
                     pos=[round(v, 4) for v in pos], aim=[round(v, 4) for v in aim], up=sj.get("up"), roll=round(roll, 3), lens=round(lens, 2), fov_v=round(fov_v(lens), 2),
                     subject=sj.get("subject"), framing=sj.get("framing", "W"), shows=sj.get("shows", []))
            c["near"] = round(_near(F, perf, c, f), 3); out.append(c)
    return out, takes

def _bake_camera_v2(F):
    """v2 bake: travels too fast for the picture get more frames (to 6 s, from the rest before, down to min_hold); whips and hand-set travels only to the 60 px/f cap"""
    fix = {}; fps = F["fps"]
    for _ in range(6):
        cam, takes = _bake_v2(F, fix); sp = screen_speed(cam); changed = False; f2i = {c["f"]: i for i, c in enumerate(cam)}
        for tk in takes:
            S = tk["_S"]; R = tk["_R"]
            for a, b in zip(R, R[1:]):
                s, nx = S[a], S[b]; pk = max([sp[f2i[f]] for f in range(s["_depart"], nx["_arrive"] + 1) if f in f2i] or [0])
                hand = "travel" in nx and not nx["_whip"]; target = D2["whip_cap"] if nx["_whip"] else D2["cap"] if hand else D2["peak"]
                if pk > target * 1.04:
                    room = nx["_gap"] - int(round(s.get("min_hold", D2["whip_min_hold"] if nx["_whip"] else D2["min_hold"]) * fps))
                    lim = room if (nx["_whip"] or hand) else min(room, int(D2["travel_max"] * fps))
                    new = max(nx["_tv"], min(int(math.ceil(nx["_tv"] * pk / target)), lim))
                    if new > nx["_tv"]: fix[(tk["_i"], nx["_at"])] = new; changed = True
        if not changed: break
    W = F["_cam_warn"]
    for tk in takes:
        S = tk["_S"]; R = tk["_R"]; name = tk.get("id", "t%d" % tk["_i"])
        for a, b in zip(R, R[1:]):
            s, nx = S[a], S[b]; pk = max([sp[f2i[f]] for f in range(s["_depart"], nx["_arrive"] + 1) if f in f2i] or [0]); tv = nx["_tv"]
            if nx["_whip"]:
                if tv > 10: W.append("%s station %d (f%d): whip stretched to %d f to stay under %d px/f on the plan (about 60 measured; the kit has no motion blur)" % (name, b, nx["_at"], tv, D2["whip_cap"]))
                if pk > D2["whip_cap"] * 1.04: W.append("%s station %d (f%d): whip peaks %.0f px/f on the plan, over the %d cap: only %d f of room before it (start the station earlier)" % (name, b, nx["_at"], pk, D2["whip_cap"], tv))
            else:
                if tv < D2["travel_warn"] * fps: W.append("%s station %d (f%d): travel %d f is under 1 s and is not a whip" % (name, b, nx["_at"], tv))
                if pk > D2["cap"] * 1.04: W.append("%s station %d (f%d): travel peaks %.0f px/f, over the %d cap" % (name, b, nx["_at"], pk, D2["cap"]))
                elif "travel" not in nx and pk > D2["peak"] * 1.04: W.append("%s station %d (f%d): %.1f m in %d f still peaks %.0f px/f on the plan (aim %d); the move wants about %d f but the stations leave no more room: move the station later" % (name, b, nx["_at"], nx["_dist"], tv, pk, D2["peak"], int(math.ceil(tv * pk / D2["peak"]))))
    apply_clings(F, cam); apply_looks(F, cam)
    return cam, takes

def project(c, P):
    """world point -> (x, y) as fractions of frame width / height (0,0 top-left), plus depth. None if behind the lens."""
    f, r, u = _basis(c["pos"], c["aim"], c.get("up")); d = vsub(P, c["pos"]); z = vdot(d, f)
    if z <= 0.02: return None
    fy = 0.5 / math.tan(math.radians(c["fov_v"]) / 2); x, y = vdot(d, r) / z * fy * PXH, vdot(d, u) / z * fy * PXH
    if c["roll"]:
        a = math.radians(c["roll"]); x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
    return 0.5 + x / PXW, 0.5 - y / PXH, z

def person_head(F, st, who):
    """head centre, top of the head, seated? (2026-11-23, rick-match: where sized a SEATED person as if standing, so a driver's numbers were wrong and nobody saw it).
    Seated on a real seat (act key "seat" = a plan point): MEASURED with render_gpu.mjs --heads on the kit's seated cards: the head centre is .47 to .52 x height above the seat. This is the PLAN's guess; the drawn card can sit .3 m off (see match)."""
    H = float(F["cast"][who].get("height", 1.7)); p = st["pos"]; sp = st.get("seat")
    if isinstance(sp, (list, tuple)) and len(sp) >= 3: return [sp[0], sp[1], sp[2] + .49 * H], [sp[0], sp[1], sp[2] + .66 * H], True
    return [p[0], p[1], p[2] + .828 * H], [p[0], p[1], p[2] + H], False

TILES = [((cx + 0.5) / 3.0, y) for y in (0.16, 0.425, 0.885) for cx in range(3)]      # the pixel instrument's 9 tiles (it masks the caption band too)
PUSH = 0.0015                        # default push while resting: share of the distance to the aim per frame (about 3 % over a 0.7 s rest)
PUSH_TOTAL_M = 1.5                   # metres: one rest's push never covers more than this, however far the aim or long the rest (CB 2026-11-19 camera floor; firecracker v1's far aim drove 8 m into the bonfire)
SEEN = 0.70                          # the instrument reads about 70 % of the geometric background motion (fitted on three renders of the example film, 2026-11-09)
def _solve(A, y):
    n = len(y)
    for i in range(n):
        p = max(range(i, n), key=lambda k: abs(A[k][i])); A[i], A[p] = A[p], A[i]; y[i], y[p] = y[p], y[i]
        if abs(A[i][i]) < 1e-12: return [0.0] * n
        for k in range(i + 1, n):
            m = A[k][i] / A[i][i]; y[k] -= m * y[i]
            for l in range(i, n): A[k][l] -= m * A[i][l]
    x = [0.0] * n
    for i in range(n - 1, -1, -1): x[i] = (y[i] - sum(A[i][l] * x[l] for l in range(i + 1, n))) / A[i][i]
    return x

def _smooth(v, s=1.2):
    r = int(4 * s); k = [math.exp(-0.5 * (i / s) ** 2) for i in range(-r, r + 1)]; t = sum(k); n = len(v)
    return [sum(k[j + r] * v[min(n - 1, max(0, i + j))] for j in range(-r, r + 1)) / t for i in range(n)]

def _depth(c):
    """the depth the speed model projects its tiles to: the place backdrop (default 12 m). Camera v2 frames carry "near" (subject / nearest
    cast distance) and use a geometric mix of near and backdrop, fitted on the camera test reel (2026-11-16)."""
    far = c.get("backdrop") or 12.0
    if "near" in c: return math.exp(D2["near_w"] * math.log(max(0.5, min(far, c["near"]))) + (1 - D2["near_w"]) * math.log(far))
    return far

def _step(a, b):
    """one frame of the instrument's model: shift + zoom fitted to the 9 tiles projected at _depth(a) from camera a into camera b"""
    far = _depth(a); f, r, u = _basis(a["pos"], a["aim"], a.get("up")); fy = 0.5 / math.tan(math.radians(a["fov_v"]) / 2); N = [[0.0] * 4 for _ in range(4)]; Y = [0.0] * 4
    for sx, sy in TILES:
        x, y = (sx - 0.5) * PXW / (fy * PXH), (0.5 - sy) / fy
        if a["roll"]:
            g = -math.radians(a["roll"]); x, y = x * math.cos(g) - y * math.sin(g), x * math.sin(g) + y * math.cos(g)
        q = project(b, vadd(a["pos"], vmul(vnorm(vadd(f, vadd(vmul(r, x), vmul(u, y)))), far)))
        if not q: continue
        px, py = (sx - 0.5) * PXW, (sy - 0.5) * PXH; dx, dy = (q[0] - sx) * PXW, (q[1] - sy) * PXH
        for row, val in (([1, 0, px, -py], dx), ([0, 1, py, px], dy)):
            for k in range(4):
                Y[k] += row[k] * val
                for l in range(4): N[k][l] += row[k] * row[l]
    tx, ty, za, _ = _solve(N, Y); return (tx, ty, za)

def screen_speed(cam):
    """px/f at 720x1280 as tools/measure/film_motion.py will MEASURE it on the rendered film, so plan numbers and Rick's numbers are
    the same unit. The instrument fits one shift + zoom to 9 tiles of the picture, and the picture is mostly background, so this
    projects the backdrop (place key "backdrop", metres from the lens, default 12) through consecutive cameras, fits the same model,
    smooths the same way and scales by SEEN. Checked against five measured renders of the example film: rest share within 10 points on all five;
    with close cameras (the fifth) the plan reads moving speeds low (median 2.6 against 4.6 measured, p90 18 against 24). Re-fit SEEN after a real episode.
    Under about 0.7 px/f here the instrument reads the camera as dead still (< 0.3 px/f measured)."""
    n = len(cam); T = [(0.0, 0.0, 0.0)] * n
    for i in range(1, n):
        a, b = cam[i - 1], cam[i]
        if b["cut"]: continue
        if a.get("onboard") and a.get("onboard") == b.get("onboard"): continue   # 2026-11-22: an ONBOARD (mount) camera rides with the cabin it films: the picture is the cabin, not the world outside
        T[i] = _step(a, b)
    sp = [0.0] * n; i = 0
    while i < n:                                     # smooth inside each take only (the instrument zeroes the cut frames)
        j = i + 1
        while j < n and not cam[j]["cut"]: j += 1
        X, Yv, Z = (_smooth([t[k] for t in T[i:j]]) for k in range(3))
        for k in range(i, j): sp[k] = SEEN * math.hypot(math.hypot(X[k - i], Yv[k - i]), Z[k - i] * CORNER)
        i = j
    return sp

# ------------------------------------------------------------------ performance (acting, faces, mouths, blinks)
VIS = [("mbp", "MBP"), ("fv", "FV"), ("l", "L"), ("wq", "WQ"), ("cdgkstnxzjryh", "CDGK"), ("ai", "AI"), ("e", "E"), ("o", "O"), ("u", "U")]
UNITS = [("tch", "CDGK"), ("sh", "WQ"), ("ch", "WQ"), ("th", "L"), ("ph", "FV"), ("ck", "CDGK"), ("ng", "CDGK"), ("qu", "WQ"), ("wh", "WQ"),
         ("oo", "U"), ("ou", "WQ"), ("ow", "WQ"), ("ee", "E"), ("ea", "E"), ("ie", "E"), ("ai", "AI"), ("ay", "AI"), ("oa", "O"), ("oi", "O"), ("oy", "O"), ("au", "O"), ("aw", "O")]


def voice_file(F):
    """the voice recording: film.json "voice_audio", else the only .wav (or voice.wav / final.wav) in the film's voice/ folder"""
    d = F["_dir"]; p = F.get("voice_audio")
    if p: return os.path.join(d, p) if os.path.exists(os.path.join(d, p)) else None
    vd = os.path.join(d, os.path.dirname(F.get("words", "voice/words.json")) or "voice")
    if not os.path.isdir(vd): return None
    ws = sorted(x for x in os.listdir(vd) if x.lower().endswith(".wav"))
    for pref in ("narration.wav", "voice.wav", "final.wav", "voice_final.wav"):
        if pref in ws: return os.path.join(vd, pref)
    return os.path.join(vd, ws[0]) if len(ws) == 1 else None


def voice_on(F):
    """per film frame: True where the voice recording carries speech (RMS above max(noise floor + 9 dB, peak - 38 dB)); None without audio. Cached."""
    if "_voice_on" in F: return F["_voice_on"]
    F["_voice_on"] = None; p = voice_file(F)
    if p:
        try:
            import soundfile as sf
            a, sr = sf.read(p, always_2d=True); a = a.mean(axis=1); hop = sr / float(F["fps"]); n = int(len(a) / hop)
            import numpy as _np
            rms = _np.array([_np.sqrt(_np.mean(a[int(i * hop):int((i + 1) * hop)] ** 2) + 1e-12) for i in range(n)]); db = 20 * _np.log10(rms)
            thr = max(_np.percentile(db, 10) + 9, db.max() - 38); F["_voice_on"] = [bool(x > thr) for x in db]; F["_voice_path"] = p
        except Exception as e:
            print("film_plan: voice audio not read (%s): lip-sync follows the word times only" % e)
    return F["_voice_on"]


def visemes(word):
    """mouth shapes of a word by SOUND, not letter (2026-11-21 lip-sync fix): letter pairs (sh, ch, th, ph, ck, oo, ee, ou ...) are one sound,
    a doubled letter is one sound, a silent final e is dropped. Shapes = the rig's 10 lip-sync mouths."""
    w = re.sub(r"[^a-z]", "", word.lower())
    if len(w) > 3 and w.endswith("e") and w[-2] not in "aeiouy": w = w[:-1]             # silent final e (make, time, those)
    out, i = [], 0
    while i < len(w):
        u = next(((l, m) for l, m in UNITS if w.startswith(l, i)), None)
        if u: name, i = u[1], i + len(u[0])
        else:
            ch = w[i]; i += 1
            if i < len(w) and w[i] == ch: i += 1                                                # doubled letter = one sound
            name = next((n for letters, n in VIS if ch in letters), None)
            if ch == "y": name = "E" if i == len(w) else "CDGK"                                 # happy / yes
            if name is None: continue
        if not out or out[-1] != name: out.append(name)
    return out or ["rest"]

LIE_KEYS = ("lie", "lie_yaw", "lie_lift", "seat", "seat_face", "ride")   # + "ride" (2026-11-22): { "vehicle": id, "seat": n } = sits on that vehicle's seat n, moving with it   # + "seat" (2026-11-22, seat.mjs): an anchor name of the set or [x, y, z]; the runtime sits the pelvis ON that furniture; null clears it   # 2026-11-17: act keys for a lying body (film.js LYING: lie = 'back'|'front'|'flat' override, lie_yaw degrees, lie_lift x height); an act may set one to null to clear it
def bake_performance(F):
    """Per character: one state per frame, then run-length packed. Rules baked in (all measured on Rick or set by CB):
    face swaps 0-3 f BEFORE the word (lead varies so it never reads as machine timing), the body pose follows the face by 1 f,
    a blink covers every face swap, blinks every 0.5-2.3 s for 4 f (half, shut, shut, half), never while that character talks,
    never inside a punch hold; mouths change every 2 f across quoted words; a landed pose is dead still (no idle motion);
    position changes are fast-in / slow-settle with no overshoot; walks move at a steady pace with a step cycle."""
    fps = F["fps"]; end = F["_end"]; res = {}; glides = F.setdefault("_glides", []); del glides[:]
    acts = sorted(F.get("acts", []), key=lambda a: fr(F, a["at"]))
    for who, info in F.get("cast", {}).items():
        mine = [a for a in acts if a["who"] == who]
        if not mine: continue
        f0 = fr(F, mine[0]["at"]) if mine[0].get("enter") else 0
        st = dict(view="front", dir=1, pose="stand", face="standard", prop=None, hand=None, pos=list(mine[0].get("pos", [0, 0, 0])), visible=True, look=None, look_full=False, walk_pose=None, cling=None)
        frames = [None] * end; talk = [False] * end; punch = [False] * end; swaps = []
        keys = []                                                                # (frame, field changes)
        for a in mine:
            t = fr(F, a["at"]); isword = not isinstance(a["at"], (int, float)) and not isinstance(a["at"], dict)
            lead = int(round(rnd((who, t, "lead"), 0, 3))) if isword and a.get("lead") is None else a.get("lead", 0)
            tf = max(0, t - lead); first = a is mine[0]                          # the face moves first
            if "face" in a:   # RICK IS PRIMARY (CB 2026-11-18): an act with "strong": true keeps its strong face ("!name"); the renderer draws Rick's version of every other
                keys.append((tf, dict(face=("!" + a["face"]) if a.get("strong") and not str(a["face"]).startswith("!") else a["face"])))
                if not first and a.get("face_blink", True) is not False: swaps.append(tf)   # "face_blink": false (CB 2026-11-19 "The top 5", B11): a SNAP face (startle) shows on its frame; the covering blink hid it 3 f ("face lag on m: moves")
            body = {k: a[k] for k in ("view", "dir", "pose", "prop", "hand", "visible", "look", "look_full", "legs_look", "head_view", "head_dir", "seat_view", "card_tip", "walk_pose", "cling") + LIE_KEYS if k in a}
            if body: keys.append((tf + (1 if "face" in a and not first else 0), body))   # the body follows one frame later
            if "pos" in a and not first:   # MOVING IN 3D (CB 2026-11-20 "character can move in 3d space"): a place change WALKS by default (> WALK_MIN m), along "via" waypoints if given; "glide" / "fly" / "jump": true or "walk": false keep the old slide (vehicle, ice, a flying thing)
                own = bool(a.get("linear")) or str(a.get("pose") or "").startswith("m:")   # a hand-built CARD WALK ("linear": true + "move_s", the film's own m: move plants the feet) keeps its own timing and legs
                keys.append((tf + 1, dict(_move=(list(a["pos"]), a.get("walk", False if own else None), int(round(a.get("move_s", 0.5) * fps)), bool(a.get("linear")), [list(p) for p in a.get("via") or []], bool(own or a.get("glide") or a.get("fly") or a.get("jump") or a.get("walk") is False)))))
            if a.get("exit"): keys.append((tf, dict(visible=False)))
            if "say" in a:                                                       # quoted line: [first word index, last word index] in words.json
                i0, i1 = a["say"]
                VO = voice_on(F)                                                 # per frame: is the recording loud enough to be speech? (None = no voice audio found)
                for w in F["_words"][i0:i1 + 1]:
                    a0, b0 = int(round(w["s"] * fps)), int(round(w["e"] * fps)); v = visemes(w["_k"]); n = max(1, (b0 - a0) // 2)
                    for k in range(a0, min(end, b0)):
                        talk[k] = True; frames_m = v[min(len(v) - 1, (k - a0) * len(v) // max(1, b0 - a0))] if len(v) > n else v[min(len(v) - 1, (k - a0) // 2)]
                        if VO is not None and k < len(VO) and not VO[k]: frames_m = "rest"   # LIP-SYNC (2026-11-21): the mouth closes where the voice is silent, even inside a word
                        keys.append((k, dict(_mouth=frames_m)))
            if a.get("punch"):
                for k in range(tf, min(end, tf + int(a.get("punch_s", 1.0) * fps))): punch[k] = True
        keys.sort(key=lambda k: k[0]); ki = 0; move = None; mouth = None
        for f in range(end):
            mouth = None
            while ki < len(keys) and keys[ki][0] <= f:
                ch = dict(keys[ki][1]); ki += 1
                if "_move" in ch:
                    to, walk, dur, lin, via, glide = ch.pop("_move")
                    if move:                                                                                 # a new move that starts before the last one has landed starts from where the figure IS (2026-11-10: it used to snap back to the old start)
                        m0, d0 = move[:2]; u0 = min(1.0, (f - m0) / float(d0)); st["pos"] = path_at(move, u0 if (move[4] or move[5]) else fast_in(u0))
                    pts = [list(st["pos"])] + via + [list(to)]
                    seg = [vlen(vsub(pts[i + 1], pts[i])) for i in range(len(pts) - 1)]; dist = sum(seg)
                    if walk is None: walk = (dist > WALK_MIN) and not glide and st.get("visible", True) is not False
                    if walk:
                        dur = max(dur, int(dist / info.get("walk_speed", 1.1) * fps)); SL = max(4, int(round(fps * 0.27))); dur = max(SL, -(-dur // SL) * SL)   # whole steps of equal length, so the feet never jump between steps
                    elif dist > WALK_MIN and not glide: glides.append((who, f, round(dist, 2)))
                    move = (f, max(1, dur), pts, to, walk, lin, seg)
                if "_mouth" in ch: mouth = ch.pop("_mouth")
                st.update(ch)
            if talk[f] and mouth is None: mouth = frames[f - 1]["mouth"] if f and frames[f - 1] and frames[f - 1]["mouth"] else "rest"
            pos = st["pos"]; step = None; walkstep = None
            if move:
                m0, dur, _pts, b_, walk, lin, _seg = move; u = (f - m0) / float(dur)
                if u >= 1: st["pos"] = pos = list(b_); move = None
                else:
                    pos = path_at(move, u if (walk or lin) else fast_in(u)); step = int((f - m0) / (fps * 0.27)) % 2 if walk else None    # walk: a step every ~8 f (Rick stride 1.07 head widths)
                    if walk:   # FOOT-LOCKED WALK (2026-11-20): the step this frame belongs to, so film.js can pin the standing foot in the world
                        SL = max(4, int(round(fps * 0.27))); kk = (f - m0) // SL; ws = m0 + kk * SL; walkstep = [ws, min(ws + SL, m0 + dur), kk % 2]
            frames[f] = dict(view=st["view"], dir=st["dir"], pose=st["pose"] if step is None else "%s%d" % (st.get("walk_pose") or "walk", step), face=st["face"], mouth=mouth if talk[f] else None,
                             blink=None, prop=st["prop"], hand=st["hand"], pos=[round(v, 4) for v in pos], visible=st["visible"] and f >= f0)
            walking = bool(move and move[4] and F.get("auto_view", True))                                   # 2026-11-20: on by default, so a walker turns (side, back, front) as it crosses the set
            look = path_next(move, pos) if walking else st.get("look")                                              # a walker faces where it walks to
            if look is not None:
                frames[f]["look"] = look
                if walking or st.get("look_full"): frames[f]["look_full"] = True
            if st.get("cling"): frames[f]["cling"] = st["cling"]
            if st.get("legs_look") is not None: frames[f]["legs_look"] = st["legs_look"]
            for hk in ("head_view", "head_dir", "seat_view", "card_tip"):   # 2026-11-23: the head drawn in another view than the body (a side or 3/4 body, the face to the lens)
                if st.get(hk) is not None: frames[f][hk] = st[hk]   # 2026-11-23: where the 3D legs of a seated move point, apart from "look" (head and body view)
            if walkstep: frames[f]["walkstep"] = walkstep
            for k in LIE_KEYS:                                                                               # lying (2026-11-17): film.js LYING block reads these per frame; absent = the frame state is unchanged (older films bake the same)
                if st.get(k) is not None: frames[f][k] = st[k]
        # blinks: one covering each face swap, then every 0.5-2.3 s; 4 frames; never while talking or in a punch hold
        marks = sorted(set(max(0, s - 1) for s in swaps)); f = int(rnd((who, "b0"), 0.5, 2.3) * fps)
        while f < end: marks.append(f); f += int(rnd((who, f), 0.5, 2.3) * fps)
        last = -99
        for m in sorted(marks):
            if m - last < 8 or m + 4 > end or any(talk[m:m + 4]) or (any(punch[m:m + 4]) and m + 1 not in swaps): continue
            for k, b in enumerate(("half", "closed", "closed", "half")): frames[m + k]["blink"] = b
            last = m
        runs = []
        for f, s in enumerate(frames):
            if runs and runs[-1]["state"] == s: runs[-1]["f1"] = f
            else: runs.append(dict(f0=f, f1=f, state=s))
        res[who] = runs
    return res

def _pack(frames):
    runs = []
    for f, s in enumerate(frames):
        if runs and runs[-1]["state"] == s: runs[-1]["f1"] = f
        else: runs.append(dict(f0=f, f1=f, state=s))
    return runs

LEGS3D_MOVES = ("m:sit_chair", "m:sit_floor")    # moves whose legs are 3D tubes in the set (film.js floorLegs), not drawn on the card
def apply_looks(F, cam):
    """CB 2026-11-10: never squash a character; show the full silhouette from front, 3/4, side or back. A character with "look"
    (a world point, a cast name or "cam") gets the drawn view that fits the angle between where it faces and where the lens is:
    under 28 deg front, under 68 deg 3/4, under 125 deg side, else back; dir = the screen side it faces. 6 deg hysteresis, so a slow
    camera move does not flicker between two drawings."""
    perf = F.get("_perf") or {}; lim = (28.0, 68.0, 125.0); names = ("front", "34", "side", "back"); cmap = {c.get("f", i): c for i, c in enumerate(cam)}
    for who, runs in perf.items():
        if not any("look" in r["state"] for r in runs): continue
        frames = []
        for r in runs: frames += [dict(r["state"]) for _ in range(r["f0"], r["f1"] + 1)]
        prev = None
        for f, s in enumerate(frames):
            lk = s.get("look")
            if lk is None or f not in cmap: prev = None; continue
            if F.get("camsafe") and cmap[f].get("cut"): prev = None                  # CAMERA-SAFE: a cut starts the hysteresis again (a new shot has no 'previous' view to hold)
            P = s["pos"]; C = cmap[f]["pos"]
            T = C if lk == "cam" else perf_at(perf[lk], f)["pos"] if isinstance(lk, str) else lk
            d = (T[0] - P[0], T[1] - P[1]); c = (C[0] - P[0], C[1] - P[1]); ld = math.hypot(*d); lc = math.hypot(*c)
            if ld < 1e-4 or lc < 1e-4: prev = None; continue
            d = (d[0] / ld, d[1] / ld); c = (c[0] / lc, c[1] / lc)
            ang = math.degrees(math.acos(max(-1.0, min(1.0, d[0] * c[0] + d[1] * c[1]))))
            true_view = s.get("look_full") or (F.get("camsafe") and str(s.get("pose") or "").startswith(LEGS3D_MOVES))   # CAMERA-SAFE 2026-11-16: legs that are real 3D tubes show the true direction, so the body must too
            L = lim if true_view else (28.0, 110.0, 150.0)             # standing and acting: cheated open to the lens (3/4 up to 110 deg, side up to 150 deg, back only for a target straight behind); walking or look_full: the true view, back included
            i = 0 if ang < L[0] else 1 if ang < L[1] else 2 if ang < L[2] else 3
            if prev is not None and abs(prev - i) == 1 and abs(ang - L[min(prev, i)]) < 6.0: i = prev       # only between NEIGHBOUR views (2026-11-10: a jump from back to front near 28 deg used to stay 'back')
            side = d[0] * (-c[1]) + d[1] * c[0]                                  # + = it faces the right of the picture (right = forward x up, forward = -c)
            s["view"] = names[i]; s["dir"] = (1 if side >= 0 else -1) if i in (1, 2) else s.get("dir", 1) if i == 0 else 1; prev = i
        perf[who] = _pack(frames)
    return perf

def apply_clings(F, cam):
    """CB 2026-11-10: a body cannot pass through a lever. An act with "cling": "<solid name>" hangs the character on that rod: its hands are on
    the rod's top end ON SCREEN, and the card sits just on the lens side of the whole rod, whatever the rod's angle and wherever the camera is.
    (A card always faces the lens, so the gap in depth between hands and knob is never seen.) cast "grip_h" = hand height above the feet when hanging."""
    perf = F.get("_perf") or {}; solids = {so["name"]: so for so in F.get("solids") or []}; cmap = {c.get("f", i): c for i, c in enumerate(cam)}
    for who, runs in perf.items():
        if not any(r["state"].get("cling") for r in runs): continue
        frames = []
        for r in runs: frames += [dict(r["state"]) for _ in range(r["f0"], r["f1"] + 1)]
        cc = F["cast"][who]; H = cc.get("height", 1.7); grip = cc.get("grip_h", 1.3 * H); off = None; since = 0; start = None
        for f, s in enumerate(frames):
            so = solids.get(s.get("cling") or "")
            if so is None or f not in cmap:
                start = None
                if off is not None and since < 5: since += 1; k = 1 - since / 5.0; s["pos"] = [round(s["pos"][i] + off[i] * k, 4) for i in range(3)]     # let go: ease back onto the acted position
                else: off = None
                continue
            if start is None: start = f
            A, B = solid_seg(F, so, f); C = cmap[f]["pos"]; w = vnorm(vsub(C, B)); e = max(0.0, vdot(vsub(A, B), w)); m = so.get("r", 0.03) + 0.07 + e
            G = [B[0] + w[0] * m, B[1] + w[1] * m, B[2] + w[2] * m]                                          # G = where the hands are: on the knob as the lens sees it, a little nearer
            g_up, g_lat = grip, 0.0
            if str(s.get("pose") or "").startswith("hang_s"):                                                # SIDE hang (poses.mjs 'aboveSide', SIDE_GRIP): the hands are up beside the head, so the body hangs NEXT to the rod and the rod stays in view
                HR = H / cc.get("heads_tall", 2.9) / 2.0; gs = cc.get("grip_side") or [1.7 * HR, H + 0.05 * HR]
                g_lat = gs[0] * (s.get("dir") or 1) * (-1 if s.get("view") == "back" else 1); g_up = gs[1]
            want = [G[0], G[1], G[2] - g_up]
            for _ in range(3):                                                                               # the card tips to face a high or low lens (pivot at the feet), so the feet go where the tipped card puts the hands on G
                n_ = vnorm(vsub(C, [want[0], want[1], want[2] + H * 0.55])); r_ = vnorm(vcross([0, 0, 1], n_)); up_ = vcross(n_, r_); want = [G[i] - up_[i] * g_up - r_[i] * g_lat for i in range(3)]
            k = 1.0 if start == 0 else min(1.0, (f - start + 1) / 5.0)                                   # grab: ease from the acted position onto the rod (a film that opens on a hang starts on the rod)
            new = [s["pos"][i] + (want[i] - s["pos"][i]) * k for i in range(3)]
            off = [new[i] - s["pos"][i] for i in range(3)]; s["pos"] = [round(v, 4) for v in new]; since = 0
        perf[who] = _pack(frames)
    return perf

def perf_at(runs, f):
    lo, hi = 0, len(runs) - 1
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if runs[mid]["f0"] <= f: lo = mid
        else: hi = mid - 1
    return runs[lo]["state"]

# ------------------------------------------------------------------ gates
def head_box(F, who, st):
    c = F["cast"][who]; H = c.get("height", 1.7); hh = H / c.get("heads_tall", 2.9); hw = hh * c.get("head_aspect", 0.95)
    p = st["pos"]; return [p[0], p[1], p[2] + H - hh / 2], hw, hh, H

def _ev_val(evs, obj, f, default=0.0):
    """Value of a place event object at frame f (same easing as the sets: smootherstep between f0 and f1)."""
    l = [e for e in evs if e.get("obj") == obj]
    if not l: return default
    l.sort(key=lambda e: e["f0"])
    if f <= l[0]["f0"]: return l[0]["from"]
    e = l[0]
    for k in l:
        if k["f0"] <= f: e = k
    if f >= e["f1"]: return e["to"]
    u = (f - e["f0"]) / float(max(1, e["f1"] - e["f0"])); u = u * u * u * (u * (u * 6 - 15) + 10)
    a, b = e["from"], e["to"]
    return [a[i] + (b[i] - a[i]) * u for i in range(len(a))] if isinstance(a, list) else a + (b - a) * u

def solid_seg(F, so, f):
    """A solid of film.json "solids" as a segment [A, B] at frame f. {"seg": [A, B]} is fixed; {"pivot", "len", "lean_deg": [d0, d1], "obj"} is a
    rod hinged at pivot that leans toward -Y by d0..d1 degrees with the place event `obj` (0..1), like a signal lever."""
    if "seg" in so: return so["seg"][0], so["seg"][1]
    evs = F.get("places", {}).get(so.get("place", ""), {}).get("events", [])
    d0, d1 = so.get("lean_deg", [0, 0]); a = math.radians(d0 + (d1 - d0) * float(_ev_val(evs, so.get("obj"), f, 0.0))); P = so["pivot"]; L = so["len"]
    return P, [P[0], P[1] - math.sin(a) * L, P[2] + math.cos(a) * L]

def pierced(F, cam, perf):
    """PHYSICAL gate (CB 2026-11-10: "the monkey body go through the lever many times ... a physical person can not do that").
    A character is a flat card that faces the lens. A rod that is partly in front of the card and partly behind it, inside the body's outline,
    is seen coming out THROUGH the body. Returns {(who, solid): [frames]} for every frame where that is on screen."""
    out = {}; solids = F.get("solids") or []
    if not solids: return out
    for c in cam:
        f = c["f"]; C = c["pos"]
        for who, runs in perf.items():
            st = perf_at(runs, f)
            if not st.get("visible", True): continue
            info = F["cast"][who]; H = info.get("height", 1.7); hw = info.get("body_halfwidth", 0.2 * H if info.get("heads_tall", 3) > 2.4 else 0.34 * H); P = st["pos"]
            if "hang" in str(st.get("pose", "")) or "reach" in str(st.get("pose", "")) or "hold_up" in str(st.get("pose", "")): top = H * 1.25
            else: top = H
            n = [C[0] - P[0], C[1] - P[1], C[2] - (P[2] + H * 0.55)]; ln = vlen(n)
            if ln < 1e-6: continue
            n = vmul(n, 1.0 / ln); right = vnorm(vcross([0, 0, 1], n)); up = vcross(n, right)
            for so in solids:
                if so.get("place") and so["place"] != c.get("place"): continue
                A, B = solid_seg(F, so, f); r = so.get("r", 0.03)
                dA = vdot(vsub(A, P), n); dB = vdot(vsub(B, P), n)
                if (dA > r and dB > r) or (dA < -r and dB < -r): continue                 # wholly in front of the card, or wholly behind it
                # the stretch of the rod that lies within r of the card plane or crosses it
                den = dB - dA; ts = [0.0, 1.0] if abs(den) < 1e-9 else sorted([max(0.0, min(1.0, (-r - dA) / den)), max(0.0, min(1.0, (r - dA) / den))])
                hit = False
                for t in (ts[0], (ts[0] + ts[1]) / 2, ts[1]):
                    X = vlerp(A, B, t); d = vsub(X, P); u = vdot(d, right); v = vdot(d, up)
                    inside_head = (v > H - 2 * (H / info.get("heads_tall", 2.9)) * 0.5 and abs(u) < hw)
                    if abs(u) < hw * 0.8 and 0.02 * H < v < top * 0.97 and project(c, X) is not None: hit = True
                if hit: out.setdefault((who, so["name"]), []).append(f)
    return out

STYLE_KEYS = {"camera.high_pct", "camera.low_pct", "plan.closeups_min", "plan.face_pct", "plan.world_led", "plan.mood_changes_min", "plan.pose_changes_10s",
              "plan.longest_travel", "plan.rests_10s", "plan.rest_p50", "plan.pct_settled", "plan.speed_p50", "plan.flying_pct", "plan.long_flights"}
STYLE_NAMES = ("rests per 10 s", "speed median", "speed p90", "dead still", "longest travel", "effects per 10 s", "mood (light / colour) changes", "static arm poses",
               "close-up", "HIGH angle", "LOW angle", "head width / frame width", "figure height / frame height", "feet height", "biggest head p90", "longest fully frozen figure",
               "camera goes around a figure but its view never changes", "pose changes per 10 s", "shot mix")
RIDE_SEATS = {"amphi": [[-0.12, 0.46, -0.38], [-0.12, 0.46, 0.38]],   # vehicle_amphi.mjs R.seats
              "car": [[-0.05, 0.56, -0.38], [-0.05, 0.56, 0.38]], "boat": [[-1.2, 0.5, 0.0], [-0.4, 0.5, 0.4]]}
def _vehicle_cams_and_riders(F, cam, perf):
    """2026-11-22 (found on flood-getaway): the gates ran on the station placeholders ([0,0,0]) of follow / mount cameras and on riders standing at
    their act pos, because apply_vehicle_cameras only ran in write(). Here the same baked vehicles move the cameras and put every rider's card ON its
    seat (vehicle local [forward, up, right]), seated: the head centre about 0.37 of the card's height above the seat (film.js seatH: hips on the seat), scaled by card_scale."""
    import vehicles as VEH; VB, _vb = VEH.bake(F, fr, len(cam)); cam = apply_vehicle_cameras(F, cam, VB)
    for who, runs in list(perf.items()):
        if who not in F.get("cast", {}): continue
        H = F["cast"][who].get("height", 1.7); cs = F.get("card_scale", {}).get(who); s = cs[0][1] if cs else 1.0; frames = []; changed = False
        for r in runs:
            for f in range(r["f0"], r["f1"] + 1):
                st = r["state"]; rd = st.get("ride") if isinstance(st, dict) else None; V = VB.get((rd or {}).get("vehicle")) if rd else None
                if V and V.get("frames"):
                    Rv = V["frames"][min(f, len(V["frames"]) - 1)]; seats = V.get("rider_seats") or RIDE_SEATS.get(V.get("type"), [[0, .6, 0]]); sx, sy, sz = seats[min(int(rd.get("seat", 0)), len(seats) - 1)]
                    y = math.radians(Rv["yaw"]); fw = [math.cos(y), math.sin(y), 0.0]; rt = [math.sin(y), -math.cos(y), 0.0]; p = Rv["pos"]
                    seat = [p[0] + fw[0] * sx + rt[0] * sz, p[1] + fw[1] * sx + rt[1] * sz, p[2] + sy]
                    st = dict(st); st["pos"] = [round(seat[0], 3), round(seat[1], 3), round(seat[2] + 0.37 * H * s - 0.83 * H, 3)]; changed = True
                frames.append(st)
        if changed: perf[who] = _pack(frames)
    return cam
def check(F, cam=None, perf=None):
    fps = F["fps"]; cam, takes = (cam, camera_segments(F)) if cam else bake_camera(F); perf = perf or F.get("_perf") or bake_performance(F)
    if F.get("vehicles"): cam = _vehicle_cams_and_riders(F, cam, perf)   # 2026-11-22 (flood-getaway): gates see follow / mount cameras and riders ON their seats
    n = len(cam); dur = n / float(fps); sp = screen_speed(cam); R = []
    def gate(group, name, val, ok, warn, target, fix, key=None, exempt=False):
        # STORY PROFILES (CB 2026-11-20, CB_RULES 11t): a style key takes the film's profile band (tools/profile.py); classic = None = the numbers above
        b = PROF.band(key, F["_dir"]) if key else None
        if b is not None and isinstance(val, (int, float)):
            lo_hi = b.get("pass") or [None, None]; short = exempt == "short_hi" and dur < 30 and lo_hi[1] is not None and val > lo_hi[1]
            ex_ = short or (exempt is True); ok = ex_ or PROF.inside(val, b.get("pass")); warn = ok or PROF.inside(val, b.get("warn")); target = b.get("target") or target
        st = "PASS" if ok else "WARN" if warn else "FAIL"
        # LONG FLOWING MOVES ARE WELCOME (CB 2026-11-24: "no i think it was good. fix the rules that block it. remove them"): few rests and a long
        # travel are never a fault; only station hopping (too many rests) and a film of nothing but short hops still count.
        if st != "PASS" and isinstance(val, (int, float)):
            _p = (b or {}).get("pass") or [None, None]
            if key == "plan.rests_10s" and val < (_p[0] if _p[0] is not None else 2.2): st = "PASS"
            if key == "plan.longest_travel" and val > (_p[1] if _p[1] is not None else 7.0): st = "PASS"
        # STYLE DEFAULTS ARE NOT FAULTS (2026-11-22, CB_RULES 12x; rules/POLICY_MAP.md): pace, angle mix, close-up share, rest rhythm, pose-change rate and similar
        # numbers come from one creator's averages. Outside their band they are a WARN that asks for a look at the picture, never a FAIL that forces drift,
        # extra cuts or extra poses into a story that does not need them. film.json "style_strict": true keeps the old FAILs for a film that wants them.
        sty = (key in STYLE_KEYS) or any(t in name for t in STYLE_NAMES)
        # RICK'S STYLE IS THE HOUSE STYLE (CB 2026-11-23: "we want ricks style story telling and camera movement"): style FAILs stay FAILs unless
        # the film opts out with "style_strict": false AND a "style_why" (or moves one band with story_overrides + why, profile.py).
        if st == "FAIL" and sty and not F.get("style_strict", True) and str(F.get("style_why", "")).strip(): st = "WARN"; fix = "STYLE DEFAULT, not a fault (look at the picture; keep it if the story needs it): " + fix
        R.append(dict(group=group, name=name, value=val, status=st, target=target, fix="" if st == "PASS" else fix, kind="style" if sty else "craft"))
    live = [i for i in range(n) if not cam[i]["cut"]]
    settled = [sp[i] < SETTLED for i in range(n)]
    # runs of rest / travel on the measured definition (gaps <= 2 f joined, holds >= 6 f)
    def spans(mask, merge=2):
        m = list(mask); i = 0
        while i < n:
            if not m[i]:
                j = i
                while j < n and not m[j]: j += 1
                if 0 < i and j < n and j - i <= merge:
                    for k in range(i, j): m[k] = True
                i = j
            else: i += 1
        out = []; i = 0
        while i < n:
            if m[i]:
                j = i
                while j < n and m[j] and not (cam[j]["cut"] and j > i): j += 1
                out.append((i, j - i)); i = j
            else: i += 1
        return out
    holds = [(a, l) for a, l in spans(settled) if l >= 6]; travels = [(a, l) for a, l in spans([not s for s in settled])]
    hl = [l / float(fps) for a, l in holds]; tl = [l / float(fps) for a, l in travels]
    v = [sp[i] for i in live]
    ps = 100.0 * sum(settled[i] for i in live) / max(1, len(live))
    gate("camera", "at rest (< 2 px/f), % of frames", round(ps, 1), ps >= 30, ps >= 21, ">= 30 (Rick median 32, range 6-58)", "add or lengthen station holds; fewer stations per sentence", key="plan.pct_settled", exempt=False)
    # RICK'S CAMERA, ENFORCED (CB 2026-11-23: "fix the issue in skill. we want ricks style story telling and camera movement"; CB_RULES 11h 4).
    # A film that parks on faces passed before: "at rest" had no upper bound and the move library was never checked. Now the camera must FLY like his.
    fly = 100.0 - ps
    gate("camera", "flying (camera travelling), % of frames", round(fly, 1), 31 <= fly <= 55, 25 <= fly <= 62, "31-51 (Rick, 26 films, CB_RULES 11h 4)", "too static: replace rests by flights that FOLLOW the action (hand, prop, consequence); fewer and shorter holds" if fly < 31 else "too busy: let the decisive moments land on a rest", key="plan.flying_pct")
    lf = [x for x in tl if x >= 3.0]
    gate("camera", "flights of 3 s or longer, each following something", len(lf), len(lf) >= 2 or dur < 20, len(lf) >= 1 or dur < 20, ">= 2 in a film of 20 s or more (Rick 11h 4; the CLIMAX holds the longest, M14)", "carry one beat in ONE long flight that follows the action across the place (a chores montage, a thaw, a chase): stations with hold 0 as pass points", key="plan.long_flights")
    stl = [st_ for t_ in (F.get("takes") or []) for st_ in (t_.get("stations") or [])]
    nm_ = [st_ for st_ in stl if re.match(r"^M\d\d", str(st_.get("move", "")))]
    # CAMERA MOVE VARIETY (2026-11-23, the user on pitch-1123: "camera is too boring we have more camera options"): the film used 8 of the 27
    # library moves and four stations in a row were the same truck. Counted on the stations that carry a library move: how many DIFFERENT
    # moves a film of 20 s or more uses, and the share of its most used one. A short film (under 20 s) only reports.
    mv_ = [str(st_.get("move"))[:3] for st_ in nm_]; kinds_ = sorted(set(mv_)); top_ = max((mv_.count(k_) for k_ in kinds_), default=0); shr_ = 100.0 * top_ / max(1, len(mv_))
    need_ = 6 if dur >= 20 else 0
    gate("camera", "camera move variety: different library moves / share of the most used, %", "%d / %d" % (len(kinds_), round(shr_)), (len(kinds_) >= need_ + 2 and shr_ <= 30) or dur < 20, (len(kinds_) >= need_ and shr_ <= 40) or dur < 20,
         ">= 8 different moves and no move over 30 % of the stations in a film of 20 s or more (refused under 6 or over 40 %)", "the camera repeats itself: per sentence pick the move that goes to what the voice names (snap in M03, push M02, tilt M18, pull back and rise M05, ride M14, tipped travel M24, arc M16): steps/02_PLAN.md 6 (c)", key="plan.move_variety")
    shm = 100.0 * len(nm_) / max(1, len(stl))
    gate("camera", "stations naming their library move (\"move\": \"Mxx\", CB_RULES 11h)", round(shm, 0), shm >= 90, shm >= 75, ">= 90 %: every station is a move from references/camera_moves/RICK_CAMERA_MOVES_LIBRARY.md picked by the row's story job, its shape copied from camera_moves_template.json", "pick the move per story job (HOOK, ACT, TURN, CLIMAX, END ...), write \"move\": \"M07\" on the station and copy its shape; no hand-placed camera without a library move")
    h10 = 10.0 * len(holds) / dur
    gate("camera", "rests per 10 s", round(h10, 2), 2.2 <= h10 <= 4.5 or (h10 > 4.5 and dur < 30), h10 >= 0.9, "2.2-4.5, aim 3 (Rick 3.1, range 0.9-4.7; the plan reads about 1 higher than the picture). CB 2026-11-10: the scene decides, but the camera must flow like his", "break long travels with a resting station on the next noun" if h10 < 2.2 else "station hopping: merge neighbouring stations and let ONE move flow through them (follow the thing that moves, cross the set, rise over it)", key="plan.rests_10s", exempt="short_hi")
    hp = pct(hl, 50)
    gate("camera", "rest length median, s", round(hp, 2), hp >= 0.6, hp >= 0.45, ">= 0.6 (Rick 0.62); one in ten >= 1.8", "raise hold on short stations, or drop a station", key="plan.rest_p50", exempt=False)
    tp = max(tl) if tl else 0.0
    gate("camera", "longest travel, s", round(tp, 2), (3.0 <= tp <= 7.0) or dur < 30, tp <= 9.5, "3-7 in a film of 30 s or more: at least one long flowing move (Rick's long travels: median 3.0, upper quarter 4.8-9.5; Railroads and Roller Coasters 4.7)", "insert a resting station inside the long move" if tp > 7.0 else "every move is a short hop: where the scene has something to follow (a train, a walk, a falling thing, a line of rails) let one move run 4-5 s (station key travel)", key="plan.longest_travel", exempt=dur < 30)
    p50, p90 = pct(v, 50), pct(v, 90)
    gate("camera", "speed median px/f", round(p50, 2), 2.0 <= p50 <= 6.1, 1.55 <= p50 <= 8.1, "about 4 (Rick 4.1, middle half 2.5-6.1)", "too calm: raise the creep on the rests, add a drift, or lengthen the travels" if p50 < 2.0 else "too busy: fewer stations, slower travels", key="plan.speed_p50", exempt=False)
    # CAMERA FLOORS (13q, CB 2026-11-23 on pitch-run: "there is no camera travel like ricks", "we want have like ricks"). 12x turned every camera
    # number into a style WARN, so a film whose camera hops 0.7-1.2 s between word stations passed (pitch-run: longest travel 1.47 s, speed median
    # 1.48, p90 11.1). These floors sit at the slowest end of Rick's WHOLE range (all films), never at his average: below them it is not a style,
    # it is the camera that does not fly. CB said the same on 2026-11-13 ("ricks clips have longer camera fly and stop then move. our move constant
    # but in small moves only") and 2026-11-19 ("i want ricks camera movements like we had before").
    if dur >= 20:
        tl90 = pct(tl, 90) if tl else 0.0
        gate("camera", "FLOOR longest flight, s", round(tp, 2), tp >= 2.0, False, ">= 2.0 (Rick: every film has one; longest-flight median 3.0, upper quarter 4.8-9.5)", "one long flowing move per place: fly from one story point to the next (through the door, along the counter, over the room) in 2-5 s, landing on the word; set travel on that station")
        gate("camera", "FLOOR flight length p90, s", round(tl90, 2), tl90 >= 1.5, False, ">= 1.5 (Rick p90 1.73 and up): fly, land, rest, fly again; not hops", "fewer stations: merge word stations a sentence apart into one flight with a rest; travel 1.5-3 s")
        gate("camera", "FLOOR fast-move speed (90th percentile) px/f", round(p90, 1), p90 >= 9.8, False, ">= 9.8 (Rick's slowest film)", "the flights crawl: cover more ground per flight (another part of the room, a new side of the action), not more stations")
        gate("camera", "FLOOR typical speed (median) px/f", round(p50, 2), p50 >= 1.55, False, ">= 1.55 (Rick middle half 2.5-6.1)", "the camera is resting or creeping most of the time: fewer, longer rests and real flights between them")
    gate("camera", "speed p90 px/f", round(p90, 1), 15 <= p90 <= 27.4, 9.8 <= p90 <= 33.8, "about 23 (Rick 23, range 9.8-33.8)", "the travels crawl: cover more distance or take fewer frames (set travel on the station)" if p90 < 15 else "give fast travels more frames or less distance")
    # JUSTIFIED HOLDS (2026-11-22, CB_RULES 12w): a rest parked with a written "why" (a held working pose while the prop moves, a reaction that must land,
    # an explanation that must be read) is a decision, not a fault: its frames are reported apart and do not count against the dead-still floor.
    PK = {}
    for k, tk in enumerate(takes or []):
        for j, s_ in enumerate(tk.get("_S", [])):
            if s_.get("_parked") and str(s_.get("why", "")).strip(): PK[(str(tk.get("id") or "t%d" % k), j)] = True
    held = set(i for i in live if cam[i].get("state") == "rest" and PK.get((str(cam[i].get("take")), cam[i].get("station"))))
    free = [i for i in live if i not in held]
    fz = 100.0 * sum(1 for i in free if sp[i] < 0.7) / max(1, len(free))
    gate("camera", "dead still (reads under 0.3 px/f when measured), % of frames", round(fz, 1), fz <= 21, fz <= 29, "<= 21, aim 9 (Rick 9.3, range 1-29); justified holds (parked with a why) are left out: %.1f %% of the film" % (100.0 * len(held) / max(1, len(live))), "the rests are parked: raise creep on those stations or add a drift; a hold the story needs gets \"parked\": true and a \"why\"")
    # CAMERA FLOOR (CB 2026-11-19 "Yes, all six"): a rest is parked only with "parked": true AND a "why"; every parked rest is listed
    pk_r = [s for tk in (takes or []) for s in tk.get("_S", []) if s.get("_parked")]
    no_why = [str(s.get("word") or s.get("at", ["?"])[0]) for s in pk_r if not s.get("why")]
    gate("camera", "parked rests (\"parked\": true), count", len(pk_r), not no_why and len(pk_r) <= 2, not no_why, "<= 2 in a film, each with a \"why\" (Rick is dead still on 9 % of frames)", ("parked without a why: " + ", ".join(no_why[:6])) if no_why else "unpark: drop \"parked\" so the rest slides and pushes")
    pk = max(v) if v else 0
    gate("camera", "speed peak px/f", round(pk, 1), pk <= 60, pk <= 90, "<= 60 outside planned whips", "only passes and whips may exceed 40, for <= 10 f with motion blur")
    # SOFT PICTURE CHANGES (CB 2026-11-19 "Yes, all six"; CB_RULES 11p1): a take whose film.json entry has "join": {"kind": "dissolve" | "push" |
    # "wipe" | "tear", "frames": 8-14} starts with a motivated soft change on a word. It does not spend the hard-cut budget; it is counted here
    # (OddHeads: about 3 picture changes per 10 s, none hard; Rick 0-0.62 hard). check_film.py still counts what the RENDER shows (scene > 0.30),
    # so a "soft" join rendered as a hard cut still fails there.
    soft_ids = set(tk.get("id", "t%d" % i) for i, tk in enumerate(F.get("takes", [])) if isinstance(tk.get("join"), dict) and tk["join"].get("kind") in ("dissolve", "push", "wipe", "tear"))
    softf = [i for i, c in enumerate(cam) if c["cut"] and c.get("take") in soft_ids]
    for i in softf: cam[i]["soft"] = True
    st_ = [i / float(fps) for i in softf] + [i / float(fps) for i, c in enumerate(cam) if c["cut"] and not c.get("soft")]
    smax = max([sum(1 for y in st_ if x <= y < x + 10) for x in st_] or [0])
    gate("camera", "all picture changes (hard + soft) inside any 10 s", smax, smax <= 3, smax <= 4, "<= 3 (soft joins on a word, OddHeads about 3; hard cuts keep their own cap)", "space the soft joins: let a travel carry the next named thing instead")
    cuts = sum(1 for c in cam if c["cut"] and not c.get("soft")); c10 = 10.0 * cuts / dur
    # CB_RULES 11f (CB 2026-11-19 "ok please fix these mention issue all and update the full rule"): Rick's 8 newest films change the picture
    # 0-0.62 times per 10 s (median 0.18 = 1.1 a minute), ours 9.3 a minute. Every take change counts (a blend between takes too).
    gate("camera", "cuts per 10 s (every take change)", round(c10, 2), c10 <= 0.65, c10 <= 1.0, "<= 0.65 (Rick 0-0.62, median 0.18); over 1.0 FAILS (11f)", "merge takes: travel between framings inside one take; change place by a flight, a fly-through or a dissolve on motion", key="plan.cuts_10s", exempt=False)
    ct = [i / float(fps) for i, c in enumerate(cam) if c["cut"] and not c.get("soft")]; cmax = max([sum(1 for y in ct if x <= y < x + 10) for x in ct] or [0])
    gate("camera", "most cuts inside any 10 s", cmax, cmax <= 1, cmax <= 2, "<= 1 (11f: at most 1 per 10 s)", "cuts at s " + ", ".join("%.1f" % x for x in ct[:12]) + ": join the close ones into one take")
    # ROOMS OF ONE SET ARE FLOWN (13q): pitch-run's kitchen and dining room are the same set (lakehouse), yet all 6 changes were wipes (soft joins
    # do not count as cuts, so they passed). Rick flies through the door, along the wall, over the counter. A take change between two places on the
    # same set FAILS unless the take says why it cannot be flown: takes[i]."cut_why" (a time jump, a flashback). Fly instead: ONE take, the station that
    # arrives in the other room carries "place": "<that room>" (the light and the people of that room switch in mid-flight, see bake).
    setof = lambda pl: (F.get("places", {}).get(pl) or {}).get("set") or pl
    tks = F.get("takes", []); unflown = []
    for i in range(1, len(tks)):
        a_, b_ = tks[i - 1].get("place"), tks[i].get("place")
        if a_ and b_ and a_ != b_ and setof(a_) == setof(b_) and not tks[i].get("cut_why"): unflown.append("%s -> %s (%s)" % (a_, b_, tks[i].get("id", "t%d" % i)))
    gate("camera", "place changes inside one set that are not flown", len(unflown), not unflown, False, "0: rooms of one set are joined by a flight (Rick flies through the door); a wipe/cut only with takes[].cut_why", "merge the takes: the station in the next room gets \"place\": \"<room>\" and travel 1.5-3 s: " + "; ".join(unflown[:5]))
    # HARD CUTS ONLY WHERE NOTHING CAN JOIN (CB 2026-11-21: "hard cuts only when different location change or something that cannnot connectd"; CB_RULES 11f):
    # a hard cut must change the PLACE, or its take says why it cannot be joined: takes[i]."cut_why" (a time jump, a dream, a flashback, an impossible join).
    why = {tk.get("id", "t%d" % i): tk.get("cut_why") for i, tk in enumerate(F.get("takes", []))}
    same = ["%.1f s (%s)" % (i / float(fps), cam[i].get("place")) for i, c in enumerate(cam) if i > 0 and c["cut"] and not c.get("soft") and c.get("place") == cam[i - 1].get("place") and not why.get(c.get("take"))]
    gate("camera", "hard cuts inside one place without a reason", len(same), not same, not same, "0: inside a place the camera flies or blends; a hard cut only on a change of place, or with takes[].cut_why (time jump, flashback, cannot be joined)", "cuts at " + ", ".join(same[:6]) + ": make it one flying take, a soft join (take \"join\"), or give the take \"cut_why\"")
    # LIP-SYNC (CB 2026-11-21: "if character talk the mouth need to match the narration voice over"): a character's mouth moves ONLY on its own quoted
    # words ("say"); narration alone never moves a mouth. Every quoted word must have voice under its word times, else the mouth flaps over silence.
    # QUOTES NEED A SPEAKER (CB 2026-11-23: "if there is a dialog from chracter the mouth need to move same narration. lip sysnc add and fix to skill"):
    # every quoted line in the narration (words.json tokens in double quotes) must be covered by an act {"who", "at", "say": [first, last]} so a
    # character's mouth lip-syncs it. A craft gate: style_strict / style_why never relax it.
    _ws = F.get("_words") or []; _qs = []; _op = None
    for _k, _w in enumerate(_ws):
        _t = str(_w.get("w", "")).strip()
        if _op is None and _t[:1] in ('"', '\u201c'): _op = _k
        if _op is not None and _t.rstrip(".,!?;:")[-1:] in ('"', '\u201d') and (_k > _op or len(_t.rstrip(".,!?;:")) > 1 and _t.count('"') + _t.count('\u201c') + _t.count('\u201d') >= 2): _qs.append((_op, _k)); _op = None
    _sp = [a.get("say") for a in F.get("acts", []) if isinstance(a.get("say"), list) and len(a.get("say")) == 2]
    _miss = ["\"%s\" (words %d-%d, %.1f s)" % (" ".join(str(_ws[j]["w"]) for j in range(i0, i1 + 1)).strip('"\u201c\u201d'), i0, i1, _ws[i0]["s"]) for i0, i1 in _qs
             if not any(sp[0] <= i1 and sp[1] >= i0 for sp in _sp)]
    if _qs: gate("lipsync", "quoted lines with no speaker whose mouth moves", len(_miss), not _miss, False, "0 of %d: every quoted line has a character who says it (act \"say\": [first, last] word index), so the mouth lip-syncs the narration" % len(_qs),
                 "add an act {\"who\": <speaker>, \"at\": [\"<first word>\", n, -2], \"say\": [first, last]} for: " + "; ".join(_miss[:4]))
    says = [a for a in F.get("acts", []) if a.get("say")]
    if says:
        VO = voice_on(F); qw = [w for a in says for w in F["_words"][a["say"][0]:a["say"][1] + 1]]
        if VO is None: gate("lipsync", "quoted words checked against the voice recording", "no audio", False, True, "voice/<take>.wav or film.json \"voice_audio\"", "put the final voice take in voice/ (or set \"voice_audio\") so the mouths close on silence and the word times are checked")
        else:
            def voiced(w):
                a0, b0 = int(round(w["s"] * fps)), max(int(round(w["s"] * fps)) + 1, int(round(w["e"] * fps))); seg = VO[a0:b0]
                return (sum(seg) / float(len(seg))) if seg else 0.0
            off = ["%s@%.2f" % (w["w"], w["s"]) for w in qw if voiced(w) < 0.3]
            gate("lipsync", "quoted words with no voice under their word times", len(off), not off, len(off) <= 1, "0 of %d (the mouth moves on the word, the voice must be there)" % len(qw), "re-time words.json from the final take (tools/whisper_words.py): " + ", ".join(off[:6]))
    rr = [abs(cam[i]["roll"] - cam[i - 1]["roll"]) for i in live if i > 0 and not cam[i]["cut"] and not cam[i]["kick"]]
    rest_roll = max([abs(cam[i]["roll"]) for i in live if cam[i]["state"] == "rest" and settled[i] and not cam[i]["kick"]] or [0])
    gate("camera", "tilt while resting, deg", round(rest_roll, 2), rest_roll <= 0.5, rest_roll <= 1.8, "level (<= 0.5); tilt only inside a move (Rick: 0 % of holds)", "use travel_roll on the move instead of roll on the station")
    gate("camera", "roll rate peak deg/f", round(max(rr or [0]), 2), max(rr or [0]) <= 1.1, max(rr or [0]) <= 2.4, "<= 1.1 (Rick p99 1.08)", "lower travel_roll or lengthen that travel")
    lens_bad = [c["lens"] for c in cam if c["framing"] != "O" and not 16 <= c["lens"] <= 55]
    gate("camera", "lens outside 16-55 mm on non-insert frames, %", round(100.0 * len(lens_bad) / n, 1), not lens_bad, len(lens_bad) < 0.05 * n, "wide and close: about 24 mm = 73 deg tall (Rick, measured); long lenses only for object inserts", "move the camera closer instead of zooming")
    # turning round: a travel that swings the view more than 120 deg reads as a jump cut
    rev = 0
    for tk in takes:
        S = tk["_S"]
        for s0, s1 in zip(S, S[1:]):
            def _hd(s):   # 2026-11-22: a vehicle station's own pos / aim are placeholders: use the baked camera where it arrives
                if s.get("mount") or isinstance(s.get("follow"), dict):
                    q = min(len(cam) - 1, max(0, int(s.get("_arrive", fr(F, s["at"]))))); return vsub(cam[q]["aim"], cam[q]["pos"])
                return vsub(s["aim"], s["pos"])
            h0, h1 = _hd(s0), _hd(s1); h0[2] = h1[2] = 0
            if vlen(h0) > 0.05 and vlen(h1) > 0.05 and vdot(vnorm(h0), vnorm(h1)) < -0.5: rev += 1
    gate("camera", "travels that swing the view over 120 deg", rev, rev == 0, rev <= 1, "0: lay the places along the travel direction so the camera never turns back", "re-order the stations, mirror the set, or make that change a hidden cut")
    # NO FORCE-AND-BACK (CB 2026-11-24: "camera move to quick. avoid quich direction force and back move. fix issue in skill also"): inside one take the
    # camera never rushes one way and straight back (push then pull, dive then rise, whip there and back, zoom in then out). Two travels in a row
    # with less than 1.2 s of rest between them count when the camera's path turns back on itself (over 120 deg, both legs over 1 m) or the lens
    # zooms one way and back (both over 30 %). A craft gate: style_strict / style_why never relax it.
    _legs = []
    for _i, _c in enumerate(cam):
        if _c["state"] == "travel" and not _c.get("cut"):
            if _legs and _legs[-1][1] == _i - 1 and _legs[-1][3] == _c["take"] and cam[_legs[-1][1]].get("station") == _c.get("station"): _legs[-1][1] = _i
            else: _legs.append([_i, _i, None, _c["take"]])
    _fb = []
    for _a, _b in zip(_legs, _legs[1:]):
        if _a[3] != _b[3] or (_b[0] - _a[1]) > 1.2 * fps: continue
        _p0, _p1, _p2, _p3 = cam[max(0, _a[0] - 1)], cam[_a[1]], cam[max(0, _b[0] - 1)], cam[_b[1]]
        _d1, _d2 = vsub(_p1["pos"], _p0["pos"]), vsub(_p3["pos"], _p2["pos"]); _l1, _l2 = vlen(_d1), vlen(_d2)
        _back = _l1 > 1.0 and _l2 > 1.0 and (sum(x * y for x, y in zip(_d1, _d2)) / (_l1 * _l2)) < -0.5
        _z1, _z2 = math.log(_p1["lens"] / _p0["lens"]), math.log(_p3["lens"] / _p2["lens"]); _zoom = abs(_z1) > 0.26 and abs(_z2) > 0.26 and _z1 * _z2 < 0
        if _back or _zoom: _fb.append("%s f%d-%d (%s)" % (_a[3], cam[_a[0]]["f"], cam[_b[1]]["f"], "path turns back" if _back else "zoom in and out"))
    gate("camera", "force-and-back moves (rushes one way, then straight back)", len(_fb), not _fb, False, "0 (CB 2026-11-24): moves between stations are smooth and keep their direction; when something rises, falls or flies the camera FOLLOWS it",
         "give the rest between them 1.2 s or more, drop one of the two moves, or go on in the same direction: " + "; ".join(_fb[:4]))
    # NO STOP-AND-GO, NO STUCK CAMERA (CB 2026-11-24: "fix more smoother camera, sometime is like it stuck"): (1) a rest shorter than 0.6 s between two
    # travels is a stutter: the camera stops for a moment and goes on. Chain those stations into ONE flowing travel (station "via" / "aim_via"), or
    # rest properly (Rick's median rest is 0.62 s). (2) a rest of 1 s or more that drifts under 1 px a frame reads as a frozen camera: give it a
    # creep. Craft gates: style_strict / style_why never relax them.
    _runs = []
    for _i, _c in enumerate(cam):
        _k = (_c["take"], _c.get("station"), _c["state"])
        if _runs and _runs[-1][0] == _k: _runs[-1][2] = _i
        else: _runs.append([_k, _i, _i])
    _stut = []; _froz = []
    for _n, (_k, _a2, _b2) in enumerate(_runs):
        if _k[2] != "rest": continue
        _d = (_b2 - _a2 + 1) / float(fps); _prev = _runs[_n - 1] if _n else None; _next = _runs[_n + 1] if _n + 1 < len(_runs) else None
        _mid = _prev and _next and _prev[0][0] == _k[0] and _next[0][0] == _k[0] and _prev[0][2] == "travel" and _next[0][2] == "travel"
        if _mid and _d < 0.6: _stut.append("%s f%d-%d (%.2f s)" % (_k[0], cam[_a2]["f"], cam[_b2]["f"], _d))
        _v = sorted(sp[_a2:_b2 + 1]); _st = None
        try: _st = F["takes"][[str(t.get("id", "t%d" % q)) for q, t in enumerate(F["takes"])].index(str(_k[0]))]["stations"][_k[1]]
        except Exception: pass
        if _d >= 1.0 and _v and _v[len(_v) // 2] < 1.0 and not (_st or {}).get("parked"): _froz.append("%s f%d-%d (%.1f s, %.1f px/f)" % (_k[0], cam[_a2]["f"], cam[_b2]["f"], _d, _v[len(_v) // 2]))
    gate("camera", "stop-and-go stutters (rests under 0.6 s between two travels)", len(_stut), not _stut, len(_stut) <= 1, "0 (CB 2026-11-24: the camera never stops for a moment and goes on)",
         "chain those stations into ONE travel with \"via\" / \"aim_via\", or give the rest 0.6 s or more: " + "; ".join(_stut[:5]))
    gate("camera", "frozen rests (1 s or more, under 1 px a frame)", len(_froz), not _froz, len(_froz) <= 1, "0 (CB 2026-11-24: a resting camera still breathes; Rick's rests creep)",
         "give the station a creep (0.003-0.005) or a drift: " + "; ".join(_froz[:5]))
    # NEVER BLUR A CHARACTER (CB 2026-11-24: "never blur a character"; Rick keeps every figure crisp): no station may switch the character blur on.
    _bl = ["%s station %d" % (tk.get("id", "t%d" % _k), _j + 1) for _k, tk in enumerate(F.get("takes", [])) for _j, st_ in enumerate(tk.get("stations", [])) if st_.get("blur_all")]
    gate("camera", "stations that blur characters (blur_all)", len(_bl), not _bl, False, "0 (CB 2026-11-24: never blur a character; depth of field softens the world only)", "remove blur_all: " + "; ".join(_bl[:4]))
    if cam_v2(F):
        cw = F.get("_cam_warn", [])
        gate("camera", "camera v2 notes (flowed-through stations, short travels, capped whips)", len(cw), not cw, True, "0", "; ".join(cw[:10]))
    # word stations: at rest before the word
    late = []
    for tk in takes:
        for s in tk["_S"]:
            if s.get("word") or isinstance(s["at"], list):
                a = s["_at"]
                if a < n and not all(settled[k] for k in range(max(0, a - 1), min(n, a + 3))): late.append("%s@%d" % (s.get("word") or s["at"][0], a))
    gate("camera", "word stations not at rest on their word", len(late), not late, len(late) <= 1, "0: key nouns land with the camera at rest, 0-6 f before the word (CB's rule)", "%s. Causes, most likely first: (1) too little time before it: drop a station or shorten the travel; (2) a kick ON the landing word moves the camera: put the kick 5 frames after the word; (3) a take that STARTS on a word: give the take's first station a frame number; (4) a small room with places.<name>.backdrop under about 8: the rest's own slow slide reads as moving, raise backdrop to the real far distance (the sky beyond the windows)" % ", ".join(late[:6]))
    # ---------------- framing, from the baked camera + character positions
    bh = [0.0] * n; face = [False] * n; headw = []; heady = []; figh = []; feety = []; heads_all = 0; band_all = 0; cutn = 0; fitn = 0; facen = 0; inband = 0; rest_face = 0
    mix = dict(W=0, M=0, C=0, P=0, O=0)
    for i, c in enumerate(cam):
        mix[c["framing"] if c["framing"] in mix else "W"] += 1
        best = None
        for who in perf:
            st = perf_at(perf[who], i)
            if not st["visible"] or st["view"] == "back": continue
            hc, hw, hh, H = head_box(F, who, st); p = project(c, hc)
            if not p: continue
            w = hw / p[2] * (0.5 / math.tan(math.radians(c["fov_v"]) / 2)) * PXH / PXW; h_ = w * PXW / PXH * hh / hw
            if not (-w / 2 < p[0] < 1 + w / 2 and -h_ / 2 < p[1] < 1 + h_ / 2) or w < 0.04: continue
            cut = p[0] - w / 2 < 0 or p[0] + w / 2 > 1 or p[1] - h_ / 2 < 0 or p[1] + h_ / 2 > 1
            if 0 <= p[0] <= 1 and 0 <= p[1] <= 1: heads_all += 1; band_all += CAPTION_BAND[0] <= p[1] <= CAPTION_BAND[1]      # every head counts here: a short character's face under the caption is still a hidden face
            feet = project(c, st["pos"]); fits = (not cut) and feet is not None and 0 <= feet[1] <= 1 and 0 <= feet[0] <= 1
            if best is None or w > best[0]: best = (w, p[1], cut, fits, (feet[1] - (p[1] - h_ / 2)) if feet else None, feet[1] if feet else None, h_)
        if best:
            bh[i] = best[6]
            face[i] = True; facen += 1; headw.append(best[0]); heady.append(best[1]); cutn += best[2]; fitn += best[3]; inband += CAPTION_BAND[0] <= best[1] <= CAPTION_BAND[1]; rest_face += settled[i]
            if c["framing"] == "W" and settled[i] and best[4] is not None: figh.append(best[4]); feety.append(best[5])
    first = next((i for i in range(n) if face[i]), None)
    gate("framing", "first face, s", None if first is None else round(first / float(fps), 2), first is not None and first <= 1.5 * fps, first is not None and first <= 4.5 * fps, "<= 1.5 (Rick median 0.0)", "open on the hero doing the strange act, not on a prop or a place")
    for win in (5, 15):
        k = min(n, win * fps); share = 100.0 * sum(face[:k]) / max(1, k)
        gate("framing", "face on screen, first %d s, %%" % win, round(share, 0), share >= 50, share >= 34, ">= 50 (Rick 55-63)", "keep the hero in frame while the set is introduced. If the hero IS in frame but seen from behind: with \"auto_view\": true a \"look\" at something behind him (a window, a wall panel) turns him to the back view; put what he looks at on the camera's side, or give the act \"view\": \"34\"")
    g = 0; gmax = 0
    for i in range(n):
        g = 0 if face[i] else g + 1; gmax = max(gmax, g)
    gate("framing", "longest stretch without a face, s", round(gmax / float(fps), 1), gmax <= 6 * fps, gmax <= 9 * fps, "<= 6", "bring a face back between object and world shots (an action insert, then the reaction)")
    fs = 100.0 * facen / n
    gate("framing", "frames with a face, %", round(fs, 0), 45 <= fs <= 68 or (fs > 68 and dur < 30), fs >= 23, "45-68 (Rick 55, range 23-66): about a third of the film belongs to the world and the story object", "fewer object and place frames" if fs < 45 else "a face is on screen almost all the time: give beats to the world (a towering wall, the machine, the vehicle, a view from the air) with the character tiny or absent", key="plan.face_pct", exempt="short_hi")
    if dur >= 20: gate("framing", "FLOOR frames without a face (the world and the action), %", round(100 - fs, 0), fs <= 85, False, ">= 15 (Rick 34-77; 13q: pitch-run 4 %)", "give beats to the action and the world: an insert on the hand at work (station on_action with \"detail\": true), the object alone, the room from above, the place the voice names")
    if headw:
        w50, w90 = pct(headw, 50), pct(headw, 90)
        gate("framing", "head width / frame width, median", round(w50, 2), 0.20 <= w50 <= 0.40, 0.16 <= w50 <= 0.52, "about 0.25 (Rick 0.25, range 0.16-0.52)", "figures are too small: move the camera closer (a whole-body rest sits about 2.4 m from a standing adult at 24 mm)" if w50 < 0.20 else "too close on average: pull back on the whole-body rests")
        gate("framing", "head width / frame width, p90", round(w90, 2), w90 <= 0.55, w90 <= 0.67, "<= 0.55", "the biggest close-ups are too close")
        if figh:
            fh, fy = pct(figh, 50), pct(feety, 50)
            gate("framing", "whole-body rests: figure height / frame height, median", round(fh, 2), 0.36 <= fh <= 0.62, 0.28 <= fh <= 0.70, "about 0.45 (his head width of 0.25 at puppet proportions)", "the figure is small and the floor is empty: move the camera closer, do not zoom" if fh < 0.36 else "the whole body no longer fits with air around it: pull back")
            gate("framing", "whole-body rests: feet height (0 = top), median", round(fy, 2), 0.78 <= fy <= 0.97, 0.70 <= fy <= 1.0, "0.80-0.95: feet near the bottom, at most a fifth of the frame is empty floor", "raise the aim point or come closer so the floor does not fill the lower third" if fy < 0.78 else "lower the aim: the feet leave the frame")
        y50 = pct(heady, 50)
        gate("framing", "head centre height, median (0 = top)", round(y50, 2), 0.39 <= y50 <= 0.51, 0.36 <= y50 <= 0.55, "0.45 (Rick 0.39-0.51), above the caption band", "raise or lower the aim point so faces sit just above centre")
        ib = 100.0 * band_all / max(1, heads_all)
        gate("framing", "head centres inside the caption band, % of all heads on screen", round(ib, 1), ib <= 3, ib <= 8, "<= 3 (Rick 2.7)", "a face sits under the caption (often the short character): re-aim, raise them on a step, or move them out of the 58-76 % band")
        ct = 100.0 * cutn / facen
        gate("framing", "face frames with the head cut by the edge, %", round(ct, 0), ct <= 13, ct <= 31, "<= 13 (Rick 13)", "widen or re-aim the cut-off stations")
        ft = 100.0 * fitn / facen
        gate("framing", "face frames where the whole body fits, %", round(ft, 0), True, True, "descriptive coverage; choose distance per beat", "")
        rf = 100.0 * rest_face / facen
        gate("camera", "at rest while a face is on screen, %", round(rf, 0), 40 <= rf <= 58, 25 <= rf <= 66, "40-58 (Rick 41): rest on faces, MOVE on places, hands and objects (CB 2026-11-23: a camera parked on faces hides the action)", "hold on the face, travel between faces" if rf < 40 else "too much resting on faces: fly to the hand, the prop and the consequence (the attention chain, 11h 7)")
    tot = float(n); m = {k: 100.0 * v_ / tot for k, v_ in mix.items()}
    gate("framing", "shot mix W/M/C/P/O, % of time", "/".join("%d" % round(m[k]) for k in "WMCPO"), m["O"] <= 15, m["O"] <= 25, "character coverage by beat; object inserts <= 15%", "review the share of object inserts")
    # CLOSE FACES (CB_RULES 11p5, 2026-11-19): Rick's biggest head p90 21.3 % of the frame height, close-up moments (a head of 18 %+) 3.5 a minute
    # (one every 17 s, 2-3 per 30 s); ours p90 about 17 %, firelight and traffic had none. Counted from the projected head box of every frame.
    runs = []; last = -10 ** 9
    for i in range(n):
        if bh[i] >= 0.18:
            if i - last > fps: runs.append([i, i])
            else: runs[-1][1] = i
            last = i
    cl = [r_ for r_ in runs if r_[1] - r_[0] + 1 >= 0.4 * fps]; cpm = 60.0 * len(cl) / dur
    F["_closeups"] = cl; F["_bh"] = bh
    gate("framing", "close-up moments (head 18 %+ of the height for 0.4 s+) per minute", round(cpm, 1), cpm >= 2.5 or (dur < 30 and cl), cpm >= 1.5 or dur < 30, ">= 2.5 (Rick median 3.5: about one per stretch, 2-3 per 30 s)", "push in to a head of 20-30 % of the frame height on the reaction, the reveal and the mocker's line (inside the running take, no cut)", key="plan.closeups_min", exempt=dur < 30 and bool(cl))
    hp90 = pct([b for b in bh if b > 0], 90) if any(bh) else 0.0
    gate("framing", "biggest head p90, % of frame height", round(100 * hp90, 1), hp90 >= 0.18, hp90 >= 0.13, ">= 18 (Rick 13.9-24.0, median 21.3)", "the faces never come close: plan real close-ups, not only whole-body rests", key="plan.head_p90", exempt=False)
    # ANGLES BY STORY (CB_RULES 11m3, 2026-11-19): Rick HIGH (down > 8 deg) 16-38 % of frames, LOW (up > 3 deg) 7-51 %; our films LOW 2 %.
    pitch = [math.degrees(math.atan2(c["aim"][2] - c["pos"][2], math.hypot(c["aim"][0] - c["pos"][0], c["aim"][1] - c["pos"][1]))) for c in cam]; F["_pitch"] = pitch
    hi_ = 100.0 * sum(1 for a_ in pitch if a_ < -8) / n; lo_ = 100.0 * sum(1 for a_ in pitch if a_ > 3) / n; whole = dur >= 30
    gate("camera", "HIGH angle (down > 8 deg), % of frames", round(hi_), hi_ >= 15 or not whole, hi_ >= 10 or not whole, ">= 15 in a film of 30 s+ (Rick 16-38, all 28): place, scale and wide shots, the floor or street as a design surface", "raise the camera over the set on the place and scale beats; a stretch alone only reports", key="camera.high_pct", exempt=not whole)
    gate("camera", "LOW angle (up > 3 deg), % of frames", round(lo_), lo_ >= 7 or not whole, lo_ >= 4 or not whole, ">= 7 in a film of 30 s+ (Rick 7-51, all 22): hero, power and mocker moments", "put the camera low and look up on the hero's act, the power moment and the mocker's boast", key="camera.low_pct", exempt=not whole)
    steep = [i for i in range(n) if bh[i] >= 0.18 and pitch[i] < -10]
    gate("camera", "close-face frames looking DOWN more than 10 deg", len(steep), not steep, len(steep) <= fps // 2, "0: on a close face the camera looks down at most 10 degrees (CB_RULES 4 FULL BODY FORM, 11m3); looking up is free", "lower the camera to the face on f %s" % ", ".join(str(i) for i in steep[:8]))
    po = m["P"] + m["O"]
    gate("framing", "world-led frames (place + object framing), % of time", round(po), 22 <= po <= 45 or dur < 30, True, "25-40 (Rick: place 15 + object up to 15; his 3D films are about half world-led by eye)", "let the world or the story object fill the frame and make the character tiny or leave them out for that beat; then go very close" if po < 22 else "too few faces: bring the hero back", key="plan.world_led", exempt=dur < 30)
    gate("framing", "medium shots, % of time", round(m["M"]), m["M"] <= 28 or dur < 30, True, "about 20 (Rick): the middle size is the dull one", "go wide with the whole body small in a big world, or go close; put something big and close behind the character")
    # ---------------- world: places and light (CB 2026-11-10, comparison with five of Rick's films)
    kinds = sorted(set(c["place"] for c in cam)); lights = {}
    for c in cam: l_ = F.get("places", {}).get(c["place"], {}).get("light", "day"); lights[l_] = lights.get(l_, 0) + 1
    gate("world", "places in the film", len(kinds), len(kinds) >= 4 or dur < 30, True, ">= 4, aim 5-8 at 55 s or more (Rick's 3D films: 5-8 places)", "a story in one place still gets more views of it as places of their own (from the air, inside the vehicle, under the machine, the same set at night); an analogy or cutaway is a small 3D place, never a flat card")
    top = 100.0 * max(lights.values()) / n
    gate("world", "share of the film in its most used light, %", round(top), top <= 75 or dur < 30, True, "<= 75: 2-3 kinds of light per film (day, golden, morning, night, interior); the light changes at the turn of the story", "give the turn or the ending its own light: a second place entry on the same set with another light (golden, night), or move that beat indoors")
    seq = [(s.get("framing", "W"), s.get("subject")) for tk in takes for s in tk["_S"]]; run = mx = 1         # a whole-body shot of someone else is a new picture: Rick is whole-body 68 % of the time, so only the same size on the same subject counts as a repeat
    for a, b in zip(seq, seq[1:]): run = run + 1 if a == b else 1; mx = max(mx, run)
    gate("framing", "same framing on the same subject in a row (stations)", mx, mx <= 3, mx <= 4, "<= 3", "change the shot size, or put someone else in the picture")
    # ---------------- story: every sentence shown, every noun on its word
    sent = F.get("sentences", [])
    if sent:
        shown = 0; missing = []; nouns_bad = []
        for s in sent:
            w0, w1 = s["words"]; a = int(F["_words"][w0]["s"] * fps); b = min(n - 1, int(F["_words"][w1]["e"] * fps)); want = set([s.get("subject")] + s.get("show", [])) - {None}
            vis = set()
            for i in range(a, b + 1): vis.add(cam[i]["subject"]); vis.update(cam[i]["shows"])
            ok = bool(want & vis) if want else True; shown += ok
            if not ok: missing.append(s.get("text", "")[:40])
            for noun in s.get("nouns", []):
                nf = fr(F, noun["at"]) if "at" in noun else T(F, noun["word"], noun.get("n", 1)); what = noun.get("show", noun.get("word"))
                near = range(max(0, nf - int(0.5 * fps)), min(n, nf + int(0.5 * fps)))
                if not any(what == cam[i]["subject"] or what in cam[i]["shows"] for i in near): nouns_bad.append(noun.get("word", what))
        sh = 100.0 * shown / len(sent)
        gate("story", "sentences whose subject or action is on screen, %", round(sh, 0), sh >= 90, sh >= 75, ">= 90 (Rick 91)", "not shown: " + "; ".join(missing[:5]))
        gate("story", "named nouns not on screen within 0.5 s of their word", len(nouns_bad), not nouns_bad, len(nouns_bad) <= 1, "0", "add the noun to a station's subject/shows at its word: " + ", ".join(nouns_bad[:8]))
    else: gate("story", "sentences table", "missing", False, True, "film.json needs 'sentences' so the story gates can run", "add one row per sentence: words [first, last], subject, nouns")
    # ---------------- acting
    changes = 0; frozen = 0.0; frozen_who = ""
    for who, runs in perf.items():
        prev = None; last_change = None
        for r in runs:
            s = r["state"]
            if not s["visible"]: prev = None; last_change = None; continue
            key = ("walk" if s["pose"].startswith("walk") else s["pose"], s["face"], s["view"], s["dir"])
            if prev is not None and key != prev: changes += 1
            if prev is not None and (key != prev or s["pose"].startswith("walk") or s["mouth"]): last_change = r["f0"]
            if last_change is None: last_change = r["f0"]
            still = (r["f1"] - last_change) / float(fps)
            if still > frozen and face[min(n - 1, r["f1"])]:
                # frozen only counts if the camera is also resting and nobody else acts in that window
                if all(settled[k] for k in range(last_change, min(n, r["f1"] + 1))): frozen, frozen_who = still, who
            prev = key
    onscreen = max(1.0, sum(face) / float(fps)); pc = 10.0 * changes / onscreen
    tr = str(F.get("tier", "")).lower()   # FOLLOW THE TIER (CB 2026-11-18): every stretch names its quality tier; tools/tier_check.py checks the whole film against it
    gate("plan", "quality tier named in film.json", tr or "missing", tr in ("standard", "premium", "ultra"), False, "\"tier\": standard | premium | ultra (CB picks it; CB_RULES 11a2)", "add \"tier\" to film.json; then run python tools/tier_check.py episodes/<name> at the gate and before delivery")
    gate("acting", "pose or face changes per 10 s on screen", round(pc, 1), pc >= 4, pc >= 3, ">= 4 (Rick 4.5 on one figure, range 3-7; this counts every figure on screen)", "add an act (face, pose, turn, step, prop beat) on the content words", key="plan.pose_changes_10s", exempt=False)
    # EVERYONE FEELS THE MOMENT (CB 2026-11-21, CB_RULES 5): at every big moment (a "reactions" entry, a strong face) each other person on stage changes pose or face
    # within 0.3 s before to 1.3 s after it. A person who is meant to stay unmoved (the gag of the one who does not care) carries "stoic": true in the cast.
    mom = [(fr(F, r["at"]), r.get("from"), "reaction " + str(r.get("kind", ""))) for r in F.get("reactions") or []] + [(fr(F, a["at"]), a["who"], "strong face of " + a["who"]) for a in F.get("acts", []) if a.get("strong") and not a.get("_reaction")]
    cold = []
    for t, src, lab in mom:
        for w, runs in perf.items():
            if w == src or (F["cast"].get(w) or {}).get("stoic") or (F["cast"].get(w) or {}).get("temper") == "stoic" or not (0 <= t < n) or not perf_at(runs, t).get("visible"): continue
            ctr = list(src) if isinstance(src, list) else perf_at(perf[src], t)["pos"] if src in perf else cam[t]["aim"]; pw = perf_at(runs, t)["pos"]
            if math.hypot(pw[0] - ctr[0], pw[1] - ctr[1]) > 12: continue                 # in another place, or far out of the scene: not a bystander of this moment
            sp_ = place_vis_at(F, src, t)[0] if isinstance(src, str) else None; wp_, wv_ = place_vis_at(F, w, t)
            if not wv_ or (sp_ and wp_ and sp_ != wp_): continue                                 # finding 34 (pitch-test): hidden, or in another place (places share coordinates)
            pv = None; moved = False
            for r in runs:
                k2 = (r["state"].get("pose"), r["state"].get("face"))
                if pv is not None and k2 != pv and t - int(.3 * fps) <= r["f0"] <= t + int(1.3 * fps): moved = True; break
                pv = k2
            if not moved: cold.append("%s at f%d (%s)" % (w, t, lab))
    gate("acting", "bystanders who stay frozen at a big moment", len(cold), not cold, len(cold) <= 2, "0: everyone on stage feels the moment (CB_RULES 5)", "add a \"reactions\" entry at that word (kind danger | shock | funny | win | awkward | fail), or give the person an act, or \"stoic\": true in the cast if not reacting is the gag: " + "; ".join(cold[:6]))
    chg, chbad = bake_changes(F)
    if F.get("actions"): ab = F.get("_action_bad") or []; gate("acting", "actions with a problem", len(ab), not ab, False, "0: who, do, on (a prop or point within reach), the contact frame, the objective (CB_RULES 12q)", "; ".join(ab[:6]))
    AC = check_acting(F, cam, perf); sh, ns, nlib = AC["static_share"]
    gate("acting", "static arm poses, % of pose acts (stand not counted)", round(sh, 0), sh <= 35, sh <= 60, "<= 35: an act is a whole-body move (m:..., written for the scene) or an action; a static kit pose moves the arms only (%d static, %d library moves)" % (ns, nlib), "replace them: python tools/fx_recipes.py actions lists the action phrases and the library moves by what the body does; film.json \"actions\" for anything a hand does to a thing")
    # INVENTED MOTION, NO SNAP (CB 2026-11-27): strict on new films ("motion_rules"), WARN on older ones
    _IM = check_invented_motion(F, fps); _strict = bool(F.get("motion_rules"))
    gate("acting", "library moves that do not fit the person (standing move in a seat, saddle or bed)", len(_IM["premade"]), not _IM["premade"], (not _strict) or False, "0: LIBRARY FIRST: use a library move when one fits the person's support and the camera angle (%d fit); where the library has none (python tools/fx_recipes.py actions lists them by what the body does), invent the move for this shot in the film's moves/ (m:../../<film>/moves/...) (CB_RULES: INVENTED MOTION, NO SNAP)" % _IM["libok"], "; ".join(_IM["premade"][:6]))
    gate("acting", "positions without a reason (act pos with no why)", len(_IM["nowhy"]), not _IM["nowhy"], (not _strict) or False, "0: every position says why the person stands there in THIS set (what they look at, reach, avoid, wait for)", "; ".join(_IM["nowhy"][:6]))
    _ones = bool((F.get("tween") or {}).get("ones"))
    gate("acting", "moves drawn on every frame (tween ones)", "yes" if _ones else "no", _ones, (not _strict) or False, "yes: a move draws a new pose on EVERY frame; without it moves step at 15 a second (hold, jump, hold) (CB 2026-11-27: every frame need to move)", "film.json \"tween\": {\"ones\": true}")
    gate("acting", "pose changes that snap (tween frames)", _IM["tween"], _IM["tween"] >= 4, (not _strict) or False, ">= 4 (template 6, ease inout): the change from one act's pose to the next is eased over frames, never a jump", "film.json \"tween\": {\"frames\": 6, \"ease\": \"inout\"}")
    gate("acting", "position changes faster than a run (snap / teleport)", len(_IM["fast"]), not _IM["fast"], (not _strict) or False, "0: over 5 m/s only with fly / glide / ride / via, or \"teleport\": true for a planned gag", "; ".join(_IM["fast"][:6]))
    # THE POSE IS INVENTED FOR THE CAMERA ANGLE (CB 2026-11-27, Corrigan cockpit / War Wolf)
    _need, _stand, _miss = angle_shots(F, F.get("_dir"))
    gate("acting", "seated / riding people drawn with a standing pose", len(_stand), not _stand, False, "0: a person in a seat, cockpit or saddle is drawn SITTING for this camera (hips in the seat, thighs over the cushion toward the lens, back on the seat back, hands on the controls): an invented pose in the film's moves/, never the standing card", "; ".join(_stand[:6]))
    if _need: gate("acting", "shots whose angle or support needs an invented pose, without a proof still", len(_miss), not _miss, (not _strict) or False, "0: each person's pose in each view (level / high / low, seated / lying) has ONE \"pose_proof\" still at a camera of that view; it covers every shot of the same pose and view (%d shots need cover: %s)" % (len(_need), "; ".join(_need[:4])), "; ".join(_miss[:6]))
    # THE ANGLE NOTE PER SHOT (CB 2026-11-27: "is about the ai need to invent the character position and movement that match the position to the camera
    # angle"; "Yes, add it"): every station names, for EVERY character in frame at that moment, how the camera sees them and the position and pose
    # invented for exactly that view: "pose_for_angle": {who: "the camera sees him from ... so he ..."}. The storyboard prints it under the panel and
    # the review compares picture and note. Strict films FAIL without it; older films WARN.
    _an_miss = []; _cast = F.get("cast") or {}
    for _tk in F.get("takes") or []:
        for _st in _tk.get("stations") or []:
            try: _t = fr(F, _st.get("at", 0))
            except Exception: continue
            if _t is None or _t < 0 or _t >= len(cam): continue
            _notes = _st.get("pose_for_angle") or {}
            for _w in perf:
                if _w not in _cast: continue
                _s = perf_at(perf[_w], _t)
                if not _s.get("visible", True) or not _s.get("pos"): continue
                _hc = head_box(F, _w, _s)[0]; _p = project(cam[_t], _hc)
                if not _p or not (0 <= _p[0] <= 1 and 0 <= _p[1] <= 1): continue
                _n = str(_notes.get(_w) or "").strip()
                if len(_n.split()) >= 8: continue
                _c = cam[_t]["pos"]; _el = math.degrees(math.atan2(_c[2] - _hc[2], max(.05, math.hypot(_c[0] - _hc[0], _c[1] - _hc[1]))))
                _an_miss.append("%s at f%d (camera %s %.0f deg, %.1f m%s)" % (_w, _t, "above" if _el > 8 else "below" if _el < -8 else "level", abs(_el), _p[2], "; note too short" if _n else ""))
    gate("acting", "characters in a shot without their camera-angle pose note", len(_an_miss), not _an_miss, (not _strict) or False,
         "0: every station names, per character in frame, \"pose_for_angle\": {who: \"the camera sees him from <front / 3/4 / side / back>, <level / above / below>, so he <the position and pose invented for that view>\"} (8 words or more; CB_RULES: INVENT THE POSE FOR THE CAMERA, EVERY TIME)",
         "; ".join(_an_miss[:6]))
    # READY-MADE IMAGES (CB 2026-11-27, tools/image_assets.py): every picture a film places has its record and licence, a still backdrop stays
    # 40 m or more from every camera, a generated picture needs the user's yes for image tools. FAIL rows of image_assets.check.
    if F.get("images") or any(isinstance(v, dict) and v.get("images") for v in (F.get("places") or {}).values()):
        try:
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import image_assets as _IA
            _w, _rows = _IA.check(F.get("_dir") or ".", quiet=True); _bad = [r for r in _rows if r[0] == "FAIL"]
            gate("look", "ready-made images without record, licence or distance", len(_bad), not _bad, False, "0: python tools/image_assets.py check <film> (add each picture with its source and licence; backdrops 40 m+ from every camera)", "; ".join("%s: %s" % (r[1], r[2]) for r in _bad[:4]))
        except Exception as _e: gate("look", "ready-made images checked", "error", False, True, "image_assets.check runs", str(_e)[:120])
    # THE LIGHT IS THE USER'S PICK (CB 2026-11-27): the places follow BRIEF.json light_choice; the colour boost matches the light (vivid_plus only on
    # day / morning: on golden or night light it pumps the orange / blue further, the F1 film); an outdoor place keeps its sky (no flat gradient).
    try: _lc = ((json.load(open(os.path.join(F.get("_dir") or ".", "BRIEF.json"), encoding="utf-8")).get("light_choice") or {}).get("light"))
    except Exception: _lc = None
    _pl = F.get("places") or {}; _warmL = ("golden", "night", "sunset", "dusk"); _strictL = bool(F.get("motion_rules")) or bool(_lc)
    if _lc in ("day", "morning"):
        _off = ["%s (%s)" % (k, v.get("light")) for k, v in _pl.items() if isinstance(v, dict) and str(v.get("light") or "").lower() in _warmL]
        gate("look", "places lit against the user's light pick (%s)" % _lc, len(_off), not _off, False, "0: the user picked clean daylight: day or morning (interior inside); a warm or night place needs the user's OK first (brief.py light <film> story \"where\")", "; ".join(_off[:6]))
    _gr = ((F.get("post") or {}).get("grade")); _gr = _gr.get("preset") if isinstance(_gr, dict) else _gr
    _warmP = [k for k, v in _pl.items() if isinstance(v, dict) and str(v.get("light") or "").lower() in _warmL]
    if _gr == "vivid_plus" and _warmP: gate("look", "strong colour boost (vivid_plus) on warm or night light", len(_warmP), False, not _strictL, "0: vivid_plus only on day / morning light; on golden or night light use \"vivid\" (it would pump the colour of the light over everything)", "post.grade \"vivid\" (places: %s)" % ", ".join(_warmP[:4]))
    _k3f = F.get("kit3d"); _sky = _k3f.get("sky", True) if isinstance(_k3f, dict) else bool(_k3f) or _k3f is None   # "kit3d": true = every kit feature on (2026-11-27: a bool crashed the old line)
    _outP = [k for k, v in _pl.items() if isinstance(v, dict) and str(v.get("light") or "").lower() not in ("interior",) and str(v.get("set") or "") not in ("home", "rooms")]
    if _sky is False and _outP: gate("look", "outdoor places without a sky (kit3d sky false)", len(_outP), False, not _strictL, "0: an outdoor place has its sky and clouds (kit3d \"sky\": true); without it the light colours a flat gradient", "kit3d.sky true (places: %s)" % ", ".join(_outP[:4]))
    # STANDING STILL IS NOT ACTING (CB 2026-11-23: "chracter need to do more action. not just static standing"): the share of on-screen character time
    # in a plain stand / idle pose (no whole-body library move, no action, no walk, not talking). The old gates let it through: "static arm poses"
    # skips "stand", and "pose or face changes" counts face swaps. A craft gate: style_strict / style_why never relax it.
    _tot = _std = 0
    for _i, _c in enumerate(cam):
        for _w in perf:
            _s = perf_at(perf[_w], _i)
            if not _s.get("visible", True): continue
            _hc, _hw, _hh, _H = head_box(F, _w, _s); _p = project(_c, _hc)
            if not _p or not (0 <= _p[0] <= 1 and 0 <= _p[1] <= 1): continue
            _tot += 1; _pz = str(_s.get("pose") or "stand")
            if (_pz in ("stand", "idle") or _pz.startswith("m:stand") or _pz.startswith("m:idle") or _pz.startswith("m:wait")) and not _s.get("mouth"): _std += 1
    if _tot:
        _pct = 100.0 * _std / _tot
        gate("acting", "on-screen time just standing (plain stand / idle, no move or action), %", round(_pct, 0), _pct <= 35, _pct <= 50, "<= 35 (CB 2026-11-23: characters act, they do not just stand; over 50 FAILS)",
             "give every character on screen a whole-body move on its beat: a library move that fits the person and the angle (python tools/fx_recipes.py actions), or, where the library has none, one invented for this shot in the film's moves/ (m:../../<film>/moves/...), or an action; standing is a short rest between moves (LIBRARY FIRST, CB 2026-11-27)")
    if AC["contact"] or F.get("actions"): gate("acting", "critical actions whose contact does not read", len(AC["contact"]), not AC["contact"], not AC["contact"], "0: the contact is in frame, clear of the captions, at least 6 % of the frame height per 30 cm, and the camera is already there", "; ".join(AC["contact"][:6]))
    if AC["planted"]: gate("acting", "planted characters (long on stage, no whole-body move, no travel)", len(AC["planted"]), False, len(AC["planted"]) <= 1, "0", "give each an action phrase, a library move, a step or a turn where the story has one (a calm character may stay economical, but not a sticker): " + "; ".join(AC["planted"][:6]))
    if AC["support"]: gate("acting", "support state contradicted (seated or floating people drawn standing)", len(AC["support"]), False, False, "0", "; ".join(AC["support"][:6]))
    if F.get("vehicles"):
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import vehicles as VEH; _VB, vbad = VEH.bake(F, fr, len(cam)); gate("story", "vehicles with a problem", len(vbad), not vbad, False, "0: a supported type, a path, from before to, the right medium (CB_RULES 12y)", "; ".join(vbad[:6]))
        vfill = vehicle_fill(F, cam, _VB); gate("look", "vehicles filling the frame that are not production assets", len(vfill), not vfill, False, "0: a blockout, a failed asset, an unreviewed candidate or a background-only asset never fills the frame (> 25 % of the width or 35 % of the height); python tools/asset_check.py render / review (CB_RULES 12z)", "; ".join(vfill[:6]))
    if F.get("marks"): mb = F.get("_mark_bad") or []; gate("story", "surface actions (marks) with a problem", len(mb), not mb, False, "0: a kind, who, a path of 2+ points on the surface, from before to (CB_RULES 12x)", "; ".join(mb[:6]))
    if F.get("movement"):
        _bd, bb, bw = bake_body(F, len(cam)); gate("acting", "movement modes with a problem", len(bb), not bb, False, "0: a known mode, a why, a mode that fits his support, no two people bobbing in step (CB_RULES 12t)", "; ".join(bb[:6]))
        if bw: gate("acting", "people who bob most of the film", len(bw), False, True, "0: buoyant where the beat asks for it, holds in between", "; ".join(bw[:4]))
    lb = check_look(F)
    if lb or any(isinstance(P, dict) and (P.get("particles") or P.get("grade") or P.get("attention")) for P in [F.get("post")] + [(v or {}).get("post") for v in (F.get("places") or {}).values()]): gate("light", "look settings with a problem (particles, grade, attention)", len(lb), not lb, False, "0: particles per place with a cause, a known grade, attention at most 0.8 (CB_RULES 12r)", "; ".join(lb[:6]))
    if F.get("views"): vb = check_views(F); gate("story", "explanation views with a problem", len(vb), not vb, False, "0: a known kind, its object or points, \"inside\" a name or a list of names", "; ".join(vb[:6]))
    fcov = ["%s f%d %s" % (a["who"], fr(F, a["at"]), a["pose"]) for a in F.get("acts", []) if a.get("pose") in FACE_COVER_POSES and not a.get("face_cover_ok") and not (a.get("pose") == "hold_out" and (a.get("prop") or a.get("hand")))]
    if fcov: gate("acting", "poses that cover the face", len(fcov), False, True, "0, or \"face_cover_ok\": true on the act when it is the gag: flinch puts both arms over the face, hold_out without a prop draws a placeholder in front of it", "use m:startle/A, m:react/backaway or a prop in the hand: " + "; ".join(fcov[:6]))
    if F.get("flights"): fb_ = F.get("_flight_bad") or []; gate("camera", "flights with a problem (film.json \"flights\")", len(fb_), not fb_, False, "0: every flight has a why, a rest to leave from, 0.8 s or more, and stops the plan can find", "; ".join(fb_[:6]))
    if F.get("chain"): cb_ = F.get("_chain_bad") or []; gate("story", "chain reactions with a problem", len(cb_), not cb_, False, "0: a cause, 2-6 staged steps, a why, and something that stays (CB_RULES 12g)", "; ".join(cb_[:6]))
    sq = check_sound_plan(F)
    if F.get("quiet") or any(e.get("perspective") or e.get("material") for e in F.get("sound", [])): gate("story", "sound plan with a problem", len(sq), not sq, False, "0: known perspective words, no cue inside a planned quiet, every quiet has its reason (CB_RULES 12m)", "; ".join(sq[:6]))
    if F.get("power"): pb = check_power(F); gate("story", "power sequences with a problem", len(pb), not pb, False, "0: each names its peak, its trigger, its why, and layers of known kinds; something stays after the accent (CB_RULES 11x)", "; ".join(pb[:6]))
    if F.get("time"): tb = check_time(F); gate("story", "time shifts with a problem", len(tb), not tb, False, "0: every time shift names its place, a light kind, a length and the words that make time pass (FX_RECIPES time_light_shift)", "; ".join(tb[:6]))
    if F.get("changes"): gate("story", "body and wear changes with a problem", len(chbad), not chbad, False, "0: every change names who, a cause the viewer sees (why), a body 0.75-2.4 and known wear items (CB_RULES 4)", "; ".join(chbad[:6]))
    gate("acting", "longest fully frozen figure with a resting camera, s", round(frozen, 1), frozen <= 3, frozen <= 4.5, "<= 3 unless something else moves", "%s: add a face change, or let the camera creep / another character act" % frozen_who)
    gl = F.get("_glides") or []   # MOVING IN 3D (CB 2026-11-20): a character who changes place walks; a slide needs "glide": true on the act
    gate("walk", "place changes that slide instead of walking", len(gl), not gl, not gl, "0: a character who changes place more than %.2f m walks (act \"walk\" default; \"via\": [[x,y,z], ...] walks round furniture)" % WALK_MIN, "%s: drop \"walk\": false, or mark a real slide (vehicle, ice, flight) with \"glide\": true" % ", ".join("%s f%d %.2f m" % x for x in gl[:4]))
    # RICK IS PRIMARY (CB 2026-11-18: "strong face expression mostly use only when it match the situation"): Rick's faces carry the acting;
    # a strong face (meme take, effect face) is kept only on an act marked "strong": true, and those stay rare and on their word.
    fa = [a for a in F.get("acts", []) if a.get("face") and a.get("face") != "standard"]
    if fa and F.get("face_style", "rick") != "classic":
        st_ = [a for a in fa if a.get("strong") or str(a["face"]).startswith("!")]; sh = 100.0 * len(st_) / len(fa)
        gate("acting", "strong faces (memes, big takes) share of face changes, %", round(sh, 0), sh <= 15, sh <= 25, "<= 15: Rick's own faces carry the acting; a strong face only where the line is that big",
             "strong on: " + "; ".join("%s %s @ %s" % (a.get("who"), a["face"], a.get("at")) for a in st_[:8]) + " - keep only the ones whose word is a reveal, punchline, real pain or scare")
        nomark = [a for a in st_ if not a.get("why")]
        gate("acting", "strong faces without a reason (act \"why\")", len(nomark), not nomark, len(nomark) <= 2, "0: every strong face says why the situation needs it, e.g. \"why\": \"the punchline: he lost everything\"",
             "; ".join("%s %s @ %s" % (a.get("who"), a["face"], a.get("at")) for a in nomark[:8]))
    props = [a for a in F.get("acts", []) if a.get("prop") and not a.get("hand")]
    gate("acting", "held props without a hand", len(props), not props, False, "0: every held prop is attached to a hand on every frame", "give each prop act a hand: L or R")
    # CAMERA CONTINUITY (CB 2026-11-16, "UNIVERSAL HUMAN-LIKE ANIMATION ... CAMERA CONTINUITY", "ok"): a pure camera move never turns a character.
    # When the camera goes around a figure (its angle around the figure changes 45 deg or more while the figure stays in place and on screen)
    # and the drawn view stays the same, the figure is turning WITH the camera: give its act a "look" (a target, a world point or "cam";
    # "look_full": true for the true angle) so apply_looks picks front / 3/4 / side / back from where the lens is.
    cc_bad = []
    for who, runs in perf.items():
        frames = [(f, r["state"]) for r in runs for f in range(r["f0"], r["f1"] + 1) if f < n]
        span = None
        def close(sp):
            if sp and sp["fs"] >= 6 and sp["hi"] - sp["lo"] >= 45: cc_bad.append("%s f%d-%d: camera goes %d deg around, view stays %s%s" % (who, sp["f0"], sp["f1"], sp["hi"] - sp["lo"], sp["view"], "" if sp["look"] else " (no look)"))
        for f, s in frames:
            P = s.get("pos"); pr_ = project(cam[f], [P[0], P[1], P[2] + 1.0]) if s.get("visible") and P else None
            on = pr_ is not None and -0.1 <= pr_[0] <= 1.1 and -0.1 <= pr_[1] <= 1.1
            if not on: close(span); span = None; continue
            C = cam[f]["pos"]; az = math.degrees(math.atan2(C[1] - P[1], C[0] - P[0])); key = (s.get("view"), s.get("dir"))
            if span and key == span["key"] and vlen(vsub(P, span["P"])) < 0.3:
                d = (az - span["az"] + 540) % 360 - 180; span["u"] += d; span["az"] = az; span["lo"] = min(span["lo"], span["u"]); span["hi"] = max(span["hi"], span["u"]); span["f1"] = f; span["fs"] += 1
            else:
                close(span); span = dict(key=key, view=s.get("view"), P=P, az=az, u=0.0, lo=0.0, hi=0.0, f0=f, f1=f, fs=1, look="look" in s)
        close(span)
    gate("acting", "camera goes around a figure but its view never changes", len(cc_bad), not cc_bad, False, "0: a pure camera move never turns a character; the view follows the camera (act key look / look_full)", "; ".join(cc_bad[:6]) + ". Give the act a look (target, world point or cam) and look_full for the true angle")
    if F.get("solids"):
        pr = pierced(F, cam, perf); bad = []
        for (who, so), fs in sorted(pr.items(), key=lambda kv: kv[1][0]):
            runs_ = []
            for f in fs:
                if runs_ and f <= runs_[-1][1] + 2: runs_[-1][1] = f
                else: runs_.append([f, f])
            bad += ["%s through %s at f %s" % (who, so, ", ".join("%d-%d" % (a_, b_) if b_ > a_ else "%d" % a_ for a_, b_ in runs_[:6]))]
        nfr = len(set(f for fs in pr.values() for f in fs))
        gate("acting", "frames where a solid thing passes THROUGH a character", nfr, nfr == 0, False, "0: a body cannot be inside a lever, a post or a rail (CB 2026-11-10)", "; ".join(bad[:8]) + ". Move the figure to the lens side of the whole rod (or wholly behind it), or change the angle")
    fx = len(F.get("fx", [])); f10 = 10.0 * fx / dur
    gate("acting", "effects per 10 s", round(f10, 1), 1 <= f10 <= 2.5, 0.5 <= f10 <= 3.5, "1-2, on the action noun or verb (Rick)", "add a glint, glow, stamp, coin or dust hit on the key nouns" if f10 < 1 else "too many effects: keep the ones on action words")
    moods = len(F.get("moods", [])); mm = 60.0 * moods / dur
    gate("acting", "mood (light / colour) changes per minute", round(mm, 1), mm >= 10, mm >= 4, ">= 12, in-shot on the word (Rick 13.7, range 3.9-15.5)", "add light or colour shifts on the turn, the proof and the payoff", key="plan.mood_changes_min", exempt=False)
    # CB_RULES 11j6 (CB 2026-11-18): every place a take uses names the thing in its world the key light comes from
    used = sorted(set(tk.get("place", "") for tk in F.get("takes", []) if tk.get("place")))
    vague = {"", "ambient", "light", "key", "fill", "none", "generic", "default", "studio"}
    no_src = [p for p in used if str(F.get("places", {}).get(p, {}).get("key_source", "")).strip().lower() in vague]
    gate("light", "places without a named key light source (key_source)", len(no_src), not no_src, False, "0: every used place names its key source, e.g. \"sodium tower lamp\", \"office window\" (11j6)",
         "add places.<name>.key_source for: " + ", ".join(no_src))
    # PICTURE FOLLOWS THE NARRATION (CB 2026-11-19: "also scene need to match narration", then "Yes, all six"; CB_RULES 2 R027 + 11f):
    # film.json "shows": [{"word": "bamboo", "n": 1, "thing": "<cast key>" | "pos": [x, y, z], "r": 0.4, "close": true, "why": "..."}].
    # At the word (from 3 f before to 12 f after its start) the thing must be inside the frame (5-95 %) and big enough: a cast member's
    # head >= 6 % of the frame height (>= 18 % with "close": true, the word gets its close-up), a point of radius r >= 8 % of the height.
    SH = F.get("shows")
    if SH is None:
        gate("story", "picture follows the narration: film.json shows list", "none", False, True, "one row per thing the voice names (PICTURE_PLAN rows), checked against the baked camera", "add \"shows\": [{\"word\", \"n\", \"thing\" or \"pos\"}] from the picture plan")
    else:
        miss = []
        for row in SH:
            try: f0 = T(F, row["word"], row.get("n", 1))
            except KeyError as e: miss.append("%s: %s" % (row.get("word"), e)); continue
            need = 0.18 if row.get("close") else 0.06; ok = False; best = 0.0
            for f in range(max(0, f0 - 3), min(n, f0 + 13)):
                c = cam[f]; fy = 0.5 / math.tan(math.radians(c["fov_v"]) / 2)
                if row.get("thing"):
                    if row["thing"] not in perf: miss.append("%s: unknown cast %r" % (row["word"], row["thing"])); break
                    st = perf_at(perf[row["thing"]], f)
                    if not st["visible"]: continue
                    hc, hw, hh, H = head_box(F, row["thing"], st); pp = project(c, hc)
                    if not pp: continue
                    size = hh / pp[2] * fy
                else:
                    pp = project(c, row["pos"])
                    if not pp: continue
                    size = 2 * row.get("r", 0.3) / pp[2] * fy; need = 0.08 if not row.get("close") else 0.18
                inside = 0.05 <= pp[0] <= 0.95 and 0.05 <= pp[1] <= 0.95
                if inside: best = max(best, size)
                if inside and size >= need: ok = True; break
            else:
                if not ok: miss.append("%s#%d f%d (%s, biggest in frame %.0f %% of the height, needs %.0f %%)" % (row["word"], row.get("n", 1), f0, row.get("thing") or "point", best * 100, need * 100))
        gate("story", "picture follows the narration: named things not on screen at their word", len(miss), not miss, False, "0 of %d rows (in frame and big enough at the word; close rows >= 18 %%)" % len(SH), "the camera travels to what the voice names and lands on it on the word: " + "; ".join(miss[:8]))
    return R, cam, perf, sp

def stations_table(F, cam):
    """one row per camera rest, read back from the bake: the storyboard, the judge and Blender all use these frame numbers"""
    plan = {}
    for ti, tk in enumerate(F["takes"]):
        S = []
        for s in tk["stations"]:
            a = fr(F, s["at"]); lead = s.get("lead", D["lead"] if s.get("word") or not isinstance(s["at"], (int, float)) else 0); S.append((max(0, a - lead), a, s))
        S.sort(key=lambda x: x[0]); plan[tk.get("id", "t%d" % ti)] = S
    rows = []; seen = []
    for c in cam:
        k = (c["take"], c["station"])
        if k not in seen: seen.append(k)
    for k in seen:
        mine = [c for c in cam if (c["take"], c["station"]) == k]; rest = [c["f"] for c in mine if c["state"] == "rest"]; trav = [c["f"] for c in mine if c["state"] == "travel"]
        moving = not rest
        if moving: rest = [mine[0]["f"]]                 # hold 0: the camera passes this pose without stopping; the storyboard still shows it (often frame 0)
        S = plan.get(k[0], []); a, s = (S[k[1]][1], S[k[1]][2]) if k[1] < len(S) else (rest[0], {})
        rows.append(dict(take=k[0], station=k[1], place=mine[0]["place"], word=s.get("word") or (s["at"][0] if isinstance(s.get("at"), list) else None), at=a, arrive=rest[0], depart=rest[-1] + 1,
                         travel_out=len(trav), passes=moving, framing=mine[0]["framing"] if rest[0] == mine[0]["f"] else cam[rest[0]]["framing"], lens=cam[rest[0]]["lens"], subject=cam[rest[0]]["subject"], shows=cam[rest[0]]["shows"]))
    return rows

def _stand_moves(F, perf):
    # a film with "movement": a plain "stand" becomes the library move m:stand/A, so the body layer can act on it (the same rest pose, feet planted).
    # Kept as the kit pose: a back view, a flat prop in the hand, a 3D prop he holds (those drawings exist only as kit poses).
    if not F.get("movement") or not isinstance(perf, dict): return perf
    held = set(h.get("who") for h in (F.get("held3d") or [])); out = {}; cast = F.get("cast", {})
    for w, runs in perf.items():
        if w in held or not isinstance(runs, list): out[w] = runs; continue
        base = OP_BASE["floating"] if (cast.get(w) or {}).get("support") == "floating" else "m:stand/A"   # a floating person's rest pose is the floating one: never a stand in the air
        out[w] = [dict(r, state=dict(r["state"], pose=base, **({"view": "side"} if base != "m:stand/A" else {}))) if isinstance(r, dict) and isinstance(r.get("state"), dict) and r["state"].get("pose") in ("stand", None) and not r["state"].get("prop") and not r["state"].get("hand") and r["state"].get("view") != "back" else r for r in runs]
    return out
# ------------------------------------------------------------------ selective focus (CB 2026-11-22, CB_RULES 12x)
# The renderer already blurred by SCENE DEPTH round a focus distance (characters never smeared, captions drawn after the blur), but a shot could not
# say what to focus on: the focus was the aim distance, then pulled to whatever stood nearest at the frame centre, and the blur strength was one
# number per film. Station keys now (baked into every camera frame, so the focus TRACKS a moving subject):
#   "focus": a cast name (his head), a prop name, a plan point [x, y, z], or "aim"     "focus_offset": metres added (+ = behind the target)
#   "dof": blur strength for this shot (0 = all sharp; the film's post.dof otherwise)
#   "focus_to": { "target": ..., "at": word or frame, "frames": 12 }   a timed focus transfer to another subject (eased)
# With film.json "quality": "production" every shot gets a focus on its "subject" and a strength by framing (restrained on wide establishing views,
# stronger on close faces, hands, letters and inserts). Older films keep the old automatic focus.
DOF_BY_FRAMING = {"W": .45, "P": .45, "M": 1.0, "C": 1.5, "O": 1.7}
def _focus_point(F, perf, target, f):
    if isinstance(target, list) and len(target) == 3: return target
    if isinstance(target, str) and target.startswith("vehicle:"):   # HERO VEHICLE FOCUS (2026-11-22): "focus": "vehicle:<id>" = the vehicle's baked centre on that frame
        B = (F.get("_VB") or {}).get(target[8:]); Fr = (B or {}).get("frames") or []
        if Fr: p = Fr[max(0, min(len(Fr) - 1, f))]["pos"]; return [p[0], p[1], p[2] + .6]
        return None
    if isinstance(target, str) and target in (F.get("props") or {}): return (F["props"][target] or {}).get("pos")
    if isinstance(target, str) and target in (F.get("cast") or {}) and target in (perf or {}):
        st = perf_at(perf[target], f); p = st.get("pos") if st else None
        if p: return [p[0], p[1], p[2] + float((F["cast"][target] or {}).get("height", 1.6)) * .85]
    return None
def apply_focus(F, cam, perf):
    takes = F.get("takes", []); prod = F.get("quality") == "production"; base = float(((F.get("post") or {}) if isinstance(F.get("post"), dict) else {}).get("dof", .3))
    by_id = {str(tk.get("id") or "t%d" % k): tk for k, tk in enumerate(takes)}
    for c in cam:
        tk = by_id.get(str(c.get("take"))); st = (tk or {}).get("stations", [])[c.get("station", 0)] if tk and c.get("station") is not None and c.get("station") < len(tk.get("stations", [])) else None
        if not st: continue
        tgt = st.get("focus") or (((st.get("must_see") if isinstance(st.get("must_see"), (str, list)) else None) or st.get("subject")) if prod else None); ft = st.get("focus_to")   # the must-see wins over the subject
        if isinstance(ft, dict):
            try: a0 = fr(F, ft["at"]); n = max(1, int(ft.get("frames", 12)))
            except Exception: a0 = None
            if a0 is not None and c["f"] >= a0:
                p0 = _focus_point(F, perf, tgt, c["f"]) if tgt and tgt != "aim" else None; p1 = _focus_point(F, perf, ft.get("target"), c["f"]); u = min(1.0, (c["f"] - a0) / float(n)); u = u * u * (3 - 2 * u)
                d0 = vlen(vsub(p0, c["pos"])) if p0 else vlen(vsub(c["aim"], c["pos"])); d1 = vlen(vsub(p1, c["pos"])) if p1 else d0
                c["focus"] = round(d0 + (d1 - d0) * u + float(st.get("focus_offset", 0)), 3); c["focus_lock"] = 1
        if "focus" not in c and tgt:
            p = c["aim"] if tgt == "aim" else _focus_point(F, perf, tgt, c["f"])
            if p: c["focus"] = round(vlen(vsub(p, c["pos"])) + float(st.get("focus_offset", 0)), 3); c["focus_lock"] = 1
        if st.get("crisp"): c["dof"] = 0.0; c["bloom"] = 0.0   # "crisp": true = a hero close: no depth-of-field blur, no bloom over paint highlights (opt-in)
        elif st.get("dof") is not None: c["dof"] = float(st["dof"])
        elif prod: c["dof"] = round(base * DOF_BY_FRAMING.get(st.get("framing", "M"), 1.0), 3)
        if st.get("bloom") is not None and not st.get("crisp"): c["bloom"] = float(st["bloom"])
    return cam
# ------------------------------------------------------------------ camera library effects (2026-11-23, tools/camera_moves.py)
# Opt-in station keys; a film without them bakes exactly as before.
#   "handheld": amp (1 = a calm documentary operator)  small breathing drift on position, aim and roll, on this station's rest and the flight out of it
#   "dolly_zoom": true   on the LANDING station: during the flight into it the lens changes with the distance, so the subject keeps its size (vertigo)
#   "dof_from": {"amount": 3, "frames": 30, "focus_from": .25}   the rest opens out of focus and sharpens onto the planned focus (reveal from blur)
#   "blur_all": true     depth of field also softens characters on this station (rack focus between people); the Rick default keeps them crisp
#   "fisheye": 0-1, "peephole": radius (.2-.35)   passed to the renderer (film.js final pass)
def _hh(f, seed, rates):
    return sum(math.sin(f * r + seed * (i + 1) * 1.7) / (i + 1) for i, r in enumerate(rates))
def apply_camera_fx(F, cam):
    takes = F.get("takes", []); by_id = {str(tk.get("id") or "t%d" % k): tk for k, tk in enumerate(takes)}
    def st_of(c, k=0):
        tk = by_id.get(str(c.get("take"))); S = (tk or {}).get("stations", []); j = c.get("station")
        if j is None or j + k < 0 or j + k >= len(S): return None
        return S[j + k]
    seg = {}                                                   # dolly zoom: the frames of each flight into a "dolly_zoom" station
    for i, c in enumerate(cam):
        st = st_of(c)
        if not st: continue
        for key in ("fisheye", "peephole"):
            if st.get(key): c[key] = float(st[key])
        if st.get("blur_all"): c["blur_all"] = 1.0
        hh = st.get("handheld")
        if hh:
            a = float(hh if not isinstance(hh, bool) else 1.0); f = c["f"]
            c["pos"] = [round(c["pos"][0] + .018 * a * _hh(f, 1, (.11, .27, .53)), 4), round(c["pos"][1] + .012 * a * _hh(f, 2, (.09, .23)), 4), round(c["pos"][2] + .014 * a * _hh(f, 3, (.13, .31, .61)), 4)]
            c["aim"] = [round(c["aim"][0] + .03 * a * _hh(f, 4, (.07, .19, .41)), 4), round(c["aim"][1], 4), round(c["aim"][2] + .025 * a * _hh(f, 5, (.08, .21, .47)), 4)]
            c["roll"] = round(c.get("roll", 0.0) + .55 * a * _hh(f, 6, (.06, .17)), 3)
        nx = st_of(c, 1)
        if c.get("state") == "travel" and nx and nx.get("dolly_zoom"): seg.setdefault((c.get("take"), c.get("station")), []).append(i)
        df = st.get("dof_from")
        if df and c.get("state") == "rest":
            d = df if isinstance(df, dict) else {}; first = next((q for q in range(i, -1, -1) if cam[q].get("take") != c.get("take") or cam[q].get("station") != c.get("station") or cam[q].get("state") != "rest"), -1) + 1
            n = max(1, int(d.get("frames", 30))); u = min(1.0, (c["f"] - cam[first]["f"]) / float(n)); u = u * u * (3 - 2 * u)
            if u < 1.0:
                tgt = c.get("focus") or vlen(vsub(c["aim"], c["pos"])); f0 = float(d.get("focus_from", .25)); base = float(c.get("dof", ((F.get("post") or {}) if isinstance(F.get("post"), dict) else {}).get("dof", .3)))
                c["focus"] = round(f0 + (tgt - f0) * u, 3); c["focus_lock"] = 1; c["dof"] = round(float(d.get("amount", 3.0)) * (1 - u) + base * u, 3)   # the WORLD sharpens; characters are never blurred (CB 2026-11-24)
    for idx in seg.values():
        c0 = cam[idx[0] - 1] if idx[0] > 0 else cam[idx[0]]; d0 = max(.05, vlen(vsub(c0["aim"], c0["pos"]))); l0 = c0["lens"]
        for q in idx + [idx[-1] + 1] if idx[-1] + 1 < len(cam) and cam[idx[-1] + 1].get("take") == cam[idx[0]].get("take") else idx:
            c = cam[q]; c["lens"] = round(l0 * vlen(vsub(c["aim"], c["pos"])) / d0, 2); c["fov_v"] = round(fov_v(c["lens"]), 2)
    return cam
# ------------------------------------------------------------------ vehicle cameras (CB 2026-11-22, CB_RULES 12y)
# station "mount": { "vehicle": id, "offset": [right, forward, up] (m, in the vehicle), "look": [r, f, u] | "ahead", "inherit": 0.4 }
#   an ONBOARD camera: it rides the vehicle and takes a restrained share of its pitch and roll, plus a fine vibration that grows with speed
#   (never a full-screen shake of its own).
# station "follow": { "vehicle": id, "offset": [right, back, up] (m, in the vehicle's heading only), "lag": frames, "aim_up": 0.8, "from": [x, y, z] (opt-in: a fixed camera that PANS with the vehicle) }
#   a TRACKING / PURSUIT camera: it keeps its place relative to the vehicle's heading, a few frames behind it.
def _vbasis(R, k=1.0):
    y, p, r = math.radians(R["yaw"]), math.radians(R.get("pitch", 0) * k), math.radians(R.get("roll", 0) * k)
    fw = [math.cos(y), math.sin(y), 0.0]; rt = [math.sin(y), -math.cos(y), 0.0]; up = [0.0, 0.0, 1.0]
    fw2 = vadd(vmul(fw, math.cos(p)), vmul(up, math.sin(p))); up2 = vsub(vmul(up, math.cos(p)), vmul(fw, math.sin(p)))
    rt2 = vadd(vmul(rt, math.cos(r)), vmul(up2, math.sin(r))); up3 = vsub(vmul(up2, math.cos(r)), vmul(rt, math.sin(r)))
    return fw2, rt2, up3
VEH_LEN = {"amphi": 4.4, "car": 4.3, "van": 4.8, "bus": 11, "truck": 7, "bicycle": 1.8, "motorcycle": 2.1, "boat": 6, "train": 14, "tram": 12, "coaster": 2.6, "helicopter": 11, "plane": 12, "spacecraft": 9, "rocket": 8}
def vehicle_fill(F, cam, VB):
    """ASSET-QUALITY FRAME GATE (CB 2026-11-22, CB_RULES 12z): a vehicle whose asset stage (tools/asset_check.py) is not "production" may not fill
    the frame. -> ["vehicle a (kit:car, blockout): 41 % of the width at f120", ...]"""
    import asset_check as AQ
    bad = []
    for V in F.get("vehicles") or []:
        vid = str(V.get("id")); B = VB.get(vid)
        if not B: continue
        key = AQ.key_of(V); st = AQ.stage(key, F.get("_dir"))   # a film's own model resolves in its folder, like vehicles.mjs
        if st == "production" or st == "set model": continue
        L = float((V.get("look") or {}).get("length", VEH_LEN.get(V.get("type"), 4.5))); worst = (0, None)
        for f, R in enumerate(B["frames"]):
            if f >= len(cam): continue
            p = R["pos"]; y = math.radians(R.get("yaw", 0)); dx, dy = math.cos(y) * L / 2, math.sin(y) * L / 2; h = max(1.2, L * .3)
            pts = [project(cam[f], q) for q in ([p[0] + dx, p[1] + dy, p[2]], [p[0] - dx, p[1] - dy, p[2]], [p[0] + dx, p[1] + dy, p[2] + h], [p[0] - dx, p[1] - dy, p[2] + h], [p[0], p[1], p[2] + h * .5])]
            pts = [q for q in pts if q]
            if len(pts) < 2: continue
            xs = [min(1, max(0, q[0])) for q in pts]; ys = [min(1, max(0, q[1])) for q in pts]
            if not any(0 < q[0] < 1 and 0 < q[1] < 1 for q in pts): continue
            fill = max((max(xs) - min(xs)) / .25, (max(ys) - min(ys)) / .35)
            if fill > worst[0]: worst = (fill, f, max(xs) - min(xs), max(ys) - min(ys))
        if worst[0] > 1: bad.append("vehicle %s (%s, %s): %d %% of the width, %d %% of the height at f%d" % (vid, key, st, round(worst[2] * 100), round(worst[3] * 100), worst[1]))
    return bad
def apply_vehicle_cameras(F, cam, VB):
    if not VB: return cam
    takes = F.get("takes", []); by_id = {str(tk.get("id") or "t%d" % k): tk for k, tk in enumerate(takes)}
    for c in cam:
        tk = by_id.get(str(c.get("take"))); j = c.get("station")
        st = (tk or {}).get("stations", [])[j] if tk and j is not None and j < len(tk.get("stations", [])) else None
        if not st or c.get("state") != "rest": continue
        mt = st.get("mount") or (st.get("follow") if isinstance(st.get("follow"), dict) else None); V = VB.get(str((mt or {}).get("vehicle"))) if mt else None   # "follow": "<cast name>" is the older walker tracking
        if not V: continue
        f = c["f"]
        if st.get("mount"):
            R = V["frames"][min(f, len(V["frames"]) - 1)]; k = float(mt.get("inherit", .4)); fw, rt, up = _vbasis(R, k); o = mt.get("offset", [0, 0, 1.2]); p = R["pos"]
            vib = .004 * min(1.0, abs(R.get("speed", 0)) / 10.0); jit = [vib * math.sin(f * 2.7), vib * math.sin(f * 3.9 + 1), vib * math.sin(f * 5.3 + 2)]
            pos = vadd(vadd(vadd(vadd(p, vmul(rt, o[0])), vmul(fw, o[1])), vmul(up, o[2])), jit)
            lk = mt.get("look", "ahead"); aim = vadd(pos, vmul(fw, 10)) if lk == "ahead" else vadd(vadd(vadd(p, vmul(rt, lk[0])), vmul(fw, lk[1])), vmul(up, lk[2]))
            c["pos"] = [round(x, 4) for x in pos]; c["aim"] = [round(x, 4) for x in aim]; c["roll"] = round(R.get("roll", 0) * k, 3); c["onboard"] = str(mt.get("vehicle"))
        else:
            lag = int(mt.get("lag", 4)); R = V["frames"][max(0, min(f - lag, len(V["frames"]) - 1))]; R0 = V["frames"][min(f, len(V["frames"]) - 1)]
            y = math.radians(R["yaw"]); fw = [math.cos(y), math.sin(y), 0.0]; rt = [math.sin(y), -math.cos(y), 0.0]; o = mt.get("offset", [0, 6, 2.5])
            pos = vadd(vadd(vadd(R["pos"], vmul(rt, o[0])), vmul(fw, -o[1])), [0, 0, o[2]]); aim = vadd(R0["pos"], [0, 0, float(mt.get("aim_up", .8))])
            if mt.get("from"): pos = list(mt["from"])   # OPT-IN (2026-11-22, flood-getaway): a PANNING camera: stands at "from" (plan), only its aim tracks the vehicle
            c["pos"] = [round(x, 4) for x in pos]; c["aim"] = [round(x, 4) for x in aim]; c["roll"] = 0.0
    # TRAVELS BETWEEN VEHICLE STATIONS (2026-11-22, flood-getaway): before, only RESTS were moved with the vehicle, so a travel from or to a
    # follow / mount station flew from or to the [0,0,0] placeholder (2000+ px/f). Now a travel blends the two stations' poses, each one evaluated
    # at the travel's own frame (a vehicle station moves with the vehicle), eased in and out.
    def pose(st, f):
        mt = st.get("mount") or (st.get("follow") if isinstance(st.get("follow"), dict) else None); V = VB.get(str((mt or {}).get("vehicle"))) if mt else None
        if not V: return list(st["pos"]), list(st["aim"])
        if st.get("mount"):
            R = V["frames"][min(f, len(V["frames"]) - 1)]; fw, rt, up = _vbasis(R, float(mt.get("inherit", .4))); o = mt.get("offset", [0, 0, 1.2]); p = R["pos"]
            pos = vadd(vadd(vadd(p, vmul(rt, o[0])), vmul(fw, o[1])), vmul(up, o[2])); lk = mt.get("look", "ahead")
            return pos, (vadd(pos, vmul(fw, 10)) if lk == "ahead" else vadd(vadd(vadd(p, vmul(rt, lk[0])), vmul(fw, lk[1])), vmul(up, lk[2])))
        lag = int(mt.get("lag", 4)); R = V["frames"][max(0, min(f - lag, len(V["frames"]) - 1))]; R0 = V["frames"][min(f, len(V["frames"]) - 1)]
        y = math.radians(R["yaw"]); fw = [math.cos(y), math.sin(y), 0.0]; rt = [math.sin(y), -math.cos(y), 0.0]; o = mt.get("offset", [0, 6, 2.5])
        return (list(mt["from"]) if mt.get("from") else vadd(vadd(vadd(R["pos"], vmul(rt, o[0])), vmul(fw, -o[1])), [0, 0, o[2]])), vadd(R0["pos"], [0, 0, float(mt.get("aim_up", .8))])
    i = 0
    while i < len(cam):
        c = cam[i]
        if c.get("state") != "travel": i += 1; continue
        k = i
        while k + 1 < len(cam) and cam[k + 1].get("state") == "travel" and cam[k + 1].get("take") == c.get("take") and cam[k + 1].get("station") == c.get("station"): k += 1
        tk = by_id.get(str(c.get("take"))); j = c.get("station"); S = (tk or {}).get("stations", [])
        if tk and j is not None and j + 1 < len(S):
            a, b = S[j], S[j + 1]; veh = any(s.get("mount") or isinstance(s.get("follow"), dict) for s in (a, b))
            if veh:
                for q in range(i, k + 1):
                    u = (q - i + 1) / float(k - i + 2); u = u * u * (3 - 2 * u); f = cam[q]["f"]; pa, aa = pose(a, f); pb, ab = pose(b, f)
                    cam[q]["pos"] = [round(x, 4) for x in vlerp(pa, pb, u)]; cam[q]["aim"] = [round(x, 4) for x in vlerp(aa, ab, u)]; cam[q]["roll"] = 0.0
                    if a.get("mount") and b.get("mount") and a["mount"].get("vehicle") == b["mount"].get("vehicle"): cam[q]["onboard"] = str(a["mount"].get("vehicle"))
        i = k + 1
    return cam
def write(F, R, cam, perf, sp):
    out = os.path.join(F["_dir"], "out", "plan"); os.makedirs(out, exist_ok=True)
    import vehicles as VEH; VB, _vb = VEH.bake(F, fr, len(cam)); cam = apply_vehicle_cameras(F, cam, VB)   # vehicles (tools/vehicles.py) and the cameras that ride or follow them
    json.dump(VB, open(os.path.join(out, "vehicles_baked.json"), "w"))
    F["_VB"] = VB; cam = apply_focus(F, cam, perf); F.pop("_VB", None)
    cam = apply_camera_fx(F, cam)                                                                                              # camera library effects (handheld, dolly zoom, blur reveal, fisheye)                                                             # selective focus per shot (tracking, transfers, strength by framing)
    json.dump(dict(fps=F["fps"], size=F.get("size", [1080, 1920]), stations=stations_table(F, cam), frames=cam), open(os.path.join(out, "camera_baked.json"), "w"))
    json.dump(_stand_moves(F, perf), open(os.path.join(out, "performance_baked.json"), "w"))
    json.dump([{k: h[k] for k in ("who", "f0", "f1", "at", "hand", "contact", "until", "grip") if k in h} for h in F.get("hand_at", [])], open(os.path.join(out, "hand_baked.json"), "w"))   # EVERY hand target, also those made from "actions" and "marks" (2026-11-22: before, only film.json's own hand_at reached the renderer, so planned grips never happened)
    json.dump(F.get("_marks", []), open(os.path.join(out, "marks_baked.json"), "w"))                 # "marks": contact-driven surface actions (marks.mjs)
    json.dump(bake_body(F, len(cam))[0] or {}, open(os.path.join(out, "body_baked.json"), "w"))                # "movement": the body layer (film.js + body_layer.mjs)
    json.dump(bake_changes(F)[0], open(os.path.join(out, "changes_baked.json"), "w"))            # "changes": the story shows on the body (film.js withLook)
    ev = sorted([dict(dict(t=round(fr(F, s["at"]) / float(F["fps"]), 3), name=s["name"], gain=s.get("gain", 0) + PERSPECTIVE_DB.get(s.get("perspective"), 0)), **{k: s[k] for k in ("material", "phase", "perspective") if s.get(k)}) for s in F.get("sound", [])], key=lambda e: e["t"])
    if F.get("quiet"): json.dump([dict(t=round(fr(F, q["at"]) / float(F["fps"]), 3), s=q.get("s", 0.6), why=q.get("why", "")) for q in F["quiet"]], open(os.path.join(out, "sound_quiet.json"), "w"), indent=1)
    json.dump(ev, open(os.path.join(out, "sound_events.json"), "w"), indent=1)
    json.dump(dict(gates=R, speed=[round(s, 2) for s in sp]), open(os.path.join(out, "plan_report.json"), "w"))
    fails = sum(r["status"] == "FAIL" for r in R); warns = sum(r["status"] == "WARN" for r in R)
    L = ["# Plan check: %s" % F.get("title", ""), "", "Camera idea: **%s**. %s" % (F.get("camera_idea", {}).get("name", "none named"), F.get("camera_idea", {}).get("why", "")), "",
         "%d gates: %d pass, %d warn, %d fail. %d frames, %.1f s, %d takes." % (len(R), len(R) - fails - warns, warns, fails, len(cam), len(cam) / float(F["fps"]), len(F["takes"])), "",
         "| | Gate | Value | Target | Fix |", "|-|-|-|-|-|"]
    for r in R: L.append("| %s | %s: %s | %s | %s | %s |" % (r["status"], r["group"], r["name"], r["value"], r["target"], r["fix"]))
    open(os.path.join(out, "plan_report.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    return out, fails, warns

if __name__ == "__main__":
    mode, path = sys.argv[1], sys.argv[2]; F = load(path)
    if mode == "bake":
        cam, _ = bake_camera(F); perf = F["_perf"]; out, _, _ = write(F, [], cam, perf, screen_speed(cam)); print("baked", len(cam), "frames ->", out)
        for w in F.get("_cam_warn", []): print("  WARN camera v2:", w)
        sys.exit(0)
    if mode == "match":        # THE AUTOMATIC CHECK AGAINST A REFERENCE FRAME (2026-11-23, rick-match: four rounds were judged by eye after a render; each caught one thing and missed the next)
        # python tools/film_plan.py match <film.json> <frame> <cast> "u,v,width%" ["x,y,z=u,v" ...]   u, v = his head centre in the picture (% across, % down), width% = his head's width in % of the frame width;
        # further pairs = a point of the set and where it sits in his picture. Exit 1 when the head is more than 4 % off or its size more than 12 % off, or a point more than 4 % off. Run it BEFORE the first render.
        cam, _ = bake_camera(F); perf = F["_perf"]; f = max(0, min(len(cam) - 1, int(sys.argv[3]))); c = cam[f]; who = sys.argv[4]; bad = 0
        if who not in perf or who not in (F.get("cast") or {}): print("match: no cast member " + who); sys.exit(2)
        u_, v_, w_ = [float(x) / 100.0 for x in sys.argv[5].split(",")]; st_ = perf_at(perf[who], f); hc_, tp_, sit_ = person_head(F, st_, who); q = project(c, hc_)
        print("frame %d  take %s  camera %s -> %s  lens %s mm   %s is %s" % (f, c.get("take"), c["pos"], c["aim"], c.get("lens"), who, "SEATED (seat %s)" % st_.get("seat") if sit_ else "standing"))
        if not q: print("  the head is BEHIND the camera"); sys.exit(1)
        ppm = (0.5 / math.tan(math.radians(c["fov_v"]) / 2)) * PXH / q[2]; ow = (float(F["cast"][who].get("height", 1.7)) / float(F["cast"][who].get("heads_tall", 2.9))) * ppm / PXW
        dx, dy, ds = q[0] - u_, q[1] - v_, ow / w_; okh = abs(dx) <= .04 and abs(dy) <= .04 and abs(ds - 1) <= .12; bad += 0 if okh else 1
        print("  head    his x %.0f %% y %.0f %% width %.0f %%   ours x %.0f %% y %.0f %% width %.0f %%   -> %s" % (100 * u_, 100 * v_, 100 * w_, 100 * q[0], 100 * q[1], 100 * ow, "OK" if okh else "OFF"))
        if not okh:
            if abs(ds - 1) > .12: print("          size: ours is %.2f x his: put the person %.2f m from the lens instead of %.2f m (or change the lens by the same factor)" % (ds, q[2] * ds, q[2]))
            if abs(dx) > .04 or abs(dy) > .04: print("          place: move the person %.2f m to screen-%s and %.2f m %s (or turn the camera the other way by as much)" % (abs(dx) * PXW / ppm, "left" if dx > 0 else "right", abs(dy) * PXH / ppm, "up" if dy > 0 else "down"))
        for a_ in sys.argv[6:]:
            try: w3, i2 = a_.split("="); P_ = [float(x) for x in w3.split(",")]; t_ = [float(x) / 100.0 for x in i2.split(",")]
            except ValueError: print("  %s: write a point as x,y,z=u,v" % a_); continue
            q2 = project(c, P_)
            if not q2: print("  %-22s BEHIND the camera -> OFF" % w3); bad += 1; continue
            ok2 = abs(q2[0] - t_[0]) <= .04 and abs(q2[1] - t_[1]) <= .04; bad += 0 if ok2 else 1
            print("  %-22s his x %.0f %% y %.0f %%   ours x %.0f %% y %.0f %%   -> %s" % (w3, 100 * t_[0], 100 * t_[1], 100 * q2[0], 100 * q2[1], "OK" if ok2 else "OFF"))
        print("MATCH (by the plan): " + ("PASS" if not bad else "FAIL (%d off)" % bad))
        print("  THE PLAN IS NOT THE PICTURE: a seat snaps the card to the furniture and a card tips back to a camera that looks down (up to .35 m). MEASURE the drawn head:")
        print("    node templates/threejs_film/render_gpu.mjs <film.json> --heads %s:%d --head-ref \"%s\"   then   python tools/cam_match.py head --cam ... --head ... --measured ... --pos ...   gives the move" % (who, f, sys.argv[5])); sys.exit(1 if bad else 0)
    if mode == "where":        # WHERE A POINT LANDS IN THE PICTURE (2026-11-23, tier-stills: six render rounds went on placing things by eye)
        # python tools/film_plan.py where <film.json> <frame> "x,y,z" [<cast name> | "x,y,z" ...]   -> for each: its place in the frame, in or out,
        # its distance, and how many picture pixels one metre is there (720 x 1280). Also the edges of the frame on the ground at that distance.
        cam, _ = bake_camera(F); perf = F["_perf"]; f = max(0, min(len(cam) - 1, int(sys.argv[3]))); c = cam[f]
        print("frame %d  take %s  place %s  camera %s -> %s  lens %s mm" % (f, c.get("take"), c.get("place"), c["pos"], c["aim"], c.get("lens")))
        for a_ in sys.argv[4:]:
            if a_ in (F.get("cast") or {}) and a_ in perf: st_ = perf_at(perf[a_], f); P_, _top, _sit = person_head(F, st_, a_); nm_ = a_ + (" (head, seated)" if _sit else " (head)")
            else:
                try: P_ = [float(v) for v in a_.split(",")]; nm_ = a_
                except ValueError: print("  %s: not a cast member and not x,y,z" % a_); continue
            q = project(c, P_)
            if not q: print("  %-22s BEHIND the camera" % nm_); continue
            x_, y_, z_ = q; inside = 0 <= x_ <= 1 and 0 <= y_ <= 1; ppm = (0.5 / math.tan(math.radians(c["fov_v"]) / 2)) * PXH / z_
            side = ("left of the frame" if x_ < 0 else "right of the frame" if x_ > 1 else "above the frame" if y_ < 0 else "below the frame")
            print("  %-22s %s  x %.0f %%  y %.0f %% (from the top)  %.2f m away  1 m = %.0f px (%.0f %% of the width)%s" % (nm_, "IN FRAME" if inside else "OUT: " + side, 100 * x_, 100 * y_, z_, ppm, 100 * ppm / PXW,
                  "  CAPTION BAND" if inside and CAPTION_BAND[0] <= y_ <= CAPTION_BAND[1] else ""))
            if a_ in (F.get("cast") or {}) and a_ in perf:   # HOW BIG THE PERSON IS IN THE PICTURE (2026-11-23, rick-match: the reference people fill about half the frame height with a head a third of its width; ours stood far off in a real-size room)
                st_ = perf_at(perf[a_], f); Hc_ = float(F["cast"][a_].get("height", 1.7)); ht_ = float(F["cast"][a_].get("heads_tall", 2.9)); _hc, _tp, _sit = person_head(F, st_, a_); top_ = project(c, _tp); bot_ = project(c, [_tp[0], _tp[1], 0.0] if _sit else st_["pos"])
                if top_ and bot_: print("  %-22s body from %.0f %% to %.0f %% down the frame = %.0f %% of its height; head about %.0f %% of the frame WIDTH (reference people: body 50-60 %%, head 30-38 %%)" % (a_ + " (size)", 100 * top_[1], 100 * bot_[1], 100 * (bot_[1] - top_[1]), 100 * (Hc_ / ht_) * (0.5 / math.tan(math.radians(c["fov_v"]) / 2)) * PXH / top_[2] / PXW))
        sys.exit(0)
    if mode == "flights":      # show what each "flights" entry becomes: its pass points, its landing, and how the camera really flies it
        cam, takes = bake_camera(F); sp = screen_speed(cam)
        for b_ in F.get("_flight_bad") or []: print("FAIL", b_)
        for tk in takes:
            ids = sorted({s["_flight"] for s in tk["_S"] if s.get("_flight") is not None}, key=str)
            for fid in ids:
                St = [s for s in tk["_S"] if s.get("_flight") == fid]; ld = St[-1]; a_ = ld["_arrive"] - ld.get("_tv", 0); v = [sp[i] for i, c in enumerate(cam) if a_ <= c["f"] <= ld["_arrive"]]
                print("flight %s (%s) in take %s: f%d-f%d = %.1f s, %d pass points, peak %.0f px/f, typical %.1f px/f" % (fid, ld.get("move") or "no move named", tk.get("id", "t%d" % tk["_i"]), a_, ld["_arrive"], (ld["_arrive"] - a_) / float(F["fps"]), len(St) - 1, max(v or [0]), pct(v, 50) if v else 0))
                if max(v or [0]) > D2["peak"] * 1.15: print("   FAST: peak %.0f px/f, the kit flies about %d: start the flight earlier (\"from\") or land later; about %.1f s would do" % (max(v), D2["peak"], (ld["_arrive"] - a_) / float(F["fps"]) * max(v) / D2["peak"]))
                for s in St: print("   %-7s f%-5d pos %s aim %s lens %s %s" % ("LAND" if s is ld else "pass", s["_at"], s["pos"], s["aim"], s.get("lens"), s.get("framing")))
        for w in F.get("_cam_warn", []): print("  note:", w)
        sys.exit(1 if F.get("_flight_bad") else 0)
    R, cam, perf, sp = check(F)
    # LEAN DEFAULT 2026-11-17 (CB_RULES 11a step 0 and 11a2 guards): `--window a-b` adds the camera-smoothness check for ONE stretch BEFORE its first render:
    # the plan's predicted screen speed inside frames a-b (cut frames left out), p90 <= 22 px/f (FAIL above) and peak <= 26 px/f (WARN above: a planned whip may pass it).
    # The whole-stretch bands above can PASS while one window is too fast (lean r1: plan p90 17.9 for the stretch, cam_track 33.2 on the window). cam_track on the render stays the guard.
    if "--window" in sys.argv:
        wa, wb = [int(x) for x in sys.argv[sys.argv.index("--window") + 1].split("-")]
        wv = [sp[i] for i in range(max(0, wa), min(len(cam) - 1, wb) + 1) if not cam[i]["cut"]]
        if wv:
            w90, wpk = pct(wv, 90), max(wv)
            R.append(dict(group="camera", name="WINDOW f%d-%d speed p90 px/f (plan estimate)" % (wa, wb), value=round(w90, 1), status="PASS" if w90 <= 22 else "FAIL", target="<= 22 (lean default; old traffic lights 21.8 measured)", fix="" if w90 <= 22 else "fewer stations, longer holds, no travel overrides, smaller lens changes in the window"))
            R.append(dict(group="camera", name="WINDOW f%d-%d speed peak px/f (plan estimate)" % (wa, wb), value=round(wpk, 1), status="PASS" if wpk <= 26 else "WARN", target="<= 26 outside a planned whip", fix="" if wpk <= 26 else "give the fastest travel more frames or less distance (or mark it whip: true)"))
            # CAMERA FLOOR (CB 2026-11-19 "Yes, all six", CB_RULES 11f): the plan only WARNS (the model reads the far backdrop and under-reads close and low
            # moves: firecracker v1 S1 plan 0.64 against 1.9 measured); run_stretch.sh FAILS the same floor on the rendered stretch with film_motion.py.
            w50 = pct(wv, 50); wst = 100.0 * sum(1 for x in wv if x < 0.7) / len(wv)
            okf = w50 >= 1.5 and wst <= 28.8
            R.append(dict(group="camera", name="WINDOW f%d-%d camera floor: speed median px/f / dead still %% (plan estimate)" % (wa, wb), value="%.2f / %.0f" % (w50, wst), status="PASS" if okf else "WARN", target="median >= 1.5 and dead still <= 28.8 (Rick 10 s windows; the render check FAILS it)", fix="" if okf else "the camera is parked: let every rest push and slide (no creep 0 without a drift), follow what the voice names with a travel, link places with a move"))
        # CB_RULES 11f / 11p5 / 11m3 (2026-11-19) for ONE stretch: its cuts, its close-up moments and its angles
        fps_ = F["fps"]; wl = (min(len(cam) - 1, wb) - max(0, wa) + 1) / float(fps_)
        wc = sum(1 for i in range(max(1, wa), min(len(cam) - 1, wb) + 1) if cam[i]["cut"] and not cam[i].get("soft")); wc10 = 10.0 * wc / max(1e-6, wl)
        R.append(dict(group="camera", name="WINDOW f%d-%d cuts per 10 s" % (wa, wb), value=round(wc10, 2), status="PASS" if wc10 <= 1.0 or wc <= 1 else "FAIL", target="<= 1 per 10 s (11f)", fix="" if wc10 <= 1.0 or wc <= 1 else "join the takes: one flying take per place"))
        wcl = [r_ for r_ in F.get("_closeups", []) if r_[1] >= wa and r_[0] <= wb]
        R.append(dict(group="framing", name="WINDOW f%d-%d close-up moments" % (wa, wb), value=len(wcl), status="PASS" if wcl or wl < 8 else "WARN", target=">= 1 in a stretch of 8 s+ (2-3 per 30 s, 11p5)", fix="" if wcl or wl < 8 else "push in to a head of 20-30 % on the feeling word of this stretch"))
        wp = F.get("_pitch", [])[max(0, wa):wb + 1]
        if wp: R.append(dict(group="camera", name="WINDOW f%d-%d angles HIGH/LOW %%" % (wa, wb), value="%d/%d" % (round(100.0 * sum(a_ < -8 for a_ in wp) / len(wp)), round(100.0 * sum(a_ > 3 for a_ in wp) / len(wp))), status="PASS", target="report (the whole film needs HIGH >= 15, LOW >= 7)", fix=""))
    out, fails, warns = write(F, R, cam, perf, sp)
    if PROF.note(F["_dir"]): print(PROF.note(F["_dir"]))
    for r in R: print("  %-4s %-8s %-58s %-14s target %s%s" % (r["status"], r["group"], r["name"], r["value"], r["target"], ("\n         FIX: " + r["fix"]) if r["fix"] else ""))
    print("RESULT: %d FAIL, %d WARN of %d gates. Baked files and plan_report.md in %s" % (fails, warns, len(R), out))
    sys.exit(1 if fails else 0)
