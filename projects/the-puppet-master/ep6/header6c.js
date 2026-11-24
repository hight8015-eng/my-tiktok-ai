// ---- slash pose: wind-up (slow, body coils) -> apex hold -> strike (3 frames, accelerating) -> [hit-stop is done by the caller with HST] -> follow-through (overshoot, settle)
// K: a (wind-up start) b (strike start) c (impact) e (end of follow-through); rest/apex/to/rest2 = hand targets [x, y, z] in torso space; lean* / hip* / tw* = body at apex (A) and at impact (B)
function slashPose(lt, K) {
  const rest = K.rest || [.3, .2, .07], u1 = clamp((lt - K.a) / (K.b - K.a)), u2 = clamp((lt - K.b) / (K.c - K.b)), u3 = clamp((lt - K.c) / (K.e - K.c)); let h, lean, hip, tw;
  if (lt < K.b) { const u = eIO(u1); h = lp(rest, K.apex, u); lean = lerp(0, K.leanA, u); hip = lerp(0, K.hipA ?? 0, u); tw = lerp(0, K.twA ?? 0, u); if (u1 >= 1) h = h.map((v, i) => v + (i === 1 ? .012 : .008) * Math.sin(lt * 61 + i)); }
  else if (lt < K.c) { const u = u2 * u2 * (1.4 - .4 * u2); h = lp(K.apex, K.to, u); h[1] += (K.arc ?? 0) * Math.sin(Math.PI * u); lean = lerp(K.leanA, K.leanB, u); hip = lerp(K.hipA ?? 0, K.hipB ?? 0, u); tw = lerp(K.twA ?? 0, K.twB ?? 0, u); }
  else { const u = eOut(u3); h = lp(K.to, K.rest2 || rest, u * .75); lean = lerp(K.leanB, K.leanB * .3, u); hip = lerp(K.hipB ?? 0, 0, u); tw = lerp(K.twB ?? 0, 0, u); }
  const P = { hR: h, lean, hipY: hip, twist: tw }; if (K.two) P.hL = [h[0] - .1, h[1] - .06, h[2] + .02]; return P; }
const flash = (lt, c, a = .5, d = .1) => tintAt('#eaf2ff', lt >= c && lt < c + d ? a * (1 - (lt - c) / d) : 0);
// scabbard for the draw: a dark sheath at Zero's hip (screen-right), mouth at M, running along +x; the blade hides inside it
const SCAB = group({ parent: scene }); SCAB.visible = false; mesh(rbox(1.12, .055, .055), toon('#14101c'), { p: [.56, 0, 0], parent: SCAB, cast: false }); mesh(rbox(.05, .075, .075), toon('#c9a24a'), { p: [.01, 0, 0], parent: SCAB, cast: false }); mesh(rbox(.06, .05, .05), toon('#b3262e'), { p: [.5, 0, 0], parent: SCAB, cast: false });
