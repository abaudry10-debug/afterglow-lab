// L'ambiance du clip « snowfall » : pas de musique (l'auteur pose la sienne par-dessus), seulement ce que l'image appelle.
//   - le vent d'hiver, doux, qui enfle et retombe (2 et 3 fois par boucle, comme le balancement des flocons)
//   - le train au loin sur le viaduc (de 4 à 26 s) : un roulement grave et le « ta-dam » des rails, qui passe de droite à gauche
//     comme le train de l'image, et un coup de sifflet lointain quand il apparaît
//   - à 16,4 s, la neige qui glisse d'une branche du grand sapin et tombe en poudre
// Le son boucle sans couture sur 30 s : on calcule 2 s de plus et on fond la fin dans le début.
export const SR = 48000, DUR = 30, N = SR * DUR;
const XF = 2 * SR, TAU = Math.PI * 2;

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const osc = (t, n, ph = 0) => Math.sin((TAU * n * t) / DUR + ph);
const sm = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
// la position du train dans l'image (copie de trainX() dans scene.js) : de x = 285 à 4 s jusqu'à x = -150 à 26 s, largeur 270
const TRAIN = { t0: 4, t1: 26, x0: 285, x1: -150 };
const trainMid = (t) => TRAIN.x0 + (TRAIN.x1 - TRAIN.x0) * ((t - TRAIN.t0) / (TRAIN.t1 - TRAIN.t0)) + 69;   // le milieu du train
const SLIDE_T = 16.4;

export function renderAmbience() {
  const M = N + XF, L = new Float32Array(M), R = new Float32Array(M);

  // 1. le vent : bruit rose doux, filtré, qui enfle et retombe
  for (const [out, seed, ph] of [[L, 3, 0], [R, 4, 1.3]]) {
    const r = rng(seed);
    let b0 = 0, b1 = 0, b2 = 0, y1 = 0, y2 = 0, hp = 0;
    for (let i = 0; i < M; i++) {
      const t = (i / SR) % DUR;
      const w = r() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056;
      const pink = b0 + b1 + b2 + w * 0.05;
      const gust = 0.55 + 0.25 * osc(t, 2, ph) + 0.2 * osc(t, 3, ph * 2 + 0.5);
      const fc = 260 + 520 * gust;
      const k = 1 - Math.exp((-TAU * fc) / SR);
      y1 += k * (pink - y1); y2 += k * (y1 - y2);
      hp = 0.9985 * hp + 0.0015 * y2;
      out[i] += (y2 - hp) * 1.4 * gust * gust;
    }
  }

  // 2. le train, au loin
  {
    const r = rng(9);
    let br = 0, y1 = 0, y2 = 0;
    const fade = (t) => sm((t - TRAIN.t0 + 0.6) / 2.5) * sm((TRAIN.t1 + 0.6 - t) / 2.5);
    // la place dans l'image donne le panoramique et le volume (plus fort au milieu, où il est le moins caché)
    const pan = (t) => Math.min(1, Math.max(0, trainMid(t) / 270));
    for (let i = Math.floor((TRAIN.t0 - 1) * SR); i < Math.min(M, Math.floor((TRAIN.t1 + 1) * SR)); i++) {
      const t = i / SR;
      br = br * 0.996 + (r() * 2 - 1) * 0.08;
      const k = 1 - Math.exp((-TAU * 140) / SR);
      y1 += k * (br - y1); y2 += k * (y1 - y2);
      const g = fade(t) * (0.75 + 0.25 * Math.sin(Math.PI * (t - TRAIN.t0) / (TRAIN.t1 - TRAIN.t0)));
      const v = y2 * 2.2 * g, p = pan(t);
      L[i] += v * (1 - p * 0.6); R[i] += v * (0.4 + p * 0.6);
    }
    // le « ta-dam » des roues sur les joints des rails : 2 coups par bogie, tous les ~0,55 s
    for (let t = TRAIN.t0 - 0.5; t < TRAIN.t1 + 0.5; t += 0.55) {
      for (const off of [0, 0.11]) {
        const tt = t + off, i0 = Math.floor(tt * SR), g = fade(tt), p = pan(tt);
        if (g <= 0.01) continue;
        const len = Math.floor(0.05 * SR);
        let lp = 0;
        for (let j = 0; j < len && i0 + j < M; j++) {
          const env = Math.exp(-j / (len * 0.18));
          lp += 0.08 * ((r() * 2 - 1) - lp);
          const v = (lp * 3 + Math.sin((TAU * 95 * j) / SR) * 0.35) * env * 0.16 * g;
          L[i0 + j] += v * (1 - p * 0.6); R[i0 + j] += v * (0.4 + p * 0.6);
        }
      }
    }
    // le sifflet, loin (deux notes douces, avec un écho sur la montagne)
    for (const [ts, f, dur, a] of [[4.8, 392, 0.55, 1], [5.4, 330, 0.9, 1], [6.25, 392, 0.55, 0.35], [6.85, 330, 0.9, 0.35]]) {
      const i0 = Math.floor(ts * SR), len = Math.floor(dur * SR);
      let y = 0;
      for (let j = 0; j < len; j++) {
        const u = j / len, env = sm(u * 8) * sm((1 - u) * 3);
        const s = Math.sin((TAU * f * j) / SR) + 0.4 * Math.sin((TAU * f * 2 * j) / SR) + 0.2 * Math.sin((TAU * f * 3.01 * j) / SR);
        y += 0.15 * (s - y);   // adouci par la distance
        const v = y * env * 0.05 * a;
        L[i0 + j] += v * 0.45; R[i0 + j] += v;
      }
    }
  }

  // 3. la neige qui glisse de la branche : un souffle feutré, puis la poudre qui retombe
  {
    const r = rng(21), i0 = Math.floor(SLIDE_T * SR), len = Math.floor(2.0 * SR);
    let y1 = 0, y2 = 0;
    for (let j = 0; j < len; j++) {
      const u = j / len;
      const env = sm(u * 14) * Math.exp(-u * 3.2);
      const fc = 900 - 600 * u, k = 1 - Math.exp((-TAU * fc) / SR);
      y1 += k * ((r() * 2 - 1) - y1); y2 += k * (y1 - y2);
      const v = y2 * env * 0.22;
      L[i0 + j] += v * 0.35; R[i0 + j] += v;
    }
  }

  // la boucle : la fin (2 s de plus) se fond dans le début
  const l = L.slice(0, N), rr = R.slice(0, N);
  for (let i = 0; i < XF; i++) {
    const u = i / XF, gIn = Math.sin((u * Math.PI) / 2), gOut = Math.cos((u * Math.PI) / 2);
    l[i] = L[i] * gIn + L[N + i] * gOut; rr[i] = R[i] * gIn + R[N + i] * gOut;
  }
  return { l, r: rr };
}
