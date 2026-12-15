// Mesure le niveau de chaque bruitage seul, comme pour les clips précédents : la fenêtre de 100 ms la plus forte,
// pondération K (BS.1770, 48 kHz), le son au centre. Donne le niveau avec le réglage actuel (SFX_DB), le niveau visé,
// et le réglage qui l'atteindrait.
//   node ai-cheat/clip/levels.mjs
import { VOICE, SFX_DB, SR } from './music.mjs';

// les niveaux visés (LUFS, 100 ms) : la pièce, le son de tout le clip, nette mais sous les gros moments (elle revient
// 3 fois par seconde) ; l'arrivée à la dernière seconde et le disque qui accroche au niveau des plus gros chocs des
// clips précédents (-15) ; le clavier discret (-27) ; les notes et Entrée comme avant (-20, -21)
export const TARGET = { coin: -20, fin: -22, finish: -17, bigFinish: -14.5, bonk: -21, lead: -16, rewind: -18, start: -22, go: -19,
  scratch: -17.5, swell: -21, bling: -19, zoom: -18, ffwd: -19.5, type: -27, enter: -21, note: -20, whoosh: -22 };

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
    best = Math.max(best, -0.691 + 10 * Math.log10((2 * ms) / W));
  }
  return best;
}
function render(type) {
  const [len, gen] = VOICE[type]({ m: 79, var: 0.5 });
  const n = Math.round(len * SR), out = new Float64Array(n + Math.round(0.1 * SR)), fo = Math.min(240, n >> 1);
  for (let k = 0; k < n; k++) {
    let s = gen(k / SR);
    if (k < 24) s *= k / 24; else if (k > n - fo) s *= (n - k) / fo;
    out[k] = s;
  }
  return out;
}
const peakDb = (x) => 20 * Math.log10(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
console.log('bruitage    réglage  niveau réglé  visé   réglage pour viser  crête − niveau (dB)');
const sugg = {};
for (const type of Object.keys(VOICE)) {
  const x = render(type), raw = peakLoudness(x), db = SFX_DB[type] ?? 0, t = TARGET[type];
  sugg[type] = +(t - raw).toFixed(1);
  console.log(`${type.padEnd(10)} ${db.toFixed(1).padStart(6)}   ${(raw + db).toFixed(1).padStart(8)}   ${t.toFixed(1).padStart(6)}   ${sugg[type].toFixed(1).padStart(8)}             ${(peakDb(x) - raw).toFixed(1).padStart(5)}`);
}
console.log('SFX_DB =', JSON.stringify(sugg).replace(/"/g, '').replace(/,/g, ', ').replace(/:/g, ': '));
