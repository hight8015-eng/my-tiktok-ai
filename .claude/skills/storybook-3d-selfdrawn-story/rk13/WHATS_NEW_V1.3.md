# What's new in V1.3

- **Install with one word.** Open the skill folder in Claude Code and type **install**: Claude installs Python, Node.js, ffmpeg and the skill's parts
  and tests your graphics card. You only click Allow.
- **Ready-made pictures in the set.** A far mountain range, a city skyline, a burger menu board, a banner or a brick wall can be a picture
  instead of something built and rendered. Claude writes the prompt for ChatGPT (or makes it with the OpenAI API if you saved a key), or takes
  a free CC0 texture, and checks the licence, the distance and the colour. Words on signs are drawn by the kit, so they are always readable.
- **The storyboard and a 25 % camera preview come first.** Right after the story is set, you see the whole film as a storyboard and a quick moving
  preview with simple stand-in pieces, and change the camera or staging while it is cheap. The detailed car, sets and effects are built after that.
- **New example film: War Wolf.** Every move in it was invented for its shot and camera angle (`episodes/war-wolf/`, text and code; the move method also in
  `references/motion_examples/war-wolf/`). It replaces the surgery example.
- **New example film: the F1 film** (The Invisible Hand Pushing F1 Cars Down), made with V1.3 from start to finish: brief, storyboard first,
  five stretches, airflow and spark effects, and an F1 car built in code (`episodes/f1_downforce_v2/`, text and code; the car model ships in
  `templates/threejs_film/assets/vehicles/f1car_v2/`).
- **You pick the light.** Claude shows a beach landscape and a town street in clean daylight (like Rick), morning, golden hour and dusk / night, and you choose (or say where
  the light should change with the story). Daylight is the recommendation. A colour check on the storyboard catches a picture tinted all over.
- **The right pose for every camera angle.** Claude uses a library move when one fits the scene and the camera angle, and invents a new
  position or move only where the library has none. A character sitting, riding or lying, or seen from steeply above or below, gets a pose
  drawn for that exact angle (no more standing figures in a cockpit). Every frame moves: no step-like motion, no jumps.
  For every shot Claude writes one line per character: how the camera sees them and the pose invented for that view.
  The storyboard shows it under each picture, so you can see the plan and the picture side by side.
- **Pick the narrator voice.** Claude asks: the standard Rick voice, a different voice, or your own voiceover. A different voice can be your
  Fish Audio voice or your ElevenLabs voice (paste its voice ID), or another service where you make the audio yourself from the approved script.
  Your API key goes in a file on your PC (%USERPROFILE%\.fish_api_key or %USERPROFILE%\.elevenlabs_api_key), never in the chat. With your own
  voiceover, Claude writes and approves the script first, then asks you to record it and attach the file.
- **Choose how long the film may take (End-to-end).** After picking End-to-end you choose a time: Standard about 2 h, Premium about 4 h,
  Ultra about 6 h (for a 60 s film; longer films get more), or type your own hours or a token limit. Every quality check stays; the time decides
  how much polish fits. Halfway, the moving draft must be ready; at 80 % Claude stops polishing and finishes; at the limit you get the last
  version that passed every check, with a note of what was left out. The clock pauses while Claude waits for you.
- **Busy scenes no longer go round and round (2026-11-26).** Stormy seas, ships, boats and crowds used to need many fix rounds,
  with the same faults coming back. Now:
  - **A staging level, asked once at the start:** Simple (a room, a street, 2-3 people: fast and safe), Standard (one hard thing per
    shot) or Epic (storm, ships and a crowd together, and Claude tells you it costs several times the rounds). `python tools/staging.py
    score episodes/<film>` scores every shot, and a shot that asks for too much is simplified BEFORE it is built (the story stays).
  - **A round cap:** when the same check fails twice on one stretch, Claude simplifies that shot instead of a third fix round.
  - **Seven new automatic checks** stop a stretch on: a character with extra arms, a head cut by the frame edge for too long, a head
    hidden behind another person, someone popping in or out without a cut, someone standing in water, a prop across a face, and a
    boat filling with water. Each was proven on scenes with the fault planted on purpose, and on clean scenes that must stay quiet.
  - **No more waiting on finished jobs:** every background render and helper is registered with `python tools/jobs.py`; Claude reads
    one status line at the start of every turn and acts at once on anything finished, stuck or dead.
- **Story profiles: the style follows your story.** Rick's films stay the structure (strange act, stakes, science, proof),
  but the camera, colour, voice pace, sound and acting numbers now come from a profile Claude proposes at stop 1: Classic Rick
  (the default, the same checks as before), Comedy / chaos, Mystery / dark, Epic / adventure or Calm / emotional. Every
  profile stays inside the range of the real films; quality checks (overlaps, cut heads, flicker, smooth camera) never change.
  `python tools/profile.py show episodes/<film>` lists what your film is checked against.
- **Your own Rick reference library in one command.** Save the Rick's Clips Shorts you study and run
  `python tools/collect_references.py "<folder>"`: frames and scripts land where the skill looks for them.
- **Five stops, nothing else.** Claude asks you at five points only: story, script + voice, storyboard, preview, final.
  No more choosing checkpoints.
- **A storyboard with the camera.** One command (`python tools/light_board.py episodes/<film>`) draws one picture per camera
  position at quarter size and writes under each: the time, the exact words, the camera (wide/medium/close, high/low angle,
  lens, the move to the next picture or the cut), who does what on which word, effects and sound. It is only made when the
  plan passes every camera check. Phone-sized sheets + a web page.
- **A 25 % preview before the final.** The whole film moving with the voice at quarter size (about 1 second of graphics-card
  time per second of film), so you can change things before the full render.
- **Step cards.** Claude now works from short cards in `steps/` (start, intake, story, plan, build, fix, finish) instead of
  reading the whole rule book, which uses far fewer tokens.
