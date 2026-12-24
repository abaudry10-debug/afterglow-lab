// Version intégrée (2,5 s, 75 images). Rejoue une session enregistrée par record.py dans xterm, octet pour octet, et en tire une image par instant du clip.
//   node replay.cjs session.jsonl DOSSIER [COLONNES LIGNES] ; il faut playwright et @xterm/xterm (XTERM=/chemin/node_modules/@xterm/xterm)
// Le temps est comprimé (attente et réflexion raccourcies), le contenu ne change pas.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [,, file, out, cols = 46, rows = 26] = process.argv, X = process.env.XTERM || '/tmp/xt/node_modules/@xterm/xterm';
const ev = fs.readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse), mark = m => ev.find(e => e[1] === m)[0], data = ev.filter(e => e[1] !== 'PROMPT' && e[1] !== 'ENVOI'), end = data[data.length - 1][0];
// temps du clip (0 = apparition du panneau) -> temps de la session
const MAP = [[0, mark('PROMPT') - .1], [1.5, mark('ENVOI')], [1.75, mark('ENVOI') + 1.2], [2.35, end - 3], [2.6, end]];
const src = t => { for (let i = 0; i < MAP.length - 1; i++) { const [a, p] = MAP[i], [b, q] = MAP[i + 1]; if (t <= b) return p + (q - p) * Math.max(0, t - a) / (b - a); } return end; };
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 1700 } });
  await p.setContent(`<style>${fs.readFileSync(X + '/css/xterm.css')} body{margin:0;background:#0d0f16} #t{display:inline-block;padding:0}</style><div id=t></div>`); await p.addScriptTag({ path: X + '/lib/xterm.js' });
  await p.evaluate(([c, r]) => { window.term = new Terminal({ cols: c, rows: r, fontSize: 36, lineHeight: 1.12, fontFamily: '"JetBrains Mono", "DejaVu Sans Mono", monospace', allowProposedApi: true, scrollback: 2000, theme: { background: '#0d0f16', foreground: '#e8e9ee' } }); term.open(document.getElementById('t')); }, [+cols, +rows]);
  let i = 0; for (let f = 0; f < 90; f++) { const T = src(f / 30); let a = []; while (i < data.length && data[i][0] <= T) a.push(data[i++][1]); await p.evaluate(a => new Promise(ok => { const u = a.map(x => Uint8Array.from(atob(x), c => c.charCodeAt(0))); if (!u.length) return ok(); u.forEach((x, k) => term.write(x, k == u.length - 1 ? () => requestAnimationFrame(ok) : undefined)); }), a); await (await p.$('.xterm-screen')).screenshot({ path: path.join(out, String(f).padStart(4, '0') + '.png') }); }
  await b.close(); console.log('90 images', MAP);
})();
