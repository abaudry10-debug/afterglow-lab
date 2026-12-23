// Filme le clip image par image, en plusieurs navigateurs à la fois, et reprend là où il s'était arrêté.
//   node thousand-dogs/clip/render.cjs [navigateurs=4] [échelle=1.5] [une image sur=1]   → film/thousand-dogs/frames/0000.jpg … puis video.mp4
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? path.dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));
const ROOT = path.resolve(__dirname, '../..'), W = +(process.argv[2] ?? 4), SCALE = process.argv[3] ?? '1.5', STEP = +(process.argv[4] ?? 1), FPS = 30, NF = Math.round(require('../plan.js').DUR * FPS);
const OUT = path.join(ROOT, 'film', STEP > 1 ? 'thousand-dogs-brouillon' : 'thousand-dogs'), FR = path.join(OUT, 'frames'); fs.mkdirSync(FR, { recursive: true });
const name = (i) => path.join(FR, String(i / STEP).padStart(4, '0') + '.jpg');
(async () => {
  const t0 = Date.now(), LIMIT = +(process.env.LIMIT ?? 1e9) * 1000; let done = 0; const todo = [...Array(NF).keys()].filter((i) => i % STEP === 0 && !fs.existsSync(name(i))); console.log(`${todo.length} images à calculer`);
  await Promise.all([...Array(W).keys()].map(async (w) => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', (e) => console.log('erreur', e.message.slice(0, 500)));
    await p.goto(`file://${ROOT}/thousand-dogs/index.html?frames&scale=${SCALE}`); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    for (let k = w; k < todo.length && Date.now() - t0 < LIMIT; k += W) { const i = todo[k]; await p.evaluate((t) => window.__render(t), i / FPS); await p.screenshot({ path: name(i) + '.tmp.jpg', type: 'jpeg', quality: 98 }); fs.renameSync(name(i) + '.tmp.jpg', name(i));
      if (++done % 50 === 0) { const s = (Date.now() - t0) / 1000; console.log(`${done}/${todo.length} images, ${(s / done).toFixed(2)} s/image, reste ~${Math.round((todo.length - done) * s / done / 60)} min`); } }
    await b.close();
  }));
  if (done < todo.length) { console.log(`arrêt à la limite de temps : ${todo.length - done} images restent, relancer la même commande`); return; }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS / STEP), '-i', path.join(FR, '%04d.jpg'), '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', path.join(OUT, 'video.mp4')], { stdio: 'inherit' });
  console.log('→', path.join(OUT, 'video.mp4'), `en ${Math.round((Date.now() - t0) / 60)/1000} min`);
})();
