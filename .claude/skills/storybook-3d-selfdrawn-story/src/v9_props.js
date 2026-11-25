// v9_props.js (v9.1, 2026-11-25): story props that ACT and the HUD (time cards, flip clock, flashback tint), for THE LAST SCREAM storyboard
// and every later episode. A tape deck whose reels turn while it plays (the cassette can be taken out), a wall timer plug whose dial turns,
// a radio with a glowing dial, a phone showing a video call, paper slips, a microphone, an umbrella, a flashlight, a waveform screen and a
// police car whose light bar strobes red/blue. Every prop: group + userData.update(t) where it moves.
// Flip clock idea from Ricks-clips-motion (MIT, FlipCounter); all code here is our own.
import { THREE, mesh, group, rbox, toon, basic, clamp } from './engine.js';
import { rng32 } from './v9.js';
const M_ = (c, o) => toon(c, o);
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export function tapeDeck(parent, o = {}) {
  const G = group({ parent, p: o.p || [0, 0, 0], r: [0, o.ry || 0, 0] });
  mesh(rbox(.46, .12, .3), M_('#2a2a30'), { p: [0, .06, 0], parent: G }); mesh(rbox(.44, .02, .28), M_('#3a3a42'), { p: [0, .125, 0], parent: G });
  mesh(rbox(.24, .005, .13), basic('#1a1410'), { p: [-.06, .133, .02], parent: G });
  const cas = group({ parent: G, p: [-.06, .14, .02] }); mesh(rbox(.22, .015, .12), M_('#e8e2d4'), { parent: cas }); mesh(rbox(.2, .016, .05), M_('#c0283a'), { p: [0, .001, -.02], parent: cas });
  const reels = [-.05, .05].map(x => { const r = group({ parent: cas, p: [x, .01, .015] }); mesh(new THREE.CylinderGeometry(.022, .022, .01, 12), M_('#1a1410'), { parent: r }); for (let k = 0; k < 3; k++) mesh(rbox(.04, .012, .006), M_('#f2ead8'), { r: [0, k * 60, 0], parent: r }); return r; });
  for (let i = 0; i < 5; i++) mesh(rbox(.04, .025, .035), M_(i === 1 ? '#c0283a' : '#8a8a92'), { p: [.1 + (i % 3) * .045, .14, -.07 + Math.floor(i / 3) * .05], parent: G });
  const led = mesh(new THREE.SphereGeometry(.012, 8, 6), basic('#3a0a0a', { noInk: true }), { p: [.19, .13, .1], parent: G, cast: false });
  G.userData.cassette = cas; G.userData.play = 0;
  G.userData.update = (t) => { const on = G.userData.play; reels.forEach((r, i) => { if (on) r.rotation.y = -t * (5 + i); }); led.material.color.set(on ? '#ff3344' : '#3a0a0a'); };
  return G;
}
export function timerPlug(parent, o = {}) {
  const G = group({ parent, p: o.p || [0, 0, 0], r: [0, o.ry || 0, 0] });
  mesh(rbox(.16, .2, .06), M_('#ecebe6'), { p: [0, 0, .03], parent: G });
  mesh(new THREE.CircleGeometry(.06, 32), basic('#ffffff', { noInk: true, map: canvasTex(128, 128, (x) => { x.fillStyle = '#f4f2ea'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.fillStyle = '#2a2a30'; x.font = 'bold 14px Tahoma'; x.textAlign = 'center';
    for (let h = 0; h < 24; h += 3) { const a = h / 24 * Math.PI * 2; x.fillText(String(h), 64 + Math.sin(a) * 46, 69 - Math.cos(a) * 46); } x.fillStyle = '#c0283a'; for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; x.fillRect(63 + Math.sin(a) * 56, 63 - Math.cos(a) * 56, 2, 2); } }) }), { p: [0, .02, .062], parent: G, cast: false });
  const hand = group({ parent: G, p: [0, .02, .064] }); mesh(rbox(.008, .05, .004), M_('#1a1410'), { p: [0, .025, 0], parent: hand });
  const led = mesh(new THREE.SphereGeometry(.009, 8, 6), basic('#3a0a0a', { noInk: true }), { p: [.05, -.07, .062], parent: G, cast: false });
  if (o.cable) { const c = new THREE.CatmullRomCurve3(o.cable.map(q => new THREE.Vector3(...q))); mesh(new THREE.TubeGeometry(c, 24, .008, 6), M_('#1a1a1e'), { parent: G }); }
  G.userData.on = 0; G.userData.update = (t) => { hand.rotation.z = -(G.userData.dial ?? (t * .05)); led.material.color.set(G.userData.on ? '#ff3344' : '#3a0a0a'); };
  return G;
}
export function radio(parent, o = {}) {
  const G = group({ parent, p: o.p || [0, 0, 0], r: [0, o.ry || 0, 0] });
  mesh(rbox(.5, .28, .16), M_(o.color || '#6a3a24'), { p: [0, .14, 0], parent: G }); mesh(new THREE.CircleGeometry(.08, 20), basic('#2a1a12'), { p: [-.13, .14, .081], parent: G, cast: false });
  const dial = mesh(new THREE.PlaneGeometry(.2, .07), basic('#ffd27a', { noInk: true }), { p: [.1, .18, .081], parent: G, cast: false });
  mesh(new THREE.CylinderGeometry(.004, .004, .5, 6), M_('#c8c8d0'), { p: [.18, .5, 0], r: [0, 0, -20], parent: G });
  G.userData.update = (t) => { dial.material.color.set('#ffd27a').multiplyScalar(.75 + .25 * Math.sin(t * 9) * Math.sin(t * 2.3)); };
  return G;
}
export function phone() {
  const G = new THREE.Group(); mesh(rbox(.075, .15, .012), M_('#1a1a1e'), { parent: G });
  mesh(new THREE.PlaneGeometry(.066, .136), basic('#ffffff', { noInk: true, map: canvasTex(132, 272, (x, W) => { x.fillStyle = '#1a2a4a'; x.fillRect(0, 0, W, 272); for (const [y, c] of [[8, '#f2d6b8'], [140, '#e8c8a8']]) { x.fillStyle = '#2a3a6a'; x.fillRect(6, y, W - 12, 124); x.fillStyle = c; x.beginPath(); x.arc(W / 2, y + 60, 28, 0, 7); x.fill(); x.fillStyle = '#1a1410'; x.fillRect(W / 2 - 12, y + 54, 5, 5); x.fillRect(W / 2 + 7, y + 54, 5, 5); }
    x.fillStyle = '#e2243a'; x.fillRect(8, 12, 40, 18); x.fillStyle = '#fff'; x.font = 'bold 13px Tahoma'; x.fillText('LIVE', 12, 26); }) }), { p: [0, 0, .007], parent: G, cast: false });
  G.visible = false; return G;
}
export function paperSlip(o = {}) { const G = new THREE.Group(); mesh(new THREE.PlaneGeometry(o.w ?? .09, o.h ?? .18), basic('#ffffff', { side: THREE.DoubleSide, noInk: true, map: canvasTex(96, 192, (x, W, H) => { x.fillStyle = '#f6f2e6'; x.fillRect(0, 0, W, H); x.fillStyle = '#2a2a30'; x.font = 'bold 11px Tahoma';
  (o.lines || ['RECEIPT', '20:47', '----', 'milk  39', 'bread 25', '----', 'TOTAL 64']).forEach((s, i) => x.fillText(s, 8, 18 + i * 22)); }) }), { parent: G, cast: false }); G.visible = false; return G; }
