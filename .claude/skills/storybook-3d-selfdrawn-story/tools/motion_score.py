# python tools/motion_score.py out/audit.json [--min 70]   (audit.json = node src/motion_audit.js out/audit.json 3)
# v9.3 (2026-11-28) Hybrid Elastic Cartoon QC: the user's 100-point animation check (MASTER PROMPT PDF §10), measured per character:
#   fluid 20 (no frozen stretches, no jerks) | squash 15 (squash/stretch on actions) | limbs 15 (rubber-hose stretch / hand-foot
#   scale, and only when motivated) | face 15 (expression changes, head pop/stretch) | physics 15 (anticipation before fast moves,
#   overshoot/settle after) | secondary 10 (head lags the body) | identity 10 (every deformation returns to 1.0 at rest).
# Prints a table, the NEGATIVE-list flags (unmotivated stretch, permanent deformation, frozen, jerks) and exits 1 below --min.
# Thresholds are first-pass values (see reference/MOTION_STANDARD.md); tune them against clips the user approves.
import argparse, json, sys
from collections import defaultdict
import numpy as np

ap = argparse.ArgumentParser(); ap.add_argument('audit'); ap.add_argument('--min', type=float, default=70); a = ap.parse_args()
S = json.load(open(a.audit, encoding='utf-8'))
by = defaultdict(list)
for s in S: by[s['id']].append(s)
W = dict(fluid=20, squash=15, limbs=15, face=15, physics=15, secondary=10, identity=10)
clip = lambda x: float(min(1.0, max(0.0, x)))

