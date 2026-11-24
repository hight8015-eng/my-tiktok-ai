# builds pilot_cctv/shots.js = ep6's shots.js + two extra sets (cctvA / cctvB) + COVER branches for the pilots:
#   o.set = 'cctvA' | 'cctvB'           -> Zero and Aren standing in the CCTV room (set A/B pilot, M5)
#   o.mocap = '<clip>' | o.K (+ cctvB)  -> Zero performing a mocap clip (M6) or EP6's hand-keyed slash at time o.lt, root motion along his facing
src = open('../ep6/shots.js', encoding='utf-8').read()
NL = chr(10)
def sub(old, new):
    global src
    assert src.count(old) == 1, ('not found once', old[:60], src.count(old)); src = src.replace(old, new, 1)
sub("['sky', 'sets/ep6_skyline.glb', [2000, 0, 1500]]]) SETS[k]", "['sky', 'sets/ep6_skyline.glb', [2000, 0, 1500]], ['cctvA', 'sets/pilot_cctv_A.glb', [2000, 0, 2000]], ['cctvB', 'sets/pilot_cctv_B.glb', [2000, 0, 2500]]]) SETS[k]")
sub("const RIGP = {", "const CCTVRIG = { dir: [-.3, .6, .7], cel: .58, base: 1.0, key: ['#bfe0ff', .4], keySide: -1, fill: ['#2a4a7a', .25], top: ['#e8f6ff', .14], rim: ['#38ffb0', .5], rimDir: [1, .3], rim2: ['#ffa03a', .3], shadow: .16, rimW: .007 };" + NL + "const RIGP = {" + NL + "  cctvA: CCTVRIG, cctvB: CCTVRIG,")
sub("  else nightCity({ hemiI: 1.8, sunI: .9, fog: '#0d1230'", "  else if (key === 'cctvA' || key === 'cctvB') { nightCity({ hemiI: 1.6, sunI: .15, fog: '#090d16', fogN: 25, fogF: 120, stars: 0, moon: 0, glowAmt: .2 }); neonPt(0, W(0, 2.4, -5.0), '#7fd8ff', 7, 12); neonPt(1, W(-4.5, 3.9, -2.2), '#d8e8ff', 4, 9); neonPt(2, W(4.5, 3.9, -2.2), '#d8e8ff', 4, 9); }" + NL + "  else nightCity({ hemiI: 1.8, sunI: .9, fog: '#0d1230'")
sub("import { loadSet } from './blendset.js';", "import { loadSet } from './blendset.js';" + NL + "import { loadMocap, mocapPose } from './mocap.js';")
sub("const PLZ = SETS.plaza.root,", "await loadMocap('mocap/ual1.json');" + NL + "const PLZ = SETS.plaza.root,")
MOCAP = ("  if (o.mocap || (o.K && o.set === 'cctvB')) { PLZ.visible = false; const R_ = SETS.cctvB.root; R_.visible = true; setLight('cctvB'); const ry_ = o.ry ?? 0, a_ = ry_ * Math.PI / 180, p0 = o.p0 || [0, 0, -3.2];" + NL +
         "    const P_ = o.mocap ? mocapPose(ZR(), o.mocap, o.lt, o.mo || {}) : slashPose(typeof HST === 'function' ? HST(o.lt, o.K.c, o.K.hs) : o.lt, o.K); const rt = P_.root || [0, 0];" + NL +
         "    const p = [p0[0] + rt[0] * Math.cos(a_) + rt[1] * Math.sin(a_), 0, p0[2] - rt[0] * Math.sin(a_) + rt[1] * Math.cos(a_)]; const yw = P_.yaw || 0; delete P_.root; delete P_.yaw;" + NL +
         "    put(ZR(), R_, { p, ry: ry_ + yw, ex: o.ex || 'angry', ...P_ }); if (o.sword) swordAt(ZR(), o.a ?? 168, 1, { raw: true, mass: .5 }); scene.updateMatrixWorld(true); if (o.sword) attachHeld(ZR());" + NL +
         "    look(V(...o.cam).add(R_.position), V(...o.tgt).add(R_.position), o.fov || 40); return; }" + NL)
CCTV = "  if (o.set === 'cctvA' || o.set === 'cctvB') { PLZ.visible = false; const R_ = SETS[o.set].root; R_.visible = true; setLight(o.set); put(ZR(), R_, { p: [0, 0, -3.2], ry: 0, ex: 'stoic' }); put(AR(), R_, { p: [-1.7, 0, -2.3], ry: 200, ex: 'calm' }); scene.updateMatrixWorld(true); look(V(...o.cam).add(R_.position), V(...o.tgt).add(R_.position), o.fov || 46); return; }" + NL
sub("MIND = 0;" + NL + "  if (o.hold) {", "MIND = 0;" + NL + MOCAP + CCTV + "  if (o.hold) {")
open('shots.js', 'w', encoding='utf-8').write(src); print('harness shots.js', len(src.splitlines()), 'lines')
