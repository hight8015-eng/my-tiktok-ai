"""SOUND CHECK: the three sound faults a self-score misses (CB 2026-11-19, "Yes, those five", P2 of
references/reports/MINER_SUITE_STUDY_2026-11-19.md). The Creatorize Suite's automatic sound scored itself 9.5-10 and still
had NO ambience bed and a whoosh on 18 of its 36 cuts. This tool checks our mix for exactly that, plus copied repeats.

  BED      an ambience bed under every second of the film. With out/stems/amb.wav: every 1 s window above -60 dBFS
           (FAIL if any is silent). Without stems: the BEDS table must start at frame 0 and every bed must have a layer.
  WHOOSH   (with --video) a whoosh-family cue (whoosh, swish, swoosh, whip, zip, pass-by ...) on at most 1 hard cut in 3.
           A whoosh belongs on a visible fast move (a whip, a flight, a throw), never on the cut itself by habit. FAIL above
           1 in 3 when the film has 3+ hard cuts. Hard cuts = ffmpeg scene > 0.3 (the same detector as numbers_table).
  REPEAT   the same clip at the same rate 4+ times = it sounds copied: WARN, give repeats a rate of .9-1.12 (pitch).
  BUSY     (with --video; CB 2026-11-19 "ok please fix these mention issue all", CB_RULES 11n2) the finished mix, measured like Rick's:
           LOUD HITS = 50 ms steps that jump 9 dB over the last 0.5 s and reach within 12 dB of the voice. Rick's 8 newest films
           16-31 a minute (median 22), 0-3.1 a minute in the gaps between words (median 1.0); ours 36-44 and 3.4-11.1.
           FAIL over 36 a minute or over 4.5 a minute in the gaps; WARN over 32 / 3.2. The music and bed under the voice measure the
           same for both (Rick -14.2 dB under the voice, ours -14.7: report only). Words from --words or <film>/voice/words.json.

Reads the film's sound/mix.py (the template format: CLIPS, CUES rows (frame, row, key, dB, pan, why, rate), BEDS, FPS),
or the older sound/cues.json + clipdefs.py.
Usage:
  python tools/measure/sound_check.py episodes/<film>/sound [--video episodes/<film>/<final>.mp4] [--words voice/words.json] [--json out.json]
  python tools/measure/sound_check.py --mix <final.mp4> --words <words.json>      (BUSY only: any finished mix, Rick's too)
Exit 1 on any FAIL.
"""
import ast, json, math, os, re, subprocess, sys
from collections import Counter
import importlib.util as _iu
PROF = sys.modules.get("rc_profile")
if PROF is None:                                          # tools/profile.py by path (the standard library also has a module "profile"); CB_RULES 11t
    _sp = _iu.spec_from_file_location("rc_profile", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.py")); PROF = _iu.module_from_spec(_sp); sys.modules["rc_profile"] = PROF; _sp.loader.exec_module(PROF)
HINT = next((x for i, x in enumerate(sys.argv[1:]) if not x.startswith("--") and (i == 0 or sys.argv[i] in ("--film", "--mix") or not sys.argv[i].startswith("--"))), None)
for _k in ("--film", "--mix"):
    if _k in sys.argv[:-1] and sys.argv[sys.argv.index(_k) + 1].endswith(".json"): HINT = sys.argv[sys.argv.index(_k) + 1]   # a film.json names the film

WHOOSH = re.compile(r'whoosh|swish|swoosh|woosh|whip|zip|swipe|pass ?by', re.I)


def table(src, name):
    m = re.search(r'^%s\s*=\s*([\[{])' % name, src, re.M)
    if not m: return None
    i = m.start(1); depth = 0; q = None; j = i
    while j < len(src):
        c = src[j]
        if q:
            if c == '\\': j += 1
            elif c == q: q = None
        elif c in '\'"': q = c
        elif c == '#':
            j = src.index('\n', j); continue
        elif c in '[{(': depth += 1
        elif c in ']})':
            depth -= 1
            if depth == 0: break
        j += 1
    txt = src[i:j + 1]
    txt = re.sub(r'dict\(([^()]*)\)', lambda mm: '{' + re.sub(r'(\w+)=', r"'\1':", mm.group(1)) + '}', txt)
    try: return ast.literal_eval(txt)
    except Exception: return None


def busy(video, words_p, stems=None):
    """loud hits per minute and in the voice gaps, and the bed level under the voice (dB), from the finished mix"""
    import numpy as np
    W = [w for w in json.load(open(words_p, encoding='utf-8')) if str(w.get('w', '')).strip()]
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
    x = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0; hop = 800; dur = len(x) / 16000.0
    # HITS ON THE EFFECTS (2026-11-25): with stems, the loud hits are found on everything but the voice (a narrator starting a phrase over a quiet
    # bed is not a sound effect), measured against the voice level from the voice stem
    xv = None
    if stems and os.path.exists(os.path.join(stems, 'voice.wav')):
        rd = lambda f_: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f_, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout, np.int16).astype(np.float32) / 32768.0
        parts = [rd(os.path.join(stems, n_ + '.wav')) for n_ in ('amb', 'sfx', 'music') if os.path.exists(os.path.join(stems, n_ + '.wav'))]
        if parts: xv = rd(os.path.join(stems, 'voice.wav')); m_ = min([len(x), len(xv)] + [len(q) for q in parts]); x_nv = sum(q[:m_] for q in parts); xv = xv[:m_]
    db = 20 * np.log10(np.sqrt(np.array([float((x[i:i + hop] ** 2).mean()) for i in range(0, len(x) - hop, hop)]) + 1e-12) + 1e-9); t = np.arange(len(db)) * .05
    inw = np.zeros(len(db), bool)
    for w in W: inw[(t >= w['s'] - .03) & (t <= w['e'] + .03)] = True
    gap = ~inw & (t > W[0]['s']) & (t < W[-1]['e']); voice = float(np.percentile(db[inw], 75)); hits = []; dh = db
    if xv is not None:
        lvl = lambda y: 20 * np.log10(np.sqrt(np.array([float((y[i:i + hop] ** 2).mean()) for i in range(0, len(y) - hop, hop)]) + 1e-12) + 1e-9)
        dv = lvl(xv); n_ = min(len(dv), len(inw)); voice = float(np.percentile(dv[:n_][inw[:n_]], 75)); dh = lvl(x_nv)
    for i in range(10, len(dh)):
        if dh[i] - np.median(dh[i - 10:i]) >= 9 and dh[i] >= voice - 12 and (not hits or t[i] - hits[-1] > .25): hits.append(float(t[i]))
    gh = [h for h in hits if not inw[min(len(inw) - 1, int(h / .05))]]
    return dict(hits_min=round(60 * len(hits) / dur, 1), gap_hits_min=round(60 * len(gh) / dur, 1), bed_under_voice_db=round(float(np.median(db[gap])) - voice, 1) if gap.sum() > 5 else None, gap_hits_at=[round(h, 1) for h in gh[:12]])


