// Version intégrée (2,5 s, 75 images, largeur 1080). Rejoue une session enregistrée par record.py dans xterm, octet pour octet, et en tire une image par instant du clip.
//   node replay3.cjs prise2.jsonl RUSHES/session [COLONNES LIGNES] ; il faut playwright et @xterm/xterm (XTERM=/chemin/node_modules/@xterm/xterm)
// Le temps est comprimé : la frappe (9 s) passe en 1,05 s, puis l'attente (lecture de world.py, réflexion : 5,4 s) est coupée. Le contenu ne change pas.
// La coupe évite aussi un écran qui affiche un chemin personnel (17,5 à 18,2 s). edit3.py ne montre ni l'en-tête ni le bas de l'écran.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [,, file, out, cols = 46, rows = 30] = process.argv, X = process.env.XTERM || '/tmp/xt/node_modules/@xterm/xterm';
const ev = fs.readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse), mark = m => ev.find(e => e[1] === m)[0], data = ev.filter(e => e[1] !== 'PROMPT' && e[1] !== 'ENVOI'), end = data[data.length - 1][0];
// temps du clip (0 = apparition du panneau) -> temps de la session
const typed = data.filter(e => e[0] < mark('ENVOI')).at(-2)[0], code = data.findLast(e => e[0] < 21.2)[0];
const MAP = [[0, mark('PROMPT')], [1.05, typed], [1.2, typed + .01], [1.2001, code], [2.5, code + .05]];
const src = t => { for (let i = 0; i < MAP.length - 1; i++) { const [a, p] = MAP[i], [b, q] = MAP[i + 1]; if (t <= b) return p + (q - p) * Math.max(0, t - a) / (b - a); } return end; };
(async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 1700 }, deviceScaleFactor: 1080 / 994 });
  await p.setContent(`<style>${fs.readFileSync(X + '/css/xterm.css')} body{margin:0;background:#0d0f16} #t{display:inline-block;padding:0}</style><div id=t></div>`); await p.addScriptTag({ path: X + '/lib/xterm.js' });
  await p.evaluate(([c, r]) => { window.term = new Terminal({ cols: c, rows: r, fontSize: 36, lineHeight: 1.12, fontFamily: '"JetBrains Mono", "DejaVu Sans Mono", monospace', allowProposedApi: true, scrollback: 2000, theme: { background: '#0d0f16', foreground: '#e8e9ee' } }); term.open(document.getElementById('t')); }, [+cols, +rows]);
  let i = 0; for (let f = 0; f < 75; f++) { const T = src(f / 30); let a = []; while (i < data.length && data[i][0] <= T) a.push(data[i++][1]); await p.evaluate(a => new Promise(ok => { const u = a.map(x => Uint8Array.from(atob(x), c => c.charCodeAt(0))); if (!u.length) return ok(); u.forEach((x, k) => term.write(x, k == u.length - 1 ? () => requestAnimationFrame(ok) : undefined)); }), a); await (await p.$('.xterm-screen')).screenshot({ path: path.join(out, String(f).padStart(4, '0') + '.png') }); }
  await b.close(); console.log('75 images', MAP);
})();
