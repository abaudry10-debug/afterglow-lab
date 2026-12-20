// L'ambiance du clip « mer de nuages » : pas de musique (l'auteur pose la sienne par-dessus), seulement l'air du sommet.
//   - un vent doux et large (bruit rose filtré qui respire : 2 grandes vagues par boucle)
//   - le froissement de l'herbe, plus aigu, qui monte avec chacune des 6 rafales qu'on voit passer dans l'herbe
// Le son boucle sans couture sur 30 s : on calcule 2 s de plus et on fond la fin dans le début.
export const SR = 48000, DUR = 30, N = SR * DUR;
const XF = 2 * SR;
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
export function renderAmbience() {
  const M = N + XF, L = new Float32Array(M), R = new Float32Array(M), TAU = Math.PI * 2;
  for (const [out, seed, ph] of [[L, 11, 0], [R, 29, 0.9]]) {
    const r = rng(seed);
    let b0 = 0, b1 = 0, b2 = 0, y1 = 0, y2 = 0, h1 = 0, hp = 0, hy = 0;
    for (let i = 0; i < M; i++) {
      const t = i / SR, a = (TAU * t) / DUR;
      const w = r() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527;
      const pink = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      // le vent
      const gust = 0.55 + 0.25 * Math.sin(a * 2 + ph) + 0.12 * Math.sin(a * 5 + 0.7 + ph);
      const fc = 220 + 420 * gust * gust, k = 1 - Math.exp((-TAU * fc) / SR);
      y1 += k * (pink - y1); y2 += k * (y1 - y2);
      // l'herbe : bruit blanc passe-bande (~2,5–6 kHz), calé sur les rafales de l'image (6 par boucle ; la vague arrive de la droite)
      const rust = Math.pow(0.5 + 0.5 * Math.sin(a * 6 + ph * 0.3), 3) * (0.8 + 0.2 * Math.sin(a * 13));
      const kh = 1 - Math.exp((-TAU * 6000) / SR); h1 += kh * (w - h1);
      hy = 0.93 * (hy + h1 - hp); hp = h1; // passe-haut ~500 Hz… puis on garde le haut du spectre
      out[i] = y2 * (0.4 + 0.6 * gust) + hy * 0.035 * rust;
    }
  }
  const l = L.slice(0, N), rr = R.slice(0, N);
  for (let i = 0; i < XF; i++) {
    const u = i / XF, gIn = Math.sin((u * Math.PI) / 2), gOut = Math.cos((u * Math.PI) / 2);
    l[i] = L[i] * gIn + L[N + i] * gOut; rr[i] = R[i] * gIn + R[N + i] * gOut;
  }
  return { l, r: rr };
}
