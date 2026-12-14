// mocap.js (v8.5, M6 2026-11-24): body motion from real animation clips (CC0 Quaternius Universal Animation Library, retargeted offline by
// blender/anim2pose.py into rig-independent numbers: limb reach as a fraction of the limb, angles in degrees, hip/root in leg lengths).
// Pure function of time like acting.js / moves.js (segment-safe).
//   await loadMocap('mocap/ual1.json');
//   put(ZR(), ROOT, { p, ry, ex, ...mocapPose(ZR(), 'Sword_Attack', lt) });   // also returns root [x, z] (m, character-local), yaw (deg) and the grip axis bR/eR
//   held prop along the real hand: C._hold.R.dirT = P.bR; C._hold.R.edgeT = P.eR  (chars.js attachHeld v8.6)
// Mapping onto our chibi rig: hands = shoulder + direction * arm reach (absolute, so reaches and swings keep their shape); feet = our rest stance +
// the clip's change against its idle stance (so the small body keeps its own stance); lean/twist/side = the clip's chest angles minus its idle
// angles, scaled (twist o.ang .45 max 35 deg, lean o.leanK .6, side tilt o.sideK .4) and the stance/hip drop by o.amp .65: a flat chibi card
// twisting 80 degrees or squatting a real lunge reads as falling (pilot 2026-11-24); hips + foot lift from the clip's pelvis height.
import { AL, LEG } from './chars.js';
let M = null, CAL = null;
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
export async function loadMocap(url = 'mocap/ual1.json') {
  M = await (await fetch(url)).json(); const I = M.clips.Idle_Loop;
  CAL = { lean: avg(I.lean), twist: avg(I.twist), side: avg(I.side), h: I.h0, fR: I.fR[0], fL: I.fL[0] }; return M;
}
export const mocapReady = () => !!M;
export const mocapClips = () => (M ? Object.keys(M.clips) : []);
export const mocapDur = (name) => M.clips[name].dur;
const clampA = (v, m) => Math.max(-m, Math.min(m, v));
// whole-body flips (Roll, Swim_*) turn the torso past 90 degrees: a 2D sprite rig cannot show that, so angles are clamped; use them only as reference
export const MOCAP_2D_UNSAFE = ['Roll', 'Swim_Fwd_Loop', 'Swim_Idle_Loop', 'Driving_Loop', 'Crouch_Fwd_Loop'];
function at(arr, u) {
  const n = arr.length - 1, x = Math.max(0, Math.min(n, u * n)), i = Math.min(n - 1, Math.floor(x)), f = x - i, a = arr[i], b = arr[i + 1];
  return Array.isArray(a) ? a.map((v, k) => v + (b[k] - v) * f) : a + (b - a) * f;
}
export function mocapPose(C, name, lt, o = {}) {
  const c = M && M.clips[name]; if (!c) throw new Error('mocap: no clip ' + name + (M ? '' : ' (loadMocap first)'));
  let u = (lt * (o.speed ?? 1)) / c.dur; u = o.loop ? u - Math.floor(u) : Math.max(0, Math.min(1, u));
  const k = o.amp ?? .65, ka = o.ang ?? .45, reach = 2 * AL * (o.reach ?? 1);
  const S = (L, sx) => (L && L.S ? [L.S.x, L.S.y, L.S.z] : [sx * .19, .74, 0]), SR = S(C && C.aR, 1), SL = S(C && C.aL, -1);
  const hand = (s, d) => [s[0] + d[0] * reach, s[1] + d[1] * reach, s[2] + d[2] * reach];
  const H = c.h0 + at(c.hipY, u), hipY = (H - CAL.h) * LEG * k;                                   // pelvis height above the ground, in leg lengths
  const foot = (cal, d, sx) => { const lift = Math.max(0, (H + d[1]) - (CAL.h + cal[1])) * LEG * k;   // how far this foot is off the ground
    return [sx * .13 + (d[0] - cal[0]) * LEG * k, -(LEG + hipY) + .03 + lift, .03 + (d[2] - cal[2]) * LEG * k]; };
  const r = at(c.root, u);
  const nz = (v) => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, g = (ch) => (c[ch] ? nz(at(c[ch], u)) : undefined);
  return { hR: hand(SR, at(c.hR, u)), hL: hand(SL, at(c.hL, u)), pR: at(c.pR, u), pL: at(c.pL, u), bR: g('bR'), bL: g('bL'), eR: g('eR'), eL: g('eL'),   // b/e: grip axis + edge (torso space) -> swordAt dirT/edgeT
    fR: foot(CAL.fR, at(c.fR, u), 1), fL: foot(CAL.fL, at(c.fL, u), -1), hipY,
    lean: clampA((at(c.lean, u) - CAL.lean) * (o.leanK ?? .6), 50), twist: clampA((at(c.twist, u) - CAL.twist) * ka, 35), side: clampA((at(c.side, u) - CAL.side) * (o.sideK ?? .4), 25),
    root: [r[0] * LEG * (o.rootK ?? 1), r[1] * LEG * (o.rootK ?? 1)], yaw: at(c.yaw, u) * (o.yawK ?? .5) };   // whole-body turn halved: a 2D card turned 70 deg flips to its side/back view mid-swing
}
