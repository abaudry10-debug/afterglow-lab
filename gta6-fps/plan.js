// Le déroulé du clip « Why can't GTA 6 run at 60 FPS? », partagé par la page (index.html) et la bande-son (clip/sound.mjs).
// Temps en secondes de clip. Ce qui est vérifié et d'où ça vient : README.md (« Ce qui est vérifié »).
// Les tailles des blocs (P.BLOCKS) sont une ILLUSTRATION : Rockstar ne publie pas ce découpage, l'écran le dit.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.DUR = 22;
  P.MS60 = 1000 / 60; // 16,7 ms : le temps d'une image à 60 i/s (calcul)
  P.MS30 = 1000 / 30; // 33,3 ms : à 30 i/s
  // ILLUSTRATION (pas des mesures) : ce que le processeur doit faire à chaque image pour faire vivre la ville
  P.BLOCKS = [
    { id: 'traffic', label: 'TRAFFIC', ms: 7.0, color: '#ff4f79' },
    { id: 'crowds', label: 'CROWDS', ms: 6.0, color: '#ffa41b' },
    { id: 'physics', label: 'PHYSICS', ms: 6.0, color: '#14b8a6' },
    { id: 'world', label: 'WORLD', ms: 6.5, color: '#6d5efc' },
  ];
  P.PRO_SPEEDUP = 0.93; // ILLUSTRATION : « slightly better » (Rockstar), pas un chiffre mesuré
  P.SEG = [
    { id: 'hook', t0: 0, t1: 3.0 },     // ville pleine, barre rouge au-delà de 16,7 ms : « Why can't GTA 6 run at 60 FPS? »
    { id: 'budget', t0: 3.0, t1: 7.0 }, // 60 i/s = 16,7 ms par image ; ville vide ; « …to run the whole city »
    { id: 'fill', t0: 7.0, t1: 13.6 },  // la ville se remplit, chaque couche ajoute un bloc ; dépasse 16,7 ; tient dans 33,3
    { id: 'pro', t0: 13.6, t1: 17.6 },  // PS5 Pro : GPU bien plus fort (ombres en lancer de rayons), processeur à peine plus rapide
    { id: 'end', t0: 17.6, t1: 22 },    // la citation de Rockstar, puis « 60 FPS or a living city? »
  ];
  P.CUE = {
    notEven: 1.35,     // « Not even on PS5 Pro. »
    ms: 3.25,          // « 16.7 ms » s'affiche
    sweep0: 3.6,       // la tête de lecture balaie l'image (une image toutes les 16,7 ms, montrée au ralenti)
    city: 5.15,        // « …to run the whole city. »
    traffic: 7.25, crowds: 8.55, physics: 9.85, world: 11.65, // les blocs poussent (0,5 s chacun)
    over: 10.35,       // « 60 FPS » barré : la barre a dépassé 16,7 ms
    fit: 12.45,        // « 30 FPS » validé : tout tient dans 33,3 ms
    gpu: 13.85,        // la jauge GPU grimpe, les ombres apparaissent
    cpu: 15.45,        // la jauge CPU grimpe à peine
    shrink0: 15.9, shrink1: 16.5, // la barre raccourcit un peu… et dépasse toujours
    still: 16.7,       // « Still too much city. »
    quote: 17.75,      // la phrase de Rockstar
    ask: 20.0,         // « 60 FPS or a living city? »
  };
  P.GROW = 0.5;
  // v2 (16/12, analyse de rétention : la falaise de 4–7 s) : la ville reste pleine pendant le budget et ne se vide qu'à la fin,
  // couche par couche (monde, physique, foule, circulation), juste avant de se reremplir
  P.STRIP = { world: 6.2, physics: 6.35, crowds: 6.5, traffic: 6.65 };
  P.budgetVis = (id, T) => 1 - Math.min(1, Math.max(0, (T - P.STRIP[id]) / 0.2));
  P.segAt = (T) => P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG[P.SEG.length - 1];
  return P;
});
