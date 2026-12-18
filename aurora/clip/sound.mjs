// L'ambiance du clip « aurora » : pas de musique (l'auteur pose la sienne par-dessus), seulement l'air de la nuit.
//   - un vent doux, du bruit filtré dont la couleur et le volume respirent (rafales lentes, un nombre entier par boucle)
//   - le crépitement lointain du feu du chalet, très bas, seulement comme une texture
// Le son boucle sans couture sur 30 s : on calcule 2 s de plus et on fond la fin dans le début.
export const SR = 48000, DUR = 30, N = SR * DUR;
const XF = 2 * SR;

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

export function renderAmbience() {
  const M = N + XF, L = new Float32Array(M), R = new Float32Array(M);
  const TAU = Math.PI * 2;
  for (const [out, seed, ph] of [[L, 11, 0], [R, 29, 1.3]]) {
    const r = rng(seed);
    // bruit rose (Voss-McCartney simplifié par 3 filtres), puis passe-bas à fréquence variable (2 pôles)
    let b0 = 0, b1 = 0, b2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < M; i++) {
      const t = i / SR, a = (TAU * t) / DUR;
      const w = r() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527;
      const pink = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      const gust = 0.55 + 0.25 * Math.sin(a * 2 + ph) + 0.15 * Math.sin(a * 5 + 0.7 + ph) + 0.05 * Math.sin(a * 11 + ph * 2);
      const fc = 260 + 520 * gust * gust;
      const k = 1 - Math.exp((-TAU * fc) / SR);
      y1 += k * (pink - y1); y2 += k * (y1 - y2);
      out[i] = y2 * (0.35 + 0.65 * gust);
    }
  }
  // le feu, au loin : de petits craquements rares, adoucis
  const r = rng(7);
  let next = 0.4;
  while (next < DUR + 2) {
    const i0 = Math.floor(next * SR), amp = 0.04 + 0.12 * r() * r(), pan = 0.6 + 0.2 * r();
    const len = Math.floor(SR * (0.004 + 0.01 * r()));
    let lp = 0;
    for (let j = 0; j < len && i0 + j < M; j++) {
      const env = Math.exp(-j / (len * 0.25));
      lp += 0.35 * ((r() * 2 - 1) * env * amp - lp);
      L[i0 + j] += lp * (1 - pan) * 2; R[i0 + j] += lp * pan * 2;
    }
    next += 0.05 + 0.6 * r() * r();
  }
  // la boucle : la fin (2 s de plus) se fond dans le début
  const l = L.slice(0, N), rr = R.slice(0, N);
  for (let i = 0; i < XF; i++) {
    const u = i / XF, gIn = Math.sin((u * Math.PI) / 2), gOut = Math.cos((u * Math.PI) / 2);
    l[i] = L[i] * gIn + L[N + i] * gOut; rr[i] = R[i] * gIn + R[N + i] * gOut;
  }
  return { l, r: rr };
}
