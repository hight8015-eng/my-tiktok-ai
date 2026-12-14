# Motion standard: HYBRID ELASTIC CARTOON 3D (engine v9.3 + v9.4, 2026-11-28)

Source: the user's PDF "MASTER PROMPT of animation, 1. การขยับของตัวละคร" (26 pages, written for AI video prompts).
Our pipeline draws every frame in code, so each prompt idea is built as an engine control instead of a prompt.
The PDF itself says the same thing: in Blender or Maya, rigs, shape keys and deformers give direct control.

**Core principle:** exaggerate the movement, keep the character's identity, make every action easy to read.
Every movement needs a cause (a force or an emotion), even when it breaks real anatomy.

## The 8 systems → where they live

| PDF system | Engine (file → function / pose field) | Notes |
|---|---|---|
| Squash & Stretch | `squash` (body), `headSq` (head, volume kept), `pop` (head swell); automatic from vertical speed when `motion.elastic` > 0 | chars.js pose / applySmooth |
| Rubber Hose | `ik()` stretches a limb toward a target past its reach, up to `ELASTIC.reach` (45 %) × `stretch`; the limb gets thinner as it stretches | chars.js v9.3 |
| Exaggerated Proportions | `handS`, `footS` (number, `[L, R]`, or `[x, y, z]`), `pop`, `headSq` | temporary only |
| Elastic Deformation | the same fields driven by `wob` / `ring` springs in elastic.js | always returns to 1.0 |
| Cartoon Physics | anticipation / overshoot / overlap: motion.js `turn` `take` `hitReact`, acting.js `perform`, moves.js lag groups; elastic.js envelopes | v6.7 to v9.3 |
| Dynamic Facial Animation | 60+ expressions in chars.js `EX` (eyes, brows, mouth, lids, pupils); head pop / stretch for the cartoon face swell | cheeks: head width (`headSq` < 0) |
| Smear Frames | `smear: [hand]` trails (main.js) + `POST.mblur`; punchE turns it on during the snap | |
| Secondary Motion | breathing, sway, head and hat lag (`C.hw/hb`), held props lag (`attachHeld` mass), rope, flag, cloth cache | existing |

## Scene modules (PDF §6) → `src/elastic.js`

| Module | Function | Phases |
|---|---|---|
| A walk | `walkE(walk)` | heel squash, passing stretch, head nods a beat late, feet flatten |
| B run / stop | `runE(walk)`, `stopE(lt, t0)` | forward lean, flight stretch; braking: feet planted, torso overshoots forward |
| C jump + land | `jumpE(lt, t0, { p, to, h, air })` | crouch → takeoff stretch (legs stretch) → hang at the top → drop → impact squash (feet flatten) → rebound → settle |
| D surprise | `surpriseE(lt, t0, { hold })` | dip → snap: head swells and stretches, arms up, fingers spread, hands bigger, torso back → recoil → frozen beat (micro tremble) → release |
| E fight / impact | `punchE(lt, at, { side, target })` | wind-up (the fist grows) → snap past reach (rubber hose + smear) → impact (fist squashes) → elastic recoil → settle; `hit` flag for `impactAt` |
| F conversation | `talkE(env, envPrev, lt)` | hands swell a little on stressed syllables, head beat, small squash |
| G slip + fall | `slipE(lt, t0)` | balance lost, arms windmill, feet slide apart, head lags → drops onto the seat → squash → dazed |
| H grab / use | `grabE(lt, t0, { target, weight })` | eyes first → reach (arm stretches if far, hand opens and grows) → contact overshoot → grip squash → weight dip → carry; `got` = 0..1 to attach the prop |

Combine any module with a base pose (mocap, POSES, perform) using `layer(base, ...modules)`.
`layer` adds squash / lean / twist / head, multiplies hand and foot scale, and lets later modules override hand targets:

```js
import { layer, surpriseE, direct, moodBody } from './elastic.js';
const D = direct('shock', C);                          // mood + this character's movement personality
put(C, SET, layer({ p, ry, ...mocapPose(C, 'Idle_Loop', lt, { loop: true }) }, moodBody('mystery', lt), surpriseE(lt, 2.1, { k: D.k })));
```

Body sprites are flat 2D cards, so lean, crouch and the slip fall read best in 3/4 and side views (see acting.js notes).

## Director (PDF §13) → `direct(mood, C)`, `moodOf(text)`, `moodBody(mood, lt)`

| Mood | k | Speed | Techniques |
|---|---|---|---|
| comedy | 1.0 | 1.15 | rubber hose, squash, overshoot, smear |
| shock | 0.9 | 1.3 | head snap, face deform, sudden freeze |
| fight | 0.85 | 1.25 | smear, momentum, impact, stretch |
| romance | 0.3 | 0.8 | subtle body language, soft secondary |
| sad | 0.25 | 0.65 | slow, head droop, body compression |
| fantasy | 1.0 | 1.0 | elastic deformation, exaggerated physics |
| mystery | 0.4 | 0.9 | subtle, snap looks (detective channel) |
| calm | 0.35 | 0.9 | subtle |

`moodOf(line)` picks a mood from Thai or English keywords in a script line (ต่อย → fight, ตกใจ → shock, ร้องไห้ → sad, and so on).

