// « Same game. 50 years of graphics. » — tout ce que la page et le son partagent :
// la chronologie du clip, le niveau, la course de Pixel (le chien robot de Vesper), les os, les portes d'année.
// Unités : 1 case = la taille de Pixel. x vers la droite (le sens de la course), y vers le haut, z vers le spectateur.
// Utilisé tel quel par la page (window.WORLD) et par Node (clip/make-audio.mjs).
(function (root) {
  const W = {};
  W.DUR = 24.6;          // durée du clip (s) ; la fin raccorde au début
  W.BPM = 120;           // 1 temps = 0,5 s, 1 mesure = 2 s, 1 époque = 2 mesures
  W.SPEED = 4;           // cases par seconde (une croche = une case)
  W.G = 13.3;            // gravité (cases/s²)
  W.T_RUN = 2.6;         // instant du clip où la course commence (L = 0, 1976)
  W.FF = 2.0;            // l'ouverture montre la fin (2026) jusqu'ici, puis rembobinage jusqu'à T_RUN
  W.L_LOOP = W.DUR - W.T_RUN; // 22 : la course au moment où le clip boucle

  // les époques : leurs instants dans le clip et la porte qui y mène
  W.ERAS = [
    { id: 0, year: '1976', label: '1-BIT', t0: 2.6, gate: null },
    { id: 1, year: '1985', label: '8-BIT', t0: 6.6, gate: 16 },
    { id: 2, year: '1991', label: '16-BIT', t0: 10.6, gate: 32 },
    { id: 3, year: '1996', label: '3D', t0: 14.6, gate: 48 },
    { id: 4, year: '2026', label: 'TODAY', t0: 18.6, gate: 64 },
  ];
  W.WAVE = 0.5; // durée de la vague qui change d'époque (s)

  // L (temps de course, s) à l'instant T du clip ; null pendant le rembobinage
  W.runTime = (T) => (T < W.FF ? W.L_LOOP + T : T >= W.T_RUN ? T - W.T_RUN : null);
  // l'époque affichée à l'instant T (hors rembobinage) et l'avancée de la vague (0..1, 1 = finie)
  W.eraAt = (T) => {
    if (T < W.FF) return { era: 4, prev: 4, wave: 1 };
    let e = 0;
    for (const E of W.ERAS) if (T >= E.t0) e = E.id;
    const w = e > 0 ? (T - W.ERAS[e].t0) / W.WAVE : 1;
    return { era: e, prev: w < 1 ? e - 1 : e, wave: Math.min(1, Math.max(0, w)) };
  };

  // ---------- le niveau ----------
  // plateformes : { x0, x1, h } (le dessus est à la hauteur h ; dessous, un pilier qui descend dans l'eau)
  const P = [];
  for (let k = 0; k < 5; k++) {
    const X = 16 * k;
    P.push({ x0: k === 0 ? -14 : X - 2.4, x1: X + 4.6, h: 0 });
    P.push({ x0: X + 7.4, x1: X + 13.6, h: 1 });
  }
  // le final (2026) : sol, deux pierres qui montent, le grand saut vers le soleil, l'île d'arrivée
  P.push({ x0: 77.6, x1: 83.6, h: 0 });
  P.push({ x0: 84.6, x1: 86.0, h: 1, stone: true });
  P.push({ x0: 87.2, x1: 89.3, h: 2, stone: true });
  P.push({ x0: 93.3, x1: 108, h: 1 });
  P.push({ x0: 110.5, x1: 116, h: 0 });
  P.push({ x0: 118.5, x1: 126, h: 1 });
  P.push({ x0: 128.5, x1: 140, h: 2 });
  W.PLATFORMS = P;
  W.WATER = -4; // niveau de la mer (le bas des piliers)

  // les sauts de Pixel : { xa, xb, ya, yb } (paraboles de même gravité, vitesse horizontale constante)
  const J = [];
  for (let k = 0; k < 5; k++) {
    const X = 16 * k;
    J.push({ xa: X + 4, xb: X + 8, ya: 0, yb: 1, kind: 'jump' });         // le trou, avec les os au sommet
    J.push({ xa: X + 10, xb: X + 13, ya: 1, yb: 1, kind: 'hop' });        // par-dessus la bestiole
    J.push({ xa: X + 13.4, xb: X + 15.6, ya: 1, yb: 0, kind: 'drop' });  // petit bond du rebord
  }
  J.push({ xa: 83, xb: 85, ya: 0, yb: 1, kind: 'hop' });
  J.push({ xa: 85.8, xb: 88, ya: 1, yb: 2, kind: 'hop' });
  J.push({ xa: 89, xb: 94, ya: 2, yb: 1, kind: 'leap' });                 // le grand saut (l'ouverture du clip)
  for (const j of J) {
    j.d = (j.xb - j.xa) / W.SPEED;
    j.v0 = (j.yb - j.ya) / j.d + (W.G * j.d) / 2;
  }
  W.JUMPS = J;

  // os à ramasser : 3 en arc dans chaque grand saut, 4 dans le saut final (une croche chacun : ils sonnent en rythme)
  const B = [];
  const yOn = (x) => W.dog(x / W.SPEED).y + 0.55;
  for (let k = 0; k < 5; k++) for (const dx of [5, 6, 7]) B.push({ x: 16 * k + dx });
  for (const x of [90, 91, 92, 93]) B.push({ x });
  // bestioles (une par époque, sur la marche) : Pixel saute par-dessus
  W.BUGS = [0, 1, 2, 3, 4].map((k) => ({ x: 16 * k + 11.5, h: 1 }));
  // portes d'année
  W.GATES = W.ERAS.filter((e) => e.gate !== null).map((e) => ({ x: e.gate, year: e.year, era: e.id }));

  // ---------- la course ----------
  // hauteur du sol sous x (null au-dessus du vide)
  W.groundAt = (x) => {
    for (const p of P) if (x >= p.x0 && x < p.x1) return p.h;
    return null;
  };
  // état de Pixel au temps de course L : position des pattes, vitesse, en l'air ou pas
  W.dog = (L) => {
    const x = L * W.SPEED;
    for (const j of J) {
      if (x >= j.xa && x < j.xb) {
        const t = (x - j.xa) / W.SPEED;
        const y = j.ya + j.v0 * t - (W.G * t * t) / 2;
        return { x, y, vy: j.v0 - W.G * t, air: true, jump: j, t };
      }
    }
    const g = W.groundAt(x);
    return { x, y: g ?? 0, vy: 0, air: false };
  };
  // hauteur de référence pour la caméra : le sol « visé » (moyenné pour que la caméra glisse)
  const ref = (x) => {
    for (const j of J) if (x >= j.xa && x < j.xb) return j.yb;
    return W.groundAt(x) ?? 0;
  };
  W.camHeight = (L) => {
    const x = L * W.SPEED;
    let s = 0;
    const n = 24;
    for (let i = 0; i < n; i++) s += ref(x - 3 + (6 * (i + 0.5)) / n);
    return s / n;
  };

  for (const b of B) b.y = yOn(b.x);
  W.BONES = B;
  // nombre d'os ramassés au temps de course L
  W.score = (L) => B.filter((b) => b.x <= L * W.SPEED).length;

  // ---------- les événements (pour le son) ----------
  // en temps de course L ; le son les replace dans le clip (ouverture, rembobinage)
  const ev = [];
  for (const j of J) {
    ev.push({ L: j.xa / W.SPEED, type: 'jump', kind: j.kind });
    ev.push({ L: j.xb / W.SPEED, type: 'land', kind: j.kind });
  }
  B.forEach((b, i) => {
    // rang dans la série (pour monter la note)
    const k = b.x >= 89 ? b.x - 90 : (b.x % 16) - 5;
    ev.push({ L: b.x / W.SPEED, type: 'bone', n: k });
  });
  for (const g of W.GATES) ev.push({ L: g.x / W.SPEED, type: 'gate', era: g.era });
  ev.sort((a, b) => a.L - b.L);
  W.EVENTS = ev;

  root.WORLD = W;
  if (typeof module !== 'undefined') module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