export function microphone() { const G = new THREE.Group(); mesh(new THREE.CylinderGeometry(.012, .016, .16, 10), M_('#2a2a30'), { p: [0, .08, 0], parent: G }); mesh(new THREE.SphereGeometry(.03, 12, 10), M_('#8a8a92'), { p: [0, .18, 0], parent: G }); G.visible = false; return G; }
export function umbrella(o = {}) { const G = new THREE.Group(); mesh(new THREE.CylinderGeometry(.01, .01, 1.15, 6), M_('#2a2a30'), { p: [0, .57, 0], parent: G });
  mesh(new THREE.ConeGeometry(.72, .26, 12, 1, true), M_(o.color || '#1a1a22', { side: THREE.DoubleSide }), { p: [0, 1.2, 0], parent: G }); mesh(new THREE.TorusGeometry(.05, .012, 6, 12, Math.PI), M_('#2a2a30'), { p: [.05, 0, 0], r: [0, 0, 180], parent: G }); G.visible = false; return G; }
export function flashlight() { const G = new THREE.Group(); mesh(new THREE.CylinderGeometry(.018, .022, .16, 10), M_('#2a2a30'), { p: [0, .08, 0], parent: G });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.02, .45, 2.2, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: .05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); b.position.set(0, 1.25, 0); b.userData.noInk = true; G.add(b); G.visible = false; return G; }
export function newspaper() { const G = new THREE.Group(); mesh(new THREE.PlaneGeometry(.3, .4), basic('#ffffff', { side: THREE.DoubleSide, noInk: true, map: canvasTex(150, 200, (x, W, H) => { x.fillStyle = '#ece6d6'; x.fillRect(0, 0, W, H); x.fillStyle = '#1a1410'; x.font = 'bold 18px Georgia'; x.fillText('DAILY NEWS', 10, 24); x.fillRect(10, 32, W - 20, 2);
  for (let i = 0; i < 14; i++) x.fillRect(10 + (i % 2) * 70, 44 + Math.floor(i / 2) * 20, 58, 4); }) }), { parent: G, cast: false }); G.visible = false; return G; }
