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
# ---- THE EMPTY FRAME ep1: times = line starts (islands) + offsets from block1.js
I = [x[0] for x in T['islands']]; E = lambda i: I[i + 1] if i + 1 < len(I) else END
SET = {0: 'street', 2: 'hall', 10: 'cctv', 11: 'hall', 18: 'cctv', 20: 'hall', 21: 'cctv', 22: 'hall', 23: 'lab', 26: 'records', 30: 'storage', 32: 'hall'}
seg = []; keys = sorted(SET)
for k, a in enumerate(keys): seg.append((SET[a], I[a], I[keys[k + 1]] if k + 1 < len(keys) else END))
BEDS = {'street': [('amb_night_m01', -30), ('crowd_m01', -38)], 'hall': [('crowd_m01', -31), ('neon_hum_m01', -40)], 'cctv': [('cctv_m01', -30), ('neon_hum_m01', -36)], 'lab': [('amb_lab_m01', -30), ('energy_m02', -38)], 'records': [('amb_night_m01', -32)], 'storage': [('drip_m01', -36), ('amb_night_m01', -32)]}
for name, a, b in seg:
    for snd, lv in BEDS[name]:
        if name == 'hall' and snd == 'crowd_m01' and a < I[5] < b:          # the blackout: the room goes silent, then the crowd panics
            bed(snd, a, I[4] + .6, lv); bed('crowd_angry_m01', I[5] + .5, b + .3, -30)
        else: bed(snd, a, b + .3, lv, xf=.12 if snd == 'drip_m01' else .9)
if os.path.exists('out/steps.json'):
    for i, e in enumerate(json.load(open('out/steps.json'))):
        sc = max(.35, min(1, e.get('k', 1))); hit('steps_m01', e['t'], 'small', pan=(-.12 if e['foot'] == 'L' else .12), dur=.2, fade=.07, lpf_hz=2600, jit=-13 + (np.random.RandomState(i).rand() - .5) * 2 + 20 * np.log10(sc))
