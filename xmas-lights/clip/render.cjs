// Filme le clip image par image, en plusieurs navigateurs à la fois, et reprend là où il s'était arrêté.
//   node xmas-lights/clip/render.cjs [workers=4] [scale=1.5]   → film/xmas-lights/frames/0000.png … puis film/xmas-lights/video.mp4
// Pendant la saccade, la scène reste figée (le plan rend le même instant) ; seuls les textes bougent.
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? path.dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(ROOT, 'film/xmas-lights'), FR = path.join(OUT, 'frames');
const W = +(process.argv[2] ?? 4), SCALE = process.argv[3] ?? '1.5', FPS = 30, DUR = 25, NF = DUR * FPS;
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
    await p.goto(`file://${ROOT}/xmas-lights/index.html?frames&scale=${SCALE}`);
    await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    for (let k = w; k < todo.length; k += W) {
      const i = todo[k];
      await p.evaluate((t) => window.__render(t), i / FPS);
      await p.screenshot({ path: name(i) + '.tmp.png', type: 'png' });
      fs.renameSync(name(i) + '.tmp.png', name(i));
      if (++done % 25 === 0) { const s = (Date.now() - t0) / 1000; console.log(`${done}/${todo.length} images, ${(s / done).toFixed(2)} s/image, reste ~${Math.round((todo.length - done) * s / done / 60)} min`); }
    }
    await b.close();
  }));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(FR, '%04d.png'), '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', path.join(OUT, 'video.mp4')], { stdio: 'inherit' });
  console.log('→', path.join(OUT, 'video.mp4'), `en ${Math.round((Date.now() - t0) / 60000)} min`);
})();