**Movement personality** (the PDF's last rule: one shared physics, a different way of moving per character):
add `cast[].move = { exag, speed, bounce, weight }` in project.json.
For example, a heavy guard is `{ exag: .7, weight: 1.5 }` and a hyper kid is `{ exag: 1.3, speed: 1.2, bounce: 1.4 }`.
`direct()` folds it in: heavier means slower, later and a smaller overshoot.

## Project dial (project independence)

Set it per project in project.json: `"motion": { "elastic": 0..1, "reach": .45 }`.

- `0` (default) gives the exact v9.2 look, so finished episodes render unchanged.
- Above 0, limbs stretch toward far targets and bodies squash or stretch with vertical speed, at that strength.
- Suggested values: storybook fables 1.0, Puppet Master 0.6, detective channel 0.35.
- Explicit module fields (`handS`, `headSq`, `stretch`) work at any dial.

## Timing (PDF §4) → `TIMING`

`slowIn`, `slowOut`, `easeIO`, `snap`, `overshoot`, `hold`, `freeze`, `bounce`, `stagger(u, i, n)`.
Rule: 1 to 3 clear actions per 5 to 10 s of screen time. Never stack every technique on one beat.

## QC: 100 points (PDF §10) → `tools/motion_score.py`

```
node src/motion_audit.js out/audit.json 3
python tools/motion_score.py out/audit.json
```

| Item | Points | Measured as |
|---|---|---|
| Fluid motion | 20 | frozen frames, hand acceleration spikes |
| Squash & stretch | 15 | share of action frames with body or head deformation |
| Limb flexibility | 15 | stretch / hand-foot scale events per 10 s, and only while moving fast |
| Face & emotion | 15 | expression changes per 10 s + head pop or stretch |
| Physics & momentum | 15 | counter-motion before fast hand peaks (anticipation), reversal after them (overshoot) |
| Secondary motion | 10 | head moving against the body while it travels or acts |
| Character identity | 10 | no deformation left on at rest, nothing out of range |

Verdict: 85 or more passes, 70 or more is OK, below 70 needs fixing.
The thresholds are first-pass values. Tune them against clips the user approves.

## Negative list (PDF §7) → what guards it

| Risk | Guard |
|---|---|
| Stiff, robotic, mannequin motion | mocap base, moving holds, the QC fluid and physics items |
| Permanent proportion change | every module decays to 1.0; QC identity item |
| Unmotivated stretching | stretch only toward a far target; QC flags stretch while hands are slow |
| Extra or missing limbs and fingers, disconnected hands | impossible by construction (code-drawn rig) |
| Floating or sliding feet, floor clipping | `walkAlong` stride from the ground covered, blob shadow `groundY`, footsteps |
| Object clipping, props not in the hand | `attachHeld` grips (user corrections log #8 and #13) |
| Unstable camera | smooth_qa / jerk.py (corrections log #2) |
| Excessive motion blur | capped auto blur (main.js v4.19) |

## v9.4 additions (the rest of the PDF)

| PDF item | Engine |
|---|---|
| Rubber-hose arms and legs (curved, no elbow corner) | `hose` 0..1: one smooth tube through the IK elbow/knee; default 1 when `motion.elastic` > 0 (`motion.hose` overrides) |
| Arm and leg spiral | `spiral`: turns, number (both arms) or `[aL, aR, lL, lR]` |
| Finger stretch / curl / fan | `fingers: { curl, spread, len }` on the open hand (knuckle pivots) |
| Body S-curve, bend, ripple | `sCurve`, `bend`, `ripple` bend the body sprite; the head follows the bent top |
| Cheeks puff, jaw drop | faces `puffed`, `shout`, `gulp`; EX keys `puff`, `jaw`; with elastic on, open vowels drop the jaw a little |
| Head wobble, shy shrink, angry puff, shout | `wobbleE`, `shyE`, `puffE`, `shoutE` |
| Ears, tails, bags, charms | `dangle(C, obj, { mass })`: swings against the body's travel and settles |
| Universal Animation Director | `src/director.js` `planLine(line)` → mood + up to 3 actions from Thai/English words; `autoAct(C, line, lt, { t0, dur, p })` performs it; review with `node tools/direct_plan.mjs src/project.json` |
| One physics, own personality | `cast[].move` set for the detective cast (ep1, ep2) and Puppet Master ep8 |

Auto stretch has a 5 % dead zone (a straight resting arm never stretches). A module's own squash replaces the automatic speed squash (no double count).

## 12 principles check (from the user's links, 2026-11-28)

The engine covers squash/stretch, anticipation, follow-through/overlap, slow in/out, arcs (IK and the hose curve),
secondary action, timing (TIMING, `direct().speed`), exaggeration (dial + `k`), and pose-to-pose (modules are keyed phases).
New QC notes from the principles: **twin hands** (both hands mirrored while acting), **pops** (a one-sample jump),
**frozen** (holds with no micro-motion: a moving hold must breathe and shift weight). Still to build: an arc check per hand path,
and a staging/silhouette check at thumbnail size.

Test 2026-11-28: render/elastic_test (14 s, det + tech): **82.8/100 (OK)**.
det scored 85.2 (3 pops at the surprise snap and the landing), tech 80.4 (frozen 15 % while standing between actions).
