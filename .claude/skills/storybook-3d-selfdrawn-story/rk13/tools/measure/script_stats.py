"""SCRIPT AND VOICE CHECK for one film (CB 2026-11-19, "ok please fix these mention issue all and update the full rule": gaps 2 and 8
of the Rick comparison). CB_RULES 11e6 (length and pace) and 11k (story devices). Any FAIL blocks the story gate and the final.

  python tools/measure/script_stats.py episodes/<film> [--words voice/words.json] [--length 60] [--json out.json]

Reads <film>/voice/words.json (the take as whisper heard it; never trimmed), INTAKE.md (LENGTH), SCRIPT.md and PICTURE_PLAN.md.

  PACE       words / (last word end - first word start). Rick's 8 newest films 3.48-3.92 words/s (median 3.71); ours 2.74-3.40 (median 3.05).
             PASS 3.45-3.90, WARN 3.30-3.45 or 3.90-4.05, FAIL outside. Reach it with the Fish speed and the delivery (CB_RULES 11e6),
             never by cutting the take (CB: never trim; voice_pauses.py only shortens true silence).
  WORDS      for the LENGTH in INTAKE.md: 30 s 105-120 (CB 2026-11-25: room for two ladder rounds), 60 s 215-225, 90 s 320-335. WARN outside.
  SENTENCES  median words per sentence (Rick 13.5 mean over 30, ours 7-13: every sentence end is a pause): WARN under 11.
  YOU SEE    ONCE, like Rick (11k2, CB 2026-11-21): right after the hook (2-20 %) or on the reveal (55-95 %); two only with
             "TWO YOU SEE: <reason>" in SCRIPT.md; three FAIL.
  THE SPINE (11y, CB 2026-11-25 "Yes, apply them"; references/studies/script_audit_2026-11-25.md). Header lines above "## Narration":
  LADDER     LADDER: "<opener 1>" / "<opener 2>" / ... the rounds that get worse, each found in the narration, in order, before the
             reveal: 30 s >= 2, 60 s >= 3, 90 s >= 4. FAIL.
  LEAK       ANSWER WORDS: <2-4 words that give the trick away>. The first one heard before 40 % of the words = FAIL.
  WAIT       more than one "Wait", or "Well, you see" anywhere = FAIL ("Wait" is optional: Rick 5 of 30 films).
  LANDING    the last sentence has a year, "today", "nowadays", "still call(ed)", "years later", "the rest is history",
             a percent or a call to action ("Subscribe ...": CB_RULES 1, Rick 0 of 30) = FAIL (11e2). "And that's how ..." is allowed: Rick ends 2 of 30 that way (11e4, legend-style).
  LAUGHS     LAUGH LINES: "<line>" / "<line>" ... found in the narration: 30 s >= 2, 60 s >= 3. FAIL for CLASSIC and COMEDY,
             WARN for the other profiles. The blind reader (tools/script_reader.py) confirms them.
  TIME       every time word (by sunset, three days, a full minute, months later, at noon ...) needs a time object from the set (11k4):
             one "TIME: <object>" in PICTURE_PLAN.md per time word. FAIL when there are fewer.
  MOCK       two "MOCK PROP: <prop>: <word>" in PICTURE_PLAN.md (11k3), unless SCRIPT.md says "NO MOCKER". FAIL.
  MECHANISM  one plan row with job MECHANISM (11k1) or "job": "mechanism" in film.json. FAIL.
  DARK       one stretch marked DARK in PICTURE_PLAN.md or "dark": true in film.json (11k5; the final's deep shade >= 0.40 proves it). FAIL.
Before the picture plan exists (01_STORY) run it with --script-only: PACE, WORDS, SENTENCES, YOU SEE and the time-word list only.
The old reference statistics (references/scripts) are kept as --references.
"""
import glob, json, os, re, statistics, sys
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile"); CB_RULES 11t
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)

TIME_RE = re.compile(r"\b(sunset|sunrise|sundown|dawn|dusk|noon|midday|midnight|tomorrow|yesterday|o'clock|deadline|"
                     r"(?:\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|few|several|full|whole)"
                     r"\s+(?:seconds?|minutes?|hours?|days?|nights?|weeks?|months?|years?|decades?|centuries?)|(?:days?|weeks?|months?|years?|hours?|minutes?)\s+later)\b", re.I)
LEN = {30: (105, 120), 60: (215, 225), 90: (320, 335)}


