// node tools/render_svg.js <in.svg> <out.png> [scale=3]   (set NODE_PATH to render/node_modules; uses the Chromium kept in render/ms-playwright)
const path = require('path'), fs = require('fs');
{ let d = __dirname; while (!process.env.PLAYWRIGHT_BROWSERS_PATH && d !== path.dirname(d)) { const c = path.join(d, '..', '..', '..', 'render', 'ms-playwright'); if (fs.existsSync(c)) { process.env.PLAYWRIGHT_BROWSERS_PATH = c; break; } d = path.dirname(d); } }
const { chromium } = require('playwright');
(async () => {
  const [inp, out, sc] = process.argv.slice(2), scale = +(sc || 3), svg = fs.readFileSync(inp, 'utf8');
  const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg) || /width="([\d.]+)" height="([\d.]+)"/.exec(svg), W = +m[1], H = +m[2];   // traced files carry width/height only
  const b = await chromium.launch({ headless: true }); const p = await b.newPage({ viewport: { width: Math.ceil(W), height: Math.ceil(H) }, deviceScaleFactor: scale });
  await p.setContent(`<html><body style="margin:0;background:#000">${svg.replace(/width="[\d.]+" height="[\d.]+"/, `width="${W}" height="${H}"`)}</body></html>`);
  await p.waitForTimeout(150); await p.screenshot({ path: out, clip: { x: 0, y: 0, width: W, height: H } }); await b.close(); console.log('rendered', out, W * scale, 'x', H * scale);
})();
