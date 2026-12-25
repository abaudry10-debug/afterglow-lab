// Assemble le clip image par image (versions 1 à 5, passages, textes par-dessus les images calculées par render/), en plusieurs navigateurs, et reprend là où il s'était arrêté.
//   node every-strike/clip/render.cjs [navigateurs=4]   → film/every-strike/frames/0000.jpg … puis film/every-strike/video.mp4
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.CLIPS_TOOLS ? path.dirname(process.env.CLIPS_TOOLS) : '/opt/node-tools'] }));
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(ROOT, 'film/every-strike'), FR = path.join(OUT, 'frames'), W = +(process.argv[2] ?? 4), FPS = 30, NF = 28 * FPS;
fs.mkdirSync(FR, { recursive: true }); const name = (i) => path.join(FR, String(i).padStart(4, '0') + '.jpg');
(async () => {
  const t0 = Date.now(), srv = await require('./serve.cjs')(), todo = [...Array(NF).keys()].filter((i) => !fs.existsSync(name(i))); let done = 0, bad = 0; console.log(`${todo.length} images à assembler`);
  await Promise.all([...Array(W).keys()].map(async (w) => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); await p.goto(`http://127.0.0.1:${srv.address().port}/every-strike/index.html?frames`); await p.waitForFunction(() => window.__ready);
    for (let k = w; k < todo.length; k += W) { const i = todo[k]; try { const u = await p.evaluate(async (t) => { await window.__render(t); return document.getElementById('c').toDataURL('image/jpeg', 1); }, i / FPS); fs.writeFileSync(name(i), Buffer.from(u.split(',')[1], 'base64')); } catch (e) { bad++; console.log(`image ${i} : ${e.message.split('\n')[0]}`); } if (++done % 100 === 0) console.log(`${done}/${todo.length} en ${Math.round((Date.now() - t0) / 1000)} s`); }
    await b.close();
  }));
  srv.close(); if (bad) { console.log(`${bad} images manquantes : relancer`); process.exit(1); }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(FR, '%04d.jpg'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', path.join(OUT, 'video.mp4')], { stdio: 'inherit' });
  console.log('→', path.join(OUT, 'video.mp4'), `en ${Math.round((Date.now() - t0) / 1000)} s`);
})();