def read(p):
    return open(p, encoding="utf-8", errors="replace").read() if p and os.path.exists(p) else ""


SUPPLIED_RELAX = ("voice pace", "words for", "words per sentence", "hook line", '"You see"', "mock props", "mechanism shot", "dark stretch", "time words",
                  "ladder", "answer words", '"Wait"', "landing", "laugh lines")


# THE SPINE (11y, CB 2026-11-25): phrases written in SCRIPT.md headers, found again in the narration (whisper may differ a little)
_norm = lambda s: re.sub(r"[^a-z0-9' ]", " ", s.lower().replace("\u2019", "'")).split()
LADDER_NEED = {30: 2, 60: 3, 90: 4}
LAUGH_NEED = {30: 2, 60: 3, 90: 3}
LANDING_BAD = re.compile(r"\b(1[5-9]\d\d|20\d\d|today|nowadays|still call(?:s|ed)?|years? later|the rest is history|percent|subscribe|follow (?:us|me|for)|like and|comment below|link in)\b|%", re.I)   # a call to action: CB_RULES 1, Rick 0 of 30


def find_phrase(phrase, toks):
    """index (in toks) where the phrase starts, or -1; exact first, then the best window with at least 85 % of its words in order"""
    import difflib
    stem = lambda w: re.sub(r"(ing|ed|es|s)$", "", w) if len(w) > 4 else w          # "jog" / "jogs", "wonder" / "wondering"
    P = [stem(w) for w in _norm(phrase)]; toks = [stem(w) for w in toks]
    if not P: return -1
    for i in range(len(toks) - len(P) + 1):
        if toks[i:i + len(P)] == P: return i
    best, at = 0.0, -1
    for i in range(len(toks)):
        win = toks[i:i + len(P) + 2]
        got = sum(b.size for b in difflib.SequenceMatcher(None, P, win, autojunk=False).get_matching_blocks()) / len(P)
        if got > best: best, at = got, i
    return at if best >= 0.85 else -1


def header_list(full, key):
    m = re.search(r"(?mi)^%s:\s*(.+)$" % key, full)
    if not m: return None
    q = re.findall(r'"([^"]+)"', m.group(1))
    return q if q else [x.strip() for x in re.split(r"[/,;]", m.group(1)) if x.strip()]


