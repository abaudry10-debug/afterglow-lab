// Le déroulé du clip « Every GTA map. To scale. » (2001 → GTA 6), partagé par la page (index.html) et la bande-son
// (clip/sound.mjs). Temps en secondes de clip. D'où viennent les surfaces : README.md (« Ce qui est vérifié »).
// Gabarit « escalade » (journal/analyse-structure-2026-12-16.md) : la destination (GTA 6) est montrée à l'image 0,
// puis une seule plongée et un seul dézoom continu, chaque carte plus grande que la précédente (sauf GTA 4 : le retournement),
// la jauge des années montre où on va, la phrase de fin tombe dans la dernière 1,5 s et la boucle repart sur l'image 0.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.DUR = 24;
  const V = 75.84;
  // km² : Insider Gaming (B. Maddock, 2023) pour GTA 3 à GTA 5 ; GTA 6 : « roughly twice the size of GTA 5 » (Rockstar,
  // via Edge, octobre 2026) → 2 × GTA 5, marqué ≈ partout ; RDR2 : ~29 mi² (ScreenRant), ≈ 75 km².
  P.MAPS = [
    { id: 'gta3', name: 'GTA 3', year: 2001, km2: 8.12, t: 2.0, color: '#7dd3fc', seed: 3 },
    { id: 'vc', name: 'VICE CITY', year: 2002, km2: 9.11, t: 4.0, color: '#f472b6', seed: 11 },
    { id: 'sa', name: 'SAN ANDREAS', year: 2004, km2: 38.2, t: 5.5, color: '#fbbf24', seed: 7 },
    { id: 'gta4', name: 'GTA 4', year: 2008, km2: 16.14, t: 8.3, color: '#a5b4fc', seed: 14 },
    { id: 'gta5', name: 'GTA 5', year: 2013, km2: V, t: 10.7, color: '#34d399', seed: 2 },
    { id: 'gta6', name: 'GTA 6', year: 2026, km2: 2 * V, t: 13.9, color: '#ff7a59', seed: 20, approx: true },
  ];
  P.RDR2 = { id: 'rdr2', name: 'RDR2', year: 2018, km2: 75, color: '#c084fc', seed: 13, approx: true };
  P.CUE = {
    dive0: 0.45, dive1: 1.9,   // la plongée de GTA 6 jusqu'à GTA 3 (les cartes « se rembobinent »)
    x4: 5.95,                  // « ×4 in 2 years »
    smaller: 8.75,             // « Smaller?! »
    x2: 11.15,                 // « ×2 San Andreas »
    ask: 13.35,                // « And GTA 6? »
    twice: 14.35,              // « ≈ 2× GTA 5 »
    combo: 17.4,               // GTA 4 + GTA 5 + RDR2 entrent dans GTA 6
    combo4: 17.75, combo5: 18.35, comboR: 18.95, // l'arrivée de chaque carte
    comboTxt: 19.5,            // « nearly … combined »
    back: 21.9,                // les trois cartes repartent, l'image revient à l'image 0
    end: 22.45,                // « 25 years: ≈ ×19 »
    loop: 23.35,               // le texte de l'accroche revient : raccord avec l'image 0
  };
  P.SEG = [
    { id: 'hook', t0: 0, t1: 2.0 },
    { id: 'climb', t0: 2.0, t1: 17.4 },
    { id: 'combo', t0: 17.4, t1: 21.9 },
    { id: 'end', t0: 21.9, t1: 24 },
  ];
  P.segAt = (T) => P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG[P.SEG.length - 1];
  P.RATIO = (2 * V) / 8.12; // ≈ 18,7 → « ≈ ×19 »
  return P;
});