export function mug(o = {}) { const G = new THREE.Group(); mesh(new THREE.CylinderGeometry(.04, .035, .09, 12), M_(o.color || '#f2ead8'), { p: [0, .045, 0], parent: G }); G.visible = false; return G; }
export function waveScreen(parent, o = {}) {
  const W = 512, H = 288, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const r = rng32(9), amp = Array.from({ length: 256 }, (_, i) => (i > 60 && i < 110 ? .9 : i > 150 && i < 190 ? .35 : .15) * (.5 + r() * .5));
  const m = mesh(new THREE.PlaneGeometry(o.w ?? .9, o.h ?? .5), basic('#ffffff', { map: tex, noInk: true }), { p: o.p || [0, 0, 0], r: o.r || [0, 0, 0], parent, cast: false });
  m.userData.update = (t, hi = 0) => { x.fillStyle = '#081428'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 256; i++) { const a = amp[i]; for (let k = 0; k < 12; k++) { x.fillStyle = `hsl(${220 - a * 140 + k * 4},90%,${18 + a * 50 * (1 - k / 14)}%)`; x.fillRect(i * 2, H * .55 + k * 9, 2, 9); } x.fillStyle = '#7ad0ff'; x.fillRect(i * 2, H * .3 - a * 70, 2, a * 140); }
    const ph = (t * 40) % W; x.fillStyle = '#ffffff'; x.fillRect(ph, 0, 2, H);
    if (hi > 0) { x.strokeStyle = `rgba(255,240,120,${hi})`; x.lineWidth = 5; x.beginPath(); x.ellipse(330, H * .3, 70, 34, 0, 0, 7); x.stroke(); x.fillStyle = `rgba(255,240,120,${hi})`; x.font = 'bold 22px Tahoma'; x.fillText('20:00  NEWS', 270, 40); }
    x.fillStyle = '#9fc8ff'; x.font = 'bold 16px Tahoma'; x.fillText('TAPE_A  ANALYSIS', 10, 22); tex.needsUpdate = true; };
  return m;
}
export function policeCar(parent, o = {}) {
  const G = group({ parent, p: o.p || [0, 0, 0], r: [0, o.ry || 0, 0] }), white = M_('#f2f2f4'), black = M_('#16161a');
  mesh(rbox(1.8, .62, 4.3), white, { p: [0, .62, 0], parent: G }); mesh(rbox(1.82, .3, 4.32), black, { p: [0, .38, 0], parent: G });
  mesh(rbox(1.62, .58, 2.1), white, { p: [0, 1.2, -.2], parent: G }); mesh(rbox(1.64, .4, 1.9), basic('#2a3a5a'), { p: [0, 1.22, -.2], parent: G, cast: false });
  for (const sx of [-1, 1]) mesh(new THREE.PlaneGeometry(1.4, .3), basic('#ffffff', { noInk: true, map: canvasTex(256, 56, (x, W, H) => { x.fillStyle = '#f2f2f4'; x.fillRect(0, 0, W, H); x.fillStyle = '#1a2a6a'; x.font = 'bold 44px Tahoma'; x.textAlign = 'center'; x.fillText('POLICE', W / 2, 44); }) }), { p: [sx * .915, .66, .25], r: [0, sx * 90, 0], parent: G, cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1.35, 1.35]) mesh(new THREE.CylinderGeometry(.34, .34, .24, 16), black, { p: [sx * .86, .34, sz], r: [0, 0, 90], parent: G });
  const red = mesh(rbox(.42, .14, .22), basic('#ff2a3a', { noInk: true }), { p: [-.24, 1.56, -.2], parent: G, cast: false }), blue = mesh(rbox(.42, .14, .22), basic('#2a6aff', { noInk: true }), { p: [.24, 1.56, -.2], parent: G, cast: false });
  for (const sx of [-.6, .6]) mesh(new THREE.CircleGeometry(.12, 14), basic('#fff6d0', { noInk: true }), { p: [sx, .72, 2.16], parent: G, cast: false });
  G.userData.update = (t) => { const ph = (t * 1.6) % 1, a = .5 + .5 * Math.cos(ph * Math.PI * 2), b = 1 - a;   // a smooth alternating sweep (no 1-frame strobe pops)
    red.material.color.set('#ff2a3a').multiplyScalar(.3 + 1.4 * a); blue.material.color.set('#2a6aff').multiplyScalar(.3 + 1.4 * b); G.userData.r = a; G.userData.b = b; };
  return G;
}
export function makeHUD(camera) {
  const W = 540, Hh = 960, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const x = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  m.userData.noInk = true; m.renderOrder = 30; m.frustumCulled = false; camera.add(m); let key = '';
  const back = (k) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
  return { frame(t, s = {}) {
    const d = .4, hh = 2 * d * Math.tan(camera.fov * Math.PI / 360), ww = hh * camera.aspect; m.position.set(0, 0, -d); m.scale.set(ww, hh, 1);
    const cards = (s.cards || []).filter(c => t >= c[1] - .05 && t < c[2] + .3), clk = s.clock && t >= s.clock[1] && t < s.clock[2] + .3 ? s.clock : null, tint = s.tint || '';
    m.visible = !!(cards.length || clk || tint); if (!m.visible) return;
    const k2 = Math.round(t * 30); if (k2 + '|' + tint === key) return; key = k2 + '|' + tint; x.clearRect(0, 0, W, Hh);
    if (tint === 'flash') { x.fillStyle = 'rgba(90,40,140,.30)'; x.fillRect(0, 0, W, Hh); const g = x.createRadialGradient(W / 2, Hh / 2, 220, W / 2, Hh / 2, 640); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(30,10,50,.8)'); x.fillStyle = g; x.fillRect(0, 0, W, Hh); }
    if (tint === 'rec') { x.fillStyle = (k2 % 30) < 15 ? '#ff3344' : 'rgba(0,0,0,0)'; x.beginPath(); x.arc(40, 60, 11, 0, 7); x.fill(); x.fillStyle = '#ffffff'; x.font = 'bold 24px Tahoma'; x.fillText('REC', 58, 69); }
    cards.forEach(([txt, t0, t1], i) => { const kin = clamp((t - t0) / .28), kout = clamp((t - t1) / .25), sc = kin < 1 ? back(kin) : 1, y = 92 + i * 64, xo = -kout * 420;
      x.save(); x.translate(26 + xo, y); x.scale(sc, sc); x.font = 'bold 30px Tahoma'; const tw = x.measureText(txt).width + 30;
      x.fillStyle = '#1a1410'; x.fillRect(4, 4, tw, 50); x.fillStyle = '#ffd95a'; x.fillRect(0, 0, tw, 50); x.strokeStyle = '#1a1410'; x.lineWidth = 3; x.strokeRect(0, 0, tw, 50); x.fillStyle = '#1a1410'; x.fillText(txt, 15, 36); x.restore(); });
    if (clk) { const [val, t0, t1] = clk, kin = clamp((t - t0) / .3), kout = clamp((t - t1) / .25), y = 170 - kout * 300, dig = val.replace(':', ''), prev = (clk[3] || val).replace(':', ''), fl = clamp((t - t0 - .25) / .35);
      x.save(); x.globalAlpha = kin * (1 - kout); x.translate(W / 2 - 170, y);
      for (let i = 0; i < 4; i++) { const cx2 = i * 82 + (i > 1 ? 24 : 0), ch = fl < 1 && dig[i] !== prev[i] ? (fl < .5 ? prev[i] : dig[i]) : dig[i], sy = fl < 1 && dig[i] !== prev[i] ? Math.abs(Math.cos(fl * Math.PI)) : 1;
        x.fillStyle = '#16161c'; x.fillRect(cx2, 0, 72, 104); x.save(); x.translate(cx2 + 36, 52); x.scale(1, sy); x.fillStyle = '#f4efe2'; x.font = 'bold 76px Tahoma'; x.textAlign = 'center'; x.fillText(ch, 0, 27); x.restore();
        x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(cx2, 50, 72, 3); }
      x.fillStyle = '#f4efe2'; x.beginPath(); x.arc(170, 36, 7, 0, 7); x.arc(170, 70, 7, 0, 7); x.fill(); x.restore(); }
    tex.needsUpdate = true; } };
}
