"""collect_references.py: build YOUR OWN Rick reference library from videos YOU saved (CB 2026-11-20: "we need references from
ricks. add it to the reference. script, screen frames", then "Yes, build it").

The skill compares every shot with a frame of the same kind of shot by Rick's Clips and reads his scripts for the voice
(01_STORY step 3 and 4, the rick-researcher, the blind critic, face_harvest). His videos, frames and scripts are HIS work, so the
kit never ships them: each user saves the Shorts they study (for personal study, from a source they may use) and runs this once.
It puts everything where the rules and agents already look:

    references/video/<video name>/<video name>.mp4     the video (copied; --move moves it)
    references/video/<video name>/frame_001.png ...    frames, 5 a second, 1080x1920 (padded if the video is not 9:16)
    references/video/<video name>/<title>.txt          the script as plain text (faster-whisper, tools/whisper_words.py)
    references/video/<video name>/words.json           the same script with word times

Usage:
    python tools/collect_references.py <video files and/or folders>   [--fps 5] [--move] [--no-script] [--force]
    python tools/collect_references.py --check                          how many films are ready (PASS at 8 or more)

Name the files like "<Title> - Ricks Clips.mp4" (the part after " - " is dropped for the script title). Nothing here leaves
your PC. The skill ships a ready study library in references/video as small pictures (.jpg) and scripts, never video; this tool adds your own films to it.
"""
import os, sys, glob, json, shutil, subprocess

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = os.path.join(ROOT, "..", "..", "..", "..", "render", "study", "references", "video")   # ours: frames stay out of git (render/study)
VIDEO = (".mp4", ".mov", ".mkv", ".webm", ".m4v")
NEED = 8                                   # the gates were cut from 8 whole Rick films; the critic and the reference packs want at least this many


def say(*a): print(*a, flush=True)


def check():
    rows = []
    for d in sorted(glob.glob(os.path.join(OUT, "*"))):
        if not os.path.isdir(d) or "OTHER CREATOR" in d: continue
        fr = len(glob.glob(os.path.join(d, "frame_*.png")) + glob.glob(os.path.join(d, "frame_*.jpg"))); txt = [t for t in glob.glob(os.path.join(d, "*.txt")) if os.path.getsize(t) > 50]
        rows.append((os.path.basename(d), fr, bool(txt)))
    ready = [r for r in rows if r[1] >= 20 and r[2]]
    for n, fr, t in rows: say("  %-4s %-70s frames %4d  script %s" % ("OK" if fr >= 20 and t else "PART", n[:70], fr, "yes" if t else "NO"))
    st = "PASS" if len(ready) >= NEED else "WARN"
    say("REFERENCES: %s, %d films ready (frames + script), %d folders; want %d or more (references/video)" % (st, len(ready), len(rows), NEED))
    if st != "PASS": say("  FIX: save more of Rick's Shorts and run: python tools/collect_references.py <folder of videos>")
    return 0 if st == "PASS" else 1


def title_of(stem):
    t = stem.split(" - ")[0].strip() if " - " in stem else stem
    return "".join(c for c in t if c not in '<>:"/\\|?*').strip() or "video"


def one(src, fps, move, script, force):
    stem = os.path.splitext(os.path.basename(src))[0]; d = os.path.join(OUT, stem); os.makedirs(d, exist_ok=True)
    dst = os.path.join(d, os.path.basename(src))
    if os.path.abspath(src) != os.path.abspath(dst) and (force or not os.path.exists(dst)):
        (shutil.move if move else shutil.copy2)(src, dst)
    if force: [os.remove(f) for f in glob.glob(os.path.join(d, "frame_*.png"))]
    if not glob.glob(os.path.join(d, "frame_*.png")):
        vf = "fps=%g,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2" % fps
        r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", dst, "-vf", vf, os.path.join(d, "frame_%03d.png")], capture_output=True, text=True)
        if r.returncode: say("  FAIL frames: %s" % r.stderr.strip()[:300]); return False
    nf = len(glob.glob(os.path.join(d, "frame_*.png")))
    txt = os.path.join(d, title_of(stem) + ".txt"); wj = os.path.join(d, "words.json"); ok_s = os.path.exists(txt) and not force
    if script and not ok_s:
        r = subprocess.run([sys.executable, os.path.join(HERE, "whisper_words.py"), dst, wj], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode or not os.path.exists(wj):
            say("  WARN script: faster-whisper did not run (pip install faster-whisper): %s" % (r.stderr.strip().splitlines() or ["?"])[-1][:200])
        else:
            W = json.load(open(wj, encoding="utf-8")); open(txt, "w", encoding="utf-8").write(" ".join(w["w"] for w in W).strip() + "\n"); ok_s = True
    say("  %s %s: %d frames, script %s" % ("OK  " if nf and ok_s else "PART", stem[:70], nf, "yes" if ok_s else "no"))
    return True


def main():
    A = sys.argv[1:]
    if not A or A[0] in ("-h", "--help"): print(__doc__); return 0
    if A[0] == "--check": return check()
    get = lambda k, d=None: A[A.index(k) + 1] if k in A else d
    fps = float(get("--fps", 5)); src = [a for i, a in enumerate(A) if not a.startswith("--") and (i == 0 or A[i - 1] != "--fps")]
    vids = []
    for s in src:
        if os.path.isdir(s): vids += sorted(f for f in glob.glob(os.path.join(s, "**", "*"), recursive=True) if f.lower().endswith(VIDEO) and os.path.abspath(OUT) not in os.path.abspath(f))
        elif s.lower().endswith(VIDEO) and os.path.exists(s): vids.append(s)
        else: say("  skip (not a video): %s" % s)
    if not vids: say("no videos found"); return 1
    say("COLLECT %d video(s) -> %s" % (len(vids), OUT))
    for v in vids: one(v, fps, "--move" in A, "--no-script" not in A, "--force" in A)
    return check()


if __name__ == "__main__":
    try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception: pass
    sys.exit(main())
