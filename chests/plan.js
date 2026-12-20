// Le déroulé du clip « Always SWITCH chests. » (le problème de Monty Hall, en coffres de jeu),
// partagé par la page (index.html) et la bande-son (clip/music.mjs).
// 1 000 vraies parties tirées au hasard (graine fixe, voir README) : 3 coffres, 1 seul plein ;
// le joueur en choisit un, l'hôte ouvre un coffre VIDE parmi les deux autres,
// le joueur du haut garde son coffre (STAY), celui du bas change (SWITCH). Exactement un des deux gagne chaque partie.
// 120 à la noire : un temps = 0,5 s ; 48 temps = 24 s.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.BPM = 120; P.BEAT = 60 / P.BPM; P.DUR = 24; P.FPS = 30;
  P.NGAMES = 1000;
  P.SEED = 638; // choisie par P.findSeed() (voir README), écrite ici pour que tout le monde rejoue les mêmes parties

  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // une partie : où est le butin, quel coffre on choisit, lequel l'hôte ouvre (toujours un vide, jamais le nôtre)
  P.games = (seed) => {
    const r = mulberry(seed), G = [];
    let stay = 0, sw = 0;
    for (let i = 0; i < P.NGAMES; i++) {
      const loot = Math.floor(r() * 3), pick = Math.floor(r() * 3);
      let host;
      if (pick === loot) { const o = [0, 1, 2].filter((c) => c !== pick); host = o[Math.floor(r() * 2)]; }
      else host = 3 - pick - loot;
      const other = 3 - pick - host; // le coffre où va celui qui change
      const stayWins = pick === loot;
      if (stayWins) stay++; else sw++;
      G.push({ i, loot, pick, host, other, stayWins, stay, sw });
    }
    return G;
  };
  // la graine : la première où STAY gagne les 3 premières parties (le doute du début), où SWITCH repasse devant
  // avant la 10e, et où le total des 1 000 parties est le plus proche des 2/3 parmi les graines 1 à 4 000 qui le font
  P.findSeed = () => {
    let best = null;
    for (let s = 1; s <= 4000; s++) {
      const G = P.games(s);
      if (!(G[0].stayWins && G[1].stayWins && G[2].stayWins)) continue;
      if (!(G[9].sw > G[9].stay)) continue;
      const d = Math.abs(G[999].sw - 666.67);
      if (!best || d < best.d) best = { s, d, sw: G[999].sw };
    }
    return best;
  };

  // ---------- le nombre de parties jouées à l'instant T (continu) ----------
  // 0–2 s : partie 1 ; 2–5 s : parties 2 et 3 ; 5–15 s : accélération exponentielle jusqu'à la 100e ;
  // 15–19 s : l'explication, les parties continuent au compteur (100 → 400) ; 19–22 s : 400 → 1 000 ; 22–24 s : le résultat.
  const K = 0.387, R0 = 0.8;
  const expPart = (u) => (R0 / K) * (Math.exp(K * u) - 1);
  const E10 = expPart(10);
  P.played = (T) => {
    if (T < 2) return T / 2;
    if (T < 5) return 1 + (T - 2) / 1.5;
    if (T < 15) return 3 + (97 * expPart(T - 5)) / E10;
    if (T < 19) return 100 + 300 * (T - 15) / 4;
    if (T < 22) { const u = (T - 19) / 3; return 400 + 600 * (u * u * (3 - 2 * u) * 0.5 + u * 0.5); }
    return 1000;
  };
  // durée (s) de la partie en cours à l'instant T (pour savoir si on peut en montrer les étapes)
  P.rate = (T) => (P.played(T + 0.01) - P.played(T - 0.01)) / 0.02;
  // l'instant où la partie n commence (n = 0 … 999)
  P.startOf = (n) => { let a = 0, b = 22; for (let k = 0; k < 50; k++) { const m = (a + b) / 2; if (P.played(m) < n) a = m; else b = m; } return b; };

  // les étapes d'une partie (fractions de sa durée) : choix, l'hôte ouvre un vide, STAY garde / SWITCH change, on ouvre
  P.PH = { pick: 0, host: 0.28, decide: 0.5, reveal: 0.7 };
  P.TEACH = [15, 19];
  P.FINAL = 22;
  return P;
});
