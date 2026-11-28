"""image_assets.py: READY-MADE IMAGES for a film (CB 2026-11-27: "a burger menu, a banner, a far background that is still ... so you dont need to
render a new background", "you can source it from the internet and implement it in the build set", "chat gpt can also create image and texture").

Three kinds (the kit draws them: templates/threejs_film/image_assets.mjs, film.json "images"):
  backdrop  a far, STILL picture behind the set (mountains, skyline, far forest, sea horizon). 40 m or more from every camera.
  decal     a flat picture IN the set (menu board, banner, poster, sign, label, newspaper). Words are drawn by the kit (lettering), never by the image.
  texture   a surface (brick, wood, grass, metal, fabric), seamless, put on the set's meshes by name.
Never for: characters, anything they touch or stand on, anything that moves, anything the camera passes close by (it reads flat).

Where a picture may come from (`--source`):
  generated  an image tool: ChatGPT (paste the prompt from `prompt`, save the picture, `add` it), or `generate` with the OpenAI API, or any image
             tool connected in Claude. Needs BRIEF.json image_source "generated" (the user's yes once per film: it may cost credits).
  cc0        a free CC0 library ONLY: polyhaven.com, ambientcg.com, opengameart.org (CC0 entries), kenney.nl, publicdomainpictures / pixabay are NOT
             on the list (mixed licences). --url and --license CC0 required. Never a random web image.
  own        a picture the user made or owns (they say so).
Every file gets a record in <film>/assets/images/ASSETS.json: id, kind, source, provider, url, licence, prompt, sha, size, added.

    python tools/image_assets.py prompt   <film> backdrop|decal|texture "<what>"      a prompt in the film's style and light (for ChatGPT or any tool)
    python tools/image_assets.py generate <film> backdrop|decal|texture "<what>" --id ID   OpenAI image API (key in %USERPROFILE%\\.openai_api_key or
                                                                                       OPENAI_API_KEY; never typed in chat), then add + tile (texture)
    python tools/image_assets.py add      <film> <file> --id ID --kind K --source generated|cc0|own [--provider P] [--url U] [--license L] [--prompt "..."]
    python tools/image_assets.py tile     <film> <id>                                  make a texture seamless (offset + feathered seam)
    python tools/image_assets.py allow    <film> generated|free_only                  record the user's answer: may paid image tools be used?
    python tools/image_assets.py check    <film>                                       records, licences, files, distance, colour cast (exit 1 on FAIL)
    python tools/image_assets.py list     <film>
CB_RULES: READY-MADE IMAGES."""
import sys, os, io, json, hashlib, shutil, base64, math, datetime, urllib.request, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
KINDS = ("backdrop", "decal", "texture")
CC0_HOSTS = ("polyhaven.com", "ambientcg.com", "opengameart.org", "kenney.nl")
STYLE = ("flat 2D cartoon in a clean vector style, bold dark ink outlines of even width, soft cel shading in two or three tones, crisp edges, "
         "no photo realism, no grain, no noise, no gradients across the whole picture")
LIGHT_TXT = {"day": "clean bright daylight, white sun, true colours, light blue sky", "morning": "fresh soft morning light, pale blue sky",
             "golden": "warm golden-hour light, long soft shadows, kept warm but never orange all over", "night": "blue night light with warm lamp glows",
             "story": "clean bright daylight, true colours"}
KIND_TXT = {
    "backdrop": "a wide distant background seen from far away: {what}. Only far scenery, simple big shapes, a little atmospheric haze toward the horizon. "
                "No people, no animals, no vehicles, no text, no letters, no signs, no logos. Landscape format, horizon about one third from the bottom.",
    "decal": "a flat, front-on picture of {what}, filling the frame, no perspective, no shadow around it, plain background around the edges. "
             "No people. If it carries words, leave the text areas BLANK (empty panels): the words are added later.",
    "texture": "a seamless tileable surface texture of {what}, seen straight from the front, evenly lit, no shadows, no perspective, no objects on it, "
               "no text. The left edge must continue into the right edge and the top into the bottom. Square.",
}
SIZE = {"backdrop": "1536x1024", "decal": "1536x1024", "texture": "1024x1024"}


def now(): return datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
def fdir(film):
    for c in (film, os.path.join(ROOT, "episodes", film)):
        if os.path.isdir(c): return os.path.abspath(c)
    sys.exit("REFUSED: no film folder %r" % film)
def brief(d):
    p = os.path.join(d, "BRIEF.json"); return (json.load(io.open(p, encoding="utf-8")), p) if os.path.exists(p) else ({}, p)
