# EP5 audio (THE PUPPET MASTER ตอน 5, from the ep4 level model). Run from the render root (tools/score.py, src/timing.json, aud/vo.wav):  python audio_ep3.py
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
    x = rd(LIB + name + '.wav'); x = x * (db(rel) / (np.sqrt((x ** 2).mean()) + 1e-9)); L = int(xf * SR); n = int((t1 - t0) * SR); out = np.zeros(n); pos = 0; first = True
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
# ---- EP5 "หุ่นเชิดตัวแรก": times from the picture (block5.js) and the word anchors in src/timing.json
def wt(w, fb, n=1):
    seen = 0
    for c in T['caps']:
        if w in str(c[2]).replace('*', ''):
            seen += 1
            if seen == n: return c[0]
    return fb
HIT = wt('ชน', 51.5) + .4; BRK = wt('แตกกระจาย', 52.9); RB = wt('ระเบิด', 71.6); IN0 = 14.58
# ambience: rain outside (street 3.4-10.6), muffled rain + room tone inside the hideout, louder rain while the door is open (30.8 on)
bed('amb_rain_m01', 3.3, 10.7, -26); bed('neon_hum_m01', 3.3, 7.6, -34)
bed('amb_rain_m01', 0, 3.5, -36); bed('amb_rain_m01', 14.4, 30.8, -38); bed('amb_rain_m01', 30.7, END, -31, pan=.3)
bed('drone_dark_m01', 0, 3.6, -32); bed('drone_dark_m01', 14.4, END, -35); bed('neon_hum_m01', 14.4, END, -38, pan=-.2)
bed('computer_m01', 16.85, 18.7, -30, xf=.3, pan=-.3)
# footsteps: the real heel strikes logged by walkAlong (Noah on the street, the entrance, the tall man's walk)
for i, e in enumerate(json.load(open('out/steps.json'))):
    sc = max(.35, min(1, e.get('k', 1))); big = e.get('id') == 'tall'
    hit('steps_m01', e['t'], 'small', pan=(-.12 if e['foot'] == 'L' else .12), dur=.2, fade=.07, lpf_hz=2200 if big else 2800, jit=(-11 if big else -14) + (np.random.RandomState(i).rand() - .5) * 2 + 20 * np.log10(sc))
# E01 hook: the thread leaves, meets the shield, shatters
hit('energy_m01', .3, 'small', dur=1.1); hit('glass_crack_m01', 1.35, 'mid', pan=.2); hit('glass_m01', 2.2, 'big', pan=.2, rev=.25, dip=True); hit('shimmer_63', 2.25, 'small', dur=1.2)
hit('whoosh_soft_n01', 3.35, 'small', dur=.7); hit('whoosh_n01', 7.45, 'mid', dur=.7); hit('whoosh_soft_n01', 10.5, 'small', dur=.6)
# E05 the puppet: three strings snap on "ทรยศ"
for k, d in enumerate((0, .12, .24)): hit('whip_n02', 12.53 + d, 'small', pan=(-.3, .3, 0)[k], dur=.35)
hit('suspense_hit_n01', 12.5, 'mid', dur=1.8)
# E06-E10 the hideout and the crew
hit('whoosh_n02', IN0 - .1, 'mid', dur=.8); hit('paper_n01', 17.7, 'small', pan=-.3)
hit('punch_53', 19.07, 'mid', pan=.3); hit('punch_55', 19.87, 'mid', pan=.3); hit('rattle_16', 19.1, 'small', pan=.35, dur=.8); hit('rattle_16', 19.9, 'small', pan=.35, dur=.9)
hit('draw_line_n01', 21.0, 'small', pan=-.3, dur=1.9)
hit('shimmer_64', 25.9, 'small', dur=2.2)
# E12 lightning, E13 the door slides open on the rain, E15 the cold aura
hit('mrumble_114', 28.6, 'mid', dur=2.2, dip=True); hit('scrape_metal_m01', 30.8, 'mid', pan=.5, dur=.9); hit('suspense_hit_m01', 31.0, 'mid', dur=2.0)
hit('energy_m02', 35.25, 'small', dur=2.2)
# E19-E21 the tall man, the power, the shield, the burst
hit('suspense_hit_n01', 47.0, 'mid', dur=2.0); hit('heartbeat_m01', 49.5, 'small', dur=2.0); hit('energy_shot_n01', 50.3, 'mid', dur=1.2)
hit('glass_crack_m01', HIT, 'mid', pan=.15); hit('glass_m01', BRK, 'big', rev=.3, dip=True); hit('shimmer_63', BRK + .05, 'small', dur=1.4)
hit('swoosh_n01', 58.6, 'small', dur=.5)
# E26-E27 the map: paper, then one tick per red dot, the last one lands on "ระเบิด"
hit('cloth_n01', 65.1, 'small', dur=.6); hit('paper_n03', 66.3, 'small'); hit('paper_n04', 67.0, 'small')
for i in range(8):
    at = 68.2 + .15 + i * (RB - 68.2 - .15) / 7
    hit('click_n01', at, 'small', pan=(i % 3 - 1) * .25, jit=-2)