def spine_rows(add, full, text, length, ep):
    toks = _norm(text); n = max(1, len(toks)); L = length if length in LADDER_NEED else 60
    ans = header_list(full, "ANSWER WORDS"); hits = []
    if ans is None:
        add("answer words (ANSWER WORDS: in SCRIPT.md)", "missing", "FAIL", "2-4 words that give the trick away, first heard at 40 % or later (11y5)",
            "write ANSWER WORDS: <the words that give it away> above ## Narration, then keep them out of the first 40 % (the stakes line gives the rule of the world, never the answer)")
    else:
        # one word: its first form heard ("shadow" finds "shadows"); several words: the whole phrase (2026-11-25: "more junk" matched "more pieces")
        at1 = lambda a: next((k for k, t in enumerate(toks) if t.startswith(_norm(a)[0])), -1) if len(_norm(a)) == 1 else find_phrase(a, toks)
        hits = [(100.0 * i / n, a) for a in ans if _norm(a) for i in [at1(a)] if i >= 0]
        first = min(hits) if hits else None
        st = "FAIL" if first and first[0] < 40 else "PASS" if first else "WARN"
        add("answer words: first heard, % of words", ("%.0f %% (%s)" % first) if first else "never heard", st, ">= 40 % (Rick's reveal sits at 61-94 %; 11y5)",
            "the answer leaked early: move '%s' to the reveal and give only the stakes (who is at risk, the rule of the world) up front" % (first[1] if first else ""))
    reveal = min(hits)[0] if hits else 90.0
    lad = header_list(full, "LADDER"); need = LADDER_NEED[L]
    if lad is None:
        add("ladder: rounds that get worse (LADDER: in SCRIPT.md)", "missing", "FAIL", ">= %d rounds for %d s, each opened by a time step (11y4)" % (need, L),
            "write LADDER: \"<opener>\" / \"<opener>\" with the words that open each round ('At seven minutes', 'By Friday', 'Race after race')")
    else:
        at = [100.0 * find_phrase(r, toks) / n if find_phrase(r, toks) >= 0 else None for r in lad]
        ok = [a for a in at if a is not None]; ordered = ok == sorted(ok) and all(a < reveal for a in ok)
        lost = [r for r, a in zip(lad, at) if a is None]
        st = "PASS" if len(ok) >= need and ordered and not lost else "FAIL"
        add("ladder: rounds found / in order before the reveal", "%d of %d / %s" % (len(ok), len(lad), "yes" if ordered else "no"), st, ">= %d for %d s (Rick 3-6 per film; 11y4)" % (need, L),
            ("not in the narration: " + "; ".join(lost) + ". " if lost else "") + "each round later, worse and more absurd than the one before, while the hero stays calm; all before the reveal")
    nw = len(re.findall(r"\bwait\b(?=[,.!?])", text, re.I)); wy = bool(re.search(r"\bwell,?\s+you see\b", text, re.I))
    add('"Wait" questions / "Well, you see"', "%d / %s" % (nw, "yes" if wy else "no"), "FAIL" if nw > 1 or wy else "PASS", "at most 1, optional (Rick: 5 of 30 films); never 'Well, you see' (11y5)",
        "cut the bridge question; Rick goes straight from the last round to 'You see, ...'")
    sents = [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if re.search(r"\w", s)]
    last = sents[-1] if sents else ""; bad = LANDING_BAD.search(last)
    add("landing: the last sentence", (last[:60] + "...") if len(last) > 60 else last, "FAIL" if bad else "PASS", "a picture that proves the hero right; no year, 'today', 'still called', 'years later', percent, call to action (11e2, 11y6)",
        "end on what the viewer SEES change (the buyer is him; nobody's laughing anymore); the fact goes into the reveal, the epilogue goes")
    lau = header_list(full, "LAUGH LINES"); needl = LAUGH_NEED[L]
    try: prof = PROF.resolve(ep)["name"]
    except Exception: prof = "classic"
    hard = prof in ("classic", "comedy")
    found = [x for x in (lau or []) if find_phrase(x, toks) >= 0]
    st = "PASS" if lau and len(found) >= needl and len(found) == len(lau) else ("FAIL" if hard else "WARN")
    add("laugh lines (LAUGH LINES: in SCRIPT.md), found", ("%d of %d" % (len(found), len(lau))) if lau is not None else "missing", st,
        ">= %d for %d s: the doubter's mock with a picture, one narrator exaggeration, one absurd detail (Rick about 3-5; 11y7)%s" % (needl, L, "" if hard else " [%s: guidance]" % prof),
        "a mock, not a warning ('Pal, the sun's free on the ground', not 'That'll kill him'); then the blind reader: python tools/script_reader.py make " + ep)
def checks(ep, words_p=None, length=None, script_only=False):
    """SUPPLIED MATERIAL (CB 2026-11-22): a user-approved supplied recording is not failed for differing from Rick's delivery speed, and a script
    the user wants used exactly is not failed for differing from the reference template: those rows become guidance (WARN, marked)."""
    rows = _checks(ep, words_p, length, script_only)
    try:
        sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); import brief as _BR
        B = _BR.load(ep, must=False) if os.path.exists(os.path.join(ep, "BRIEF.json")) else None
    except Exception: B = None
    if not B: return rows
    sup_voice = (B.get("narration") or {}).get("source") == "supplied"; exact = ((B.get("inputs") or {}).get("script") or {}).get("edit") == "exact"
    for r in rows:
        if r["status"] != "FAIL" or not any(r["name"].startswith(k) for k in SUPPLIED_RELAX): continue
        voice_row = r["name"].startswith(("voice pace", "words for", "words per sentence"))
        if (voice_row and sup_voice) or (not voice_row and (exact or sup_voice)):
            r["status"] = "WARN"; r["target"] += " [guidance only: the %s is the user's own, used as supplied]" % ("recording" if voice_row else "script")
    return rows