def reg(d):
    p = os.path.join(d, "assets", "images", "ASSETS.json")
    return (json.load(io.open(p, encoding="utf-8")) if os.path.exists(p) else {"images": {}}), p
def save_reg(R, p): os.makedirs(os.path.dirname(p), exist_ok=True); io.open(p, "w", encoding="utf-8", newline="\n").write(json.dumps(R, indent=1, ensure_ascii=False) + "\n")
def sha(p): return hashlib.sha256(open(p, "rb").read()).hexdigest()[:16]
def arg(a, k, d=None): return a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else d


def prompt_for(d, kind, what):
    B, _ = brief(d); lc = ((B.get("light_choice") or {}).get("light")) or "day"
    return "%s %s Light: %s." % (KIND_TXT[kind].format(what=what), STYLE[0].upper() + STYLE[1:] + ".", LIGHT_TXT.get(lc, LIGHT_TXT["day"]))


def cmd_prompt(a):
    d = fdir(a[0]); kind = a[1]; what = " ".join(a[2:]).strip()
    if kind not in KINDS or not what: print(__doc__); return 2
    print(prompt_for(d, kind, what)); print("\n(size %s; in ChatGPT: paste the prompt, download the picture, then: python tools/image_assets.py add %s <file> --id <id> --kind %s --source generated --provider chatgpt --prompt \"...\")" % (SIZE[kind], a[0], kind)); return 0


def cmd_allow(a):
    d = fdir(a[0]); v = a[1] if len(a) > 1 else ""
    if v not in ("generated", "free_only"): print("give: generated | free_only"); return 2
    B, p = brief(d)
    if not os.path.exists(p): print("REFUSED: no BRIEF.json in %s" % d); return 2
    B["image_source"] = {"choice": v, "at": now()}; io.open(p, "w", encoding="utf-8", newline="\n").write(json.dumps(B, indent=1, ensure_ascii=False) + "\n")
    print("image source: %s" % v); return 0


def add(d, src, iid, kind, source, provider=None, url=None, lic=None, prm=None):
    if kind not in KINDS: return "kind must be backdrop | decal | texture"
    if not os.path.exists(src): return "no file %s" % src
    if source == "generated":
        B, _ = brief(d)
        if ((B.get("image_source") or {}).get("choice")) != "generated": return "the user has not allowed image tools for this film (they may cost credits): ask once, then `image_assets.py allow <film> generated`"
        if not provider: return "--provider (chatgpt, openai, or the tool's name) is required for a generated picture"
        lic = lic or "generated by %s for this film (check the tool's terms for commercial use)" % provider
    elif source == "cc0":
        host = urllib.parse.urlparse(url or "").netloc.lower()
        if not any(host == h or host.endswith("." + h) for h in CC0_HOSTS): return "a cc0 picture needs --url on a CC0 library (%s); never a random web image" % ", ".join(CC0_HOSTS)
        if (lic or "").upper() != "CC0": return "--license CC0 is required (only CC0 pictures may be shipped and used freely)"
    elif source == "own":
        lic = lic or "the user's own picture"
    else: return "--source must be generated | cc0 | own"
    from PIL import Image
    im = Image.open(src); im.load(); mode = "RGBA" if im.mode in ("RGBA", "LA", "P") and kind in ("decal", "backdrop") else "RGB"; im = im.convert(mode)   # a backdrop may keep a see-through sky
    mx = 4096 if kind == "backdrop" else 2048
    if max(im.size) > mx: im.thumbnail((mx, mx))
    if kind == "texture": s = min(im.size); im = im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width + s) // 2, (im.height + s) // 2))
    ext = ".png" if mode == "RGBA" or kind == "texture" else ".jpg"; rel = "assets/images/%s%s" % (iid, ext); dst = os.path.join(d, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True); im.save(dst, **({"quality": 90} if ext == ".jpg" else {}))
    R, rp = reg(d); R["images"][iid] = {"file": rel, "kind": kind, "source": source, "provider": provider, "url": url, "license": lic, "prompt": prm,
                                       "sha": sha(dst), "size": list(im.size), "from": os.path.basename(src), "added": now()}
    save_reg(R, rp); print("added %s -> %s (%dx%d, %s)" % (iid, rel, im.width, im.height, source)); return None


def cmd_add(a):
    d = fdir(a[0])
    if len(a) < 2 or not arg(a, "--id"): print("REFUSED: give <film> <file> --id ID --kind K --source S"); return 2
    err = add(d, a[1], arg(a, "--id"), arg(a, "--kind"), arg(a, "--source"), arg(a, "--provider"), arg(a, "--url"), arg(a, "--license"), arg(a, "--prompt"))
    if err: print("REFUSED: " + err); return 2
    return 0


