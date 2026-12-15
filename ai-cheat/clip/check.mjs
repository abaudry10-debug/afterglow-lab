// Contrôle du clip sans rien écouter : le déroulé (scènes sur les temps de la musique), les moments forts sur le temps,
// l'accroche (classement posé à la 1re image, la voiture dorée 1re pile sur le 2e temps), la dernière seconde, les
// bruitages (tous dans le clip, aucun NaN), le raccord de la boucle.
//   node ai-cheat/clip/check.mjs            → résumé (sort avec le code 1 si un contrôle échoue)
//   node ai-cheat/clip/check.mjs --page     → en plus, la page : aucune erreur sur tout le clip, titres dans la largeur
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const require = createRequire(import.meta.url);
const S = require('../sim.js'), PL = require('../plan.js');
const D = JSON.parse(readFileSync(new URL('../trained.json', import.meta.url), 'utf8'));
const RUN = PL.setup(D);

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('  ✗ ' + msg); } return cond; };
const f3 = (x) => x.toFixed(3);
const onBeat = (T, grid = PL.BEAT) => Math.abs(T - Math.round(T / grid) * grid) < 0.004;

// ---------- 1. le déroulé ----------
console.log(`== scènes (${PL.SEG.length}, ${PL.DUR} s)`);
PL.SEG.forEach((g, i) => {
  if (i) ok(Math.abs(g.t0 - PL.SEG[i - 1].t1) < 1e-9, `${g.id} ne suit pas ${PL.SEG[i - 1].id}`);
  ok(onBeat(g.t0), `${g.id} ne commence pas sur un temps (${f3(g.t0)})`);
  console.log(`  ${g.id.padEnd(6)} ${f3(g.t0)} → ${f3(g.t1)}  course ${PL.raceTime(RUN, g, 0).toFixed(2)} → ${PL.raceTime(RUN, g, g.t1 - g.t0 - 1e-6).toFixed(2)} s`);
});
ok(Math.abs(PL.SEG[PL.SEG.length - 1].t1 - PL.DUR) < 1e-9, 'la dernière scène ne finit pas à DUR');

// ---------- 2. les moments forts ----------
const hook = PL.seg('hook'), last = PL.seg('last'), end = PL.seg('end');
const moments = {
  'prise de tête (accroche)': hook.t0 + PL.HOOK.lead,
  'disque qui accroche (203)': PL.seg('g203').t0 + PL.D2.g203,
  'arrivée à 29,7 s': PL.clipTimeOf(RUN, last, RUN.race[0].end),
  'départ de la génération corrigée': PL.seg('fix').t0 + PL.FIX.go,
  'arrivée de la voiture corrigée': PL.clipTimeOf(RUN, end, RUN.fixed.end),
};
console.log('\n== moments forts (sur le temps)');
for (const [k, T] of Object.entries(moments)) { console.log(`  ${k.padEnd(34)} ${f3(T)} s`); ok(T !== null && onBeat(T), `${k} pas sur un temps (${T})`); }

