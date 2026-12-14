# EP8 audio (THE PUPPET MASTER ตอน 8, season finale, same level model as EP6). Run from the render root (tools/score.py, src/timing.json, aud/vo.wav):  python audio_ep3.py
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
# ---- EP8: times = line starts (src/timing.json islands) + offsets from block8.js shots
I = [x[0] for x in T['islands']]
bed('amb_rain_m01', 0, I[1] + .3, -27); bed('drone_dark_m01', 0, END, -34)
bed('amb_lab_m01', I[1], I[8] + .3, -29)
bed('neon_hum_m01', I[8], I[29], -33); bed('whisper_wind_m01', I[8], I[29], -34)
bed('cctv_m01', I[24], I[27] + .3, -28)
bed('siren_m01', I[29], I[35] + .3, -27); bed('amb_fire_m01', I[30], I[35] + .3, -27); bed('crowd_angry_m01', I[31], I[34] + .3, -30)
bed('neon_hum_m01', I[35], END, -34); bed('amb_fire_m01', I[35], END, -36); bed('siren_m02', I[35], I[47], -40)
if os.path.exists('out/steps.json'):
    for i, e in enumerate(json.load(open('out/steps.json'))):
        sc = max(.35, min(1, e.get('k', 1))); hit('steps_m01', e['t'], 'small', pan=(-.12 if e['foot'] == 'L' else .12), dur=.2, fade=.07, lpf_hz=2600, jit=-13 + (np.random.RandomState(i).rand() - .5) * 2 + 20 * np.log10(sc))
hit('suspense_hit_n01', .15, 'mid', dur=1.8); hit('message_n01', I[2] + .5, 'small', dur=.8); hit('computer_m01', I[2] + .4, 'small', dur=1.2)
for i in (3, 4): hit('typewriter_n01', I[i] + .02, 'small', dur=1.2)
hit('reveal_m01', I[7] + .3, 'small', dur=1.4); hit('whoosh_soft_n01', I[8] - .1, 'small', dur=.6); hit('riser_tension_n01', I[8], 'small', dur=3.0)
hit('suspense_hit_m01', I[10] + .2, 'mid', dur=1.6)
hit('glitch_m01', I[23] + .1, 'mid', dur=.6); hit('pa_feedback_m01', I[23] + .2, 'small', dur=1.0); hit('hit_dramatic_11', I[24], 'big', rev=.3, dip=True)
hit('buzzer_22', I[25] + .1, 'small', dur=.8); hit('buzzer_22', I[26] + .1, 'small', dur=.8)
hit('siren_m02', I[29], 'mid', dur=2.4); hit('boom_m01', I[30] + .3, 'big', lpf_hz=900, dip=True); hit('fire_burst_m01', I[30] + .5, 'mid', dur=1.6)
hit('war_drum_m01', I[31], 'mid', dur=2.2); hit('whoosh_n01', I[32] + .2, 'mid', dur=.6); hit('sword_n01', I[33] + .3, 'small', dur=.8)
hit('reveal_m01', I[35] + .2, 'small', dur=1.4); hit('suspense_hit_n01', I[38] + .2, 'mid', dur=1.6)
hit('hit_dramatic_10', I[39] + .1, 'big', rev=.3, dip=True)
hit('click_n01', I[47] + .9, 'mid', dur=.3); hit('glitch_m01', I[48], 'mid', dur=.8); hit('tinnitus_m01', I[50], 'small', dur=2.2)
hit('bell_doom_n01', I[52], 'big', rev=.4, dip=True); hit('suspense_hit_m01', I[53], 'mid', dur=1.8)
hit('heartbeat_m01', I[57], 'small', dur=3.0); hit('heartbeat_m01', I[60], 'small', dur=3.0)
hit('riser_n02', I[62], 'mid', dur=I[63] - I[62]); hit('hit_dramatic_11', I[63], 'big', rev=.45, dip=True); hit('bass_drop_n01', I[65], 'big', dip=True)
duck = 1 - .3 * np.clip(env * 2.5, 0, 1)
bus = np.stack([vo, vo]) * .9 + BED * duck * QUIET + B
nom = bus; wr('aud/nomusic.wav', nom)
S = Score(END)
S.cue('tension_pulse', 0, I[8], bpm=92, key='D', k=.7)
S.cue('villain', I[8] - .2, I[23] - I[8] + .2, bpm=72, key='D', k=.6, fadein=.9)
S.cue('suspense_reveal', I[23] - .2, I[29] - I[23] + .2, key='D', k=.7, fadein=.4); S.sting('braam', I[24], .8, 'D')
S.cue('tension_pulse', I[29] - .2, I[39] - I[29] + .2, bpm=104, key='D', k=.85, fadein=.5)
S.cue('villain', I[39] - .2, I[47] - I[39] + .2, bpm=72, key='D', k=.6, fadein=.6)
S.cue('suspense_reveal', I[47] - .2, I[63] - I[47] + .2, key='D', k=.7, fadein=.6); S.sting('braam', I[52], .9, 'D')
S.cue('dark_ambient', I[63] - .2, END - I[63] + .2, key='D', k=.7, fadein=.3); S.sting('braam', I[63], 1.0, 'D'); S.sting('braam', I[65], .9, 'D')
S.duck(T['env'], depth=.35); S.voice_eq()
mb = S.mix(rev=.18, end=END); mb = mb[:, :N] if mb.ndim == 2 else np.stack([mb, mb])[:, :N]
m = np.zeros(N)
for c in range(2): m += np.abs(mb[c, :N])
m /= 2; sm = uniform_filter1d(m ** 2, int(3.0 * SR)) ** .5 + 1e-9
tgt = db(-19); gain = np.clip(tgt / sm, 10 ** (-16 / 20), 10 ** (16 / 20)); gain[sm < tgt * 10 ** (-24 / 20)] = 1
gain = uniform_filter1d(gain, int(.5 * SR))
mb = mb * gain; mb = mb * (1 - .2 * np.clip(env * 2.5, 0, 1)) * QUIET
wr('aud/music_bed.wav', mb); wr('aud/music.wav', nom + mb)
print('audio ep8 ok', END, 'V=%.1f dBFS' % (20 * np.log10(V)))