def _checks(ep, words_p=None, length=None, script_only=False):
    rows = []; add = lambda name, val, st, target, fix="": rows.append(dict(name=name, value=val, status=st, target=target, fix="" if st == "PASS" else fix))
    wp = words_p or os.path.join(ep, "voice", "words.json")
    W = [w for w in json.load(open(wp, encoding="utf-8")) if str(w.get("w", "")).strip()] if os.path.exists(wp) else []
    script = read(os.path.join(ep, "SCRIPT.md")); full = script; plan = read(os.path.join(ep, "PICTURE_PLAN.md")); intake = read(os.path.join(ep, "INTAKE.md"))
    if length is None:
        m = re.search(r"LENGTH:\s*(\d+)", intake); length = int(m.group(1)) if m else None
    if W:
        n = len(W); span = W[-1]["e"] - W[0]["s"]; pace = n / max(1e-6, span); text = " ".join(w["w"] for w in W)
        BP = PROF.band("voice.words_per_s", ep)                               # STORY PROFILE (11t); classic = 3.45-3.90 / 3.30-4.05
        st = PROF.status(pace, BP) if BP else "PASS" if 3.45 <= pace <= 3.90 else "WARN" if 3.30 <= pace <= 4.05 else "FAIL"
        add("voice pace, words per second (words.json)", round(pace, 2), st, BP["target"] if BP else "3.45-3.90 (Rick 3.48-3.92, median 3.71; ours 2.74-3.40)",
            "under (Fish speed stays 1.0, CB 2026-11-19): a fast storyteller delivery tag on each thought ([excited, fast]; never on every clause, CB_RULES 1), longer sentences (fewer sentence-end pauses), voice_pauses.py on true silence; never trim words. Over: speed 1.0 and calmer tags")
        if length in LEN:
            lo, hi = LEN[length]; add("words for %d s" % length, n, "PASS" if lo <= n <= hi else "WARN", "%d-%d (at 3.6 words/s)" % (lo, hi), "write to the length: add an escalation beat or cut a repeat; never cut the audio")
        else: add("words", n, "PASS", "60 s about 215-225 (no LENGTH in INTAKE.md)")
    else:
        # narration lines only: headers, FRAME 0 / MOCKER / note lines and bullets are not spoken (CB 2026-11-19)
        mN = re.search(r"(?mi)^##\s*Narration\b[^\n]*\n(.*?)(?=^##\s|\Z)", script, re.S)     # TEST FINDING 7 (2026-11-22): notes under other headings were counted as narration (time words from a NOTES block)
        if mN: script = mN.group(1)
        spoken = "\n".join(l for l in script.splitlines() if l.strip() and not re.match(r"^(#|[A-Z0-9]{2,}[A-Z0-9 ]*\b[^:\n]{0,60}:|[-*>|])", l.strip()))
        text = re.sub(r"\[[^\]]*\]", " ", spoken); n = len(text.split())
        add("voice words.json", "missing", "WARN" if script_only else "FAIL", "voice/words.json from tools/whisper_words.py", "record the take, then python tools/whisper_words.py voice.wav voice/words.json")
    sents = [s for s in re.split(r"(?<=[.!?])\s+", text) if len(s.split()) >= 2]
    if sents:
        md = statistics.median(len(s.split()) for s in sents)
        add("words per sentence, median", md, "PASS" if md >= 11 else "WARN", ">= 11 (Rick: mean 13.5 over 30 transcripts, 2026-11-25)", "join short sentences with 'and', 'so', 'but': every sentence end is a pause that slows the pace")
    # HOOK LINE (CB 2026-11-19, episode rule 2): the first spoken line is a character DOING something strange,
    # never a date, year, place or "once upon" setup.
    nar = [l.strip() for l in script.splitlines() if l.strip() and not re.match(r"^(#|[A-Z0-9]{2,}[A-Z0-9 ]*\b[^:\n]{0,60}:|[-*>|])", l.strip())]
    first = re.sub(r"\[[^\]]*\]", " ", nar[0]).strip() if nar else ""
    if not first and W: first = " ".join(w["w"] for w in W[:15])
    MONTHS = r"(january|february|march|april|may|june|july|august|september|october|november|december)"
    bad = re.match(r"^\W*(on|in|back in|it was|once upon|during|at|this is|the year)\b", first, re.I) or \
          re.search(r"\b(1[0-9]{3}|20[0-9]{2})\b", first) or re.search(r"\b" + MONTHS + r"\b", first, re.I) or \
          re.search(r"\b(nineteen|eighteen|seventeen|sixteen|fifteen|fourteen|twenty)[ -](hundred|oh|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b", first, re.I) or re.match(r"^\W*(long ago|there (was|were|once))\b", first, re.I)   # 2026-11-21: a year written in words, and more setup openers
    add("hook line: opens on the strange act", (first[:60] + "...") if len(first) > 60 else (first or "-"), "FAIL" if (bad or not first) else "PASS",
        "first spoken line = a character doing something strange/unexpected; no date, year, month, place or setup opener",
        "rewrite line 1 as the act itself ('A man is strapping himself into a steam rocket aimed at a canyon.'); move the date/place to line 2-3 or a sign in the set")
    toks = text.split(); pos =[100.0 * i / max(1, len(toks)) for i in range(len(toks) - 1) if re.sub(r"\W", "", toks[i]).lower() == "you" and re.sub(r"\W", "", toks[i + 1]).lower() == "see"]
    # "YOU SEE" ONCE, LIKE RICK (CB 2026-11-21 "Yes, once like Rick"; his 29 scripts: once in 19, none in 8, twice in only 2; it sits right after
    # the hook, 3-14 % of the words, OR on the mechanism, 64-94 %). Twice needs a written reason (TWO YOU SEE: <reason> in SCRIPT.md); three is a FAIL.
    two_ok = bool(re.search(r"TWO YOU SEE:", script)); place = lambda q: 2 <= q <= 20 or 55 <= q <= 95
    if len(pos) == 1: st = "PASS" if place(pos[0]) else "WARN"
    elif len(pos) == 0: st = "WARN"
    elif len(pos) == 2: st = "PASS" if (two_ok and pos[0] <= 25 and pos[1] >= 55) else "WARN"
    else: st = "FAIL"
    add('"You see" count / positions, % of words', "%d / %s" % (len(pos), ", ".join("%.0f" % q for q in pos) or "-"), st, "1, right after the hook (2-20 %: the stakes) OR on the mechanism (55-95 %) (11k2, Rick: once in 19 of 29); 2 only with TWO YOU SEE: <reason>; never 3",
        "one 'You see': either as the second sentence (who is at risk, why the strange act matters) or where the trick is explained; if it sits on the mechanism, the stakes still come in sentence 2 or 3 without it")
    spine_rows(add, full, text, length, ep)
    tw = [m.group(0) for m in TIME_RE.finditer(text)]
    if script_only:
        add("time words (each needs a set time object in the plan, 11k4)", len(tw), "PASS", "list: " + (", ".join(tw) or "none"))
        return menu(ep, rows, plan, None)
    tm = re.findall(r"TIME:\s*([^|\n]+)", plan)
    add("time words with a TIME: <object> in PICTURE_PLAN.md", "%d words / %d objects" % (len(tw), len(tm)), "PASS" if len(tm) >= len(tw) else "WARN", "one in-world time object per time word (11k4, a story choice since 13l): " + (", ".join(tw[:8]) or "none"),
        "write TIME: <town clock / candle / calendar page / shadow / stopwatch> in the row of each time word")
    films = [p for p in [os.path.join(ep, "film.json"), os.path.join(ep, "film_head.json")] + glob.glob(os.path.join(ep, "s[0-9]*", "film.json")) + glob.glob(os.path.join(ep, "stretches", "*.json")) if os.path.exists(p)]
    fj = " ".join(read(p) for p in films)
    mocks = re.findall(r"MOCK PROP:\s*([^:|\n]+)", plan); nomock = bool(re.search(r"NO MOCKER", script + intake))
    add("mock props (MOCK PROP: <prop>: <word>)", len(set(m.strip().lower() for m in mocks)), "PASS" if nomock or len(set(m.strip().lower() for m in mocks)) >= 2 else "WARN", ">= 2, one turned around in the last picture (11k3, a story choice since 13l); NO MOCKER in SCRIPT.md if the story has none",
        "give the mocker two props that grow the mockery (betting board, headline, bet slip, sign), each on its word")
    mech = bool(re.search(r"\|\s*\d*\s*\|?\s*MECHANISM", plan) or re.search(r"\bjob\b[^|\n]{0,12}MECHANISM|\|\s*MECHANISM", plan, re.I) or re.search(r'"job"\s*:\s*"mechanism"', fj))
    try:                                                                   # STORY MODE (13a, 2026-11-22): fiction never forces a science or mechanism reveal
        sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); import story_mode as SM; smode = SM.mode_of(ep)[0]
    except Exception: smode = "factual"
    add("mechanism shot (a plan row with job MECHANISM)", "yes" if mech else "no", "PASS" if mech else "WARN", "1 on the reveal 'You see' (11k1, when the story has a mechanism; 13l)" + ("" if smode == "factual" else " [%s: only when the story has a mechanism, 13a]" % smode), "push into the real hero object, its shell turns to glass in the same move, one lit moving part, one hand label")
    dark = bool(re.search(r"\bDARK\b", plan) or re.search(r'"dark"\s*:\s*true', fj))
    add("dark stretch marked (DARK in the plan or \"dark\": true)", "yes" if dark else "no", "PASS" if dark else "WARN", "1 per film when the story has a dark moment (11k5; a story choice since 13l, never darkness for its own sake)", "mark the night, the shadowed interior or the moment before the twist as the DARK stretch")
    return menu(ep, rows, plan, fj)


