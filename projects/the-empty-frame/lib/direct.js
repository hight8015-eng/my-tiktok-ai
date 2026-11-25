// THE EMPTY FRAME channel: shared director (camera v4: one continuous camera per line, smooth station glides, analytic distance guard,
// per-line sight-line culling, tracking keys). Extracted from ep1 (2026-11-25) so every episode of the channel uses the same camera.
// Needs from the episode block: SETS, CULL, CHARS, L1S/LE/CAPT1, STN, and ROOMB filled in.
import * as V9 from './v9.js'; import { sitMove } from './acting.js';
// v3 (engine v9): every line is split into camera STATIONS at its caption chunks (>= 1.2 s each): a hard cut to a new angle around the same
// subject, then a fast glide (18-40 f) and a push-in (refs: ~6 camera moves per 10 s). Props between lens and subject are culled.
let CV = 0, CVS = 1, CVT = 0, CVE = 1e9;
const mv = (name, lt, t0, o) => { const m = moveAt(name, lt, t0, o); delete m.phase; delete m.still; return m; };
// v4 camera (user: "movement not smooth, jerks in many scenes"; measured 92 one-frame jumps + 59 shots < 0.6 s in v2):
// ONE continuous camera per narration line. Angle changes at the caption chunks are 34-frame smootherstep glides (no jump cuts),
// each angle keeps drifting (slow arc + rise) until the next; the guard is analytic (continuous); culling is decided once per line.
let CVON = true, CVSIDE = 1, CVEND = 1e9;
const glideTo = (from, to, at, f) => ({ ...to, at, glide: f });
function lineKeys(keys, b0, o) {
  let ks = keys.map(k => ({ ...k, glide: Math.max(18, Math.min(k.glide ?? 24, 40)) }));
  if (!ks.every(k => typeof k.at === 'number')) return ks;
  const base = ks[ks.length - 1], authored = keys.some(k => typeof k.at === 'number' && k.at > .5);
  const stn = (CVON && !o.noVar && !authored) ? STN(b0, CVEND).map(s => s - b0) : [], segEnd = [...stn, CVEND - b0];
  const drift = (lk, from, to, j) => { const dur = to - from; if (dur < .5 || o.noDrift) return null; const rel = [lk.pos[0] - lk.look[0], lk.pos[2] - lk.look[2]], a = Math.atan2(rel[0], rel[1]) + CVSIDE * (j % 2 ? -.15 : .15), r = Math.hypot(...rel) * .95;
    return { at: from, glide: dur * 30, pos: [lk.look[0] + Math.sin(a) * r, lk.pos[1] + .18, lk.look[2] + Math.cos(a) * r], look: [...lk.look], fov: (lk.fov ?? 44) - 1.2, roll: 0 }; };
  const out = [...ks]; let end0 = base.at + (ks.length > 1 ? base.glide / 30 : 0); const d0 = drift(base, end0, segEnd[0], 0); if (d0) out.push(d0);
  stn.forEach((s, j) => { const [, k1] = V9.variantKeys(base.pos, base.look, base.fov ?? 44, j + 1, CVSIDE); const kj = glideTo(null, k1, s, 34); out.push(kj); const dj = drift(kj, s + 34 / 30, segEnd[j + 1], j + 1); if (dj) out.push(dj); });
  return out;
}
const camK = (set, keys, lt, t, o = {}) => { const b0 = t - lt;
  const ks = lineKeys(keys, b0, o).map(k => ({ ...k, at: typeof k.at === 'number' ? k.at + b0 : k.at, pos: keep(k.pos, k.look) }));
  const kk = (o.kick || []).map(k => typeof k[0] === 'number' ? [k[0] + b0, k[1] * .5] : k);
  if (!o.punch && !o.noPunch) { const w = TM.caps.find(c => String(c[2]).includes('*') && c[0] >= b0 + .2 && c[0] < b0 + 3.5); if (w) o = { ...o, punch: { at: w[0], rate: .16, n: 30 } }; }
  const plan = (l, tt) => { const c = camPlan({ keys: ks, push: o.push ?? .2, punch: o.punch, kick: kk, mode: o.mode }, l, tt, { caps: TM.caps }); const gd = camGuard(set, c.pos, c.look, o.near);
    c.pos = gd.p; c.fov = Math.min(64, 2 * Math.atan(Math.tan(Math.max(c.fov, 40) * Math.PI / 360) * gd.k) * 360 / Math.PI); return c; };
  const c = plan(lt, t); look(V(...c.pos).add(set.position), V(...c.look).add(set.position), c.fov, c.roll);
  const cr = CULL[Object.keys(SETS).find(k => SETS[k].root === set)];
  if (cr && !o.noCull) { const T = [V(...c.look).add(set.position)]; for (const C of Object.values(CHARS)) if (C.g && C.g.parent === set && C.g.visible) T.push(C.g.getWorldPosition(V()).add(V(0, 1.2 * (C.spec.s || .85), 0)));
    for (let s = b0; s <= Math.min(CVEND, b0 + 12); s += .4) { const cs = plan(s - b0, s); cr.test(V(...cs.pos).add(set.position), [V(...cs.look).add(set.position), ...T.slice(1)]); } }   // one cull set per line: nothing pops mid-shot
  return c; };
// v2 camera guard (user rule: never too close on faces, the room stays visible): the camera keeps >= 3.8 m from what it looks at
// (2.0 m for prop inserts with o.near) and >= 3.2 m from every character head in front of it, backing off along its own view line,
// then stays inside the room. Applied to the final interpolated camera, so glides stay continuous.
const ROOMB = {};   // each episode block fills its sets' bounds: Object.assign(ROOMB, { set: [x0, y0, z0, x1, y1, z1] })
function camGuard(set, pos, lk, near) {
  const key = Object.keys(SETS).find(k => SETS[k].root === set); const B = ROOMB[key];
  const d = [pos[0] - lk[0], pos[1] - lk[1], pos[2] - lk[2]], L0 = Math.hypot(...d) || 1, u = d.map(v => v / L0), Rh = 2.7;
  const base = Math.max(L0, near ? 2.0 : 3.3); let L = base;
  for (const C of Object.values(CHARS)) { if (!(C.g && C.g.parent === set && C.g.visible)) continue; const w = C.g.getWorldPosition(V()).sub(set.position), h = [w.x - lk[0], w.y + 1.25 * (C.spec.s || .85) - lk[1], w.z - lk[2]];
    const a = h[0] * u[0] + h[1] * u[1] + h[2] * u[2], perp2 = h[0] * h[0] + h[1] * h[1] + h[2] * h[2] - a * a, need = a + Math.sqrt(Math.max(0, Rh * Rh - perp2));
    const wgt = sstep(base + .6, base - .6, a); L = Math.max(L, base + (Math.max(base, need) - base) * wgt); }
  let p = lk.map((v, j) => v + u[j] * L);
  if (B) { p[0] = clamp(p[0], B[0], B[3]); p[1] = clamp(p[1], B[1], B[4]); p[2] = clamp(p[2], B[2], B[5]); }
  const Lc = Math.hypot(p[0] - lk[0], p[1] - lk[1], p[2] - lk[2]) || 1; return { p, k: Math.max(1, Math.min(1.6, L / Lc)) }; }
