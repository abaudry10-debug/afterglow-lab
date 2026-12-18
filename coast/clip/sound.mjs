// L'ambiance du clip « coast » : pas de musique (l'auteur pose la sienne par-dessus), seulement ce que l'image appelle.
// Chaque scène a son ambiance, qui se fond dans la suivante en même temps que l'image (fondu de 1,6 s) :
//   1. falaises : la mer loin en contrebas (un ressac grave), le vent, quelques goélands au loin
//   2. chaumière : le vent dans l'herbe, la mer plus loin, deux ou trois goélands
//   3. crique : les vagues de près, calées sur l'image (déferlante, puis l'écume qui monte et redescend, toutes les 6,5 s)
//   4. phare : la nuit, une mer douce, des grillons au loin
// La 4e se fond dans la 1re comme l'image : le son boucle sans couture sur 36 s.
export const SR = 48000, SLOT = 9, FADE = 1.6, NS = 4, DUR = SLOT * NS, N = SR * DUR;
const TAU = Math.PI * 2, LEN = Math.ceil((SLOT + FADE) * SR);

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const sm = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };

// un bruit filtré (passe-bas à 2 pôles dont la coupure suit fc(t)), gain g(t), panoramique p(t) de 0 (gauche) à 1 (droite)
function noiseBed(L, R, seed, fc, g, p = () => 0.5, hp = 0.002) {
  const r = rng(seed);
  let y1 = 0, y2 = 0, lo = 0;
  for (let i = 0; i < LEN; i++) {
    const t = i / SR, k = 1 - Math.exp((-TAU * fc(t)) / SR);
    y1 += k * ((r() * 2 - 1) - y1); y2 += k * (y1 - y2);
    lo += hp * (y2 - lo);
    const v = (y2 - lo) * g(t), pp = p(t);
    L[i] += v * Math.cos(pp * Math.PI / 2) * 1.41; R[i] += v * Math.sin(pp * Math.PI / 2) * 1.41;
  }
}
// une vague : un souffle qui enfle puis retombe (coupure qui monte avec l'énergie)
function wave(L, R, seed, t0, dur, amp, bright, pan) {
  const r = rng(seed), i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  let y1 = 0, y2 = 0, lo = 0;
  for (let j = 0; j < n; j++) {
    const i = i0 + j; if (i < 0 || i >= LEN) continue;
    const u = j / n, env = sm(u / 0.25) * Math.pow(1 - u, 1.6);
    const k = 1 - Math.exp((-TAU * (200 + bright * env)) / SR);
    y1 += k * ((r() * 2 - 1) - y1); y2 += k * (y1 - y2); lo += 0.004 * (y2 - lo);
    const v = (y2 - lo) * env * amp;
    L[i] += v * (1.2 - pan); R[i] += v * (0.2 + pan);
  }
}
// un goéland au loin : « kii-ow », une glissade descendante, adoucie par la distance
function gull(L, R, t0, amp, pan, f0 = 1500) {
  for (const [dt, d, a] of [[0, 0.32, 1], [0.42, 0.22, 0.7], [0.7, 0.22, 0.55]]) {
    const i0 = Math.floor((t0 + dt) * SR), n = Math.floor(d * SR);
    let ph = 0, y = 0;
    for (let j = 0; j < n; j++) {
      const i = i0 + j; if (i < 0 || i >= LEN) continue;
      const u = j / n, f = f0 * (1.15 - 0.4 * u) * (dt ? 0.92 : 1);
      ph += (TAU * f) / SR;
      const env = sm(u * 10) * sm((1 - u) * 3);
      const s = Math.sin(ph + 0.9 * Math.sin(ph * 2)) * 0.8 + 0.2 * Math.sin(ph * 3);
      y += 0.25 * (s - y);
      const v = y * env * amp * a;
      L[i] += v * (1.2 - pan); R[i] += v * (0.2 + pan);
    }
  }
}
// des grillons au loin : de petites rafales de chants aigus
function crickets(L, R, seed, amp) {
  const r = rng(seed);
  for (const [f, pan, rate] of [[4300, 0.25, 0.9], [4750, 0.8, 1.15], [3900, 0.55, 0.7]]) {
    for (let t = r() * 0.5; t < SLOT + FADE; t += 0.55 / rate + r() * 0.3) {
      for (let c = 0; c < 3; c++) {
        const i0 = Math.floor((t + c * 0.045) * SR), n = Math.floor(0.03 * SR);
        for (let j = 0; j < n; j++) {
          const i = i0 + j; if (i >= LEN) break;
          const env = Math.sin((Math.PI * j) / n);
          const v = Math.sin((TAU * f * j) / SR) * env * env * amp;
          L[i] += v * (1.2 - pan); R[i] += v * (0.2 + pan);
        }
      }
    }
  }
}