def tile(d, iid):
    from PIL import Image
    import numpy as np
    R, rp = reg(d); e = R["images"].get(iid)
    if not e: return "no image %s" % iid
    p = os.path.join(d, e["file"]); im = np.asarray(Image.open(p).convert("RGB"), dtype=np.float32); h, w, _ = im.shape
    sh = np.roll(np.roll(im, h // 2, 0), w // 2, 1)                                   # the seams moved to the middle
    yy, xx = np.mgrid[0:h, 0:w]; dx = np.abs(xx - w / 2) / (w / 2); dy = np.abs(yy - h / 2) / (h / 2)
    wgt = np.clip((np.maximum(dx, dy) - .45) / .4, 0, 1)[..., None]                    # 0 in the middle, 1 at the edges
    outp = im * (1 - wgt) + sh * wgt                                                     # edges from the shifted copy (it wraps without a seam), middle from the original (hides the copy's seam)
    Image.fromarray(np.clip(outp, 0, 255).astype("uint8")).save(p)
    e["tiled"] = True; e["sha"] = sha(p); save_reg(R, rp); print("tiled %s (edges continue: left into right, top into bottom)" % iid); return None


def seam_score(p):
    """mean colour jump across the wrap seams vs inside the picture (1.0 = seamless as the inside)"""
    from PIL import Image
    import numpy as np
    a = np.asarray(Image.open(p).convert("RGB"), dtype=np.float32)
    jx = np.abs(np.diff(a, axis=1)).mean(axis=(0, 2)); jy = np.abs(np.diff(a, axis=0)).mean(axis=(1, 2))   # the jump across every inner column / row line
    sx = np.abs(a[:, 0] - a[:, -1]).mean(); sy = np.abs(a[0] - a[-1]).mean()                                # the jump across the wrap line
    return max(sx / (np.percentile(jx, 99) + 1e-3), sy / (np.percentile(jy, 99) + 1e-3))                 # 1 or less = the wrap looks like any line inside


def cmd_generate(a):
    d = fdir(a[0]); kind = a[1]; iid = arg(a, "--id"); what = " ".join(x for x in a[2:] if not x.startswith("--") and x != iid).strip()
    if kind not in KINDS or not iid or not what: print(__doc__); return 2
    B, _ = brief(d)
    if ((B.get("image_source") or {}).get("choice")) != "generated": print("REFUSED: the user has not allowed image tools for this film (they may cost credits): ask once, then `image_assets.py allow <film> generated`"); return 2
    key = os.environ.get("OPENAI_API_KEY") or (open(os.path.expanduser("~/.openai_api_key")).read().strip() if os.path.exists(os.path.expanduser("~/.openai_api_key")) else "")
    if not key: print("REFUSED: no OpenAI key. The user saves it in %USERPROFILE%\\.openai_api_key (never in chat), or uses ChatGPT by hand: `image_assets.py prompt`."); return 2
    prm = prompt_for(d, kind, what); base = os.environ.get("OPENAI_API_BASE", "https://api.openai.com/v1")
    body = json.dumps({"model": os.environ.get("RC_IMAGE_MODEL", "gpt-image-1"), "prompt": prm, "size": SIZE[kind], "n": 1}).encode()
    req = urllib.request.Request(base + "/images/generations", data=body, headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    try: r = json.loads(urllib.request.urlopen(req, timeout=300).read())
    except Exception as e: print("FAILED: the image API answered: %s" % e); return 1
    b64 = ((r.get("data") or [{}])[0]).get("b64_json")
    if not b64: print("FAILED: no picture in the answer"); return 1
    tmp = os.path.join(d, ".cache", "image_gen", iid + ".png"); os.makedirs(os.path.dirname(tmp), exist_ok=True); open(tmp, "wb").write(base64.b64decode(b64))
    err = add(d, tmp, iid, kind, "generated", "openai " + json.loads(body)["model"], None, None, prm)
    if err: print("REFUSED: " + err); return 2
    if kind == "texture": tile(d, iid)
    print("LOOK AT IT before it goes in a set: %s" % os.path.join(d, reg(d)[0]["images"][iid]["file"])); return 0


def stations(F):
    for tk in F.get("takes") or []:
        for st in tk.get("stations") or []:
            if st.get("pos"): yield (tk.get("place"), st["pos"])


def check(d, quiet=False):
    fp = os.path.join(d, "film.json"); F = json.load(io.open(fp, encoding="utf-8")) if os.path.exists(fp) else {}
    R, _ = reg(d); rows = []; first = next(iter(F.get("places") or {}), None)
    uses = list(F.get("images") or []) + [dict(e, place=k) for k, v in (F.get("places") or {}).items() for e in (v.get("images") or [])]
    B, _ = brief(d); lc = ((B.get("light_choice") or {}).get("light")) or "day"
    for e in uses:
        iid = e.get("id"); rec = R["images"].get(iid); f = e.get("file")
        if e.get("kind") not in KINDS: rows.append(("FAIL", iid, "kind %r (backdrop | decal | texture)" % e.get("kind"))); continue
        if not rec: rows.append(("FAIL", iid, "no record in assets/images/ASSETS.json: add it with image_assets.py add (source + licence)")); continue
        if not rec.get("license"): rows.append(("FAIL", iid, "no licence in its record"))
        if f != rec["file"] or not os.path.exists(os.path.join(d, f or "")): rows.append(("FAIL", iid, "file %r missing or not the recorded one (%s)" % (f, rec["file"]))); continue
        if sha(os.path.join(d, f)) != rec.get("sha"): rows.append(("WARN", iid, "the file changed after it was recorded: add it again"))
        if e["kind"] == "backdrop":
            pl = e.get("place") or first; ps = [s for p_, s in stations(F) if (p_ or first) == pl]
            if ps and e.get("pos"):
                dmin = min(math.hypot(s[0] - e["pos"][0], s[1] - e["pos"][1]) for s in ps)
                rows.append(("PASS" if dmin >= 40 else "FAIL", iid, "nearest camera %.0f m (a still backdrop needs 40 m or more, or it reads flat)" % dmin))
            try:
                sys.path.insert(0, os.path.join(HERE, "measure")); import color_cast as CC
                c = CC.cast(os.path.join(d, f)); ok_, warn_ = CC.BANDS.get(lc, CC.BANDS["day"])
                rows.append(("PASS" if c["cast"] <= ok_ else "WARN", iid, "colour cast %.1f toward %s (%s light; the place's light tints it in the kit)" % (c["cast"], c["toward"], lc)))
            except Exception as ex: rows.append(("WARN", iid, "colour cast not measured: %s" % ex))
        if e["kind"] == "texture":
            s_ = seam_score(os.path.join(d, f)); rows.append(("PASS" if s_ <= 1.5 else "WARN", iid, "wrap seam %.1fx the strongest inner line (<= 1.5 tiles without a visible line; image_assets.py tile)" % s_))
        if e["kind"] == "decal" and rec.get("source") == "generated":
            rows.append(("PASS" if e.get("text") in ("none", "kit") else "WARN", iid, "words on it: \"text\": \"none\" or \"kit\" (drawn by the kit lettering, never the generated letters)"))
        if rec.get("source") == "generated" and ((B.get("image_source") or {}).get("choice")) != "generated": rows.append(("FAIL", iid, "generated, but the user never allowed image tools for this film"))
    used = {e.get("id") for e in uses}
    for iid in R["images"]:
        if iid not in used: rows.append(("WARN", iid, "recorded but not used in film.json"))
    worst = max([{"PASS": 0, "WARN": 1, "FAIL": 2}[r[0]] for r in rows] or [0])
    if not quiet:
        for r in rows: print("%-4s %-16s %s" % r)
        print("IMAGE ASSETS: %s (%d used, %d recorded)" % (["PASS", "WARN", "FAIL"][worst], len(uses), len(R["images"])))
    return worst, rows


def main(a):
    if len(a) < 2 or a[0] in ("-h", "--help"): print(__doc__); return 2
    c = a[0]; r = a[1:]
    if c == "prompt": return cmd_prompt(r)
    if c == "generate": return cmd_generate(r)
    if c == "add": return cmd_add(r)
    if c == "allow": return cmd_allow(r)
    if c == "tile":
        e = tile(fdir(r[0]), r[1]); print("REFUSED: " + e) if e else None; return 2 if e else 0
    if c == "check": return 1 if check(fdir(r[0]))[0] == 2 else 0
    if c == "list":
        R, _ = reg(fdir(r[0]))
        for k, v in R["images"].items(): print("%-16s %-8s %-9s %-22s %s" % (k, v["kind"], v["source"], (v.get("provider") or "")[:22], v["file"]))
        return 0
    print(__doc__); return 2


if __name__ == "__main__": sys.exit(main(sys.argv[1:]))
