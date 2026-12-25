// Dessine les textes de chaque image en PNG transparents → film/every-wave/ui/. Chaque image identique à la précédente est simplement copiée.
//   node every-wave/clip/ui-frames.cjs [t1,t2…]
const path = require('path'), fs = require('fs'), crypto = require('crypto'), P = require('../plan.js');
const { chromium } = require('playwright'), DIR = path.join(__dirname, '../../film/every-wave/ui'), only = process.argv[2] && process.argv[2].split(',').map((t) => Math.round(+t * P.FPS));
(async () => {
  fs.mkdirSync(DIR, { recursive: true }); const b = await chromium.launch(), n = P.DUR * P.FPS, W = 3, t0 = Date.now(); let made = 0;
  await Promise.all([...Array(W).keys()].map(async (w) => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); await p.goto('file://' + path.join(__dirname, '../index.html')); await p.waitForFunction('window.__ready'); let last = null, buf = null;
    for (let i = Math.floor(w * n / W); i < Math.floor((w + 1) * n / W); i++) { if (only && !only.includes(i)) continue; const url = await p.evaluate((t) => { __render(t); return document.getElementById('ui').toDataURL('image/png'); }, i / P.FPS); if (url !== last) { buf = Buffer.from(url.slice(22), 'base64'); last = url; made++; } fs.writeFileSync(path.join(DIR, `u${String(i).padStart(4, '0')}.png`), buf); } }));
  await b.close(); console.log(`${made} dessins, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
})();