def busy_rows(B, add):
    hm, gm = B['hits_min'], B['gap_hits_min']; BH, BG = PROF.band('sound.hits_min', HINT), PROF.band('sound.gap_hits_min', HINT)   # STORY PROFILE (11t); classic = the numbers below
    add(PROF.status(hm, BH) if BH else 'FAIL' if hm > 36 else 'WARN' if hm > 32 else 'PASS', 'loud hits per minute (mix)', '%.1f (Rick 16-31, median 22)' % hm + (' [%s]' % BH['target'] if BH else ''),
        'keep a sound on every action, but only the story hits land loud: footsteps, cloth, ticks and small props sit 18+ dB under the voice or take a soft attack')
    add(PROF.status(gm, BG) if BG else 'FAIL' if gm > 4.5 else 'WARN' if gm > 3.2 else 'PASS', 'loud hits in the gaps between words, per minute', '%.1f at s %s (Rick 0-3.1, median 1.0)' % (gm, B['gap_hits_at']) + (' [%s]' % BG['target'] if BG else ''),
        'a pause in the voice is for the picture and the music: 1-3 big hits a minute there (the power moments), the rest under the voice level')
    add('info', 'bed and music under the voice', '%s dB (Rick -11.5 to -16.0, median -14.2)' % B['bed_under_voice_db'])


