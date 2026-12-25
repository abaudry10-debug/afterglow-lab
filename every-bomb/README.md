# extra-75-A-every-bomb : « Every bomb, Opus 5.6 makes the boom more real. »

28,0 s, 1080×1920, 30 i/s, boucle (à la dernière image, la bombe du premier BOUM arrive sur la tête de Pixel). Fichier : `export/extra-75-A-every-bomb.mp4`.
Demande de l'auteur (25/12) : le même concept que `every-hit` et `every-jump` avec une explosion, **entièrement en code**, qui part d'une explosion « vraiment pas faite » et finit le plus près possible du réalisme, décor compris.
Aucun Blender, aucune image, aucune vidéo, aucun son extérieur. (L'autre clip d'explosion, `every-boom`, utilise Blender pour son décor : ce sont deux mises en scène différentes, à comparer.)

## Le principe
- Au bord d'un lac de montagne en hiver, Pixel renvoie de la tête des bombes rondes. Un BOUM par seconde, pile sur la musique : l'onde de chaque explosion fait apparaître la version suivante, explosion **et** décor.
- 1 pixels gris · 2 couleur · 3 un héros · 4 pixel art · 5 un monde en 16 bits · 6 3D à plat · 7 lumière et ombres · 8 débris · 9 vraies montagnes · 10 fumée · 11 forêt · 12 feu ·
  13 coucher de soleil · 14 vraie physique · 15 le feu éclaire la neige · 16 onde de choc · 17 lac gelé qui reflète · 18 étincelles · 19 nuit et aurore · 20 la grande.
- La fin : la 20e bombe part loin sur la glace, la mèche s'éteint, silence, « ??? », Pixel penche la tête. Puis la lumière d'abord, le BOUM ensuite quand le souffle arrive (0,9 s plus tard), une boule de feu géante au ralenti, son reflet dans la glace,
  la neige arrachée des arbres, les braises. Le nuage de neige avale la caméra : retour au premier carré gris.
- **Comment les versions ont été faites** : par Claude Opus 5.6, en couches dans le même code (1 à 5 ensemble, 6 à 20 ensemble, puis réglages). Ce ne sont pas 20 séances : ne pas l'affirmer dans les textes. Chaque version se voit seule : `index.html?v=9&t=9.2`.

## Pourquoi cette forme
- Une barre de 20 traits annonce la fin dès la première seconde (C2, C5 de `journal/enseignements.md`), aucune coupe à 4–7 s (C4), le début est volontairement laid et très lisible (A6, retour de l'auteur sur le bouclier).
- **Hypothèse testée** : finir sur une image nettement plus spectaculaire que tout ce qui précède (5 s de ralenti après 0,65 s de silence) garde plus de monde sur les 6 dernières secondes que la montée régulière de `every-jump`.
  À comparer : rétention à 21 s (le silence) et à 25 s, contre `every-jump` et `every-hit` au même âge.

## Comment ça marche
- `fire/sim.cpp` : un simulateur de feu et de fumée écrit de zéro (C++, aucune bibliothèque) : vitesse, pression, combustion, dilatation, montée de l'air chaud, refroidissement, suie, neige soulevée, éclats brûlants. La grande explosion : 448 × 640 × 448 = 128 millions de cases, 178 images, environ 15 min sur 4 cœurs.
- `fire/render.cpp` : le lancer de rayons dans ce nuage : la suie rougeoie selon sa température (corps noir), absorbe la lumière, s'éclaire elle-même ; la lune et le ciel éclairent la fumée. Un second rendu, caméra retournée, donne le reflet dans la glace.
- `fire/relief.cpp` : les montagnes : un relief de bruit creusé par 2,6 millions de gouttes d'eau (`relief.bin`).
- `engine.js`, `shaders.js` : tout le reste en WebGL2 : neige, glace fendue et miroir, des dizaines de milliers de sapins, aurore, nuages, ombres du feu, souffle, étincelles. L'énergie du feu simulé (`fire/stats/`) dose la lumière reçue par le décor.
- `plan.js` (minutage, bombes, Pixel, caméra) · `flat.js` (versions 1 à 5) · `world.js` (géométrie) · `moods.js` (jour, couchant, crépuscule, nuit) · `sims.js` (quel nuage pour quelle version) · `ui.js` (textes) · `clip/` (tournage, son, montage).

## Refaire le clip
    F="-O3 -march=native -mprefer-vector-width=512 -ffast-math -fopenmp"      # processeur avec AVX-512
    for n in sim render relief; do g++ $F every-bomb/fire/$n.cpp -o /tmp/$n; done
    mkdir -p /tmp/vol/final /tmp/vol/near{1,2,3}
    /tmp/sim final /tmp/vol/final 1 178 conf=2 turb=60 kc=.44 bf=7 buoy=26 kb=1.25 spd=46 nb=54 burst=15 dtB=.0205      # ~15 min, 7 Go
    for i in 1 2 3; do /tmp/sim near$i /tmp/vol/near$i 1 66 conf=4 turb=60 kc=1.2 bf=6 buoy=13 kb=2.6 spd=21 nb=44 burst=34 R0=1.2 dtB=.028; done      # ~2 min chacune
    for n in final near1 near2 near3; do cp /tmp/vol/$n/stats.json every-bomb/fire/stats/$n.json; done
    node every-bomb/clip/jobs.mjs > /tmp/jobs.txt && /tmp/render /tmp/jobs.txt      # les images de feu → film/every-bomb/layers, ~15 min
    node every-bomb/clip/render.cjs 4 1.5     # le tournage, reprend là où il s'est arrêté (vider film/every-bomb/frames après un changement)
    node every-bomb/clip/make-clip.mjs        # son + montage → export/
Vérifier quelques images : `node every-bomb/clip/shots.cjs "20.5,22,24.5"`. Voir la page : `node every-bomb/clip/serve.cjs`.
Son écrit en code (120 BPM, la mineur). Pas écouté par Claude (vérifié par mesures).
