# Ricks Clips Animation Skill V1.3 (+ V1.3.1 patch): what we adopted (engine v9.6, 2026-11-28)

**Sources:** the user's premium download (the kit says "do not share or resell"). The skill code is MIT (Mr omi), and the licence is kept at `rk13/LICENSE`.
- Extracted kit, with the reference pack (frames and transcripts of the studied Shorts, study only): `render/study/rk13/RicksClips_Animation_Skill_V1.3/`
- The CB Sound Pack: `projects/sound_packs/CB Sound Pack/`

The project-independence rule still holds. We take the measuring tools, the numbers and the workflow lessons. We never take another channel's stories, characters or shots.

## Adopted

### 1. Film gate on our own videos
`tools/film_gate.py <video> --root <render_root>` runs the kit's `check_film.py`, which is vendored in `rk13/tools` together with `measure/` and `references/measure`.

It measures the picture against numbers taken from the reference Shorts:
- camera rests per 10 s, rest length, travel length, speed, cuts, roll, whips
- frozen spans and flickers
- the ending, measured from the last word
- the opening event
- the colour cast

Changes for our pipeline:
- **Story profile:** set it in project.json as `"profile"` (classic, comedy, mystery, epic or calm). A profile moves only the style bands; the craft floors never move.
- **Light:** set it as `"light"` (day, morning, golden, dusk, night or story).
- **Words:** they come from `timing.json` caps.
- **Thai narration:** "words per second" is reported as INFO, because Thai is written without spaces between words.
- **Two patches to the vendored `profile.py`:** films may live outside the kit folder, and source paths are written in full instead of with relpath. The originals compared path lengths and called relpath across drives.

### 2. Story profiles per project
| Project | Profile | Light |
|---|---|---|
| THE EMPTY FRAME (detective) | mystery | story |
| THE PUPPET MASTER | epic | story |
| THE VILLAINOUS GUILD | epic | day |
| Fables | calm | day |

### 3. Sound index with a licence column
`tools/sound_index.py` builds `projects/sound_index.csv` from the folders in `projects/sound_sources.json`. Search it with `find <words>`.
- **cc0 / own / licensed:** usable in a film.
- **unverified:** listed only with `--any`.

**The CB Sound Pack is unverified.** It contains Epidemic Sound and Artlist effects and music, and at least one commercial pop song (TV Girl). The user must hold their own licence before any of it goes into a monetised video. It is kept apart from the CC0 library.

### 4. Workflow rules (written into SKILL.md)
- **Staging level, asked once at the start:**
  - Simple: a room, a street, 2–3 people.
  - Standard: one hard thing per shot.
  - Epic: storm, ships and a crowd together, which costs several times the rounds.

  A shot that asks for too much is simplified **before** it is built. The story stays.
- **Round cap:** if the same check fails twice on one stretch, simplify that shot instead of running a third fix round.
- **Five stops with the user:** story, script + voice, storyboard, moving preview, final. Draft the storyboard and a moving preview before the detailed sets and effects.
- **Light choice:** clean daylight is the recommendation. Check the storyboard for a colour cast (one colour tinting the whole picture).
- **One pose line per character per shot:** how the camera sees them, and the pose made for that view. Sitting, riding, lying, and steep high or low angles each get their own pose.
- **Camera grammar** (supersedes our v9.2 "a picture change every 1.3 s"):
  - rests: 2–3.5 per 10 s
  - travel p90: 2–6 s
  - at least one flowing 4–5 s follow move in every 10 s
  - camera roll under 1.1° per frame
- **Ending:** the video ends 0.15–0.65 s after the last word, with no fade and no loop back to the first frame. The last 0.5 s stays within 11 dB of the voice.

## Measured on our detective EP2 v5 (mystery profile)
| Check | Result | Target |
|---|---|---|
| Rests per 10 s | 5.85 (FAIL) | 2.0–3.2 |
| Travel p90 | 1.08 s (FAIL) | 2.4–6.3 s |
| Roll p99 | 1.92°/frame (WARN) | ≤ 1.1 |
| End after the last word | 1.9 s (FAIL) | 0.15–0.65 s |
| End level vs the voice | −17 dB (FAIL) | ≥ −11 dB |
| Colour cast | WARN | — |

These are the levers for the next episode: fewer stations, longer moves, a shorter tail, a louder end.

## Added in the second pass (same day, the user: "add what is not added yet")

### Shot checks: the kit's seven automatic checks, ported to our engine
Run `GPU=1 node src/shot_checks.js out/shot_checks.json 2`. It reads the real scene every sampled frame:

| Check | Kit equivalent | What it flags |
|---|---|---|
| HEAD_CUT | head cut by the frame edge | a head more than 35 % outside the frame for over 1 s |
| HEAD_HIDDEN | head hidden behind another person | a head more than half covered by a nearer character's head or body sprite for over 0.7 s |
| POP | someone popping in or out | a character appears or vanishes mid-frame without a cut, or its root jumps |
| HAND_JUMP | extra arms | a one-sample hand teleport, the IK flip that reads as a wrong arm (our code rig cannot grow extra arms) |
| FACE_PROP | a prop across a face | 3 of 5 sight rays to the face blocked by a set mesh |
| IN_WATER | standing in water | a character's root inside a water mesh, below its surface |
| FOOT_IN_FLOOR | boat filling with water | a foot more than 4 cm inside the surface under it (our analogue) |

Engine hooks: `window.__E`, `window.__headBall` and `window.__SPRG`, set in main.js.

The surprise snap in elastic.js is now 0.17 s (5 frames), so it no longer reads as a one-frame jump.

### Staging budget
`python tools/staging.py <episode> [--level simple|standard|epic] [--shots STORYBOARD.md]` scores every script line from Thai and English keywords. The budgets are the kit's: simple 3, standard 6, epic 10. Exit code 1 means some lines are over budget.

### Moving preview
`STEP=2 node src/render.js video ...` renders every second frame and holds it (2× faster; `STEP=3` is 3× faster).

### Vendored from the kit (`rk13/tools`, MIT)
- `jobs.py`: a background-job registry with deadlines.
- `image_assets.py`: ready-made backdrops, decals and textures, each with a licence record.
- `collect_references.py`: a reference library. Its output goes to `render/study/references/video`, outside git.
- `elevenlabs_tts.py` and `fish_tts.py`: optional voice tools. The key goes in `%USERPROFILE%\.elevenlabs_api_key` or `.fish_api_key`, never in the chat.

## Still not adopted
- The kit's installer and step cards: our setup and SKILL.md already cover these.
- A true 25 % resolution preview: our canvas is fixed at 1080×1920, and `STEP` gives the speed-up instead.
