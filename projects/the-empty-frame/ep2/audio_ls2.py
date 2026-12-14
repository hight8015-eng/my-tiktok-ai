# THE EMPTY FRAME ep1 audio (detective channel), same level model as EP6). Run from the render root (tools/score.py, src/timing.json, aud/vo.wav):  python audio_ep3.py
# v1 sounded messy (measured): music sat -5..-47 dB under the voice, SFX swung -25..-57 dB, 8 music cues in 93 s, SFX timed from the script not the picture.
# v2 = a LEVEL MODEL. Every sound is normalised to a target relative to the narration level V (RMS of the voice while it speaks):
#   beds -28 dB | small -18 (steps, paper, door) | mid -13 (whooshes, crowd) | big -8 (the 3 story hits) | music -19 dB, levelled, ducked 3 dB under speech.
# Picture sync: times are taken from shots.js / the animation, not guessed:  punch hits W01 1.75, W11 29.8 (28.7 + at 1.1); door light W05 14.45; paper lands W16 ~41.3;
#   Aren walks 15.0-23.62 (AW stops at x -3), walk() cycle = rate 1.45 -> heel strike every (k+.5)/(2*rate) s.
# Music = 5 acts, one cue each (crossfaded .9 s): hook 0 / inside 14.5 / reveal 47 / villain 55.3 / end 88.2; silence 87.0-88.2 before the last line's hit.
import sys, os, json, wave, numpy as np
sys.path.insert(0, 'tools'); from score import *
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.ndimage import uniform_filter1d
LIB = os.environ.get('SFXLIB', 'E:/Claude Animate/projects/sfx_library/')
T = json.load(open('src/timing.json', encoding='utf-8')); END = T['end']; N = int(END * SR)
def rd(p):
    with wave.open(p) as w: sr = w.getframerate(); ch = w.getnchannels(); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    a = a.reshape(-1, ch).mean(1)
    if sr != SR: a = np.interp(np.arange(int(len(a) * SR / sr)) * sr / SR, np.arange(len(a)), a)
    return a
def wr(p, x):
    x = x / max(1, np.abs(x).max() / .95)
    with wave.open(p, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x.T * 32767).astype(np.int16).tobytes())
