// Contrôle du clip sans rien dessiner : les événements de chaque scène, les caisses (aucune heurtée par le côté),
// chaque ligne qui ne tourne qu'une fois écrite, l'instant de chaque bruitage dans le clip et son écart au temps
// de la musique le plus proche, le raccord de la boucle.
//   node game-juice/clip/check.mjs            → résumé (sort avec le code 1 si un contrôle échoue)
//   node game-juice/clip/check.mjs --page     → en plus, dans la page : les étiquettes du final (ni sur Pixel, ni sur
//                                                les caisses, ni sous les boutons des applis) et aucune erreur
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('../sim.js');

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('  ✗ ' + msg); } return cond; };
const f3 = (x) => x.toFixed(3);

// ---------- 1. le jeu de chaque scène ----------
for (const [k, R] of Object.entries(S.RUNS)) {
  const J = S.JUICE[k];
  console.log(`\n== ${k} : ${R.events.map((e) => `${e.type}@${f3(e.t)}`).join(' ')}`);
  ok(R.missed.length === 0, `${k} : caisse(s) prévue(s) jamais écrasée(s) à ${R.missed.map(f3).join(', ')}`);
  // aucune caisse heurtée par le côté : tant qu'elle est entière, le corps de Pixel ne la touche pas
  for (const c of R.crates) {
    let hit = null;
    for (let i = 0; i <= R.n && i * S.DT < c.t - 1e-9; i++) {
      const x = R.x[i], y = R.y[i];
      if (x + S.BODY.x1 > c.x0 && x + S.BODY.x0 < c.x1 && y + S.BODY.y1 > c.y0 + 0.01 && y + S.BODY.y0 < c.y1) { hit = i * S.DT; break; }
    }
    ok(hit === null, `${k} : la caisse ${c.k} est touchée par le côté à ${hit !== null ? f3(hit) : ''} s`);
  }
  console.log(`  ${R.crates.length} caisses, arrêts sur image : ${J.freezes.map((z) => f3(z.r0)).join(' ') || '—'}, retard final du bas ${f3(J.freezes.reduce((a, z) => a + z.d, 0))} s`);
}

// ---------- 2. chaque ligne ne tourne qu'une fois écrite (la course : une ligne de plus par mesure) ----------
{
  const J = S.JUICE.run;
  S.LINES.forEach((L, k) => {
    const seg = S.SEG.find((g) => g.n === k + 1), first = J.runs.find((x) => x.k === k);
    // l'instant du clip où l'horloge du panneau passe first.r
    let u = null;
    for (let t = 0; t <= seg.t1 - seg.t0; t += 0.0005) if (seg.warp(t) >= first.r) { u = t; break; }
    console.log(`  ligne ${k + 1} (${L.code}) : tourne pour la 1re fois à ${f3(seg.t0 + u)} s (u = ${f3(u)}, ${first.type})`);
    ok(u !== null && u >= 0.5, `la ligne ${k + 1} tourne avant d'être écrite (u = ${u})`);
  });
}

// ---------- 3. les bruitages : instant dans le clip et écart au temps le plus proche (croche) ----------
const DU = 0.0005, E8 = 60 / S.BPM / 2;
console.log('\n== bruitages (panneau du bas, ligne play(type)) : instant, écart à la croche la plus proche');
const list = [];
for (const seg of S.SEG) {
  for (const snd of S.JUICE[seg.scen].sounds) {
    let prev = seg.warp(0);
    for (let k = 1; k * DU <= seg.t1 - seg.t0 + 1e-9; k++) {
      const u = k * DU, cur = seg.warp(u);
      if (prev < snd.r && cur >= snd.r) list.push({ T: seg.t0 + u - DU + (DU * (snd.r - prev)) / (cur - prev), name: snd.name, seg: seg.id, v: S.speedAt(seg, u) });
      prev = cur;
    }
  }
}
list.sort((a, b) => a.T - b.T);
for (const s of list) {
  const off = s.T - Math.round(s.T / E8) * E8;
  const slow = s.v < 0.45, onBeat = Math.abs(off) < 0.004;
  console.log(`  ${f3(s.T).padStart(6)} s  ${s.name.padEnd(6)} ${s.seg.padEnd(6)} ${(off * 1000).toFixed(1).padStart(6)} ms${slow ? '  (ralenti)' : ''}`);
  if (s.name !== 'jump' && !slow) ok(onBeat, `${s.name} à ${f3(s.T)} s : pas sur la croche (${(off * 1000).toFixed(1)} ms)`);
}
// chaque son n'est compté qu'une fois (pas deux segments qui l'attrapent)
for (let i = 1; i < list.length; i++) ok(list[i].T - list[i - 1].T > 0.01, `deux bruitages presque ensemble à ${f3(list[i].T)} s`);

// ---------- 4. le raccord de la boucle ----------
{
  const end = S.SEG.find((g) => g.id === 'end'), hook = S.SEG.find((g) => g.id === 'hook');
  ok(end.scen === hook.scen && Math.abs(end.warp(end.t1 - end.t0) - hook.warp(0)) < 1e-9, 'la fin ne raccorde pas à l\'accroche');
  console.log(`\n== boucle : fin (u = 2,5) → horloge ${f3(end.warp(2.5))}, accroche (u = 0) → ${f3(hook.warp(0))}`);
}

// ---------- 5. dans la page (facultatif) ----------
if (process.argv.includes('--page')) {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`file://${new URL('../index.html', import.meta.url).pathname}?film&frames`);
  await p.waitForFunction(() => typeof window.__render === 'function');
  const res = await p.evaluate(() => {
    const out = [], hit = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
    for (let T = 17.5; T < 22.5; T += 0.01) {
      window.__render(T);
      const c = window.__debug.finalCheck(T);
      for (const r of c.rects) {
        if (hit(r, c.pixel, 8)) out.push(`${T.toFixed(2)} ${r.t} touche Pixel`);
        for (const k of c.crates) if (hit(r, k, 8)) out.push(`${T.toFixed(2)} ${r.t} touche la caisse ${k.k}`);
        if (r.x + r.w > c.safe) out.push(`${T.toFixed(2)} ${r.t} sous les boutons des applis`);
        for (const q of c.rects) if (q !== r && q.t < r.t && hit(r, q, 6)) out.push(`${T.toFixed(2)} ${r.t} / ${q.t} se touchent`);
      }
    }
    for (let T = 0; T < 25; T += 0.1) window.__render(T); // tout le clip, pour les erreurs
    return [...new Set(out)];
  });
  await b.close();
  console.log(`\n== page : étiquettes du final ${res.length ? '' : 'bien placées'}, ${errs.length} erreur(s)`);
  for (const r of res.slice(0, 20)) ok(false, r);
  for (const e of errs.slice(0, 5)) ok(false, e);
}

console.log(fails ? `\n${fails} contrôle(s) en échec` : '\ntout est bon');
process.exit(fails ? 1 : 0);
