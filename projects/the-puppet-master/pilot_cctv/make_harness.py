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
         "    put(ZR(), R_, { p, ry: ry_ + yw, ex: o.ex || 'angry', ...P_ }); if (o.sword) { swordAt(ZR(), o.a ?? 168, 1, { raw: true, mass: .5 }); if (P_.bR && o.grip !== false) { ZR()._hold.R.dirT = P_.bR; ZR()._hold.R.edgeT = P_.eR; } } scene.updateMatrixWorld(true); if (o.sword) attachHeld(ZR()); if (o.smear && o.mocap) mocapSmear(0, ZR(), o.mocap, o.lt, o);" + NL +
         "    look(V(...o.cam).add(R_.position), V(...o.tgt).add(R_.position), o.fov || 40); return; }" + NL)
CCTV = "  if (o.set === 'cctvA' || o.set === 'cctvB') { PLZ.visible = false; const R_ = SETS[o.set].root; R_.visible = true; setLight(o.set); put(ZR(), R_, { p: [0, 0, -3.2], ry: 0, ex: 'stoic' }); put(AR(), R_, { p: [-1.7, 0, -2.3], ry: 200, ex: 'calm' }); scene.updateMatrixWorld(true); look(V(...o.cam).add(R_.position), V(...o.tgt).add(R_.position), o.fov || 46); return; }" + NL
sub("MIND = 0;" + NL + "  if (o.hold) {", "MIND = 0;" + NL + MOCAP + CCTV + "  if (o.hold) {")
SMEAR = ("// M6: crescent from the blade tip's REAL path over the last o.win s (mocap clip), drawn only while the tip moves fast" + NL +
 "function mocapSmear(i, C, clip, lt, o = {}) { const m = SMEARS[i]; if (!m) return; const N = 40, win = o.win ?? .16, sc = C.g.getWorldScale(V()).x, tipL = (o.tip ?? 1.12) * sc, baseL = (o.base ?? .5) * sc, mo = o.mo || {};" + NL +
 "  const now = mocapPose(C, clip, lt, mo), a_ = (o.ry ?? 0) * Math.PI / 180, pts = []; scene.updateMatrixWorld(true);" + NL +
 "  for (let k = 0; k <= N; k++) { const P = mocapPose(C, clip, Math.max(0, lt - win * (1 - k / N)), mo), dx = P.root[0] - now.root[0], dz = P.root[1] - now.root[1], off = V(dx * Math.cos(a_) + dz * Math.sin(a_), 0, -dx * Math.sin(a_) + dz * Math.cos(a_));" + NL +
 "    const hw = C.torso.localToWorld(V(...P.hR)).add(off), d = C.torso.localToWorld(V(...P.hR).add(V(...P.bR))).add(off).sub(hw).normalize(); pts.push([hw.clone().addScaledVector(d, baseL), hw.clone().addScaledVector(d, tipL)]); }" + NL +
 "  const speed = pts[N][1].distanceTo(pts[N - 4][1]) / (win * 4 / N); m.visible = speed > (o.vmin ?? 4); if (!m.visible) return; m.quaternion.identity(); m.position.set(0, 0, 0);" + NL +
 "  const p = m.geometry.attributes.position; for (let k = 0; k <= N; k++) { const w = Math.min(1, Math.pow(Math.sin(Math.PI * k / N), .55) + .02), b2 = pts[k][1].clone().lerp(pts[k][0], w); p.setXYZ(k * 2, b2.x, b2.y, b2.z); p.setXYZ(k * 2 + 1, pts[k][1].x, pts[k][1].y, pts[k][1].z); }" + NL +
 "  p.needsUpdate = true; m.geometry.computeBoundingSphere(); const U_ = m.material.uniforms; U_.uCol.value.set(o.col ?? '#4fd8ff'); U_.uHead.value = 1.02; U_.uTail.value = 0; U_.uA.value = Math.min(1, .35 + (speed - (o.vmin ?? 4)) / 8); }" + NL)
sub("export const COVER = {", SMEAR + "export const COVER = {")
open('shots.js', 'w', encoding='utf-8').write(src); print('harness shots.js', len(src.splitlines()), 'lines')