hit('hit_n01', RB, 'mid', dip=True)
# E29 the city: distant flares wake one after another, E31 the first one bursts
hit('whoosh_trail_n01', 75.6, 'mid', dur=1.2)
for i in range(9): hit('mboom_100', 75.74 + .3 + i * .36, 'small', pan=-.6 + i * .15, lpf_hz=900, dur=1.2, jit=-6)
hit('hit_dramatic_10', 84.34, 'big', rev=.4, dip=True); hit('boom_n02', 84.36, 'mid', lpf_hz=1200, dur=2.0)
# ---- bus balance: beds duck under speech; impacts + steps do not (they are timed to the picture)
duck = 1 - .3 * np.clip(env * 2.5, 0, 1)
bus = np.stack([vo, vo]) * .9 + BED * duck * QUIET + B
nom = bus; wr('aud/nomusic.wav', nom)
# ---- music: 5 acts (hook / the crew / the visitors / the clash / the map)
S = Score(END)
S.cue('tension_pulse', 0, 10.8, bpm=92, key='D', k=.8); S.sting('hit_boom', 2.2, .7, 'D')
S.cue('mystery_pizz', 10.4, 20.4, key='D', k=.6, fadein=.9)
S.cue('suspense_reveal', 30.5, 19.2, key='D', k=.7, fadein=.9)
S.cue('villain', 49.4, 15.6, bpm=72, key='D', k=.55, fadein=.6); S.sting('braam', BRK, .7, 'D')
S.cue('dark_ambient', 64.8, END - 64.8, key='D', k=.65, fadein=.9); S.sting('braam', 84.34, .8, 'D')
S.duck(T['env'], depth=.35); S.voice_eq()
mb = S.mix(rev=.18, end=END); mb = mb[:, :N] if mb.ndim == 2 else np.stack([mb, mb])[:, :N]
m = np.zeros(N)
for c in range(2): m += np.abs(mb[c, :N])
m /= 2; sm = uniform_filter1d(m ** 2, int(3.0 * SR)) ** .5 + 1e-9
tgt = db(-19); gain = np.clip(tgt / sm, 10 ** (-16 / 20), 10 ** (16 / 20)); gain[sm < tgt * 10 ** (-24 / 20)] = 1
gain = uniform_filter1d(gain, int(.5 * SR))
mb = mb * gain; mb = mb * (1 - .2 * np.clip(env * 2.5, 0, 1)) * QUIET
wr('aud/music_bed.wav', mb); wr('aud/music.wav', nom + mb)
print('audio ep5 ok', END, 'V=%.1f dBFS' % (20 * np.log10(V)))