def score(R):
    R.sort(key=lambda s: s['t']); t = np.array([s['t'] for s in R]); n = len(R)
    if n < 20: return None
    dt = np.median(np.diff(t)) or .1; shot = [s['shot'] for s in R]
    P = lambda k: np.array([s[k] for s in R], float)
    root, head, hl, hr = P('root'), P('head'), P('hl'), P('hr')
    rel = lambda X: X - root
    gap = np.r_[True, (np.diff(t) > dt * 1.5) | np.array([shot[i] != shot[i - 1] for i in range(1, n)])]   # cut / jump: no velocity across it
    def vel(X):
        v = np.vstack([np.zeros(3), np.diff(X, axis=0) / dt]); v[gap] = 0; return v
    vR, vH, vL, vRr = vel(root), vel(rel(head)), vel(rel(hl)), vel(rel(hr))
    sR, sH = np.linalg.norm(vR, axis=1), np.linalg.norm(vH, axis=1)
    hand_v = np.where(np.linalg.norm(vL, axis=1)[:, None] > np.linalg.norm(vRr, axis=1)[:, None], vL, vRr); sHand = np.linalg.norm(hand_v, axis=1)
    g = lambda k, d=0: np.array([s.get(k, d) or d for s in R], float)
    sq, hsq, pop, lk, es = g('sq'), g('hsq'), g('pop'), g('lk', 1), g('es')
    ex = [s.get('ex') for s in R]; dur = max(dt, t[-1] - t[0] + dt); per10 = 10 / dur
    win = lambda mask, sec: np.convolve(mask.astype(float), np.ones(max(1, int(round(sec / dt)) * 2 + 1)), 'same') > 0
    out, notes = {}, []
    # fluid: frozen frames + acceleration spikes
    frozen = (sR < .02) & (sH < .015) & (sHand < .02)
    nb = np.maximum(np.r_[sHand[1:], 0], np.r_[0, sHand[:-1]]); spikes = (sHand > 1.5) & (sHand > 3 * nb) & ~gap   # a pop: one sample jumps, its neighbours do not
    fz, sp = frozen.mean(), spikes.mean()
    out['fluid'] = W['fluid'] * clip(1 - fz / .25) * clip(1 - sp / .02)
    if fz > .1: notes.append(f'frozen {fz:.0%}')
    if sp > .005: notes.append(f'pops {int(spikes.sum())}')
    # squash & stretch on actions
    action = (sHand > .6) | (np.abs(vR[:, 1]) > .3); deform = (np.abs(sq) > .04) | (np.abs(hsq) > .03) | (pop > .03)
    if action.sum() >= 3: cov = (win(deform, .3) & action).sum() / action.sum(); out['squash'] = W['squash'] * clip(cov / .5)
    else: out['squash'] = W['squash'] * .6; notes.append('no actions')
    # limbs: stretch / hand-foot scale events, motivated by speed
    flex = (lk > 1.03) | (es > .08); ev = int(np.sum(np.diff(np.r_[0, flex.astype(int)]) == 1))
    exc = np.array([i > 0 and ex[i] != ex[i - 1] for i in range(n)])
    cause = (sHand > .6) | (sR > .2) | exc
    after = np.convolve(cause.astype(float), np.r_[np.zeros(int(1.5 / dt)), np.ones(int(1.5 / dt) + int(.2 / dt) + 1)], 'same') > 0   # cause up to 1.5 s before (or .2 s after)
    motivated = flex & after; mot = motivated.sum() / flex.sum() if flex.sum() else 1
    out['limbs'] = W['limbs'] * (2 / 3 * clip(ev * per10 / 1.0) + 1 / 3 * clip(mot))
    if flex.sum() and mot < .7: notes.append(f'unmotivated stretch {1 - mot:.0%}')
    # face: expression changes + head pop/stretch
    chg = sum(1 for i in range(1, n) if ex[i] and ex[i - 1] and ex[i] != ex[i - 1] and not gap[i])
    hp = int(np.sum(np.diff(np.r_[0, ((pop > .03) | (np.abs(hsq) > .03)).astype(int)]) == 1))
    out['face'] = W['face'] * (2 / 3 * clip(chg * per10 / 2) + 1 / 3 * clip(hp * per10 / .5))
    # physics: anticipation (counter-motion before a fast hand peak) + overshoot (reversal after it)
    pk = [i for i in range(2, n - 2) if sHand[i] > 1.0 and sHand[i] >= sHand[i - 1] and sHand[i] >= sHand[i + 1] and not gap[i]]
    ant = ovs = 0
    for i in pk:
        d = hand_v[i] / (sHand[i] or 1); b0, b1 = max(0, i - int(.35 / dt)), max(0, i - int(.08 / dt)); f1 = min(n, i + int(.45 / dt))
        if b1 > b0 and np.min(hand_v[b0:b1] @ d) < -.05: ant += 1
        if f1 > i + 1 and np.min(hand_v[i + 1:f1] @ d) < -.05: ovs += 1
    if pk: out['physics'] = W['physics'] * (.5 * clip(ant / len(pk) / .5) + .5 * clip(ovs / len(pk) / .5))
    else: out['physics'] = W['physics'] * .6
    # secondary: the head moves against the body while the body travels / acts
    mv = (sR > .2) | (sHand > .6)
    out['secondary'] = W['secondary'] * (clip((sH[mv].mean() / max(.05, (sR[mv] + sHand[mv] * .3).mean())) / .12) if mv.sum() >= 3 else .6)
    # identity: deformation left on at rest (permanent proportion change) or out of range
    on = (np.abs(sq) > .06) | (np.abs(hsq) > .05) | (lk > 1.02) | (es > .05); bad = np.zeros(n, bool); run = 0
    for i in range(n): run = run + 1 if on[i] and not gap[i] else 0; bad[i] = run * dt > 2.5          # held deformation longer than a hold
    bad[-max(1, int(.5 / dt)):] |= on[-max(1, int(.5 / dt)):]                                                     # still deformed when the clip ends
    br = bad.mean(); ext = ((sq > .45) | (sq < -.45) | (hsq > .5)).mean()
    out['identity'] = W['identity'] * clip(1 - br / .2) * clip(1 - ext / .05)
    if br > .03: notes.append(f'deformation not restored {br:.0%}')
    tw = (np.abs((hl - root)[:, 1] - (hr - root)[:, 1]) < .02) & (np.abs(np.linalg.norm(vL, axis=1) - np.linalg.norm(vRr, axis=1)) < .05) & (sHand > .3)   # 12 principles: no twins (both hands mirrored while acting)
    if tw.mean() > .15: notes.append(f'twin hands {tw.mean():.0%}')
    return out, notes, n

rows, tot, wsum = [], 0, 0
for cid, R in sorted(by.items()):
    r = score(R)
    if not r: continue
    o, notes, n = r; T = sum(o.values()); rows.append((cid, o, T, notes)); tot += T * n; wsum += n
print(f"{'char':10s} " + ' '.join(f'{k[:6]:>6s}' for k in W) + '  TOTAL  notes')
for cid, o, T, notes in rows: print(f'{cid:10s} ' + ' '.join(f'{o[k]:6.1f}' for k in W) + f'  {T:5.1f}  ' + ', '.join(notes))
if not wsum: sys.exit('no characters with enough samples')
avg = tot / wsum; verdict = 'PASS' if avg >= 85 else 'OK' if avg >= a.min else 'FIX'
print(f'\nclip score {avg:.1f}/100 -> {verdict}  (>=85 pass, >={a.min:.0f} ok)')
sys.exit(0 if avg >= a.min else 1)