hit('chime_20', .2, 'small', dur=1.6); hit('applause_73', I[1] + .3, 'small', dur=2.0); hit('shine_25', I[2] + .4, 'small', dur=1.2); hit('cash_n01', I[2] + 1.2, 'small', dur=.8)
hit('lever_m01', I[4] + .45, 'mid', dur=.5); hit('boom_n02', I[4] + .55, 'big', lpf_hz=500, dip=True); hit('heartbeat_m01', I[4] + 1.0, 'small', dur=2.4)
hit('click_26', I[5] + .45, 'small', dur=.3); hit('voice_react_37', I[5] + .7, 'mid', dur=1.4); hit('suspense_hit_m01', I[6] + .2, 'big', dip=True, dur=1.8); hit('voice_react_41', I[6] + .4, 'small', dur=1.2)
hit('door_lock_m01', I[8] + .3, 'mid', dur=.8); hit('rattle_16', I[8] + .9, 'mid', dur=1.0); hit('gate_iron_m01', I[8] + .4, 'small', dur=1.2)
hit('computer_m01', I[10] + .2, 'small', dur=1.2); hit('tape_hiss_m01', I[11], 'small', dur=2.0); hit('reveal_m01', I[12] + .2, 'small', dur=1.6)
hit('door_creak_m01', I[13], 'mid', dur=1.4, rev=.3); hit('whoosh_soft_n01', I[13] - .1, 'small', dur=.6); hit('shine_25', I[14] + .6, 'small', dur=1.0); hit('suspense_hit_n01', I[15] + .3, 'mid', dur=1.6)
hit('scan_m01', I[17] + .1, 'small', dur=1.4); hit('computer_m01', I[18] + .8, 'small', dur=1.2); hit('film_roll_n01', I[19] + .2, 'small', dur=1.6); hit('tape_hiss_m01', I[20], 'small', dur=3.0)
hit('paper_n01', I[22] + .3, 'small', dur=.6); hit('suspense_hit_m01', I[22] + 1.6, 'mid', dur=1.6)
hit('paper_n02', I[23] + .5, 'small', dur=.6); hit('energy_m01', I[24] + .9, 'mid', dur=2.4); hit('shimmer_63', I[25] + .2, 'mid', dur=2.0)
hit('paper_n03', I[26] + .4, 'small', dur=.6); hit('paper_n04', I[26] + 1.4, 'small', dur=.6); hit('stomp_n01', I[28] + .6, 'mid', dur=.6); hit('mboom_100', I[28] + .6, 'mid', dur=1.2); hit('heartbeat_m01', I[29] + .3, 'small', dur=2.4)
hit('door_creak_m01', I[30], 'mid', dur=1.6, rev=.3); hit('click_n01', I[30] + .3, 'small', dur=.3); hit('reveal_m01', I[31] + 1.0, 'big', dip=True, dur=2.0); hit('shimmer_64', I[31] + 1.1, 'mid', dur=2.0); hit('door_m01', I[31] + 1.6, 'mid', dur=1.0)
hit('suspense_hit_n01', I[32] + .2, 'mid', dur=1.6); hit('hit_dramatic_10', I[33] + .4, 'big', rev=.3, dip=True); hit('voice_react_44', I[34] + .5, 'small', dur=1.2)
hit('lever_m01', I[36] + 1.2, 'mid', dur=.5); hit('boom_n02', I[36] + 1.3, 'mid', lpf_hz=500)
# v3 (engine v9 props that act): chairs swivel and roll, doors open and shut, the Blender dust sheet is pulled off
hit('door_m01', I[13] + .05, 'small', dur=1.0); hit('cloth_n01', I[18] + .7, 'small', dur=.6); hit('cloth_n02', I[19] + .4, 'small', dur=.6)
hit('door_m01', I[26] + .05, 'small', dur=1.0); hit('door_m01', I[26] + 2.25, 'small', dur=.8, lpf_hz=3000); hit('swish_n01', I[26] + 2.35, 'small', dur=.7); hit('cloth_n02', I[27] + .7, 'small', dur=.7)
hit('swish_n01', I[29] + 1.3, 'small', dur=.7); hit('cloth_n01', I[29] + 1.35, 'small', dur=.6)
hit('whoosh_n01', I[31] + .45, 'mid', dur=.9); hit('cloth_n01', I[31] + .55, 'mid', dur=.9); hit('door_m01', I[31] + 1.55, 'mid', dur=1.0)
hit('kwing_67', I[38] + .3, 'mid', dur=1.0); hit('keys_m01', I[40] + .8, 'small', dur=1.2); hit('mding_103', I[42] + 1.5, 'mid', dur=1.6)
duck = 1 - .3 * np.clip(env * 2.5, 0, 1)
bus = np.stack([vo, vo]) * .9 + BED * duck * QUIET + B
nom = bus; wr('aud/nomusic.wav', nom)
S = Score(END)
S.cue('mystery_pizz', 0, I[4] + .6, key='D', k=.65)
S.cue('suspense_reveal', I[5] + .3, I[13] - I[5] - .3, key='D', k=.6, fadein=.6); S.sting('braam', I[6] + .2, .8, 'D')
S.cue('mystery_pizz', I[13] - .2, I[23] - I[13] + .2, key='D', k=.6, fadein=.6)
S.cue('dark_ambient', I[23] - .2, I[30] - I[23] + .2, key='D', k=.6, fadein=.6)
S.cue('tension_pulse', I[30] - .2, I[32] - I[30] + .2, bpm=96, key='D', k=.75, fadein=.5); S.sting('braam', I[31] + 1.0, .8, 'D')
S.cue('suspense_reveal', I[32] - .2, I[38] - I[32] + .2, key='D', k=.7, fadein=.5); S.sting('braam', I[33] + .4, .9, 'D')
S.cue('mystery_pizz', I[38] - .2, END - I[38] + .2, key='D', k=.65, fadein=.6)
S.duck(T['env'], depth=.35); S.voice_eq()
mb = S.mix(rev=.18, end=END); mb = mb[:, :N] if mb.ndim == 2 else np.stack([mb, mb])[:, :N]
m = np.zeros(N)
for c in range(2): m += np.abs(mb[c, :N])
m /= 2; sm = uniform_filter1d(m ** 2, int(3.0 * SR)) ** .5 + 1e-9
tgt = db(-19); gain = np.clip(tgt / sm, 10 ** (-16 / 20), 10 ** (16 / 20)); gain[sm < tgt * 10 ** (-24 / 20)] = 1
gain = uniform_filter1d(gain, int(.5 * SR)); bo = np.ones(N); a, b = int((I[4] + .6) * SR), int((I[5] + .4) * SR); bo[a:b] = .15   # the blackout: music almost gone for the 3 seconds
mb = mb * gain * bo; mb = mb * (1 - .2 * np.clip(env * 2.5, 0, 1)) * QUIET
wr('aud/music_bed.wav', mb); wr('aud/music.wav', nom + mb)
print('audio ef1 ok', END, 'V=%.1f dBFS' % (20 * np.log10(V)))
