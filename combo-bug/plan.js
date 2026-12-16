// Le déroulé du clip « Combos were never supposed to exist. » (Street Fighter II, 1991), partagé par la page (index.html)
// et la bande-son (clip/sound.mjs). Temps en secondes de clip. Faits et sources : README.md.
// Gabarit « escalade » (journal/analyse-structure-2026-12-16.md) : une seule scène de combat vue en « mode debug »,
// une rangée de 8 pastilles annonce la destination dès l'image 0, puis 2 → 3 → 4 → 8 coups ; la phrase de fin tombe
// dans la dernière 1,5 s et la boucle repart sur l'image 0 (le même coup de poing, au même instant).
//
// Le combat est décrit en « images de jeu » (1 image = 1/60 s, comme sur une borne d'arcade) : chaque coup a un démarrage,
// des images actives (celles qui touchent) et une récupération. Les valeurs sont une ILLUSTRATION (le clip le dit), pas les
// données du jeu. Un coup spécial lancé pendant les images actives d'un coup normal efface sa récupération : c'est l'annulation.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.DUR = 22;
  // démarrage, actives, récupération (images de jeu) ; push = recul de l'adversaire (pixels du décor)
  P.MOVES = {
    jab: { startup: 4, active: 4, recovery: 12, reach: 24, push: 3 },
    kick: { startup: 5, active: 4, recovery: 14, reach: 28, push: 4 },
    special: { startup: 4, active: 7, recovery: 16, reach: 20, push: 0, launch: true },
  };
  // les enchaînements : [coup, image de départ]
  P.SEQ = {
    hook: [['jab', 0], ['special', 7]],
    p1: [['jab', 0], ['jab', 20], ['special', 27]],
    p2: [['jab', 0], ['jab', 12], ['kick', 24], ['special', 32]],
    p3: [['jab', 0], ['jab', 12], ['kick', 24], ['jab', 38], ['kick', 50], ['jab', 64], ['kick', 76], ['special', 89]],
  };
  // l'horloge du jeu : pour chaque passage, des points (temps du clip, image de jeu), reliés en ligne droite.
  // Une pente négative = retour en arrière (rembobinage), une pente faible = ralenti.
  const R = 24; // images de jeu par seconde de clip : le jeu tourne à 0,4× pour qu'on voie chaque coup
  P.CLOCK = [
    // l'accroche : à l'image 0 le coup de poing touche déjà (image de jeu 4,5) ; 1,94 s plus tard le combat est fini
    { seq: 'hook', k: [[0, 4.5], [1.9, 4.5 + 1.9 * R], [2.5, 4.5 + 1.9 * R], [2.95, 0]], tag: [[2.5, 2.95, 'rewind']] },
    // le ralenti ×1/8 (7,5 images de jeu par seconde), puis on rembobine
    { seq: 'hook', k: [[2.95, 0], [3.15, 0], [6.75, 27], [6.75, 27], [7.05, 0]], tag: [[3.15, 6.75, 'slow'], [6.75, 7.05, 'rewind']] },
    { seq: 'p1', k: [[7.05, 0], [10.25, 3.2 * R], [10.55, 0]], tag: [[10.25, 10.55, 'rewind']] },
    { seq: 'p2', k: [[10.55, 0], [13.65, 3.1 * R], [13.95, 0]], tag: [[13.65, 13.95, 'rewind']] },
    // le palier final : plus vite (30 images/s), puis ralenti ×0,3 sur le 8e coup
    { seq: 'p3', k: [[13.95, 0], [14.05, 0], [14.05 + 89 / 30, 89], [14.05 + 89 / 30 + 11 / 9, 100], [19.6, 100 + (19.6 - (14.05 + 89 / 30 + 11 / 9)) * 30]], tag: [[14.05 + 89 / 30, 14.05 + 89 / 30 + 11 / 9, 'slow8']] },
    // la fin : l'adversaire se relève, chacun revient à sa place ; à 21,8125 s le coup de poing de l'image 0 démarre
    { seq: 'end', k: [[19.6, 0], [22 - 4.5 / R, 0]] },
    { seq: 'hook', k: [[22 - 4.5 / R, 0], [22, 4.5]] },
  ];
  // image de jeu au temps T, et quel enchaînement
  P.clockAt = (T) => {
    for (const c of P.CLOCK) {
      const k = c.k;
      if (T < k[0][0] || T >= k[k.length - 1][0]) continue;
      for (let i = 0; i < k.length - 1; i++) {
        const [t0, g0] = k[i], [t1, g1] = k[i + 1];
        if (T >= t0 && T < t1) {
          const tag = (c.tag ?? []).find(([a, b]) => T >= a && T < b)?.[2] ?? null;
          return { seq: c.seq, g: t1 > t0 ? g0 + ((g1 - g0) * (T - t0)) / (t1 - t0) : g1, tag, seg: c };
        }
      }
    }
    return { seq: 'hook', g: 4.5, tag: null };
  };
  // les coups qui touchent : image de jeu du contact
  P.hitsOf = (seq) => (P.SEQ[seq] ?? []).map(([m, s]) => ({ move: m, g: s + P.MOVES[m].startup }));
  // l'instant (temps du clip) de chaque coup qui touche en marche avant (pour le son et les vérifications)
  P.hitTimes = () => {
    const out = [];
    for (const c of P.CLOCK) {
      if (!P.SEQ[c.seq]) continue;
      const k = c.k;
      for (let i = 0; i < k.length - 1; i++) {
        const [t0, g0] = k[i], [t1, g1] = k[i + 1];
        if (g1 <= g0 || t1 <= t0) continue;
        P.hitsOf(c.seq).forEach((h, n) => {
          if (h.g >= g0 && h.g < g1) out.push({ T: t0 + ((h.g - g0) * (t1 - t0)) / (g1 - g0), seq: c.seq, n: n + 1, move: h.move, slow: (g1 - g0) / (t1 - t0) < 20 });
        });
      }
    }
    // le coup de l'image 0 (déjà touché à T = 0) : on le joue à 0
    if (!out.some((h) => h.T < 0.05)) out.unshift({ T: 0, seq: 'hook', n: 1, move: 'jab', slow: false });
    return out.filter((h) => h.T < P.DUR - 0.05).sort((a, b) => a.T - b.T);
  };
  P.CUE = {
    strip0: 3.0, strip1: 10.45,  // la frise des images
    bug: 8.75, keep: 9.55,       // « BUG? » puis le tampon « KEEP »
    max: 12.45,                  // le plafond « MAX? » après la 4e pastille
    shatter: null,               // calculé : le 5e coup du palier final
    eight: null,                 // calculé : le 8e coup
    off0: 20.6, off1: 21.4,      // les pastilles s'éteignent une à une
    getup0: 19.75, getup1: 20.55, walk0: 20.45, walk1: 21.65,
  };
  const p3 = P.hitTimes().filter((h) => h.seq === 'p3');
  P.CUE.shatter = p3[4].T;
  P.CUE.eight = p3[7].T;
  // les textes (≤ 6 mots à la fois), [début, fin, ligne 1, ligne 2, mot surligné]
  P.TEXT = [
    [0, 3.4, 'Combos were never', 'supposed to exist.', 'never'],
    [3.4, 7.1, 'The punch', 'never finished.', 'never finished.'],
    [7.1, 10.6, 'Found by accident,', 'during a bug check.', 'by accident,'],
    [10.6, 14.0, 'They thought', '4 hits was the max.', '4 hits'],
    [14.0, 18.6, 'Then they', 'found 8.', '8.'],
    [18.6, 20.5, 'So they', 'kept it.', 'kept it.'],
    [20.5, 22.0, 'Every combo since', 'started here.', 'started here.'],
  ];
  P.SEG = [
    { id: 'hook', t0: 0, t1: 2.95 },
    { id: 'slowmo', t0: 2.95, t1: 7.05 },
    { id: 'p1', t0: 7.05, t1: 10.55 },
    { id: 'p2', t0: 10.55, t1: 13.95 },
    { id: 'p3', t0: 13.95, t1: 18.55 },
    { id: 'kept', t0: 18.55, t1: 20.5 },
    { id: 'end', t0: 20.5, t1: 22 },
  ];
  return P;
});
