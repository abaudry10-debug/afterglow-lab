// Mesure le niveau de chaque bruitage seul, comme pour les triches : la fenêtre de 100 ms la plus forte, pondération K
// (BS.1770, 48 kHz), le son au centre (les deux canaux). Donne le niveau avec le réglage actuel (SFX_DB) et sans réglage,
// pour placer les nouveaux bruitages (la caisse, le clavier, les notes) parmi ceux des clips précédents.
//   node game-juice/clip/levels.mjs
import { VOICE, SFX_DB, SR } from './music.mjs';

function kWeight(x) {
  const biquad = (b, a) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (v) => { const y = b[0] * v + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }; };
  const shelf = biquad([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]);
  const hp = biquad([1, -2, 1], [1, -1.99004745483398, 0.99007225036621]);
  return x.map((v) => hp(shelf(v)));
}
function peakLoudness(x) {
  const k = kWeight(x), W = Math.round(0.1 * SR), H = Math.round(0.005 * SR);
  let best = -Infinity;
  for (let i = 0; i + W <= k.length; i += H) {
    let ms = 0;
    for (let j = i; j < i + W; j++) ms += k[j] * k[j];
    best = Math.max(best, -0.691 + 10 * Math.log10((2 * ms) / W)); // deux canaux égaux
  }
  return best;
}
// un bruitage rendu seul, avec les mêmes fondus que play() (24 échantillons d'attaque, 5 ms de fin) ;
// p = facteur de ralenti (1 : vitesse normale)
function render(type, p = 1) {
  const [len, gen] = VOICE[type](p, { len: 0.6, m: 79, var: 0.5 });
  const n = Math.round(len * SR), out = new Float64Array(n + Math.round(0.1 * SR)), fo = Math.min(240, n >> 1);
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo;
    out[k] = s;
  }
  return out;
}
// la crête (échantillon le plus fort) : plus elle dépasse le niveau, plus le limiteur devra l'écraser au mixage
const peakDb = (x) => 20 * Math.log10(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
console.log('bruitage   réglage   niveau réglé   niveau brut (LUFS, 100 ms)   crête − niveau (dB)');
for (const type of Object.keys(VOICE)) {
  const x = render(type), raw = peakLoudness(x), db = SFX_DB[type] ?? 0;
  console.log(`${type.padEnd(10)} ${db.toFixed(1).padStart(6)}   ${(raw + db).toFixed(1).padStart(8)}       ${raw.toFixed(1).padStart(7)}              ${(peakDb(x) - raw).toFixed(1).padStart(5)}`);
}
// au ralenti (×0,25 → p = 0,63) : la caisse du ralenti, plus grave et plus longue
const slow = peakLoudness(render('smash', 0.25 ** 0.33)) + SFX_DB.smash;
console.log(`smash au ralenti ×0,25 : ${slow.toFixed(1)} LUFS`);
