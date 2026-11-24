# builds pilot_cctv/shots.js = ep6's shots.js + two extra sets (cctvA / cctvB) + a COVER branch that puts Zero and Aren in them. Only for the CCTV A/B pilot.
import re
src = open('../ep6/shots.js', encoding='utf-8').read()
def sub(old, new):
    global src
    assert src.count(old) == 1, ('not found once', old[:60], src.count(old)); src = src.replace(old, new, 1)
sub("['sky', 'sets/ep6_skyline.glb', [2000, 0, 1500]]]) SETS[k]", "['sky', 'sets/ep6_skyline.glb', [2000, 0, 1500]], ['cctvA', 'sets/pilot_cctv_A.glb', [2000, 0, 2000]], ['cctvB', 'sets/pilot_cctv_B.glb', [2000, 0, 2500]]]) SETS[k]")
sub("const RIGP = {", "const CCTVRIG = { dir: [-.3, .6, .7], cel: .58, base: 1.0, key: ['#bfe0ff', .4], keySide: -1, fill: ['#2a4a7a', .25], top: ['#e8f6ff', .14], rim: ['#38ffb0', .5], rimDir: [1, .3], rim2: ['#ffa03a', .3], shadow: .16, rimW: .007 };\nconst RIGP = {\n  cctvA: CCTVRIG, cctvB: CCTVRIG,")
sub("  else nightCity({ hemiI: 1.8, sunI: .9, fog: '#0d1230'", "  else if (key === 'cctvA' || key === 'cctvB') { nightCity({ hemiI: 1.6, sunI: .15, fog: '#090d16', fogN: 25, fogF: 120, stars: 0, moon: 0, glowAmt: .2 }); neonPt(0, W(0, 2.4, -5.0), '#7fd8ff', 7, 12); neonPt(1, W(-4.5, 3.9, -2.2), '#d8e8ff', 4, 9); neonPt(2, W(4.5, 3.9, -2.2), '#d8e8ff', 4, 9); }\n  else nightCity({ hemiI: 1.8, sunI: .9, fog: '#0d1230'")
sub("MIND = 0;\n  if (o.hold) {", "MIND = 0;\n  if (o.set === 'cctvA' || o.set === 'cctvB') { PLZ.visible = false; const R_ = SETS[o.set].root; R_.visible = true; setLight(o.set); put(ZR(), R_, { p: [0, 0, -3.2], ry: 0, ex: 'stoic' }); put(AR(), R_, { p: [-1.7, 0, -2.3], ry: 200, ex: 'calm' }); scene.updateMatrixWorld(true); look(V(...o.cam).add(R_.position), V(...o.tgt).add(R_.position), o.fov || 46); return; }\n  if (o.hold) {")
open('shots.js', 'w', encoding='utf-8').write(src); print('harness shots.js', len(src.splitlines()), 'lines')