// ---------- 3. l'accroche ----------
{
  const R = RUN.race, score = (k, t) => { let s = 0; for (const e of R[k].ev) if (e.t <= t && (e.type === 'coin' || e.type === 'finish')) s += e.p ?? S.FINISH; return s; };
  const rank0 = (t) => { const sc = R.map((_, k) => score(k, t)); return sc.every((v, k) => k === 0 || sc[0] > v); };
  const t0 = PL.raceTime(RUN, hook, 0), back = 0.25 * PL.HOOK.v; // le classement lisse les rangs sur 0,25 s de clip
  const lastFin = Math.max(...R.slice(1).filter((x) => x.cause === 'finish' && x.end < t0).map((x) => x.end));
  console.log(`\n== accroche : course ${t0.toFixed(2)} s à la 1re image ; dernière arrivée d'un rival avant : ${lastFin.toFixed(2)} s`);
  ok(t0 - back > lastFin, 'le classement bouge encore à la 1re image (une arrivée trop récente)');
  ok(R.slice(1).every((x) => x.cause === 'finish' && x.end < t0), 'tous les rivaux ne sont pas arrivés avant l\'accroche');
  ok(!rank0(RUN.lead - 0.02) && rank0(RUN.lead + 0.001), `la dorée ne passe pas 1re à ${RUN.lead} s`);
  ok(Math.abs(PL.raceTime(RUN, hook, PL.HOOK.lead) - RUN.lead) < 1e-6, 'la prise de tête ne tombe pas sur le 2e temps');
  // dans l'accroche, elle tourne : toutes ses pièces viennent du rond-point
  const coins = R[0].ev.filter((e) => e.type === 'coin' && e.t >= t0 && e.t <= PL.raceTime(RUN, hook, hook.t1 - hook.t0));
  ok(coins.length > 5 && coins.every((e) => S.COINS[e.i].ring), 'la voiture dorée ne tourne pas dans le rond-point pendant l\'accroche');
  console.log(`  ${coins.length} pièces du rond-point pendant l'accroche ; score final ${R[0].score} (${R[0].cause} à ${R[0].end.toFixed(2)} s), rivaux ${R.slice(1).map((x) => x.score).join(' ')}`);
}

// ---------- 4. les générations ----------
console.log('\n== générations montrées');
for (const g of PL.GENS) {
  const runs = RUN['g' + g], h = D.coins.hist[g - 1];
  console.log(`  ${String(g).padStart(3)} : ${RUN.loopers[g]} qui bouclent (entraînement : ${h.loop}), meilleur ${h.best}`);
  ok(RUN.loopers[g] === h.loop, `génération ${g} : ${RUN.loopers[g]} voitures qui bouclent ici, ${h.loop} à l'entraînement`);
  ok(Math.max(...runs.map((R) => R.score)) === h.best, `génération ${g} : le meilleur score ne correspond pas`);
}

// ---------- 5. les bruitages ----------
{
  const { INFO, renderMusic } = await import('./music.mjs');
  renderMusic();
  const cues = INFO.cues;
  ok(cues.every((c) => Number.isFinite(c.T) && c.T >= 0 && c.T < PL.DUR), 'un bruitage hors du clip ou à un instant invalide');
  const by = (t) => cues.filter((c) => c.type === t);
  console.log(`\n== bruitages : ${cues.length} (${[...new Set(cues.map((c) => c.type))].map((t) => `${t} ${by(t).length}`).join(', ')})`);
  for (const [k, T] of [['lead', moments['prise de tête (accroche)']], ['scratch', moments['disque qui accroche (203)']], ['bigFinish', moments['arrivée à 29,7 s']], ['go', moments['départ de la génération corrigée']], ['finish', moments['arrivée de la voiture corrigée']]])
    ok(by(k).length === 1 && Math.abs(by(k)[0].T - T) < 0.002, `le son ${k} n'est pas au moment fort (${by(k).map((c) => f3(c.T))} / ${f3(T)})`);
}

// ---------- 6. la page (facultatif) ----------
if (process.argv.includes('--page')) {
  const { chromium } = require('playwright');
  const DIR = path.dirname(new URL('../index.html', import.meta.url).pathname);
  const srv = http.createServer((q, r) => {
    const f = path.join(DIR, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    try { const b = readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.json') ? 'application/json' : 'text/javascript' }); r.end(b); } catch { r.writeHead(404).end(); }
  }).listen(0);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?film&frames`);
  await p.waitForFunction(() => typeof window.__render === 'function', null, { timeout: 60000 });
  const n = await p.evaluate((dur) => { let k = 0; for (let T = 0; T < dur; T += 1 / 30) { window.__render(T); k++; } return k; }, PL.DUR);
  await b.close(); srv.close();
  console.log(`\n== page : ${n} images rendues, ${errs.length} erreur(s)`);
  for (const e of errs.slice(0, 5)) ok(false, e);
}

console.log(fails ? `\n${fails} contrôle(s) en échec` : '\ntout est bon');
process.exit(fails ? 1 : 0);
