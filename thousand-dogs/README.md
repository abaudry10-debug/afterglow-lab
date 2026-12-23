# extra-63-T-thousand-dogs : « 1,000 dogs. 1 survivor. Pick your color. »

26,5 s, 1080×1920, 30 i/s. Fichier : `export/extra-63-T-thousand-dogs.mp4`.
Concept proposé par Claude, validé par l'auteur le 23/12 (« fait très très beau pour le visuel », priorité : que ça marche sur YouTube Shorts).

## Le principe
- 1 000 petits Pixel de 8 couleurs (125 chacune) traversent un parcours qui s'effondre derrière eux, du plein jour au-dessus des nuages jusqu'à la nuit dans un volcan.
- 0 s : toute la foule de face, « Pick your color. » · 0,5 s : premières dalles qui lâchent · 4 s : bras tournants et marteaux · 10 s : poutres et boulets · 13,5 s : paliers au-dessus de la lave qui monte · 18,5 s : 61 hexagones qui tombent · 22,7 s : duel au ralenti · 25 s : le gagnant · 25,6 s : les autres retombent du ciel, on recommence.
- Restants : 1 000 → 825 (4 s) → 475 (8 s) → 92 (12 s) → 52 (16 s) → 19 (20 s) → 2 (22,8 s) → 1. **Les 8 couleurs sont encore en jeu jusqu'à 21,3 s** : presque personne n'a de raison de partir avant.
- La fin : la dalle du rouge tombe, il saute sur celle du bleu et le pousse dans la lave.

## Ce qui est vrai, ce qu'il ne faut pas affirmer
- La course est vraiment simulée (`sim.js`, 60 pas par seconde) : aucun gagnant écrit, la couleur n'influence rien, tous les chiens suivent les mêmes règles.
- **Mais la course montrée a été choisie** parmi 300 pour son suspense (duel entre deux couleurs bien distinctes, couleurs en jeu longtemps). Ne pas écrire « première prise » ni « au hasard, sans sélection ».
- Les deux dernières dalles sont toujours les mêmes ; laquelle tombe est tirée au sort.

## Hypothèse testée
Un enjeu personnel choisi dès la 1re seconde (sa couleur) + un résultat connu seulement dans les 1,5 dernières secondes : fin ≥ 35 % (S5), perte 4→7 s ≤ 15 points (C4), et nettement plus de commentaires que la médiane (0,0 pour 1 000 vues).
Veille : « physics simulation game » est **ouvert** (relevé du lundi). Risque : le genre « course à élimination » est très copié ; nous misons sur l'image et l'ampleur.

## Fichiers
`sim.js` (parcours, chiens, événements) · `plan.js` (graine, ralenti, caméra, lumière du jour à la nuit) · `meshes.js` (Pixel jouet, dalles, obstacles, volcan) · `shaders.js` (vernis, nuages volumétriques, lave, occlusion) · `engine.js` · `ui.js` · `scan.js` (cherche les courses serrées) · `clip/` (tournage, son, montage).

## Refaire le clip, ou un nouvel épisode
    node thousand-dogs/scan.js 5001 300            # d'autres courses ; mettre la graine choisie dans plan.js (SEED)
    node thousand-dogs/clip/render.cjs 4 0.4 5     # brouillon, 1 image sur 5, ~1 min
    node thousand-dogs/clip/render.cjs 4 1.5       # tournage, ~11 min, reprend là où il s'est arrêté
    node thousand-dogs/clip/make-clip.mjs          # son + montage → export/
Tout changement dans `sim.js` change toutes les courses : refaire `scan.js`. Son pas écouté par Claude (vérifié par mesures).
