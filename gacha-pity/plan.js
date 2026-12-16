// Le déroulé du clip « You're not unlucky. You're being counted. » (la pity des gachas, Genshin Impact),
// partagé par la page (index.html) et la bande-son (clip/sound.mjs). Temps en secondes de clip.
// Les chiffres sont dans P.ODDS ; d'où ils viennent : README.md (« Ce qui est vérifié »).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.DUR = 23;
  P.ODDS = {
    base: 0.006,      // OFFICIEL : probabilité de base d'un 5★ par vœu (bannière personnage), affichée dans le jeu
    consolidated: 0.016, // OFFICIEL : probabilité « consolidée » (garantie comprise)
    hard: 90,         // OFFICIEL : un 5★ au plus tard au 90e vœu
    soft: 74,         // DONNÉES DE JOUEURS : la chance monte à partir du 74e vœu (Cgg, ~25 M de vœux, 2021)
    step: 0.06,       // DONNÉES DE JOUEURS : +6 points par vœu à partir de là
  };
  // chance d'un 5★ au n-ième vœu sans 5★ (le modèle des joueurs, qui retombe bien sur les 1,6 % officiels : README)
  P.chance = (n) => (n >= P.ODDS.hard ? 1 : n < P.ODDS.soft ? P.ODDS.base : P.ODDS.base + P.ODDS.step * (n - P.ODDS.soft + 1));
  P.SEG = [
    { id: 'hook', t0: 0, t1: 3.2 },        // le compteur de pity monte : « You're not unlucky. You're being counted. »
    { id: 'official', t0: 3.2, t1: 7.4 },  // la chance officielle : 0,6 % par vœu, une ligne au ras du sol ; 167 vœux en moyenne ?
    { id: 'ramp', t0: 7.4, t1: 12.4 },     // à partir du 74e vœu la ligne grimpe (+6 % par vœu) jusqu'à 100 % au 90e
    { id: 'players', t0: 12.4, t1: 18.4 }, // 100 000 joueurs simulés : l'histogramme ; 62 vœux en moyenne, pas 167
    { id: 'end', t0: 18.4, t1: 23 },       // « It's not just luck. It's a countdown. » + question en commentaire
  ];
  P.CUE = {
    odds: 3.3,        // « 0.6% » s'affiche
    line0: 3.2, line1: 7.4, // v2 : la ligne plate se trace au rythme du compteur de l'accroche (vœu 36 → 73), sans coupure
    wait: 5.55,       // « …you'd wait 167 pulls on average »
    climb0: 7.75,     // la ligne commence à grimper (vœu 74)…
    climb1: 10.25,    // … et touche 100 % (vœu 90)
    player: 8.6,      // étiquette « measured by players »
    guar: 10.35,      // « GUARANTEED » (officiel)
    hist0: 12.65, hist1: 15.2, // l'histogramme se remplit
    avg: 15.55,       // la moyenne : 62 vœux
    zone: 16.75,      // 64 % entre 74 et 90 + 1,6 % officiel
    gold: 18.9,       // le compteur arrive à 90 : éclat doré
    countdown: 19.55, // « It's a COUNTDOWN. »
    ask: 20.9,        // « What's your worst pity? »
    reset: 22.45,     // la jauge se vide : la fin raccorde au début (pity 0)
  };
  P.segAt = (T) => P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG[P.SEG.length - 1];
  // le compteur de l'accroche : un vœu toutes les HOOK_RATE s
  P.HOOK_RATE = 1 / 11;
  P.HOOK_N1 = Math.min(89, Math.floor(3.2 / P.HOOK_RATE) + 1); // le compteur à la fin de l'accroche (36)
  return P;
});
