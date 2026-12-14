// ---- slash pose: wind-up (slow, body coils) -> apex hold -> strike (3 frames, accelerating) -> [hit-stop is done by the caller with HST] -> follow-through (overshoot, settle)
// K: a (wind-up start) b (strike start) c (impact) e (end of follow-through); rest/apex/to/rest2 = hand targets [x, y, z] in torso space; lean* / hip* / tw* = body at apex (A) and at impact (B)
function slashPose(lt, K) {
  const rest = K.rest || [.3, .2, .07], u1 = clamp((lt - K.a) / (K.b - K.a)), u2 = clamp((lt - K.b) / (K.c - K.b)), u3 = clamp((lt - K.c) / (K.e - K.c)); let h, lean, hip, tw;
  if (lt < K.b) { const u = eIO(u1); h = lp(rest, K.apex, u); lean = lerp(0, K.leanA, u); hip = lerp(0, K.hipA ?? 0, u); tw = lerp(0, K.twA ?? 0, u); if (u1 >= 1) h = h.map((v, i) => v + (i === 1 ? .012 : .008) * Math.sin(lt * 61 + i)); }
  else if (lt < K.c) { const u = u2 * u2 * (1.4 - .4 * u2); h = lp(K.apex, K.to, u); h[1] += (K.arc ?? 0) * Math.sin(Math.PI * u); lean = lerp(K.leanA, K.leanB, u); hip = lerp(K.hipA ?? 0, K.hipB ?? 0, u); tw = lerp(K.twA ?? 0, K.twB ?? 0, u); }
  else { const u = eOut(u3); h = lp(K.to, K.rest2 || rest, u * .75); lean = lerp(K.leanB, K.leanB * .3, u); hip = lerp(K.hipB ?? 0, 0, u); tw = lerp(K.twB ?? 0, 0, u); }
  const P = { hR: h, lean, hipY: hip, twist: tw }; if (K.two) { const S = [.22, .72, 0], d = [h[0] - S[0], h[1] - S[1], h[2] - S[2]], L = Math.hypot(...d) || 1, g = K.grip ?? .13; P.hL = [h[0] - d[0] / L * g - .02, h[1] - d[1] / L * g, h[2] - d[2] / L * g]; } return P; }
const flash = (lt, c, a = .5, d = .1) => tintAt('#eaf2ff', lt >= c && lt < c + d ? a * (1 - (lt - c) / d) : 0);
// scabbard for the draw: a dark sheath at Zero's hip (screen-right), mouth at M, running along +x; the blade hides inside it
const SCAB = group({ parent: scene }); SCAB.visible = false; mesh(rbox(1.12, .055, .055), toon('#14101c'), { p: [.56, 0, 0], parent: SCAB, cast: false }); mesh(rbox(.05, .075, .075), toon('#c9a24a'), { p: [.01, 0, 0], parent: SCAB, cast: false }); mesh(rbox(.06, .05, .05), toon('#b3262e'), { p: [.5, 0, 0], parent: SCAB, cast: false });

// ---- blade smear: the band between the blade's middle and its tip, swept along the SAME hand path slashPose drives (so the arc always matches the stroke and its direction)
function bladeSmear(i, C, K, lt, o = {}) {
  const m = SMEARS[i], life = o.life ?? .24, draw = o.draw ?? .06, age = lt - K.b; if (age < 0 || age > life + .02) { m.visible = false; return; } m.visible = true; m.quaternion.identity(); m.position.set(0, 0, 0);
  scene.updateMatrixWorld(true); const N = 40, p = m.geometry.attributes.position, sh = C.aR.up.getWorldPosition(V()), reach = o.reach ?? 1.05, inner = o.inner ?? .42, th = o.th ?? 1;
  for (let k = 0; k <= N; k++) { const u = k / N, tau = K.b + (K.c - K.b) * u, hh = slashPose(tau, K).hR, hw_ = C.torso.localToWorld(V(hh[0], hh[1], hh[2])), d = hw_.clone().sub(sh).normalize(), tip = hw_.clone().addScaledVector(d, reach), base = hw_.clone().addScaledVector(d, reach * inner), w = th * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), .55) + .02;
    const b2 = tip.clone().lerp(base, w); p.setXYZ(k * 2, b2.x, b2.y, b2.z); p.setXYZ(k * 2 + 1, tip.x, tip.y, tip.z); }
  p.needsUpdate = true; const U_ = m.material.uniforms; U_.uCol.value.set(o.col ?? '#4fd8ff'); U_.uHead.value = Math.min(1.02, age / draw); U_.uTail.value = Math.max(0, (age - draw * .6) / (life - draw * .6)); U_.uA.value = 1 - Math.max(0, (age - life * .6) / (life * .4)) * .6; }
