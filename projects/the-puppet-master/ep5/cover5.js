export const COVER = { id: 'COVER', t0: 0, fn: (lt, t, o = {}) => { reset(55); p5reset(); HIDE.visible = true; NOW = 55; hideLight({ door: 6 }); MIND = 0;
  const m = o.mode || 'clash', at = (c, g, f) => look(V(...(o.cam || c)).add(HIDE.position), V(...(o.tgt || g)).add(HIDE.position), o.fov || f);
  if (m === 'grin') {            // A EMOTIONAL: the tall man's grin fills the frame from below; Aren's spiky head small in the corner; red power rim
    mono(.35); setRig({ ...RIG5.hide, rim: ['#ff2a3a', .9], rim2: ['#ff2a3a', .5], key: ['#ffc070', .5] });
    put(AR(), HIDE, { p: [P5.aren[0], FL, P5.aren[1]], ry: 70, ex: 'calm' }); put(TL(), HIDE, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -110, ex: 'grinTeeth', head: [8, 0, 0] });
    at([-.7, 1.35, -2.95], [.95, 2.12, -4.75], 40); return; }
  if (m === 'map') {             // B MYSTERY: the map of red dots in the foreground, Aren's sly face above it in the lamp light, one red light outside
    MAP.visible = true; DOTS.forEach((d, i) => { d.visible = true; d.scale.setScalar(i === 7 ? 1.8 : 1.2); d.userData.ring.material.opacity = .6; d.userData.ring.scale.setScalar(1.8); });
    SKYL.material.opacity = 1; FLARES.forEach(f => { f.material.opacity = .85; f.scale.setScalar(2.2); });
    put(AR(), HIDE, { p: [P5.aren[0], FL, P5.aren[1]], ry: 0, ex: 'sly', lean: 10, head: [8, 0, 0], hR: [.25, .3, .45], hL: [-.25, .3, .45] });
    at([.1, 1.3, -2.75], [-.2, 1.62, -4.85], 50); return; }
  // C SCALE + CLASH (default): the big man grins over Aren, the red thread meets the blue shield between them
  mono(o.mono ?? .45);
  put(AR(), HIDE, { p: [P5.aren[0], FL, P5.aren[1]], ry: 70, ex: o.aex || 'calm' }); put(TL(), HIDE, { p: [P5.tallC[0], FL, P5.tallC[1]], ry: -100, ex: o.tex || 'grinTeeth', lean: 14, head: [12, 0, 0] });
  scene.updateMatrixWorld(true); clash(o.lt ?? .85, -.5, .6, 1.0, headW(AR(), .15), headW(TL(), .1));
  at([-1.5, 1.35, -2.4], [.3, 2.25, -4.8], 46); } };
