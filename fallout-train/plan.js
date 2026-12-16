// Le déroulé du clip « The train is your arm » (Fallout 3 : Broken Steel), partagé par la page (index.html)
// et la bande-son (clip/sound.mjs). Temps en secondes de clip.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PLAN = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const P = {};
  P.DUR = 22;
  P.SPEED = 2600; // px/s : la vitesse du décor du tunnel (le train reste au centre, la caméra le suit)
  P.SEG = [
    { id: 'hook', t0: 0, t1: 3.2 },     // le métro file dans le tunnel : « this train isn't a train »
    { id: 'myth', t0: 3.2, t1: 6.2 },   // la rumeur de 2015 (un PNJ sous la carte, le train en chapeau) → FALSE ; v2 : le train continue de rouler
    { id: 'reveal', t0: 6.2, t1: 13.0 },// plan technique : c'est une armure, équipée sur ton bras droit
    { id: 'camera', t0: 13.0, t1: 17.6 },// tu montes, le jeu l'équipe, une animation de caméra joue le trajet
    { id: 'end', t0: 17.6, t1: 22 },    // retour au tunnel : « You're not riding it. You're wearing it. »
  ];
  // les temps forts (les textes s'affichent d'un coup à ces instants ; le son tombe dessus)
  P.CUE = {
    horn: 0.0,
    freeze: 3.2,      // v2 : plus d'arrêt sur image, la caméra recule et montre le sous-sol pendant que le train roule
    myth: 3.35,       // la rumeur s'affiche
    stamp: 4.4,       // tampon FALSE
    wipe: 6.2,        // le plan bleu balaie l'écran
    armor: 6.55,      // « It's ARMOR. »
    fly: 7.95,        // le wagon arrive…
    snap: 8.4,        // … et se verrouille sur le bras droit
    step1: 13.15, step2: 14.15, step3: 15.15, // les 3 étapes
    back: 17.6,       // retour au tunnel
    wear: 19.3,       // « You're WEARING it. »
  };
  P.segAt = (T) => P.SEG.find((s) => T >= s.t0 && T < s.t1) ?? P.SEG[P.SEG.length - 1];
  return P;
});
