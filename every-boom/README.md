# extra-74-A-every-boom : « Every boom, Opus 5.6 makes this look more real. »

26,0 s, 1080×1920, 30 i/s, boucle (l'image finale redevient de gros pixels gris, puis la version 1). Fichier : `export/extra-74-A-every-boom.mp4`.
Demandé par l'auteur le 25/12 : le concept de « Every hit » et « Every jump », avec une explosion « vraiment pas faite » au départ qui s'améliore à chaque étape, **le décor aussi**, jusqu'à une fin « vraiment belle, très proche du réalisme ».

## Le principe
- Pixel saute sur un gros bouton rouge : BOUM. Un nouveau baril tombe du ciel, il ressaute. Chaque explosion est mieux faite que la précédente, et son onde révèle le décor suivant.
- 1 pixels · 2 couleur · 3 plus de pixels · 4 pixel art · 5 16 bits · 6 3D · 7 lumière · 8 textures · 9 vraie roche · 10 vraie fumée · 11 vraie physique · 12 débris · 13 onde de choc · 14 reflets · 15 nuit tombante · 16 ralenti.
- À 18,5 s, le silence : un dépôt de carburant au crépuscule, au bord de l'eau (« VERSION 16 / 16 ??? »). Pixel nous fait face, retombe sur le bouton à 19,5 s : tout saute derrière lui, au ralenti. Il ne se retourne pas, ses lunettes de soleil descendent, il s'avance vers nous pendant que quatre réservoirs explosent encore, en rythme.
- **Comment les versions ont été faites** : par Claude Opus 5.6, en couches dans le même code. Ce ne sont pas 16 séances : ne pas l'affirmer dans les textes.

## Pourquoi cette forme
- Départ très pauvre, décor compris (retour de l'auteur sur le bouclier, 25/12) : cases de 40 px en gris, puis un passage par le pixel art.
- Une explosion par seconde, puis toutes les 1,5 s quand il y a plus à voir ; compteur « n / 16 » : une fin annoncée (C2, C5 de `journal/enseignements.md`), sans coupe à 4–7 s (C4).
- **Hypothèse testée** : le format « Every X » tient avec du spectacle pur (ni boss à battre, ni objet à forger), et un final de 6 s au ralenti garde le public. À comparer : rétention à 18,5 s et à 22 s, contre « Every hit » au même âge.

## Fichiers
- `plan.py` : tout le minutage, les caméras, les gestes de Pixel (numpy seul).
- `flat.py` : versions 1 à 5, dessinées en pixels. `fx.py` : explosions sans simulation (6 à 10), étincelles, tôles, braises.
- `sim.py` : simulateur de fluide (combustion, dilatation, poussée, suie, poussière) ; `boom.py` : réglages et calcul des versions 11 à 16.
- `volume.py` : rendu du feu et de la fumée ; `volumes.py` : images des explosions et de leur reflet dans l'eau.
- `scene.py`, `decor_geo.py`, `sky.py` : désert, mesas, plantes, dépôt, Pixel, ciels ; `plates.py` : décors calculés par Blender, une image par lumière.
- `compose.py` : montage (lumière du feu sur le décor, onde de choc, reflets, textes). `clip/sound.py` : bande-son. `clip/montage.sh` : tout assembler.

## Refaire le clip
Python avec bpy 5.3, numpy, numba, scipy, opencv, pillow, OpenEXR. Tout tient sur 4 cœurs, sans carte graphique (environ 4 h). Chaque étape reprend où elle s'est arrêtée.

    python sky.py && python sky.py net                      # ciels
    python plates.py fonds 16 1.0 56 ; ONLY=ciel python plates.py fonds-avant 16 1.0 56
    python plates.py fonds <7 à 15> 1.0 48 ; python plates.py fonds 6 .25 1
    python plates.py perso <7 à 15> 1.0 10 ; python plates.py perso 6 .25 1 ; python plates.py perso-final 16 1.0 8
    python boom.py <11 à 16>                                 # simulations (~5 à 40 min chacune)
    python volumes.py <10 à 16>                              # rendu des explosions
    bash clip/montage.sh                                     # images, son, export

Une image seule : `python compose.py vues 600 image.jpg 1`. Le son n'a pas été écouté par Claude (vérifié par mesures).

Piège : pour quelques cadrages précis (9 images sur 199), Blender calcule la dernière scène sans pierres ni herbe autour de Pixel. On les repère au masque (`mask`) qui couvre plus de 35 % du cadre ; les effacer et les refaire avec une marge différente : `MARGE=9 python plates.py perso-final 16 1.0 8 "704,709"`.
