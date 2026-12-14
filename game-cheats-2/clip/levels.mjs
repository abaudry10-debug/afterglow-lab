// Mesure le niveau de chaque bruitage seul, comme pour la partie 1 : la fenêtre de 100 ms la plus forte, pondération K
// (BS.1770, 48 kHz), le son au centre (les deux canaux). Donne le niveau avec le réglage actuel (SFX_DB / HOLD_DB)
// et sans réglage, pour placer les nouveaux bruitages parmi ceux de la partie 1.
//   node game-cheats-2/clip/levels.mjs
import { VOICE, SFX_DB, HOLD, HOLD_DB, SR } from './music.mjs';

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
// un bruitage rendu seul, avec les mêmes fondus que play() (24 échantillons d'attaque, 5 ms de fin)
function render(type) {
  const [len, gen] = VOICE[type](1, { len: 0.6 });
  const n = Math.round(len * SR), out = new Float64Array(n + Math.round(0.1 * SR)), fo = Math.min(240, n >> 1);
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo;
    out[k] = s;
  }
  return out;
}
// un son tenu : 0,5 s à vitesse normale, la progression x de 0 à 1
function renderHold(type) {
  const gen = HOLD[type].make(), n = Math.round(0.5 * SR), out = new Float64Array(n);
  for (let k = 0; k < n; k++) out[k] = gen(1, k / n, 1 / SR);
  return out;
}
console.log('bruitage   réglage   niveau réglé   niveau brut (LUFS, 100 ms)');
for (const type of Object.keys(VOICE)) {
  const raw = peakLoudness(render(type)), db = SFX_DB[type] ?? 0;
  console.log(`${type.padEnd(10)} ${db.toFixed(1).padStart(6)}   ${(raw + db).toFixed(1).padStart(8)}       ${raw.toFixed(1).padStart(7)}`);
}
for (const type of Object.keys(HOLD)) {
  const raw = peakLoudness(renderHold(type)), db = HOLD_DB[type] ?? 0;
  console.log(`${('~' + type).padEnd(10)} ${db.toFixed(1).padStart(6)}   ${(raw + db).toFixed(1).padStart(8)}       ${raw.toFixed(1).padStart(7)}`);
}
