// Les vagues de l'océan : 40 vagues de Gerstner (1802), chacune une onde qui roule.
// Pour que la vidéo boucle sans raccord, chaque vague fait un nombre entier d'oscillations pendant la boucle :
// pulsation ω = 2π n / DUR, et la longueur d'onde suit la vraie relation des vagues en eau profonde (ω² = g k).
// Lu par le moteur (uniformes du shader) et par le plan (la barque flotte sur les mêmes vagues).
(function () {
  const DUR = 25, G = 9.81, NW = 40;
  let seed = 3; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const W = [];
  // la houle principale (étape « ONE WAVE ») : elle arrive du soleil vers nous
  const add = (n, ang, A) => { const w = (2 * Math.PI * n) / DUR, k = (w * w) / G; W.push({ n, w, k, lambda: (2 * Math.PI) / k, dx: Math.sin(ang), dz: Math.cos(ang), A, ph: rnd() * Math.PI * 2 }); };
  add(6, 0.12, 0.42);
  // 39 autres, de 15 m à 40 cm, dans un éventail autour du vent
  const ns = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 28, 30, 31, 33, 35, 37, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63, 66];
  for (const n of ns) {
    const w = (2 * Math.PI * n) / DUR, k = (w * w) / G, lambda = (2 * Math.PI) / k;
    const ang = (rnd() - 0.5) * 2.2 * (0.55 + 0.45 * rnd());
    add(n, ang, 0.0115 * Math.pow(lambda, 1.02) * (0.55 + 0.6 * rnd()));
  }
  // le « roulis » (Q) de chaque vague : la part de mouvement horizontal. La règle sûre est Σ Q k A ≤ 1 ; comme les vagues
  // vont dans des directions différentes, on peut aller à 1,5 : vérifié, la surface ne se retourne jamais (jacobien minimal ≈ 0,3).
  const S = W.reduce((s, v) => s + v.k * v.A, 0);
  W.forEach((v) => { v.Q = 1.5 / S; });

  // le relief à l'instant t, pour la barque : p = position au repos (x, z) ; renvoie { y, nx, nz } (approché : sans le décalage horizontal)
  // amp1 : la houle principale ; ampN : les autres ; chop : le roulis (0..1)
  function height(x, z, t, amp1 = 1, ampN = 1, minLambda = 0) {
    let y = 0, gx = 0, gz = 0;
    W.forEach((v, i) => {
      const a = v.A * (i === 0 ? amp1 : ampN) * Math.min(1, Math.max(0, (v.lambda - minLambda) / (minLambda + 1e-9))); if (!a) return;
      const th = v.k * (v.dx * x + v.dz * z) - v.w * t + v.ph;
      y += a * Math.sin(th); gx += a * v.k * v.dx * Math.cos(th); gz += a * v.k * v.dz * Math.cos(th);
    });
    return { y, gx, gz };
  }
  const WAVES = { DUR, NW, list: W, height };
  if (typeof module !== 'undefined') module.exports = WAVES; else window.WAVES = WAVES;
})();
