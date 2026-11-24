# python tools/finish.py <out_dir> "<name>" [--max-mb 29] [--src video.mp4]   (run from the project root)
# v8.4 (2026-11-24): quality. Small file = HEVC two-pass at the exact budget; + a MASTER (H.264 crf 16, no size limit) per mix; BT.709 tags.
# v8 (2026-11-23): Windows-safe replacement for finish.sh (kept beside it). Same result: concat out/part*.mp4 -> master
# aud/nomusic.wav (+ aud/music.wav) to -14 LUFS / -1.5 dBTP -> x264 with the crf raised until the file fits --max-mb ->
# "<name> (ไม่มีเพลง).mp4" + "<name> (มีเพลง).mp4". Fixes from ep4: concat list uses plain file names (Windows ffmpeg cannot open
# /e/... paths), loudnorm JSON is found with a regex (ffmpeg prints other lines after it), no bash/python3 shim needed.
import argparse, glob, json, os, re, shutil, subprocess, sys

ap = argparse.ArgumentParser()
ap.add_argument('out_dir'); ap.add_argument('name')
ap.add_argument('--max-mb', type=float, default=29.0, help='largest file size in MB (SendUserFile limit is 30 MiB)')
ap.add_argument('--src', help='a finished picture instead of out/part*.mp4')
ap.add_argument('--crf', type=int, default=23, help='first crf to try')
ap.add_argument('--small-codec', default='hevc', choices=['hevc', 'h264'], help='codec of the file that must fit --max-mb (v8.4: hevc two-pass)')
ap.add_argument('--master-crf', type=int, default=16, help='crf of the MASTER file (no size limit)')
ap.add_argument('--no-master', action='store_true')
a = ap.parse_args()

def run(cmd, **k):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', **k)
    if r.returncode: sys.exit(f'FAILED: {" ".join(cmd[:4])} ...\n{r.stderr[-1500:]}')
    return r

def frames(p):
    out = run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', p]).stdout
    return int(re.sub(r'\D', '', out) or 0)

# --- safety: temp files on E:, enough free space
tmp = os.environ.get('TEMP', '')
if tmp[:2].lower() == 'c:' or not tmp:
    os.environ['TEMP'] = os.environ['TMP'] = 'E:/Claude Animate/render/tmp'; os.makedirs(os.environ['TEMP'], exist_ok=True)
free = shutil.disk_usage(os.path.abspath('.')).free / 1e9
if free < 5: sys.exit(f'only {free:.1f} GB free on this drive: stop (need >= 5 GB)')

# --- picture
T = json.load(open('src/timing.json', encoding='utf-8')); want = int(round(T['end'] * 30))
src = a.src
if not src:
    parts = sorted(glob.glob('out/part*.mp4'), key=lambda p: int(re.findall(r'\d+', os.path.basename(p))[0]))
    if not parts: sys.exit('no out/part*.mp4')
    have = sum(frames(p) for p in parts)
    if have != want: sys.exit(f'frame count {have} != {want} (timing end {T["end"]} s): re-render the short part first')
    with open('out/list.txt', 'w', encoding='utf-8') as f:
        for p in parts: f.write(f"file '{os.path.basename(p)}'\n")
    run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'out/list.txt', '-c', 'copy', 'out/full.mp4']); src = 'out/full.mp4'
print('picture', src, frames(src), 'frames')

# --- sound: compressor + limiter, then two-pass loudnorm to -14 LUFS / -1.5 dBTP
def master(n):
    lim, fin = f'aud/{n}_lim.wav', f'aud/{n}_final.wav'
    run(['ffmpeg', '-v', 'error', '-y', '-i', f'aud/{n}.wav', '-af', 'acompressor=threshold=0.25:ratio=3:attack=5:release=120:makeup=1,volume=8.2dB,alimiter=limit=0.74:attack=2:release=60:level=disabled', '-ar', '48000', lim])
    err = run(['ffmpeg', '-hide_banner', '-i', lim, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr
    d = json.loads(re.search(r'\{[^{}]*"input_i"[^{}]*\}', err, re.S).group(0))
    f = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}"
         f":measured_thresh={d['input_thresh']}:offset={d['target_offset']}:linear=true")
    run(['ffmpeg', '-v', 'error', '-y', '-i', lim, '-af', f, '-ar', '48000', fin]); return fin
