# extra-66-A-every-door : « Every door makes the game more real. »

24 s, 1080×1920, 30 i/s, un seul plan. Fichier : `export/extra-66-A-every-door.mp4`.
Concept validé par l'auteur le 23/12 : reprendre ce qui a marché dans « Every jump » (une action = une amélioration visible), sans boss ni saut, avec des visuels plus créatifs.

## Le principe
Pixel court sans s'arrêter et franchit onze portes. Chaque porte s'ouvre avant lui : on voit déjà le monde suivant, plus beau, et le lieu change à chaque fois. Le rythme accélère, puis tout s'arrête.

| Porte | Franchie à | Ce qui s'ajoute | Le monde |
|---|---|---|---|
| (0) | 0 s | | ville néon en deux couleurs, gros pixels |
| 1 | 0,5 s | COLOR | prairie 8 bits |
| 2 | 2 s | DETAIL | forêt violette 16 bits |
| 3 | 4 s | 3D | ville au couchant, début de la 3D |
| 4 | 6 s | SUNSHINE | ponton de plage, années 2000 |
| 5 | 8 s | RAIN | allée de temples sous l'orage |
| 6 | 10 s | SNOW | montagne enneigée |
| 7 | 11,5 s | REFLECTIONS | ville de néons mouillée |
| 8 | 13 s | DEEP SEA | fond marin, tortue et méduses |
| 9 | 14,5 s | LIGHT | cathédrale de vitraux |
| 10 | 16 s | CLOUDS | au-dessus des nuages, devant une porte géante |
| 11 | 18,6 s | REAL LIFE | silence, Pixel pousse la porte du museau : une vraie chambre |

« Or is it? » : dans la chambre, un vieux téléviseur montre le premier monde. Pixel, devenu un vrai shiba, saute dans l'écran et redevient des pixels : boucle sur l'image 0.
Le même thème musical change d'instruments à chaque porte (bips, FM, batterie, marimba, tambours, cloches, synthés, sous l'eau, orgue, orchestre). Les portes tombent sur les temps (120 à la minute).

## Ce qui change par rapport à « Every jump »
- Le lieu change à chaque étape, pas seulement le rendu.
- L'étape suivante se voit avant d'y entrer : une question ouverte en permanence.
- Une rupture avant la fin (arrêt, silence) puis une vraie révélation, et une boucle qui fait partie de l'histoire.
- Le modèle Opus 5.6 n'est pas nommé à l'écran.

## Hypothèse testée
S7 : le format « une action = une amélioration » marche-t-il sans le nom d'Opus 5.6 et quand on voit l'étape suivante avant d'y entrer ?
Réussite : perte 4→7 s ≤ 15 points, rétention à mi-vidéo ≥ 80 %, fin ≥ 38 %.

## Ce qu'il ne faut pas affirmer
- Pas « sans logiciel 3D » : les mondes 5 à 11 sont calculés par Blender (Cycles), piloté par du code. Les mondes 0 à 4 sortent d'un petit moteur maison en Python.
- Pas « vraie vidéo » : la chambre et le shiba sont des images de synthèse.
- Pas « onze jeux jouables » ni « onze séances » : c'est une animation.
- Vrai : mondes, chien, animation, musique et bruitages écrits en code avec Claude, sans modèle 3D, photo ni son extérieur.

## Fichiers
`plan.py` (portes, course, caméra, tous les temps → `plan.json`) · `toy.py`, `dog.py` (Pixel jouet, vrai shiba) · `geom.py`, `rast.py`, `retro.py` (mondes 0 à 4) · `kit.py`, `sets.py`, `sets_room.py`, `render.py` (mondes 5 à 11, Blender) · `compose.py` (portes, pluie, neige, lumière, téléviseur, textes) · `clip/` (son, montage).

## Refaire le clip
Depuis `every-door/`, avec `V=/tmp/b/v` :

    python3 -m venv $V && $V/bin/pip install bpy numba scipy scikit-image pillow opencv-headless
    $V/bin/python plan.py                                                   # après tout changement de plan.py
    for k in 5 6 7 8 9 10 11; do $V/bin/python render.py $k SRC/$k 720 5; done   # plusieurs heures sans carte graphique, reprend où il s'est arrêté
    for i in 0 1 2 3; do $V/bin/python compose.py SRC OUT $i/4 & done; wait
    ffmpeg -framerate 30 -i OUT/%04d.jpg -c:v libx264 -crf 12 -pix_fmt yuv420p ../film/every-door/video.mp4
    node clip/make-clip.mjs                                                 # son + montage → export/

Brouillon : largeur 324, `STEP=3`, puis `STEP=3 SMALL=1` pour l'assemblage.
Garder `transparent_max_bounces` à 24 : plus bas, les rayons de la cathédrale deviennent noirs.
