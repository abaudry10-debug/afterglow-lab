// Filme le clip image par image, en plusieurs navigateurs à la fois, et reprend là où il s'était arrêté.
//   node sky/clip/render.cjs [workers=2] [scale=1]   → film/sky/frames/0000.png … puis film/sky/video.mp4
// (remplace tools/film.mjs pour ce clip : le rendu dure ~1 h et peut être interrompu ; la page n'a pas de son)
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? path.dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(ROOT, 'film/sky'), FR = path.join(OUT, 'frames');
const W = +(process.argv[2] ?? 2), SCALE = process.argv[3] ?? '1', FPS = 30, DUR = 25, NF = DUR * FPS;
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
    await p.goto(`file://${ROOT}/sky/index.html?frames&scale=${SCALE}`);
    await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    for (let k = w; k < todo.length; k += W) {
      const i = todo[k];
      await p.evaluate((t) => window.__render(t), i / FPS);
      await p.screenshot({ path: name(i) + '.tmp.png', type: 'png' });
      fs.renameSync(name(i) + '.tmp.png', name(i));
      if (++done % 25 === 0) { const s = (Date.now() - t0) / 1000; console.log(`${done}/${todo.length} images, ${(s / done).toFixed(1)} s/image, reste ~${Math.round((todo.length - done) * s / done / 60)} min`); }
    }
    await b.close();
  }));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(FR, '%04d.png'), '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', path.join(OUT, 'video.mp4')], { stdio: 'inherit' });
  console.log('→', path.join(OUT, 'video.mp4'), `en ${Math.round((Date.now() - t0) / 60000)} min`);
})();
