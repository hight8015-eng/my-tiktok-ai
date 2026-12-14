// node src/shot_checks.js out/shot_checks.json [step=2] [t0] [t1]
// v9.6 (2026-11-28): the Ricks Clips V1.3 "seven automatic checks", ported to our engine. They read the real scene each sampled frame
// (no detector): projected head circles from headBall(), sight rays to the face, character roots and hands.
//   HEAD_CUT     a subject's head > 35 % outside the frame for > 1.0 s inside one shot
//   HEAD_HIDDEN  a head > 50 % covered by a nearer character's head or body for > 0.7 s
//   POP          a character appears / vanishes in the middle of the frame without a cut, or its root jumps > .6 m in one sample
//   HAND_JUMP    a hand jumps > .5 m in one sample without a cut (an IK flip reads as an extra / missing arm; kit: "extra arms")
//   FACE_PROP    a set prop crosses the face (3 of 5 sight rays blocked) for > 0.5 s (kit: "prop across a face")
//   IN_WATER     a character's root inside a water mesh's box, below its surface (kit: "standing in water")
//   FOOT_IN_FLOOR a foot more than 4 cm inside the surface under it for > 0.3 s (kit: "boat filling with water"; ours: sinking feet)
// Exit 1 when anything is flagged. Spans are merged per character and shot.
{ const fs0 = require('fs'), p0 = require('path'); let d = __dirname;
  while (!process.env.PLAYWRIGHT_BROWSERS_PATH && d !== p0.dirname(d)) { if (fs0.existsSync(p0.join(d, 'ms-playwright'))) process.env.PLAYWRIGHT_BROWSERS_PATH = p0.join(d, 'ms-playwright'); d = p0.dirname(d); } }
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs'); const http = require('http');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.wav': 'audio/wav' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(__dirname, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port; const [outF, st, a0, a1] = process.argv.slice(2); const step = +(st || 2);
  const gpu = !!process.env.GPU && process.env.GPU !== '0', args = gpu ? ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const b = await chromium.launch(gpu ? { channel: 'chromium', args, headless: true } : { args, headless: true }); const p = await b.newPage({ viewport: { width: 270, height: 480 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(`http://127.0.0.1:${port}/index.html`); await p.waitForFunction(() => window.ready, null, { timeout: 300000 });
  const res = await p.evaluate(([step, a0, a1]) => {
    const E = window.__E, THREE = E.THREE, cam = E.camera, CH = window.__CHARS, HB = window.__headBall, SL = window.SHOTLIST, W = 1080, H = 1920;
    const t0 = a0 != null ? +a0 : 0, t1 = a1 != null ? +a1 : SL[SL.length - 1][2];
    const vis = (o) => { let r = o; while (r) { if (!r.visible) return false; r = r.parent; } return true; };
    const ray = new THREE.Raycaster(), V = (x, y, z) => new THREE.Vector3(x, y, z);
    ray.camera = cam;   // THREE.Sprite.raycast needs it
    const roots = new Set(Object.values(CH).map(C => C.g)), held = () => { const s = new Set(); for (const C of Object.values(CH)) for (const k of ['L', 'R']) { const h = C._hold && C._hold[k]; if (h && h.obj) h.obj.traverse(o => s.add(o)); } return s; };
    const charOf = { has: (o) => { for (let q = o; q; q = q.parent) if (roots.has(q)) return true; return HELD.has(o); } }; let HELD = new Set();   // limbs, hose tubes and held props belong to the character
    const sprOf = new Map(); for (const [id, C] of Object.entries(CH)) { if (C.sb) sprOf.set(C.sb, id); if (C.sh) sprOf.set(C.sh, id); }
    const water = []; E.scene.traverse(o => { if (o.isMesh && /water|sea|ocean|river|lake|pond/i.test((o.name || '') + ' ' + ((o.material && o.material.name) || ''))) water.push(o); });
    const proj = (v) => { const q = v.clone().project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H, q.z]; };
    const rectOf = (m) => { if (!m || !vis(m)) return null; m.updateMatrixWorld(); const ps = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([x, y]) => proj(V(x, y, 0).applyMatrix4(m.matrixWorld)));
      return [Math.min(...ps.map(p => p[0])), Math.min(...ps.map(p => p[1])), Math.max(...ps.map(p => p[0])), Math.max(...ps.map(p => p[1]))]; };
    const covered = (c, r, rects) => { let n = 0, k = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = c[0] + i * r / 2.2, y = c[1] + j * r / 2.2; if (i * i + j * j > 5) continue; k++; if (rects.some(R => x >= R[0] && x <= R[2] && y >= R[1] && y <= R[3])) n++; } return n / k; };
    const samples = []; let prev = {};
    for (let f = Math.round(t0 * 30); f < t1 * 30; f += step) {
      const t = f / 30; window.frame(t, { nocap: true }); cam.updateMatrixWorld(); E.scene.updateMatrixWorld(); HELD = held();
      const sh = SL.find(s => t >= s[1] && t < s[2]) || SL[SL.length - 1], fw = V(0, 0, -1).transformDirection(cam.matrixWorld), cp = cam.getWorldPosition(V(0, 0, 0)), rt = V(1, 0, 0).transformDirection(cam.matrixWorld);
      const heads = {};
      for (const [id, C] of Object.entries(CH)) {
        if (!C.g.parent || !vis(C.g)) continue; const B = HB(C); if (!B) continue;
        const c = proj(B.c), e = proj(B.c.clone().addScaledVector(rt, B.r)), r = Math.hypot(e[0] - c[0], e[1] - c[1]), dist = B.c.clone().sub(cp).dot(fw);
        if (dist <= 0) continue; heads[id] = { c, r, dist, C, B };
      }
      const S = { t, shot: sh[0], f: {} };
      for (const [id, h] of Object.entries(heads)) {
        const { c, r, C, B } = h, onScreen = c[0] + r > 0 && c[0] - r < W && c[1] + r > 0 && c[1] - r < H;
        const out = (Math.max(0, r - c[0]) + Math.max(0, c[0] + r - W) + Math.max(0, r - c[1]) + Math.max(0, c[1] + r - H)) / (2 * r);
        const o = { on: onScreen, r: Math.round(r), cut: +Math.min(1, out).toFixed(2), mid: c[0] > 80 && c[0] < W - 80 && c[1] > 80 && c[1] < H - 80 };
        // a nearer character's head + body sprites over this head
        const rects = []; for (const [j, g] of Object.entries(heads)) if (j !== id && g.dist < h.dist - .05) { const R1 = rectOf(g.C.sh), R2 = rectOf(g.C.sb); if (R1) rects.push(R1); if (R2) rects.push(R2); }
        o.hid = rects.length ? +covered(c, r, rects).toFixed(2) : 0;
        // sight rays to the face: centre + 4 points; a set mesh (not a character, not a sprite) in front of the face
        if (onScreen && r > 18) { let blocked = 0; const pts = [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]];
          for (const [ox, oy] of pts) { const tgt = B.c.clone().addScaledVector(rt, ox * B.r).add(V(0, oy * B.r, 0)), dir = tgt.clone().sub(cp), L = dir.length(); ray.set(cp, dir.normalize()); ray.far = L - B.r * .6;
            const hit = ray.intersectObjects(E.scene.children, true).find(x => x.object.isMesh && vis(x.object) && !charOf.has(x.object) && !sprOf.has(x.object) && !(x.object.material && x.object.material.transparent && x.object.material.opacity < .5) && !x.object.userData.noInk);
            if (hit) blocked++; }
          o.prop = blocked >= 3 ? 1 : 0; }
        const root = C.g.getWorldPosition(V(0, 0, 0)); o.root = [+root.x.toFixed(3), +root.y.toFixed(3), +root.z.toFixed(3)];
        const hand = (L) => (L.hand || L.fo).getWorldPosition(V(0, 0, 0)); const hL = hand(C.aL), hR = hand(C.aR); o.hands = [hL.x, hL.y, hL.z, hR.x, hR.y, hR.z].map(v => +v.toFixed(3));
        o.wet = water.some(m => { const bb = new THREE.Box3().setFromObject(m); return root.x > bb.min.x && root.x < bb.max.x && root.z > bb.min.z && root.z < bb.max.z && root.y < bb.max.y - .03; }) ? 1 : 0;
        let sink = 0; for (const Lg of [C.lL, C.lR]) { const ft = (Lg.shoe || Lg.fo).getWorldPosition(V(0, 0, 0)); ray.set(V(ft.x, ft.y + .45, ft.z), V(0, -1, 0)); ray.far = .6;
          const hit = ray.intersectObjects(E.scene.children, true).find(x => x.object.isMesh && vis(x.object) && !charOf.has(x.object) && !sprOf.has(x.object) && !x.object.userData.noInk);
          if (hit) sink = Math.max(sink, hit.point.y - ft.y); }
        o.sink = +sink.toFixed(3); S.f[id] = o;
      }
      samples.push(S);
    }
    return samples;
  }, [step, a0, a1]);
  // ---- judge (Node side) ----
  const dt = step / 30, flags = [], add = (kind, id, shot, t0, t1, note) => flags.push({ kind, id, shot, t0: +t0.toFixed(2), t1: +t1.toFixed(2), note });
  const spans = (kind, test, minDur, note) => { const open = {};
    for (let i = 0; i <= res.length; i++) { const S = res[i]; const ids = new Set([...Object.keys(open), ...(S ? Object.keys(S.f) : [])]);
      for (const id of ids) { const on = S && S.f[id] && test(S.f[id]) && (!open[id] || open[id].shot === S.shot);
        if (on && !open[id]) open[id] = { t: S.t, shot: S.shot }; else if (!on && open[id]) { const e = S && open[id].shot === S.shot ? S.t : res[i - 1].t + dt; if (e - open[id].t >= minDur) add(kind, id, open[id].shot, open[id].t, e, note); delete open[id]; if (on) open[id] = { t: S.t, shot: S.shot }; } } } };
  spans('HEAD_CUT', o => o.on && o.cut > .35 && o.r > 30, 1.0, 'head more than 35 % outside the frame');
  spans('HEAD_HIDDEN', o => o.on && o.hid > .5 && o.r > 24, .7, 'head more than half behind a nearer character');
  spans('FACE_PROP', o => o.prop === 1, .5, 'a set prop crosses the face');
  spans('IN_WATER', o => o.wet === 1, .2, 'standing inside a water mesh');
  spans('FOOT_IN_FLOOR', o => o.sink > .04, .3, 'a foot sinks into the surface under it');
  for (let i = 1; i < res.length; i++) { const A = res[i - 1], B = res[i]; if (A.shot !== B.shot) continue;
    for (const id of new Set([...Object.keys(A.f), ...Object.keys(B.f)])) { const a = A.f[id], b = B.f[id];
      if (!!(a && a.on) !== !!(b && b.on) && ((a && a.on && a.mid) || (b && b.on && b.mid))) add('POP', id, B.shot, A.t, B.t, (b && b.on ? 'appears' : 'vanishes') + ' mid-frame without a cut');
      if (a && b) { const d = Math.hypot(b.root[0] - a.root[0], b.root[1] - a.root[1], b.root[2] - a.root[2]); if (d > .6 * step / 2) add('POP', id, B.shot, A.t, B.t, `root jumps ${d.toFixed(2)} m in one sample`);
        const hd = (P, Q, k) => P && Q && P.f[id] && Q.f[id] ? Math.hypot(Q.f[id].hands[k] - P.f[id].hands[k], Q.f[id].hands[k + 1] - P.f[id].hands[k + 1], Q.f[id].hands[k + 2] - P.f[id].hands[k + 2]) : 0;
        for (const k of [0, 3]) { const dh = hd(A, B, k) - d, before = hd(res[i - 2], A, k), after = hd(B, res[i + 1], k);   // a teleport, not a fast snap: the neighbours do not move with it
          if (dh > .5 * step / 2 && before < dh * .25 && after < dh * .25) add('HAND_JUMP', id, B.shot, A.t, B.t, `${k ? 'right' : 'left'} hand teleports ${dh.toFixed(2)} m`); } } } }
  fs.mkdirSync(path.dirname(path.resolve(outF)), { recursive: true });
  fs.writeFileSync(outF, JSON.stringify({ step, samples: res.length, flags }, null, 1));
  const by = {}; for (const f of flags) by[f.kind] = (by[f.kind] || 0) + 1;
  console.log(`shot checks: ${res.length} samples, ${flags.length} flags ${JSON.stringify(by)}`);
  for (const f of flags.slice(0, 40)) console.log(`  ${f.kind.padEnd(13)} ${String(f.id).padEnd(10)} ${f.shot} ${f.t0}-${f.t1}s  ${f.note}`);
  await b.close(); srv.close(); process.exit(flags.length ? 1 : 0);
})();
