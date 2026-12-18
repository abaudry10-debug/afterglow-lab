// L'ambiance du clip « campfire » : pas de musique (l'auteur pose la sienne par-dessus), seulement ce que l'image appelle.
//   - le feu, tout près : un souffle grave qui suit le vacillement des flammes (même formule que l'image), des craquements,
//     et de temps en temps un « pop » plus net de bois qui éclate
//   - des grillons au loin, en stéréo, qui chantent par séries
//   - l'eau du lac qui clapote doucement contre la rive (au rythme des vaguelettes de l'image : 3 et 5 par boucle)
// Le son boucle sans couture sur 30 s : on calcule 2 s de plus et on fond la fin dans le début.
export const SR = 48000, DUR = 30, N = SR * DUR;
const XF = 2 * SR, TAU = Math.PI * 2;

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const osc = (t, n, ph = 0) => Math.sin((TAU * n * t) / DUR + ph);
// le vacillement des flammes (copie de flicker() dans scene.js)
const flicker = (t) => 0.86 + 0.06 * osc(t, 37) + 0.045 * osc(t, 53, 1.1) + 0.035 * osc(t, 89, 2.3) + 0.025 * osc(t, 131, 0.4) + 0.02 * osc(t, 197, 1.7);

export function renderAmbience() {
  const M = N + XF, L = new Float32Array(M), R = new Float32Array(M);

  // 1. le souffle du feu : bruit brun filtré, volume et couleur suivent le vacillement
  for (const [out, seed] of [[L, 3], [R, 4]]) {
    const r = rng(seed);
    let br = 0, y1 = 0, y2 = 0, hp = 0;
    for (let i = 0; i < M; i++) {
      const t = (i / SR) % DUR, f = flicker(t);
      br = br * 0.995 + (r() * 2 - 1) * 0.1;
      const fc = 180 + 900 * (f - 0.7);
      const k = 1 - Math.exp((-TAU * fc) / SR);
      y1 += k * (br - y1); y2 += k * (y1 - y2);
      hp = 0.999 * hp + 0.001 * y2;
      out[i] = (y2 - hp) * 0.9 * (0.6 + 2.2 * (f - 0.78));
    }
  }

  // 2. craquements : de petits clics filtrés, en grappes ; quelques pops plus forts avec une résonance (le bois qui éclate)
  const r = rng(45);
  let t = 0.1;
  while (t < DUR + 2) {
    const big = r() < 0.06;
    const i0 = Math.floor(t * SR), amp = big ? 0.35 + 0.25 * r() : 0.03 + 0.14 * r() * r();
    const len = Math.floor(SR * (big ? 0.03 : 0.002 + 0.006 * r()));
    const pan = 0.35 + 0.3 * r(), res = 1200 + 2500 * r();
    let lp = 0, ph = 0;
    for (let j = 0; j < len && i0 + j < M; j++) {
      const env = Math.exp(-j / (len * (big ? 0.12 : 0.3)));
      lp += (big ? 0.6 : 0.45) * ((r() * 2 - 1) - lp);
      ph += (TAU * res) / SR;
      const v = (lp + (big ? 0.5 * Math.sin(ph) : 0)) * env * amp;
      L[i0 + j] += v * (1 - pan) * 1.6; R[i0 + j] += v * pan * 1.6;
    }
    // les grappes : parfois plusieurs craquements très rapprochés
    t += r() < 0.3 ? 0.012 + 0.04 * r() : 0.06 + 0.5 * r() * r();
  }

  // 3. les grillons : 2 grillons, chacun chante par trilles (3 pulsations à ~4,6 kHz), une série toutes les ~0,9 s
  for (const [freq, per, gainL, gainR, ph0, seed] of [[4650, 0.86, 0.9, 0.35, 0.1, 9], [4420, 1.07, 0.3, 0.85, 0.5, 10]]) {
    const rr = rng(seed);
    let t0 = ph0;
    while (t0 < DUR + 2) {
      const active = 0.5 + 0.5 * osc(t0, 2, seed);  // ils se taisent un peu par moments (2 cycles par boucle)
      if (active > 0.25) {
        const a = 0.018 * active * (0.8 + 0.4 * rr());
        for (let p = 0; p < 3; p++) {
          const s0 = Math.floor((t0 + p * 0.032) * SR), len = Math.floor(0.022 * SR);
          for (let j = 0; j < len && s0 + j < M; j++) {
            const env = Math.sin((Math.PI * j) / len);
            const v = Math.sin((TAU * freq * j) / SR) * env * env * a;
            L[s0 + j] += v * gainL; R[s0 + j] += v * gainR;
          }
        }
      }
      t0 += per * (0.95 + 0.1 * rr());
    }
  }

  // 4. le clapotis : bruit filtré bas, en vagues lentes (3 et 5 par boucle, comme les vaguelettes de l'image)
  {
    const rw = rng(77);
    let y1 = 0, y2 = 0;
    for (let i = 0; i < M; i++) {
      const tt = (i / SR) % DUR;
      const w = Math.max(0, osc(tt, 3) * 0.6 + osc(tt, 5, 1) * 0.5);
      const k = 1 - Math.exp((-TAU * 500) / SR);
      y1 += k * ((rw() * 2 - 1) - y1); y2 += k * (y1 - y2);
      const v = y2 * w * w * 0.12;
      L[i] += v * 0.7; R[i] += v;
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
