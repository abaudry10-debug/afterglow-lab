# extra-77-A-every-wave : « Every wave, Opus 5.6 makes the next one prettier. »

28,0 s, 1080×1920, 30 i/s, boucle (le nuage blanc du final découvre les carrés gris de la première image). Fichier : `export/extra-77-A-every-wave.mp4`.
Demande de l'auteur (25/12) : « Pareil, fais un clip mais cette fois-ci avec une vague qui devient de plus en plus belle, de plus en plus détaillée et de plus en plus spectaculaire » ; « pareil » = le concept de `every-jump`, `every-hit` et `every-bomb`, **entièrement en code**.
Aucun Blender, aucune image, aucune vidéo, aucun son extérieur. À ne pas confondre avec `the-wave/` (extra-71, « Behind the Prompt », Blender, une côte et un phare).

## Le principe
- Pixel surfe. Une vague casse à chaque seconde, pile sur la musique : sa gerbe d'eau découvre la version suivante, vague **et** décor.
- 1 pixels gris · 2 couleur · 3 un héros · 4 pixel art · 5 un monde en 16 bits · 6 3D à plat · 7 lumière et ombres · 8 éclaboussures · 9 vraie physique · 10 reflets · 11 eau claire · 12 une île ·
  13 écume · 14 coucher de soleil · 15 embruns · 16 lumière à travers l'eau · 17 vent · 18 dauphins · 19 puissance · 20 la grande.
- La fin : la mer se calme (« ??? »), Pixel tourne la tête, une vague de 11 m se dresse. Elle passe au-dessus de la caméra et se referme : on est dans le tube, au ralenti, face au soleil ; un dauphin saute devant l'ouverture. Puis le tube recrache un nuage blanc (le « spit » des surfeurs) : retour au premier carré gris.
- **Comment les versions ont été faites** : par Claude Opus 5.6, en couches dans le même code (1 à 5 ensemble, 6 à 20 ensemble, puis réglages). Ce ne sont pas 20 séances : ne pas l'affirmer dans les textes.

## Pourquoi cette forme
- Une barre de 20 traits annonce la fin dès la première seconde (C2, C5 de `journal/enseignements.md`), aucune coupe à 4–7 s (C4), le début est volontairement laid et très lisible (A6, retour de l'auteur sur le bouclier).
- **Hypothèse testée** : un sujet **beau et apaisant** (la mer, le coucher de soleil) tient-il aussi bien qu'un sujet violent (bombes, boss) avec exactement le même format ? À comparer : % de spectateurs restés et rétention à 21 s et 25 s, contre `every-jump`, `every-hit` et `every-bomb` au même âge ; et les enregistrements Instagram.

## Comment ça marche
- `water/breaker.cpp` : la forme de la vague est **calculée**, pas dessinée : une onde solitaire monte sur un récif et se casse (équations de l'eau sans viscosité, méthode des éléments de frontière, d'après Longuet-Higgins et Cokelet, 1976). Le calcul s'arrête quand la lèvre touche l'eau ; la suite (chute, gerbe, écume) est dessinée par des règles simples. Résultat : `water/breaker.bin`, 3,9 Mo.
- `water/wave.h`, `world.h` : ce profil est balayé le long de la crête, chaque tranche à un instant un peu différent, puis couvert de houle et de rides (jusqu'à 11 millions de triangles par image).
- `water/shade.h` : le lancer de rayons écrit pour l'eau : reflets, réfraction, lumière du soleil filtrée par l'épaisseur de la vague, fond de sable, dentelle d'écume étirée par le mouvement. `water/sky.h` : le ciel (diffusion de l'air, nuages en volume). `water/spray.h` : jusqu'à 190 000 gouttes lancées avec la vraie vitesse de la lèvre, brume, dauphins, souffle du tube. `water/scene.h` : Pixel, l'île creusée par la pluie, les palmiers. `water/flat.h` : les versions 1 à 5 (la même vague, sur des grilles de 72 à 6 pixels) et l'éclat d'eau qui sert de transition.
- Deux bibliothèques libres d'Intel : Embree, qui trouve quel triangle un rayon touche, et Open Image Denoise, qui retire le grain à la fin.
- `plan.js` (minutage) · `clip/frames.cjs` (Pixel, vague et caméra de chaque image) · `ui.js`, `index.html` (textes) · `clip/` (calcul, son, montage).

## Refaire le clip
    apt-get install -y libembree-dev
    bash every-wave/clip/render.sh            # 840 images, ~2 h 30 sur 4 cœurs, reprend où il s'est arrêté (vider film/every-wave/images après un changement)
    pip install oidn && python3 every-wave/clip/denoise.py    # retire le grain de l'eau → film/every-wave/propre, ~12 min
    node every-wave/clip/ui-frames.cjs        # les textes, ~1 min (Playwright)
    node every-wave/clip/make-clip.mjs        # son + montage → export/
Quelques images d'essai : `SKYQ=2 FAST=1 film/every-wave/wave film/every-wave/frames.bin /tmp/essai 740 741 1 540 3` (première image, dernière, pas, largeur, rayons par pixel).
Refaire la forme de la vague : `g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp every-wave/water/breaker.cpp -o /tmp/breaker && /tmp/breaker every-wave/water/breaker.bin H=0.65 slope=0.4 reef=0.35`.
Son écrit en code (120 BPM, ré majeur). Pas écouté par Claude (vérifié par mesures).
