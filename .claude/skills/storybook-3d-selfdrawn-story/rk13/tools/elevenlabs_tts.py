"""ElevenLabs text-to-speech over the plain API (no connector), the second voice service beside tools/fish_tts.py (CB 2026-11-27:
"people use elevenlabs or other can we add this to option").

Key: env ELEVENLABS_API_KEY, else the first line of %USERPROFILE%/.elevenlabs_api_key (kept OUTSIDE the project; the user puts it there
themselves, it is never pasted into the chat).
Usage: python tools/elevenlabs_tts.py <text.txt> <out.mp3> --voice <ELEVENLABS VOICE ID> [--model eleven_v3] [--format mp3_44100_128]
       (normally called through tools/tts.py, which reads the film's voice choice from BRIEF.json)
THE TEXT: the narration file of the skill is written for Fish (steps/01_STORY.md step 5): [style tags] and <word marks>. Here the <word marks>
are always removed (ElevenLabs would read them); the [style tags] are kept for eleven_v3 (its audio tags, e.g. [excited], [whispers]) and removed
for every other model. Speed stays 1.0 like Fish (CB 2026-11-19): pace comes from the writing, never from a speed setting.
Test without a key or network: env ELEVENLABS_API_BASE points the request at a local test server.
"""
import argparse, json, os, pathlib, re, sys, urllib.request, urllib.error

BASE = os.environ.get("ELEVENLABS_API_BASE", "https://api.elevenlabs.io").rstrip("/")


def api_key():
    k = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if k: return k
    f = pathlib.Path.home() / ".elevenlabs_api_key"
    if f.exists():
        lines = f.read_text(encoding="utf-8").splitlines()
        if lines and lines[0].strip(): return lines[0].strip()
    sys.exit("No ElevenLabs key: put your key (one line) in %USERPROFILE%\\.elevenlabs_api_key yourself, or set ELEVENLABS_API_KEY. Never paste it into the chat.")


def for_elevenlabs(text, model):
    t = re.sub(r"</?(emphasis|stress|fast|slow|break|pause)[^>]*>", "", text, flags=re.I)   # Fish word marks: ElevenLabs would read them aloud
    t = re.sub(r"<[^>\n]{1,40}>", "", t)
    if not model.startswith("eleven_v3"): t = re.sub(r"\[[^\]\n]{1,80}\]\s*", "", t)          # audio tags are an eleven_v3 feature
    return re.sub(r"[ \t]{2,}", " ", t).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("text"); ap.add_argument("out")
    ap.add_argument("--voice", required=True, help="the ElevenLabs voice ID (from the voice's page in ElevenLabs)")
    ap.add_argument("--model", default="eleven_v3")
    ap.add_argument("--format", default="mp3_44100_128")
    a = ap.parse_args()
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import brief as _BR; _BR.guard_generate(a.out)   # never over a supplied or approved narration
    text = for_elevenlabs(pathlib.Path(a.text).read_text(encoding="utf-8"), a.model)
    if not text: sys.exit("the narration text is empty after removing the marks")
    body = {"text": text, "model_id": a.model, "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}}
    req = urllib.request.Request("%s/v1/text-to-speech/%s?output_format=%s" % (BASE, a.voice, a.format), data=json.dumps(body).encode("utf-8"),
                                 headers={"xi-api-key": api_key(), "Content-Type": "application/json", "Accept": "audio/mpeg"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=600) as r: data = r.read()
    except urllib.error.HTTPError as e:
        sys.exit("ElevenLabs API %s: %s" % (e.code, e.read()[:500].decode("utf-8", "replace")))
    except urllib.error.URLError as e:
        sys.exit("ElevenLabs API not reached: %s" % e.reason)
    if len(data) < 1000: sys.exit("ElevenLabs answered with no audio (%d bytes): %r" % (len(data), data[:200]))
    out = pathlib.Path(a.out); out.parent.mkdir(parents=True, exist_ok=True); out.write_bytes(data)
    print("wrote %s (%d bytes) ElevenLabs voice=%s model=%s" % (out, len(data), a.voice, a.model))


if __name__ == "__main__":
    main()