def main():
    a = sys.argv[1:]
    if a and a[0] == '--mix':
        get = lambda k: a[a.index(k) + 1] if k in a else None; res = []
        busy_rows(busy(a[1], get('--words')), lambda st, n, v, why='': res.append((st, n, v, why)))
        for st, n, v, why in res: print('  %-4s %-46s %s' % (st, n, v) + ('\n         FIX: ' + why if why and st in ('FAIL', 'WARN') else ''))
        nf = sum(r[0] == 'FAIL' for r in res); print('SOUND BUSY CHECK: %d FAIL' % nf); sys.exit(1 if nf else 0)
    if not a or a[0].startswith('-'): print(__doc__); sys.exit(2)
    d = a[0]; get = lambda k: a[a.index(k) + 1] if k in a else None
    video, jout = get('--video'), get('--json')
    src = open(os.path.join(d, 'mix.py'), encoding='utf-8').read()
    fps = int((re.search(r'\bFPS\s*=\s*(\d+)', src) or re.search(r'SR, FPS, FRAMES\s*=\s*\d+,\s*(\d+)', src) or [0, 30])[1])
    clips = table(src, 'CLIPS') or {}; cues = table(src, 'CUES') or []; beds = table(src, 'BEDS')
    cj = os.path.join(d, 'cues.json')
    if not cues and os.path.exists(cj):                      # the older format: cues.json + clipdefs.py (traffic-lights, elevator ...)
        J = json.load(open(cj, encoding='utf-8')); fps = J.get('fps', fps); sh = J.get('shift', {})
        cues = [((c['frame'] + sh.get(c.get('s'), 0)) if 'frame' in c else None, c.get('row', ''), c.get('clip', ''), c.get('db', 0), c.get('pan', 0), c.get('why', ''), c.get('rate', 1.0)) for c in J.get('cues', [])]
        beds = [(b.get('frame', 0 if not b.get('word') else None), b.get('place', ''), b.get('layers') or b.get('clips') or [1]) for b in J.get('beds', [])] if J.get('beds') is not None else beds
        cd = os.path.join(d, 'clipdefs.py')
        if os.path.exists(cd): clips = table(open(cd, encoding='utf-8').read(), 'CLIPS') or clips
    res = []; out = dict(fps=fps, cues=len(cues))
    def add(st, name, val, why=''): res.append((st, name, val, why))

    # BED
    stem = os.path.join(d, 'out', 'stems', 'amb.wav')
    if os.path.exists(stem):
        import numpy as np, soundfile as sf
        x, sr = sf.read(stem); x = x.mean(1) if x.ndim == 2 else x; w = sr
        lv = [20 * math.log10(math.sqrt(float((x[i:i + w] ** 2).mean())) + 1e-12) for i in range(0, len(x) - w + 1, w)]
        silent = [i for i, v in enumerate(lv) if v < -60]
        out['bed_dbfs_p50'] = round(sorted(lv)[len(lv) // 2], 1); out['bed_silent_s'] = silent
        add('FAIL' if silent else 'PASS', 'bed under every second (amb stem)', 'median %.1f dBFS, %d silent s' % (out['bed_dbfs_p50'], len(silent)),
            'lay an ambience bed for the place at %s s' % silent[:6] if silent else '')
    elif beds is not None:
        ok = bool(beds) and beds[0][0] == 0 and all(len(b) > 2 and b[2] for b in beds)
        add('PASS' if ok else 'FAIL', 'bed table from frame 0 (no stem)', '%d beds' % len(beds), '' if ok else 'BEDS must start at frame 0, one bed per place and light')
    else:
        add('FAIL', 'bed', 'no BEDS table, no cues.json beds, no out/stems/amb.wav', 'run mix.py first (it writes out/stems/amb.wav); every film has an ambience bed per place')

    # WHOOSH on cuts
    wf = sorted(c[0] for c in cues if len(c) > 2 and c[0] is not None and (WHOOSH.search(str(c[2])) or WHOOSH.search(str((clips.get(c[2]) or [''])[0]))))
    out['whoosh_cues'] = len(wf)
    nword = sum(1 for c in cues if c[0] is None)
    if nword: add('info', 'cues timed by word (not frame)', '%d: left out of the cut check' % nword)
    if video:
        s = subprocess.run(['ffmpeg', '-hide_banner', '-i', video, '-vf', "scale=360:640,select='gt(scene,0.30)',showinfo", '-an', '-f', 'null', '-'],
                           capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
        cuts = [float(t) * fps for t in re.findall(r'pts_time:([0-9.]+)', s)]
        on = [c for c in cuts if any(abs(c - f) <= 4 for f in wf)]
        out['hard_cuts'] = len(cuts); out['cuts_with_whoosh'] = len(on)
        share = len(on) / len(cuts) if cuts else 0
        bad = len(cuts) >= 3 and share > 1 / 3
        add('FAIL' if bad else 'PASS', 'whoosh on hard cuts (<= 1 in 3)', '%d of %d cuts' % (len(on), len(cuts)),
            'move the whooshes to the fast moves they belong to; leave plain cuts dry or under the bed' if bad else '')
    else:
        add('info', 'whoosh cues', '%d (give --video to check them against the cuts)' % len(wf))

    # REPEAT
    rep = Counter((c[2], round(float(c[6]) if len(c) > 6 else 1.0, 2)) for c in cues if len(c) > 2)
    many = {'%s @ %.2f' % k: n for k, n in rep.items() if n >= 4}
    out['repeats'] = many
    add('WARN' if many else 'PASS', 'same clip at the same rate 4+ times', ', '.join('%s x%d' % kv for kv in many.items()) or 'none',
        'vary the rate .9-1.12 on the repeats (a small pitch change) or use a second file' if many else '')

    # BUSY (2026-11-19): the finished mix against Rick's loud-hit counts
    wp = get('--words') or os.path.join(os.path.dirname(os.path.abspath(d)), 'voice', 'words.json')
    if video and os.path.exists(wp):
        B = busy(video, wp, os.path.join(d, 'out', 'stems')); out['busy'] = B; busy_rows(B, add)
    elif video: add('WARN', 'busy mix check', 'no words.json at %s' % wp, 'give --words voice/words.json')
    for st, n, v, why in res:
        print('  %-4s %-38s %s' % (st, n, v) + ('\n         FIX: ' + why if why and st in ('FAIL', 'WARN') else ''))
    nf = sum(1 for r in res if r[0] == 'FAIL'); nw = sum(1 for r in res if r[0] == 'WARN')
    print('SOUND CHECK: %d FAIL, %d WARN' % (nf, nw))
    out['fail'] = nf; out['warn'] = nw
    if jout: json.dump(out, open(jout, 'w', encoding='utf-8'), indent=1)
    sys.exit(1 if nf else 0)


if __name__ == '__main__':
    main()
