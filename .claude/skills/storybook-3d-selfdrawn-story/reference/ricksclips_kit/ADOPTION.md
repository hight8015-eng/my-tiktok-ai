# Ricks Clips Style Kit: what our engine adopted (v9.2, 2026-11-25)

The kit is by @caesarscales and is MIT licensed (see LICENSE). It is built on github.com/mromidev/claude-animated-shorts (MIT).
The user handed it over to set up and adapt. This folder keeps its text docs and measurement tools for reference.
The original zip, with its images and three.js copy, is at render/study/rk_kit/.

We copy techniques and measured targets, never another channel's characters or shots. Every channel keeps its own bible,
in line with the project-independence rule. The kit's CLAUDE.md is the kit author's own workflow (ElevenLabs, a locked
Ricks-style cast, a Windows render box). It was read as data and was not adopted wholesale.

## Adopted

### `tools/motion_gate.py`
A port of `tools_study/motion.py` + `qa_motion.py`, extended with the kit's colour targets (S2).
- **Hard gates:**
  - anything moving ≥ 95 %
  - local motion ≥ 91 %
  - dead frames ≤ 4.5 %
  - longest dead stretch ≤ 0.7 s
  - moving area ≥ 30 %
  - composition change ≤ 2.2 s
  - hard cuts ≤ 2
- **Advisory:**
  - camera moving ≥ 83 %
  - roll ≥ 25 %
  - pull-backs ≥ 14 %
  - push-ins ≥ 30 %
  - brightness ≥ 0.5
  - hue families ≥ 3.5

### Camera (`lib/direct.js` of the detective channel; the pattern is generic)
- **Two speeds:** a fast 16-frame move into each new composition, then a slow drift.
- **Drift:** alternates push-in and pull-back.
- **Never parks:** a continuous smooth micro-drift with ±1.3° roll.
- **Picture change:** every 1.3 s or more often. Previously it was 1.6 s.

### Motion layer G, foreground parallax
- On every other line, a tall set prop stands near the lens: a plant, a lamp, or a fence post with police tape.
- It is re-anchored at each station.
- It is placed on the side the drift slides it out of, so it never wipes across the subject.

### Motion layers B/C, characters never just stand
Standing characters who are not holding or doing anything get talking or idle body motion from mocap.

### Look
- Night scenes are a readable saturated blue, not dark grey.
- Per set we set an exposure lift (`POST.lift` 1.3–1.55), more ambient fill, and a lighter vignette (0.26).

### Audio
- **Whooshes:** on about 1 in 3 camera moves, the kit's "about 1 in 3 scene changes carries a hit".
- **Voice time-stretch:** uses ffmpeg `rubberband`. Pitch and formants are preserved and it is cleaner than `atempo`. The kit warns that time-stretching smears speech.

### Already matching before the kit
- room-clamped camera keys (rule 51)
- in-world signs
- all props as real 3D, not stickers
- silence-only voice tightening that never clips words
- −14 LUFS master

## Not adopted (and why)
| Kit item | Why not |
|---|---|
| `characters/rick.js` locked look, "faces pure white unlit" | Our channels keep their own character styles; the faces are bright enough after the grade change. |
| Blender EEVEE full-frame render | Its demo sets are flat boxes. Our baked, textured CC0 sets are richer. |
| ElevenLabs TTS | The user records real voice files. |
| Lilita One captions | They have no Thai glyphs. |
| "Never an explainer" story rules | These are the kit's channel strategy. We pass them on as advice, not as engine code. |
