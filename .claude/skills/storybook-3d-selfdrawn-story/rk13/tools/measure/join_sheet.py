"""join_sheet.py - frames around EVERY join, one sheet per join (CB_RULES 11u8, CB 2026-11-20 "Take both").

Rick blueprint P22: before CB sees a version, look at the consecutive frames right before and after every scene
change, small and big, to catch: a doubled or ghosted head in a blend, a flat card seen edge-on, alpha fringes,
an effect that starts before its cause, a caption sitting on the join.

Joins = ffmpeg scene change > 0.30 (the same detector as check_film.py) PLUS the planned cuts/joins of the film
(out/plan/camera_baked.json "cut", when --film is given), merged within 4 frames.

usage: python tools/measure/join_sheet.py <video.mp4> [--film <film.json>] [--out <dir>] [--pad 4]
writes <out>/join_<n>_<sec>s.jpg (frames f-pad .. f+pad, each at 270 px wide = the small playback size, plus the
join frame itself at 540 px), and JOINS.md listing every join. Exit 0 always: this is a LOOK step, the eyes judge.
"""
import json, os, re, subprocess, sys
from PIL import Image, ImageDraw

a = sys.argv[1:]
if not a or a[0].startswith("-"):
    print(__doc__); sys.exit(1)
video = a[0]
get = lambda k, d=None: a[a.index(k) + 1] if k in a else d
film = get("--film"); pad = int(get("--pad", 4))
out = get("--out", os.path.join(os.path.dirname(os.path.abspath(video)), "join_sheets")); os.makedirs(out, exist_ok=True)

probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate,nb_frames",
                        "-of", "json", video], capture_output=True, text=True)
st = json.loads(probe.stdout)["streams"][0]; n_, d_ = st["r_frame_rate"].split("/"); fps = float(n_) / float(d_)

sc = subprocess.run(["ffmpeg", "-hide_banner", "-i", video, "-vf", "scale=360:640,select='gt(scene,0.30)',showinfo", "-an", "-f", "null", "-"],
                    capture_output=True, text=True).stderr
joins = [(round(float(t) * fps), "scene") for t in re.findall(r"pts_time:([\d.]+)", sc)]
if film:
    cb = os.path.join(os.path.dirname(os.path.abspath(film)), "out", "plan", "camera_baked.json")
    if os.path.exists(cb):
        joins += [(c["f"], "planned") for c in json.load(open(cb))["frames"] if c.get("cut")]
joins.sort(); merged = []
for f, k in joins:
    if merged and f - merged[-1][0] <= 4:
        if k not in merged[-1][1]: merged[-1][1].append(k)
    else:
        merged.append([f, [k]])

def grab_range(f0, n):
    """n frames from frame f0 in ONE seeking ffmpeg call (fast: no decode from the start)"""
    from io import BytesIO
    f0 = max(0, f0)
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", "%.4f" % (f0 / fps), "-i", video, "-frames:v", str(n), "-vf", "scale=540:-2",
                        "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True)
    data, ims, sig = r.stdout, [], bytes([0x89]) + b"PNG"
    parts = [x for x in data.split(sig) if x]
    for k, x in enumerate(parts): ims.append((f0 + k, Image.open(BytesIO(sig + x)).convert("RGB")))
    return ims

md = ["# Joins in %s (%d)" % (os.path.basename(video), len(merged)), "",
      "Look at every sheet: doubled/ghosted heads in a blend, edge-on cards, alpha fringes, an effect before its cause,",
      "a caption on the join. Small row = 270 px playback size. Write what you saw next to each line.", ""]
for i, (f, kinds) in enumerate(merged, 1):
    frames = grab_range(f - pad, 2 * pad + 1)
    if not frames: continue
    w, h = 270, int(270 * frames[0][1].height / frames[0][1].width)
    big = next((im for g, im in frames if g == f), frames[len(frames) // 2][1])
    sheet = Image.new("RGB", (max(w * len(frames), big.width), h + 22 + big.height + 22), (20, 20, 24)); dr = ImageDraw.Draw(sheet)
    for k, (g, im) in enumerate(frames):
        sheet.paste(im.resize((w, h)), (k * w, 22)); dr.text((k * w + 4, 4), "f%d%s" % (g, " JOIN" if g == f else ""), fill=(255, 220, 120) if g == f else (220, 220, 220))
    sheet.paste(big, (0, h + 44)); dr.text((4, h + 26), "join f%d  %.2f s  (%s)  full 540 px" % (f, f / fps, "+".join(kinds)), fill=(255, 220, 120))
    name = "join_%02d_%.1fs.jpg" % (i, f / fps); sheet.save(os.path.join(out, name), quality=85)
    md.append("- [ ] %s  f%d  %.2f s  %s  -> " % (name, f, f / fps, "+".join(kinds)))
open(os.path.join(out, "JOINS.md"), "w", encoding="utf-8").write("\n".join(md) + "\n")
print("join_sheet: %d joins -> %s (read JOINS.md, look at every sheet)" % (len(merged), out))
