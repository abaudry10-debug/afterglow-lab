// Filme la version TikTok, en plusieurs navigateurs à la fois, et reprend là où il s'était arrêté.
//   node every-jump/tiktok/clip/render.cjs [workers=4] [scale=1.5]   → film/every-jump-tiktok/frames/0000.png … (le jeu, sans les textes, ~20 min)
//   node every-jump/tiktok/clip/render.cjs textes [langue=en]        → film/every-jump-tiktok/textes-en/0000.png … (les textes seuls, ~1 min)
// Les textes sont à part : changer un mot ou une langue ne demande pas de recalculer le jeu.
const path = require('path'), fs = require('fs');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? path.dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));
const ROOT = path.resolve(__dirname, '../../..'), PL = require('../plan.js'), NF = Math.round(PL.DUR * PL.FPS);
const UI = process.argv[2] === 'textes', LANG = process.argv[3] ?? 'en', W = UI ? 4 : +(process.argv[2] ?? 4), SCALE = process.argv[3] ?? '1.5';
const FR = path.join(ROOT, 'film/every-jump-tiktok', UI ? `textes-${LANG}` : 'frames'); fs.mkdirSync(FR, { recursive: true });
const name = (i) => path.join(FR, String(i).padStart(4, '0') + '.png');
(async () => {
  const t0 = Date.now(); let done = 0;
  const todo = [...Array(NF).keys()].filter((i) => UI || !fs.existsSync(name(i)));
  console.log(`${todo.length} images à calculer`);
  await Promise.all([...Array(W).keys()].map(async (w) => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    p.on('pageerror', (e) => console.log('erreur', e.message.slice(0, 500)));
    await p.goto(`file://${ROOT}/every-jump/tiktok/index.html?frames&${UI ? `uionly&lang=${LANG}` : `noui&scale=${SCALE}`}`);
    await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    for (let k = w; k < todo.length; k += W) {
      const i = todo[k];
      await p.evaluate((t) => window.__render(t), i / PL.FPS);
      await p.screenshot({ path: name(i) + '.tmp.png', type: 'png', omitBackground: UI });
      fs.renameSync(name(i) + '.tmp.png', name(i));
      if (++done % 25 === 0) { const s = (Date.now() - t0) / 1000; console.log(`${done}/${todo.length} images, ${(s / done).toFixed(2)} s/image, reste ~${Math.round((todo.length - done) * s / done / 60)} min`); }
    }
    await b.close();
  }));
  console.log('→', FR, `en ${Math.round((Date.now() - t0) / 1000)} s`);
})();