vo = rd('aud/vo.wav')[:N]; vo = np.pad(vo, (0, N - len(vo)))
envf = np.array(T['env'], float); env = np.repeat(envf, SR // 30)[:N]; env = np.pad(env, (0, N - len(env)))
speak = np.abs(vo) > 0.02
V = np.sqrt((vo[speak] ** 2).mean())                                  # narration RMS while speaking = the reference for every level
db = lambda d: V * 10 ** (d / 20)
def win_rms_max(x, w=int(.3 * SR)):
    if len(x) < w: return np.sqrt((x ** 2).mean()) + 1e-9
    c = np.cumsum(np.r_[0, x.astype(np.float64) ** 2]); r = np.sqrt((c[w:] - c[:-w]) / w); return r.max() + 1e-9
def trim_lead(x, thr=.03):                                             # the transient lands ON the requested time
    k = np.argmax(np.abs(x) > thr * np.abs(x).max()); return x[max(0, k - int(.004 * SR)):]
B = np.zeros((2, N)); BED = np.zeros((2, N)); QUIET = np.ones(N)       # sfx bus, ambience bus, pre-hit dip curve for beds + music
def put(bus, x, t, pan=0.):
    i = int(t * SR)
    if i < 0 or i >= N: return
    n = min(len(x), N - i); bus[0, i:i + n] += x[:n] * np.sqrt((1 - pan) / 2) * 1.41; bus[1, i:i + n] += x[:n] * np.sqrt((1 + pan) / 2) * 1.41
LV = {'small': -18, 'mid': -13, 'big': -8}
def hit(name, t, tier='small', pan=0., dur=None, rev=0., lpf_hz=None, fade=.03, dip=False, jit=1.):
    x = rd(LIB + name + '.wav'); x = trim_lead(x)
    if dur: x = x[:int(dur * SR)]
    if lpf_hz: x = sosfilt(butter(2, lpf_hz, 'low', fs=SR, output='sos'), x)
    f = int(fade * SR); x = x.copy(); x[-f:] *= np.linspace(1, 0, min(f, len(x)))
    x = x * (db(LV[tier] + jit) / win_rms_max(x))
    if rev: ir = np.exp(-np.arange(int(1.2 * SR)) / SR / .35) * np.random.RandomState(3).randn(int(1.2 * SR)); ir /= np.sqrt((ir ** 2).sum()); x = x + fftconvolve(x, ir)[:len(x)] * rev
    put(B, x, t, pan)
    if dip:                                                           # pre-hit dip: beds + music duck 5 dB for .35 s so the hit lands out of near-silence
        a, z = int((t - .35) * SR), int(t * SR); QUIET[max(0, a):z] = np.minimum(QUIET[max(0, a):z], .56)
        QUIET[z:z + int(.5 * SR)] = np.minimum(QUIET[z:z + int(.5 * SR)], np.linspace(.56, 1, int(.5 * SR)))
def bed(name, t0, t1, rel=-28, xf=.9, pan=0.):                       # looped ambience with equal-power cross-fades at the loop seam and at both ends
    x = rd(LIB + name + '.wav'); x = x * (db(rel) / (np.sqrt((x ** 2).mean()) + 1e-9)); L = min(int(xf * SR), len(x) // 3); n = int((t1 - t0) * SR); out = np.zeros(n); pos = 0; first = True
    while pos < n:
        seg = x.copy()
        if not first: seg[:L] *= np.sin(np.linspace(0, np.pi / 2, L))
        end = pos + len(seg)
        if end < n: seg[-L:] *= np.cos(np.linspace(0, np.pi / 2, L))
        m = min(len(seg), n - pos); out[pos:pos + m] += seg[:m]; pos = end - L; first = False
    g = np.minimum(1, np.minimum(np.arange(n), n - np.arange(n)) / (xf * SR)); put(BED, out * g, t0, pan)
def steps(t0, t1, rate, g_db=-31, stop=None):
    st = []; k = int(np.ceil(t0 * 2 * rate - .5))
    while True:
        t = (k + .5) / (2 * rate); k += 1
        if t > t1: break
        if t >= t0: st.append(t)
    for i, t in enumerate(st):
        sc = 1.0 if stop is None or t < stop else max(.35, 1 - (t - stop) * 1.5)
        hit('steps_m01', t, 'small', pan=(-.12 if i % 2 else .12), dur=.2, fade=.07, lpf_hz=2600, jit=g_db + 18 + (np.random.RandomState(i).rand() - .5) * 2 + 20 * np.log10(sc))
# ---- THE LAST SCREAM (case 2): times = line starts (islands) + offsets from block2.js
I = [x[0] for x in T['islands']]; E = lambda i: I[i + 1] if i + 1 < len(I) else END
SET = {0: 'manor', 2: 'bedroom', 6: 'manor', 8: 'bedroom', 10: 'manor', 11: 'interro', 18: 'bedroom', 23: 'lab', 30: 'bedroom', 36: 'manor', 39: 'lab', 41: 'interro', 46: 'flash', 52: 'interro', 53: 'lab', 54: 'bedroom', 55: 'manor', 57: 'bedroom', 58: 'manor'}
seg = []; keys = sorted(SET)
for k, a in enumerate(keys): seg.append((SET[a], I[a], I[keys[k + 1]] if k + 1 < len(keys) else END))
BEDS = {'manor': [('amb_rain_m01', -26), ('siren_m02', -42)], 'bedroom': [('amb_rain_m01', -36), ('neon_hum_m01', -44)], 'flash': [('amb_rain_m01', -40), ('whisper_wind_m01', -38)],
        'interro': [('neon_hum_m01', -34)], 'lab': [('neon_hum_m01', -38), ('tape_hiss_m01', -40)]}
for name, a, b in seg:
    for snd, lv in BEDS[name]: bed(snd, a, b + .3, lv, xf=.6)
if os.path.exists('out/steps.json'):
    for i, e in enumerate(json.load(open('out/steps.json'))):
        sc = max(.35, min(1, e.get('k', 1))); hit('steps_m01', e['t'], 'small', pan=(-.12 if e['foot'] == 'L' else .12), dur=.2, fade=.07, lpf_hz=2600, jit=-13 + (np.random.RandomState(i).rand() - .5) * 2 + 20 * np.log10(sc))
hit('suspense_hit_n01', .25, 'mid', dur=1.6); hit('siren_m01', I[1] + .2, 'mid', dur=2.6, lpf_hz=4000); hit('door_creak_m01', I[2] + .1, 'small', dur=1.2)
hit('door_lock_m01', I[3] + .5, 'mid', dur=.8); hit('door_lock_e_m01', I[3] + 1.0, 'small', dur=.8); hit('click_n01', I[4] + .5, 'small', dur=.3)
hit('suspense_hit_m01', I[6] + .2, 'mid', dur=1.6); hit('scream_72', I[7] + 3.2, 'mid', dur=1.6, lpf_hz=2200, rev=.5); hit('heartbeat_m01', I[9] + .6, 'small', dur=2.4); hit('hit_dramatic_10', I[9] + 1.6, 'big', dip=True, rev=.3)
hit('suspense_hit_n01', I[10] + .2, 'mid', dur=1.6); hit('click_26', I[13] + 1.4, 'small', dur=.3); hit('paper_n01', I[16] + .4, 'small', dur=.6)
hit('door_creak_m01', I[18] + .05, 'mid', dur=1.4, rev=.3); hit('reveal_m01', I[20] + .4, 'mid', dur=1.6); hit('click_n01', I[22] + .4, 'small', dur=.3)
hit('click_n01', I[23] + 1.4, 'small', dur=.3); hit('scream_72', I[24] + .2, 'mid', dur=1.4, lpf_hz=3000, rev=.2); hit('hit_dramatic_10', I[26] + .7, 'big', dip=True, rev=.3)
hit('radio_m01', I[28] + 2.0, 'mid', dur=2.6, lpf_hz=3500); hit('mboom_100', I[28] + 4.3, 'mid', dur=1.2); hit('heartbeat_m01', I[29] + .5, 'small', dur=2.4)
hit('suspense_hit_m01', I[30] + .2, 'mid', dur=1.6); hit('reveal_m01', I[32] + .5, 'big', dip=True, dur=2.0); hit('click_26', I[33] + .4, 'small', dur=.3); hit('click_26', I[34] + .5, 'mid', dur=.3)
hit('scream_long_51', I[34] + .8, 'mid', dur=2.4, lpf_hz=2400, rev=.6); hit('suspense_hit_n01', I[36] + .2, 'mid', dur=1.6); hit('hit_dramatic_11', I[41] + 3.2, 'big', dip=True, rev=.3)
hit('heartbeat_m01', I[43] + .4, 'small', dur=2.4); hit('reverse_whoosh_n01', I[46] - .3, 'mid', dur=1.0); hit('radio_m01', I[47] + .3, 'small', dur=2.4, lpf_hz=3000)
hit('click_n01', I[48] + .2, 'mid', dur=.3); hit('scream_72', I[48] + .6, 'mid', dur=1.4, rev=.3); hit('click_26', I[49] + 2.0, 'mid', dur=.3); hit('door_m01', I[51] + .2, 'small', dur=.8)
hit('whoosh_n01', I[52] - .2, 'mid', dur=.8); hit('hit_dramatic_10', I[52] + .4, 'big', dip=True, rev=.3); hit('click_n01', I[53] + .2, 'small', dur=.3)
# kit audio targets (docs/07 6): ~8 hits per 10 s, whooshes on about 1 in 3 camera moves (station glides happen at caption chunks, see block2 STN)
CAPS = [c[0] for c in T['caps']]; ST = []
for i in range(len(I)):
    t0, t1, last = I[i], E(i), I[i]
    for tc in CAPS:
        if tc < t0 + 1.2 or tc > t1 - .9 or tc - last < 1.3: continue
        ST.append(tc); last = tc
for k, tc in enumerate(ST):
    if k % 3 == 0: hit(['whoosh_soft_n01', 'swish_n01', 'whoosh_n02'][k % 3 if k % 3 else (k // 3) % 3], tc - .08, 'small', dur=.5, lpf_hz=5000, pan=(.15 if k % 2 else -.15))
print('station whooshes', len(ST[::3]), 'of', len(ST), 'stations')
hit('scream_long_51', I[57] + .3, 'small', dur=2.2, lpf_hz=1800, rev=.8); hit('siren_m02', I[59] + .5, 'small', dur=3.5, lpf_hz=3000)
duck = 1 - .3 * np.clip(env * 2.5, 0, 1)
bus = np.stack([vo, vo]) * .9 + BED * duck * QUIET + B
nom = bus; wr('aud/nomusic.wav', nom)
S = Score(END)
S.cue('mystery_pizz', 0, I[6] + .2, key='D', k=.6)
S.cue('suspense_reveal', I[6] - .1, I[11] - I[6] + .1, key='D', k=.6, fadein=.5); S.sting('braam', I[9] + 1.6, .8, 'D')
S.cue('mystery_pizz', I[11] - .2, I[23] - I[11] + .2, key='D', k=.55, fadein=.6)
S.cue('dark_ambient', I[23] - .2, I[36] - I[23] + .2, key='D', k=.6, fadein=.6); S.sting('braam', I[26] + .7, .8, 'D')
S.cue('tension_pulse', I[36] - .2, I[46] - I[36] + .2, bpm=92, key='D', k=.7, fadein=.5); S.sting('braam', I[41] + 3.2, .9, 'D')
S.cue('dark_ambient', I[46] - .2, I[52] - I[46] + .2, key='D', k=.7, fadein=.4)
S.cue('suspense_reveal', I[52] - .2, I[58] - I[52] + .2, key='D', k=.65, fadein=.5); S.sting('braam', I[52] + .4, .9, 'D')
S.cue('mystery_pizz', I[58] - .2, END - I[58] + .2, key='D', k=.6, fadein=.6)
S.duck(T['env'], depth=.35); S.voice_eq()
mb = S.mix(rev=.18, end=END); mb = mb[:, :N] if mb.ndim == 2 else np.stack([mb, mb])[:, :N]
m = np.zeros(N)
for c in range(2): m += np.abs(mb[c, :N])
m /= 2; sm = uniform_filter1d(m ** 2, int(3.0 * SR)) ** .5 + 1e-9
tgt = db(-19); gain = np.clip(tgt / sm, 10 ** (-16 / 20), 10 ** (16 / 20)); gain[sm < tgt * 10 ** (-24 / 20)] = 1
gain = uniform_filter1d(gain, int(.5 * SR)); bo = np.ones(N); a, b = int((I[4] + .6) * SR), int((I[5] + .4) * SR); bo[a:b] = .15   # the blackout: music almost gone for the 3 seconds
mb = mb * gain * bo; mb = mb * (1 - .2 * np.clip(env * 2.5, 0, 1)) * QUIET
wr('aud/music_bed.wav', mb); wr('aud/music.wav', nom + mb)
print('audio ls2 ok', END, 'V=%.1f dBFS' % (20 * np.log10(V)))
