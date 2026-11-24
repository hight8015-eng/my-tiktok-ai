# vram_probe.py (v8.7, U9): run a command and record the GPU memory it needs (nvidia-smi, every 0.5 s) -> peak / mean MB + GPU utilisation.
#   python tools/vram_probe.py -- <command ...>        e.g.  python tools/vram_probe.py -- blender -b -P blender/build_set.py -- r.json out.glb --gpu
# The RTX 4060 has 8 GB: a set or render whose peak goes above ~7000 MB risks a driver reset mid-render.
import subprocess, sys, threading, time
cmd = sys.argv[sys.argv.index('--') + 1:]; S = []; stop = False
def q():
    r = subprocess.run(['nvidia-smi', '--query-gpu=memory.used,utilization.gpu,memory.total', '--format=csv,noheader,nounits'], capture_output=True, text=True)
    return [int(x) for x in r.stdout.strip().split(',')] if r.returncode == 0 else None
def loop():
    while not stop:
        v = q()
        if v: S.append(v)
        time.sleep(.5)
base = q(); th = threading.Thread(target=loop, daemon=True); th.start(); t0 = time.time(); rc = subprocess.run(cmd).returncode; stop = True; th.join()
if S and base:
    peak = max(s[0] for s in S); mean = sum(s[0] for s in S) / len(S); util = sum(s[1] for s in S) / len(S)
    print(f'VRAM before {base[0]} MB, peak {peak} MB (+{peak - base[0]}), mean {mean:.0f} MB of {base[2]} MB, GPU busy {util:.0f}%, {time.time() - t0:.0f} s, rc {rc}')
    if peak > .875 * base[2]: print('WARNING: peak above 87% of VRAM')
else: print('nvidia-smi not available; rc', rc)
sys.exit(rc)