mixes = [('ไม่มีเพลง', master('nomusic'))] + ([('มีเพลง', master('music'))] if os.path.exists('aud/music.wav') else [])

# --- encode (v8.4, quality). Per mix: a SMALL file that fits --max-mb and a MASTER for uploading from the PC.
#   small : HEVC (x265 slow) two-pass at the exact bitrate budget; on the EP6 test clip it scored VMAF 88.5 vs 86.8 for x264 at the same size
#           (iPhone, TikTok, Reels and Shorts all accept hvc1). --small-codec h264 keeps the old x264 crf loop.
#   MASTER: H.264 High, crf --master-crf (default 16), VMAF ~99.9 vs the near-lossless mezzanine; the platforms re-encode anyway, so give them a clean source.
# Colour: the parts are BT.709 limited range (render.js v8.4); an old full-range (yuvj) source is converted here.
dur = want / 30
os.makedirs(a.out_dir, exist_ok=True)
pf = run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=pix_fmt', '-of', 'csv=p=0', src]).stdout.strip()
VF = ('scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p' if pf.startswith('yuvj') else 'format=yuv420p')
TV = ['-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
AUD_K = 160

def small_hevc():
    kbps = int((a.max_mb * 1e6 * 8 / dur - AUD_K * 1000) / 1000 * 0.975)
    for attempt in range(4):
        base = ['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', VF, '-c:v', 'libx265', '-preset', 'slow', '-b:v', f'{kbps}k']
        run(base + ['-x265-params', 'log-level=error:pass=1:stats=out/.x265.log', '-an', '-f', 'null', '-'])
        run(base + ['-x265-params', 'log-level=error:pass=2:stats=out/.x265.log', '-tag:v', 'hvc1', *TV, '-an', '-movflags', '+faststart', 'out/.v.mp4'])
        mb = os.path.getsize('out/.v.mp4') / 1e6 + AUD_K * 1000 * dur / 8 / 1e6
        print(f'small hevc {kbps} kbps -> {mb:.1f} MB')
        if mb < a.max_mb: return kbps
        kbps = int(kbps * 0.95)
    sys.exit('small file does not fit: lower --max-mb expectations or shorten the clip')

def small_h264():
    crf = a.crf
    while True:
        run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', VF, '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-tune', 'animation', *TV, '-an', '-movflags', '+faststart', 'out/.v.mp4'])
        mb = os.path.getsize('out/.v.mp4') / 1e6 + AUD_K * 1000 * dur / 8 / 1e6
        if mb < a.max_mb or crf >= 35: return crf
        crf += 2; print(f'too big ({mb:.1f} MB) -> crf {crf}')

q = small_hevc() if a.small_codec == 'hevc' else small_h264()
if not a.no_master:
    run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', VF, '-c:v', 'libx264', '-preset', 'slow', '-crf', str(a.master_crf), '-tune', 'animation', *TV, '-an', '-movflags', '+faststart', 'out/.vm.mp4'])

def mux(vid, wav, out, ab):
    run(['ffmpeg', '-v', 'error', '-y', '-i', vid, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', f'{ab}k', '-shortest', '-movflags', '+faststart', out])
    st = run(['ffmpeg', '-hide_banner', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', st); P = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', st)
    print(f'{out}  {os.path.getsize(out) / 1e6:.1f} MB  {I[-1] if I else "?"} LUFS  peak {P[-1] if P else "?"} dBFS')

for tag, wav in mixes:
    mux('out/.v.mp4', wav, os.path.join(a.out_dir, f'{a.name} ({tag}).mp4'), AUD_K)
    if not a.no_master: mux('out/.vm.mp4', wav, os.path.join(a.out_dir, f'{a.name} ({tag}) MASTER.mp4'), 256)
print('small', a.small_codec, q)
