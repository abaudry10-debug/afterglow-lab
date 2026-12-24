// Rejoue la session enregistrée par record.py dans xterm, octet pour octet, et en tire une image par image du clip.
//   node replay.cjs session.jsonl DOSSIER ; il faut playwright et @xterm/xterm (XTERM=/chemin/node_modules/@xterm/xterm)
// La frappe est accélérée, le contenu ne change pas. L'image s'arrête au trait sous la zone de saisie : la ligne d'état
// en dessous dit que ce Claude Code n'est pas connecté (voir RAPPORT-DE-PRODUCTION.md).
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [,, file, out] = process.argv, X = process.env.XTERM || '/tmp/xt/node_modules/@xterm/xterm';
const ev = fs.readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse), mark = m => ev.find(e => e[1] === m)[0], data = ev.filter(e => e[1] !== 'PROMPT' && e[1] !== 'ENVOI');
const A = mark('PROMPT') - .1, B = mark('ENVOI') - .02, T0 = .3, T1 = 2.35;   // secondes du clip pendant lesquelles le prompt est tapé
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 1300 } });
  await p.setContent(`<style>${fs.readFileSync(X + '/css/xterm.css')} body{margin:0;background:#0d0f16}</style><div id=t style="display:inline-block"></div>`);
  await p.addScriptTag({ path: X + '/lib/xterm.js' });
  await p.evaluate(() => { window.term = new Terminal({ cols: 40, rows: 24, fontSize: 40, lineHeight: 1.12, fontFamily: '"JetBrains Mono"', theme: { background: '#0d0f16', foreground: '#e8e9ee' } }); term.open(document.getElementById('t')); });
  let i = 0;
  for (let f = 0; f < 96; f++) {
    const T = A + (B - A) * Math.min(1, Math.max(0, (f / 30 - T0) / (T1 - T0))), a = [];
    while (i < data.length && data[i][0] <= T) a.push(data[i++][1]);
    const row = await p.evaluate(a => new Promise(ok => {
      const done = () => setTimeout(() => { let last = 0; for (let y = 0; y < 24; y++) if (/^─{20}/.test(term.buffer.active.getLine(term.buffer.active.viewportY + y).translateToString())) last = y; ok(last); }, 60);
      const u = a.map(x => Uint8Array.from(atob(x), c => c.charCodeAt(0)));
      if (!u.length) return done();
      u.forEach((x, k) => term.write(x, k == u.length - 1 ? done : undefined));
    }), a);
    const s = await (await p.$('.xterm-screen')).boundingBox();
    await p.screenshot({ path: path.join(out, String(f).padStart(4, '0') + '.png'), clip: { x: s.x, y: s.y, width: s.width, height: Math.round(s.height / 24 * (row + 1)) } });
  }
  await b.close(); console.log('96 images');
})();
