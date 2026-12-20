// Filme le clip image par image, en plusieurs navigateurs à la fois, et reprend là où il s'était arrêté.
//   node cloudsea/clip/render.cjs [workers=4] [scale=1]   → film/cloudsea/frames/0000.png … (32 s : 30 s de boucle + 2 s pour le fondu de raccord)
// SwiftShader (sans carte graphique) : ~20 s par image et par navigateur en 1080 × 1920, ~5 s effectives avec 4 navigateurs.
const path = require('path'), fs = require('fs');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? path.dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));
const ROOT = path.resolve(__dirname, '../..'), FR = path.join(ROOT, 'film/cloudsea/frames');
const PLAN = require('../plan.js');
const W = +(process.argv[2] ?? 4), SCALE = process.argv[3] ?? '1', FPS = 30, NF = (PLAN.DUR + PLAN.XF) * FPS;
fs.mkdirSync(FR, { recursive: true });
const name = (i) => path.join(FR, String(i).padStart(4, '0') + '.png');
(async () => {
  const t0 = Date.now(); let done = 0;
  const todo = [...Array(NF).keys()].filter((i) => !fs.existsSync(name(i)));
  console.log(`${todo.length} images à calculer`);
  await Promise.all([...Array(W).keys()].map(async (w) => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    p.on('pageerror', (e) => console.log('erreur', e.message.slice(0, 500)));
    await p.goto(`file://${ROOT}/cloudsea/index.html?frames&scale=${SCALE}`);
    await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    for (let k = w; k < todo.length; k += W) {
      const i = todo[k];
      await p.evaluate((t) => window.__render(t), i / FPS);
      await p.screenshot({ path: name(i) + '.tmp.png', type: 'png' });
      fs.renameSync(name(i) + '.tmp.png', name(i));
      if (++done % 20 === 0) { const s = (Date.now() - t0) / 1000; console.log(`${done}/${todo.length} images, ${(s / done).toFixed(1)} s/image, reste ~${Math.round((todo.length - done) * s / done / 60)} min`); }
    }
    await b.close();
  }));
  console.log(`fini en ${Math.round((Date.now() - t0) / 60000)} min`);
})();