DEVICE_ROWS = {"you_see": '"You see" count', "time_objects": "time words with a TIME", "mock_props": "mock props", "mechanism": "mechanism shot", "dark_stretch": "dark stretch marked"}


def menu(ep, rows, plan, fj):
    """STORY DEVICES AS A MENU (CB 2026-11-20, CB_RULES 11t3). CLASSIC: the rows above unchanged (every device FAILS on its own).
    Other profiles: a missing device that the profile does not require becomes a WARN; the film needs at least min_of_menu of
    the menu (plan rows GAG / POWER / COMPARISON count for the extreme gag, the power moment and the everyday comparison)."""
    D = PROF.devices(ep)
    if D.get("classic"): return rows
    have = {}; req = set(D.get("required", []))
    for r in rows:
        for k, pre in DEVICE_ROWS.items():
            if r["name"].startswith(pre):
                have[k] = r["status"] != "FAIL"
                if not have[k] and k not in req: r["status"] = "WARN"; r["target"] += " [menu device, %s]" % D["label"]
                elif k in req:   # 13l (CB 2026-11-23): a device is chosen by the story, never forced: missing = WARN with the profile's suggestion
                    if r["status"] == "FAIL": r["status"] = "WARN"
                    r["target"] += " [suggested by %s; a story choice]" % D["label"]
    if fj is None: return rows                                             # --script-only: the plan devices are judged at the plan gate
    have["extreme_gags"] = bool(re.search(r"\bGAG\b|\bEXTREME\b", plan)); have["power_moments"] = bool(re.search(r"\bPOWER\b", plan))
    have["comparison"] = bool(re.search(r"\bCOMPARISON\b|\bCOMPARE\b", plan))
    for k in ("extreme_gags", "power_moments", "comparison"):
        if k in req and not have[k]: rows.append(dict(name="story device the profile suggests: %s" % k, value="no", status="WARN", target=D["menu"][k] + " [required by %s]" % D["label"], fix="add a %s row to PICTURE_PLAN.md" % k.split("_")[0].upper().replace("EXTREME", "GAG")))
    n = sum(1 for k in D["menu"] if have.get(k)); need = D.get("min_of_menu", 0)
    rows.append(dict(name="story devices from the menu (11t3, %s)" % D["label"], value="%d of %d: %s" % (n, len(D["menu"]), ", ".join(k for k in D["menu"] if have.get(k)) or "none"),
                     status="PASS" if n >= need else "WARN", target=">= %d of the menu suggested; never a quota (13l): %s" % (need, ", ".join(sorted(req))), fix="" if n >= need else "add devices from the menu that fit the story: " + ", ".join(k for k in D["menu"] if not have.get(k))))
    return rows


