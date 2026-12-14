"""THE ENDING AND THE FIRST 3 SECONDS, measured like Rick (CB 2026-11-19 "Yes, both", on
references/reports/rick_recreate_2026-11-19/RECREATE_RICK.md section A rows 1-2; bands from Rick's 29 films).

    python tools/measure/edges_check.py <video.mp4> [--words words.json]     (check_film.py runs it too)

ENDING (CB_RULES 11r1): Rick's video stops 0.18-0.50 s after the last word (median 0.35), the music still up (last 0.5 s
-10.8 / -4.3 / -1.2 dB to the voice), on a picture that still moves a little, and it never loops back to frame 0
(first vs last frame 46 / 64 / 85; ours 2-8 on 4 of 7 finals).
  tail after the last word   PASS 0.15-0.65 s, WARN 0.08-0.15 or 0.65-0.90, FAIL > 0.90 (ours 1.04-1.21) or < 0.08 (word cut)
  last 0.5 s level vs voice  PASS >= -11 dB, WARN -16 to -11, FAIL < -16 (a fade to silence)
  first vs last frame        PASS >= 20, WARN 12-20, FAIL < 12 (a loop back to frame 0)
OPENING (CB_RULES 11r2): Rick's first big picture event comes at 0.20 / 0.57 / 2.08 s and his first 3 s move 4.98 / 10.15 / 18.98
(mean frame-to-frame change, 108x192 gray; 1.8x his film median). Ours 0.2-3.83 s and 3.87 / 4.28 / 9.19.
  PASS first event <= 1.5 s OR first-3-s motion >= 5.0; FAIL first event > 2.5 s AND motion < 5.0; else WARN
  (tested 2026-11-19: Rick 27 PASS, 2 FAIL = Pink Prison Cell, Town Button, slow openers; moonrakers FAIL, firelight v3 + fake surgery v6 WARN).
ENDING tested: Rick 0 FAIL (at most 3 WARN per row); ours 5 of 5 FAIL the tail, 4 of 6 loop back to frame 0.
A "big picture event" = mean |F(t+6) - F(t-6)| > 28 (0-255) at 108x192, a cut, blend or fast camera move.
Words: a list of {w,s,e} or {"words": [...]} in film time. Without words the two sound rows are skipped (WARN)."""
import os, sys, json, subprocess, numpy as np

W_, H_, SR = 108, 192, 16000

def _frames(video):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vf', 'scale=%d:%d,format=gray' % (W_, H_), '-r', '30', '-f', 'rawvideo', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H_, W_).astype(np.float32)

def _audio(video):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768

def _db(x): return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9) if len(x) else -120.0

def measure(video, words=None):
    F = _frames(video); n = len(F); K = 6
    d1 = np.r_[0, np.abs(np.diff(F, axis=0)).mean(axis=(1, 2))]
    big = np.abs(F[2 * K:] - F[:-2 * K]).mean(axis=(1, 2)) if n > 2 * K else np.zeros(0)
    ev = np.where(big > 28)[0]
    m = dict(dur=round(n / 30, 2), first_event_s=round((ev[0] + K) / 30, 2) if len(ev) else None,
             motion_first3=round(float(d1[1:90].mean()), 2), motion_median=round(float(np.median(d1[1:])), 2),
             motion_last1=round(float(d1[-30:].mean()), 2), first_last_diff=round(float(np.abs(F[0] - F[-1]).mean()), 1))
    if words:
        ws = words.get('words', words) if isinstance(words, dict) else words
        ws = [w for w in ws if w.get('e') is not None]
        if ws:
            a = _audio(video); dur = len(a) / SR; last = max(w['e'] for w in ws)
            voice = np.concatenate([a[int(w['s'] * SR):int(w['e'] * SR)] for w in ws])
            if len(a) == 0 or _db(voice) < -50: return m          # a silent preview: the two sound rows are skipped
            m.update(tail_s=round(dur - last, 2), end05_db_vs_voice=round(_db(a[-SR // 2:]) - _db(voice), 1))
    return m

def rows(video, words=None):
    m = measure(video, words); R = []
    def add(g, name, val, st, target, fix): R.append(dict(group=g, name=name, value=val, status=st, target=target, fix='' if st == 'PASS' else fix))
    t = m.get('tail_s')
    if t is None: add('ending', 'video end after the last word, s', None, 'WARN', '0.15-0.65 (Rick 0.18 / 0.35 / 0.50)', 'pass --words or --film so the last word is known')
    else: add('ending', 'video end after the last word, s', t, 'PASS' if 0.15 <= t <= 0.65 else 'WARN' if 0.08 <= t <= 0.90 else 'FAIL',
              '0.15-0.65 (Rick 0.18 / 0.35 / 0.50; ours 1.04-1.21)', 'cut the film about 0.35 s after the last word (11r1); no tail, no held end card')
    e = m.get('end05_db_vs_voice')
    if e is None: add('ending', 'last 0.5 s level vs the voice, dB', None, 'WARN', '>= -11', 'pass --words or --film')
    else: add('ending', 'last 0.5 s level vs the voice, dB', e, 'PASS' if e >= -11 else 'WARN' if e >= -16 else 'FAIL',
              '>= -11 (Rick -10.8 / -4.3 / -1.2; ours -11 to -20)', 'no fade-out: the music and the last hit run to the last frame (11r1)')
    fl = m['first_last_diff']
    add('ending', 'first vs last frame difference (no loop back to frame 0)', fl, 'PASS' if fl >= 20 else 'WARN' if fl >= 12 else 'FAIL',
        '>= 20 (Rick 46 / 64 / 85, lowest 13; ours 2-8 on 4 of 7)', 'end on the payoff picture, not on frame 0: no loop blend (11r1)')
    fe, m3 = m['first_event_s'], m['motion_first3']
    ok = (fe is not None and fe <= 1.5) or m3 >= 5.0; bad = (fe is None or fe > 2.5) and m3 < 5.0
    add('opening', 'first big picture event, s / first-3-s motion', '%s / %.2f' % (fe, m3), 'PASS' if ok else 'FAIL' if bad else 'WARN',
        'event <= 1.5 s or motion >= 5.0 (Rick 0.57 s / 10.2 median); FAIL event > 2.5 s and motion < 5.0',
        'open moving: a camera move, blend or hit in the first second and the first 3 s the busiest of the film (11r2)')
    return R, m

if __name__ == '__main__':
    A = sys.argv[1:]; wp = A[A.index('--words') + 1] if '--words' in A else None
    R, m = rows(A[0], json.load(open(wp, encoding='utf-8')) if wp else None)
    print(json.dumps(m))
    for r in R: print('%-5s %-58s %-14s %s' % (r['status'], r['name'], r['value'], r['target']))
    sys.exit(1 if any(r['status'] == 'FAIL' for r in R) else 0)
