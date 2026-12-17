// Le plan du clip « Fly up until the sky turns BLACK. » : l'altitude, la caméra, le soleil, l'exposition, les étapes.
// 96 BPM, une mesure (2,5 s) par étape. Une seule prise, sans coupe : on monte de la mer (220 m) à l'orbite (400 km),
// le soleil se couche derrière la Terre, puis on replonge jusqu'à la mer : la fin est le début, la vidéo boucle.
// Lu par la page (window.PLAN) et par la bande-son (require).
(function () {
  const DUR = 25, BPM = 96, BAR = 2.5, R = 6371;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const ease = (v) => { v = clamp(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
  const lerp = (a, b, u) => a + (b - a) * u;
  const D2R = Math.PI / 180;

  // les étapes : une par mesure, chacune à une altitude
  const STEPS = [
    { k: 1, alt: '0.6 km', name: 'WHY IS IT BLUE?', line: 'Air bounces blue light ~6\u00d7 more than red.' },
    { k: 2, alt: '2.5 km', name: 'WHY ARE CLOUDS WHITE?', line: 'Water drops bounce every color the same.' },
    { k: 3, alt: '5.5 km', name: 'HALF THE AIR IS BELOW YOU', line: 'Less air above you: a darker blue.' },
    { k: 4, alt: '12 km', name: 'WHY ARE SUNSETS ORANGE?', line: 'Low sun: its light crosses ~40\u00d7 more air.' },
    { k: 5, alt: '35 km', name: 'THE HORIZON CURVES', line: '99% of the air is below you now.' },
    { k: 6, alt: '100 km', name: 'SPACE STARTS HERE', line: 'No air, nothing to bounce light: black sky.' },
    { k: 7, alt: '400 km', name: 'THE WHOLE SKY IS THIS LINE', line: '100 km of air around a 12,742 km planet.' },
  ];
  const S0 = (k) => BAR * k;
  const END = S0(8); // 20 s
  const LINE1 = 20.2, LINE2 = 21.4, LINE3 = 22.4; // les phrases de la fin
  const DIVE = 22.5; // on replonge
  const BACK = 24.2; // l'accroche revient (raccord de boucle)

  // l'altitude (km), en échelle logarithmique ; interpolation monotone (pas de rebond entre deux repères)
  const AK = [[0, 0.22], [2.5, 0.6], [5.0, 2.5], [7.5, 5.5], [10, 12], [12.5, 35], [15, 100], [17.5, 400], [20, 430], [22.5, 440], [25, 0.22]];
  function pchip(keys, t) {
    const n = keys.length, x = keys.map((k) => k[0]), y = keys.map((k) => Math.log(k[1]));
    let i = 0; while (i < n - 2 && t > x[i + 1]) i++;
    const h = (j) => x[j + 1] - x[j], d = (j) => (y[j + 1] - y[j]) / h(j);
    const m = (j) => {
      if (j === 0 || j === n - 1) return 0; // départ et arrivée à vitesse nulle (la boucle se raccorde en douceur)
      const a = d(j - 1), b = d(j); if (a * b <= 0) return 0;
      const w1 = 2 * h(j) + h(j - 1), w2 = h(j) + 2 * h(j - 1);
      return (w1 + w2) / (w1 / a + w2 / b);
    };
    const u = (t - x[i]) / h(i), u2 = u * u, u3 = u2 * u;
    const v = (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h(i) * m(i) + (-2 * u3 + 3 * u2) * y[i + 1] + (u3 - u2) * h(i) * m(i + 1);
    return Math.exp(v);
  }
  const altAt = (t) => pchip(AK, ((t % DUR) + DUR) % DUR);
  const dip = (h) => Math.acos(R / (R + h)) / D2R; // l'horizon descend sous l'œil quand on monte (degrés)

  // le soleil : bas sur la mer (4°) ; en orbite il passe derrière la Terre, puis revient pendant la plongée
  function sunEl(t) {
    const set = sm((t - 17.3) / 3.6), rise = sm((t - DIVE) / 1.1);
    return lerp(4.2, -(dip(400) + 1.2), set * (1 - rise));
  }
  const SUN_AZ = -9;

  // la caméra : avance un peu, regarde vers le soleil couchant, l'horizon reste bien placé
  function cam(t) {
    t = ((t % DUR) + DUR) % DUR;
    const h = altAt(t);
    const lh = Math.log(h / 0.22) / Math.log(440 / 0.22); // 0 au départ, 1 en orbite
    // distance parcourue vers l'avant (km), liée à l'altitude : revient à 0 pendant la plongée
    const fwd = 6 * lh + 260 * Math.pow(lh, 2.2);
    const yaw = lerp(6, 3, sm(lh * 1.2)) + 1.5 * Math.sin((2 * Math.PI * t) / DUR);
    const fov = lerp(68, 84, sm((lh - 0.4) / 0.6));
    // où est l'horizon : légèrement sous le centre près du sol, plus haut en orbite (la Terre remplit le bas)
    const look = lerp(5.5, 9, sm(lh * 2)) - lerp(0, 20, sm((lh - 0.55) / 0.45));
    const pitch = -dip(h) + look;
    const x = lerp(-0.5, 0, sm(lh * 3)), z = -fwd;
    return { alt: h, pos: [x, h, z], yaw, pitch, fov };
  }

  // l'exposition (l'œil s'habitue : plus de lumière en haut, et dans la nuit orbitale)
  function expo(t) {
    const h = altAt(t), lh = Math.log(h / 0.22) / Math.log(440 / 0.22);
    const night = sm((t - 18.6) / 2.4) * (1 - sm((t - DIVE) / 1.0));
    return lerp(11, 4.5, sm((lh - 0.2) / 0.7)) * (1 + 2.2 * night);
  }
  const stars = (t) => { const h = altAt(t); return sm((h - 60) / 60) * (0.25 + 0.75 * sm((t - 18.5) / 2)); };
  const city = (t) => sm((t - 18.0) / 2);
  // les nuages dérivent un peu (un tour par boucle)
  const cloudOff = (t) => [282 + 1.2 * Math.sin((2 * Math.PI * t) / DUR), 243 + 1.2 * (1 - Math.cos((2 * Math.PI * t) / DUR))]; // décalage choisi : ciel dégagé au départ, nuages sur la route

  // les repères pour le son et le montage
  const CUE = { hook: 0, clouds_in: 0, clouds_out: 0, final: END, line1: LINE1, line2: LINE2, line3: LINE3, dive: DIVE, back: BACK };
  STEPS.forEach((S) => { CUE['step' + S.k] = S0(S.k); });
  // entrée et sortie des nuages (1,5 et 3,2 km)
  for (let t = 0; t < 10; t += 0.01) { const h = altAt(t); if (!CUE.clouds_in && h > 1.5) CUE.clouds_in = +t.toFixed(2); if (!CUE.clouds_out && h > 3.2) CUE.clouds_out = +t.toFixed(2); }
  CUE.sunset = 17.3; CUE.night = 20.6;

  const PLAN = { DUR, BPM, BAR, STEPS, S0, END, LINE1, LINE2, LINE3, DIVE, BACK, AK, altAt, dip, sunEl, SUN_AZ, cam, expo, stars, city, cloudOff, CUE, sm, clamp, ease, lerp };
  if (typeof module !== 'undefined') module.exports = PLAN; else window.PLAN = PLAN;
})();
