# extra-76-A-every-strike : « Every strike, Opus 5.6 makes the lightning more real. »

28,0 s, 1080×1920, 30 i/s, boucle (le blanc de la dernière salve se casse en gros carrés : retour au premier plan gris). Fichier : `export/extra-76-A-every-strike.mp4`.
Demande de l'auteur (25/12) : « exactement le même concept » que l'explosion en code (`every-bomb`), avec un éclair qui devient de plus en plus réaliste.
Aucun Blender, aucune image, aucune vidéo, aucun son extérieur.

## Le principe
- Pixel lève la tête et hurle, la foudre tombe sur un érable. Un éclair par seconde, pile sur la musique : l'image se déchire de part et d'autre de l'éclair et laisse voir la version suivante, éclair **et** décor.
- 1 pixels gris · 2 couleur · 3 un héros · 4 pixel art · 5 un monde en 16 bits · 6 3D à plat · 7 lumière et ombres · 8 fourches · 9 montagnes · 10 un vrai arbre · 11 halo · 12 herbe ·
  13 nuages d'orage · 14 vraie physique de l'éclair · 15 pluie · 16 coucher de soleil · 17 la plaine inondée qui reflète · 18 étincelles · 19 nuit · 20 le ralenti.
- La fin : coupure de courant, un orage géant s'allume de l'intérieur, « ??? ». La pluie se fige, le traceur descend branche par branche, l'arbre et les oreilles de Pixel lancent leurs propres étincelles vers le haut.
  La lumière d'abord, le tonnerre 0,75 s après, les éclairs rampent sous les nuages, puis cinq coups d'un seul coup : tout devient blanc.
- **Comment les versions ont été faites** : par Claude Opus 5.6, en couches dans le même code (1 à 5 ensemble, 6 à 20 ensemble, puis réglages). Ce ne sont pas 20 séances : ne pas l'affirmer dans les textes.

## Pourquoi cette forme
- Une barre de 20 traits annonce la fin dès la première seconde (C2, C5 de `journal/enseignements.md`), aucune coupe à 4–7 s (C4), le début est volontairement laid et très lisible (A6, retour de l'auteur sur le bouclier).
- **Hypothèse testée** : une attente qui se voit avancer (le traceur qui descend pendant 1,5 s vers l'arbre, compteur « 20 ??? ») retient mieux avant le bouquet final qu'un silence immobile.
  À comparer : la perte entre 19,5 s et 22,5 s ici, contre 19,5 s et 21,9 s d'`every-bomb` (silence), au même âge et sur la même plateforme.

## Comment ça marche
- `render/` : un moteur d'image écrit pour ce clip (C++ et ISPC, sur le processeur). Lancer de rayons de l'herbe, de l'arbre, de l'eau, de Pixel et des montagnes ; nuages en volume éclairés par les éclairs ; reflet exact dans l'eau et ronds de pluie. La recherche « quel triangle touche ce rayon » vient de la bibliothèque libre Embree ; tout le reste est écrit ici.
  - `bolt.h` : l'éclair. À partir de la version 14, toutes les pointes avancent en même temps ; les charges déjà posées les repoussent, le sol les attire, l'air ajoute du hasard, et une pointe se divise de temps en temps (le principe du « traceur par pas » des vrais éclairs, simplifié).
  - `scene.h` : l'érable (les branches poussent vers la lumière), l'herbe pliée par le vent, les montagnes creusées par 1,2 million de gouttes d'eau, Pixel en cubes. `trace.ispc` : la lumière, l'eau, les nuages, la supercellule. `main.cpp` : une ligne de réglages = une image, pluie, étincelles, halo, étalonnage.
- `clip/jobs.mjs` : tout ce qui se règle (ambiances, lampes, éclairs, déroulé de la finale). `plan.js` : minutage, Pixel, caméra, force des éclairs. `flat.js` : versions 1 à 5. `compose.js` : la déchirure, le noir, le blanc. `ui.js` : les textes. `clip/sound.mjs` : le son.
- Lumière clignotante : au plus trois éclats par seconde, qui faiblissent, et la dernière salve monte sans redescendre.

## Refaire le clip
    apt-get install -y ispc libembree-dev libtbb-dev libpng-dev     # processeur avec AVX-512 (sinon changer la cible dans build.sh)
    bash every-strike/render/build.sh                                # → /tmp/strike
    node every-strike/clip/jobs.mjs all > /tmp/all.txt               # une ligne par image (826)
    /tmp/strike /tmp/all.txt                                         # → film/every-strike/r, environ 1 h sur 4 cœurs ; reprend là où il s'est arrêté
    node every-strike/clip/render.cjs 4                              # assemblage avec les versions 1 à 5 et les textes → film/every-strike/video.mp4
    node every-strike/clip/make-clip.mjs                             # son + montage → export/
Quelques images : `node every-strike/clip/jobs.mjs "16.6:17,22.8:20" 0.5 6 /tmp/es > /tmp/j.txt && FORCE=1 /tmp/strike /tmp/j.txt`. Une planche du clip assemblé : `node every-strike/clip/shots.cjs "0.6,8.6,22.8"`.
Après un changement de réglage, effacer les images concernées dans `film/every-strike/r` et `film/every-strike/frames`.
Son écrit en code (120 BPM, mi mineur). Pas écouté par Claude (vérifié par mesures).