function scene(k) {
  const L = new Float32Array(LEN), R = new Float32Array(LEN);
  if (k === 0) {
    noiseBed(L, R, 11, (t) => 380 + 160 * Math.sin(t * 0.7), (t) => 0.5 * (0.75 + 0.25 * Math.sin(t * 0.7)), () => 0.35);
    for (let t = 0.6; t < SLOT + FADE; t += 3.4) wave(L, R, 12 + t * 10, t, 3.2, 0.5, 700, 0.3);
    noiseBed(L, R, 13, (t) => 900 + 400 * Math.sin(t * 0.5), (t) => 0.1 * (0.6 + 0.4 * Math.sin(t * 0.5 + 1)), () => 0.6, 0.03);
    gull(L, R, 2.3, 0.022, 0.3); gull(L, R, 6.1, 0.016, 0.85, 1650); gull(L, R, 8.7, 0.012, 0.6, 1400);
  } else if (k === 1) {
    noiseBed(L, R, 21, (t) => 1500 + 900 * (0.5 + 0.5 * Math.sin(t * 0.9)), (t) => 0.12 * (0.55 + 0.45 * Math.sin(t * 0.9)), (t) => 0.5 + 0.3 * Math.sin(t * 0.3), 0.06);
    noiseBed(L, R, 22, () => 300, (t) => 0.32 * (0.8 + 0.2 * Math.sin(t * 0.5)), () => 0.2);
    gull(L, R, 3.4, 0.012, 0.55, 1550); gull(L, R, 4.3, 0.009, 0.6, 1700);
  } else if (k === 2) {
    // les vagues de l'image (cycle de 6,5 s, comme drawSurf) : la vague se forme et déferle (0 → 2 s),
    // l'écume monte sur le sable (0 → 2,5 s) puis se retire ; une 2e écume plus petite à mi-cycle (3,25 s)
    noiseBed(L, R, 31, () => 420, () => 0.28, () => 0.5);
    for (let c = -1; c < 3; c++) {
      const t0 = c * 6.5;
      wave(L, R, 32 + c, t0 + 0.4, 2.4, 0.9, 1800, 0.5);
      wave(L, R, 40 + c, t0 + 0.6, 3.0, 0.45, 4200, 0.45);
      wave(L, R, 50 + c, t0 + 3.4, 2.4, 0.28, 4500, 0.55);
      wave(L, R, 60 + c, t0 + 4.4, 2.0, 0.14, 6000, 0.5);
    }
  } else {
    noiseBed(L, R, 41, () => 260, (t) => 0.5 * (0.7 + 0.3 * Math.sin(t * 0.6)), () => 0.5);
    for (let t = 1.5; t < SLOT + FADE; t += 4.2) wave(L, R, 42 + t * 10, t, 3.8, 0.38, 500, 0.6);
    crickets(L, R, 43, 0.01);
  }
  return [L, R];
}

export function renderAmbience() {
  const l = new Float32Array(N), r = new Float32Array(N);
  for (let k = 0; k < NS; k++) {
    const [L, R] = scene(k), off = k * SLOT * SR;
    for (let i = 0; i < LEN; i++) {
      const t = i / SR;
      // fondus à puissance constante, aux mêmes instants que les fondus de l'image
      const g = (t < FADE ? Math.sin((sm(t / FADE) * Math.PI) / 2) : 1) * (t > SLOT ? Math.cos((sm((t - SLOT) / FADE) * Math.PI) / 2) : 1);
      const j = (off + i) % N;
      l[j] += L[i] * g; r[j] += R[i] * g;
    }
  }
  return { l, r };
}
