# extra-60-A-every-hit : « Every hit, Opus 5.6 makes this boss scarier. »

24,0 s, 1080×1920, 30 i/s, boucle (Pixel est en plein bond à la dernière image comme à la première). Fichier : `export/extra-60-A-every-hit.mp4`.
Suite de `every-jump` (44,9 K vues Instagram en un après-midi, 22/12). Concept proposé par Claude, validé par l'auteur le 22/12, avec deux exigences : rester jusqu'au bout, et que ce soit beau.

## Le principe
- Pixel frappe un cube gris (« BOSS, 20 HP »). Un coup par seconde : chaque coup enlève 1 HP, le boss grandit et passe à la version suivante.
- 1 cube · 2 couleur · 3 yeux en colère · 4 pixel art · 5 repaire · 6 3D · 7 lumière · 8 vrai corps · 9 écailles · 10 cornes et crocs · 11 ailes · 12 vrai monde ·
  13 éclipse · 14 lave · 15 cœur en fusion · 16 feu · 17 fumée et braises · 18 ruines · 19 orage · 20 forme finale.
- 19e coup : tout s'éteint pendant une seconde, deux yeux s'ouvrent (« VERSION 20 / 20 ??? »), puis l'éclair révèle le dragon géant. Pixel saute dans sa gueule, tout éclate, et le cube gris retombe : retour à l'image 0.
- **Comment les versions ont été faites** : par Claude Opus 5.6, en couches dans le même code (versions 1 à 5 ensemble, 6 à 20 ensemble, puis réglages). Ce ne sont pas 20 séances : ne pas l'affirmer dans les textes.
  Chaque version se voit seule : `index.html?v=9&t=9.2`.

## Pourquoi cette forme
- La barre de vie est une fin annoncée : on voit dès l'image 0 combien de coups il reste (C2, C5 de `journal/enseignements.md`), sans aucune coupe à 4–7 s (C4).
- **Hypothèse testée** : un compte à rebours (20 HP → 0) avec une révélation cachée juste avant la fin garde plus de monde à la dernière seconde (S5, C6) que la progression simple de `every-jump`.
  À comparer : rétention à 18,5 s (le noir) et à 22 s, contre `every-jump` au même âge.

## Fichiers
`plan.js` (coups, tailles, caméra) · `dragon.js` (sculpture du dragon : champ de distances → maillage, os, ailes, version en cubes) · `world.js` (décor) · `flat.js` (versions 1 à 5) ·
`shaders.js` (matières, éclipse, lave, feu) · `gl.js` (outils, repris de every-jump) · `engine.js` (animation, particules, passes) · `ui.js` (textes, barre de vie) · `clip/` (tournage, son, montage).

## Refaire le clip
    node every-hit/clip/render.cjs 4 1.5     # ~5 min, reprend là où il s'est arrêté (vider film/every-hit/frames après un changement)
    node every-hit/clip/make-clip.mjs        # son + montage → export/
Son écrit en code (120 BPM, ré mineur) : des bips, puis une couche par coup, le silence dans le noir, tout l'orchestre pour la forme finale. Pas écouté par Claude (vérifié par mesures).
