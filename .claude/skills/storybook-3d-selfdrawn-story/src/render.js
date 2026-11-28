// node render.js stills <out_dir> <t1> <t2> ... | node render.js video <out.mp4> <startFrame> <endFrame> | node render.js steps <out.json> [t0 t1]  (walkAlong heel strikes, no rendering) | node render.js camdump <out.json> [t0 t1]  (camera + cast per frame, no rendering)
{ const fs0 = require('fs'), p0 = require('path'); let d = __dirname;   // v7.10: use the Chromium kept in a parent render/ms-playwright (E:) when no PLAYWRIGHT_BROWSERS_PATH is set
  while (!process.env.PLAYWRIGHT_BROWSERS_PATH && d !== p0.dirname(d)) { if (fs0.existsSync(p0.join(d, 'ms-playwright'))) process.env.PLAYWRIGHT_BROWSERS_PATH = p0.join(d, 'ms-playwright'); d = p0.dirname(d); } }
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path'); const fs = require('fs'); const http = require('http');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(__dirname, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
  const [mode, out, ...rest] = process.argv.slice(2);
  // v8.3 (M8): GPU=1 draws on the graphics card: the FULL Chromium in the new headless mode (the headless shell has no GPU path) + Direct3D 11,
  // with two NaN guards (pow of a negative base is NaN on a GPU and a blur spreads one bad pixel into a black block; found by
  // RicksClips GPU_RENDER.md): #define pow(a,b) pow(abs(a),b) in every shader. The renderer name is checked: a CPU answer stops the run.
  const gpu = !!process.env.GPU && process.env.GPU !== '0';
  const args = gpu ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const b = await chromium.launch(gpu ? { channel: 'chromium', args, headless: true } : { args, headless: true });
  const cx = await b.newContext({ viewport: { width: 540, height: 960 } });
  if (gpu) await cx.addInitScript(() => { const NL = String.fromCharCode(10), DEF = '#define pow(a,b) pow(abs(a),b)' + NL; const wrap = (P) => { const o = P.shaderSource; P.shaderSource = function (sh, src) { const k = src.indexOf('#version'); if (k < 0) src = DEF + src; else { const e = src.indexOf(NL, k); src = src.slice(0, e + 1) + DEF + src.slice(e + 1); } return o.call(this, sh, src); }; }; wrap(WebGLRenderingContext.prototype); if (window.WebGL2RenderingContext) wrap(WebGL2RenderingContext.prototype); });
  const p = await cx.newPage();
  p.on('pageerror', e => console.error('PAGEERR', e.message)); p.on('console', m => { const s = m.text(); if (/GPU stall|GL Driver/.test(s)) return; console.log('[pg]', s.slice(0, 400)); });
  await p.goto(`http://127.0.0.1:${port}/index.html`); await Promise.race([p.waitForFunction(() => window.ready, null, { timeout: 180000 }), new Promise((_, rej) => p.on('pageerror', e => rej(e)))]);
  if (gpu) { const gi = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; }); console.log('GPU renderer:', gi); if (/swiftshader|llvmpipe|software/i.test(gi)) { console.error('GPU requested but the browser uses a CPU renderer: stop'); process.exit(2); } }
  const nocap = !!process.env.NOCAP; if (process.env.NOFACE) await p.evaluate(() => { window.NOFACE = true; }); if (process.env.NOSMOOTH) await p.evaluate(() => { window.NOSMOOTH = true; }); if (process.env.SHUTTER) await p.evaluate(([n, a]) => { window.SHUTTER = n; if (a) window.SHUTTER_ANGLE = a; }, [+process.env.SHUTTER, +(process.env.SHUTTER_ANGLE || 0)]);
  if (mode === 'stills') { fs.mkdirSync(out, { recursive: true });
    for (const t of rest) { const t0 = Date.now(); const d = await p.evaluate(([t, n]) => frame(+t, { nocap: n }), [t, nocap]); fs.writeFileSync(`${out}/t${(+t).toFixed(2)}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log('t', t, Date.now() - t0, 'ms'); }
  } else if (mode === 'cover' || mode === 'bench') { const J = JSON.parse(rest[0] || '{}'), L = Array.isArray(J) ? J : [J];
    for (let i = 0; i < L.length; i++) { const d = await p.evaluate(([m, o]) => window[m](o), [mode, L[i]]); const f = L.length > 1 ? out.replace(/(\.\w+)$/, `_${i}$1`) : out; fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); console.log('cover', f); }
  } else if (mode === 'refsheet') { fs.mkdirSync(out, { recursive: true });
    for (const id of ['C01', 'C02', 'C03', 'C04', 'C05', 'C06']) for (const [v, ry] of [['F', 0], ['Q', -45], ['S', -90], ['B', 180]]) {
      const d = await p.evaluate((o) => window.refsheet(o), { id, ry }); fs.writeFileSync(`${out}/${id}-${v}.png`, Buffer.from(d.split(',')[1], 'base64')); console.log(id, v); }
  } else if (mode === 'steps') { fs.writeFileSync(out, JSON.stringify(await p.evaluate(([a, b]) => window.steps(a == null ? 0 : +a, b == null ? undefined : +b), rest), null, 0)); console.log('steps ->', out);
  } else if (mode === 'charpose') { fs.mkdirSync(out, { recursive: true }); const L = JSON.parse(fs.readFileSync(rest[0], 'utf-8'));   // v8.1: [{ file, id, ry, ex, pose, frame, bg, light }]
    for (const o of L) { const d = await p.evaluate((o) => window.charpose(o), o); fs.writeFileSync(path.join(out, o.file), Buffer.from(d.split(',')[1], 'base64')); }
    console.log('charpose', L.length, '->', out);
  } else if (mode === 'camdump') { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, JSON.stringify(await p.evaluate(([a, b]) => window.camdump(a == null ? 0 : +a, b == null ? undefined : +b), rest))); console.log('camdump ->', out);   // v8.0: camera + cast per frame, no rendering
  } else if (mode === 'movetest') { const r = await p.evaluate(() => window.movetest()); fs.writeFileSync(out, JSON.stringify(r, null, 1)); console.log(JSON.stringify(r));   // v8.2
  } else if (mode === 'list') { console.log(JSON.stringify(await p.evaluate(() => window.SHOTLIST))); }
  else {
    const [a, z] = rest.map(Number);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int', '-c:v', 'libx264', '-preset', 'medium', '-crf', process.env.PCRF || '12', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    await p.evaluate(q => { window.JQ = q; }, +(process.env.JQ || .97));   // v8.4: near-lossless JPEG frames (was .92) + BT.709 limited-range tags + crf 12 parts
    let T = Date.now();
    const STEP = Math.max(1, +(process.env.STEP || 1));   // v9.6 moving preview: STEP=2 renders every 2nd frame and holds it (2x faster), STEP=3 3x
    for (let f = a; f < z; f += STEP) { const d = await p.evaluate(([t, n]) => frame(t, { nocap: n }), [f / 30, nocap]); const buf = Buffer.from(d.split(',')[1], 'base64'); for (let k = 0; k < Math.min(STEP, z - f); k++) if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); if ((f - a) % 30 === 29) console.log(out, f, ((Date.now() - T) / (f - a + 1) | 0) + 'ms/f'); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await b.close(); srv.close();
})();