def references():
    """the 2026-11 reference statistics over references/scripts/*.txt (kept for history; the folders may be gone)"""
    base = os.path.join(os.path.dirname(__file__), "..", "..", "references"); out = []
    for p in sorted(glob.glob(os.path.join(base, "scripts", "*.txt"))):
        t = re.sub(r"\s+", " ", re.sub(r"\[(music|applause|laughter)\]", " ", read(p), flags=re.I)).strip(); out.append((os.path.basename(p), len(t.split())))
    print("\n".join("%s %d words" % o for o in out) or "no references/scripts/*.txt (moved or deleted)")


if __name__ == "__main__":
    A = sys.argv[1:]
    if not A: print(__doc__); sys.exit(0)
    if A[0] == "--references": references(); sys.exit(0)
    get = lambda k, d=None: A[A.index(k) + 1] if k in A else d
    L = get("--length"); R = checks(A[0], get("--words"), int(L) if L else None, "--script-only" in A)
    if PROF.note(A[0]): print(PROF.note(A[0]))
    for r in R: print("  %-4s %-62s %-22s target %s%s" % (r["status"], r["name"], r["value"], r["target"], ("\n         FIX: " + r["fix"]) if r["fix"] else ""))
    nf = sum(r["status"] == "FAIL" for r in R); nw = sum(r["status"] == "WARN" for r in R)
    print("SCRIPT CHECK: %d FAIL, %d WARN of %d" % (nf, nw, len(R)))
    if get("--json"): json.dump(R, open(get("--json"), "w"), indent=1)
    sys.exit(1 if nf else 0)
