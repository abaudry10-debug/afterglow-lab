# extra-73-A-legendary-shield : « Every hit, Opus 5.6 makes this shield more legendary. »

23 s, 1080×1920, 30 i/s, caméra fixe, boucle. Suite de l'épée (`legendary-sword/`, extra-70), dont aucun fichier n'est modifié. **Rien n'est publié sans l'accord de l'auteur.**
Brief de l'auteur (24/12) : même direction artistique que l'épée, un bouclier fantastique ancien, des étapes toutes reconnaissables, de vraies modifications du modèle, chaque version enregistrée à part.
Retouche demandée le 25/12 : partir de graphismes beaucoup moins beaux, décor compris, comme « Every jump » et le dragon (de simples pixels de couleur), et passer par du pixel art. D'où neuf niveaux au lieu de cinq étapes.

## L'idée
C'est le bouclier des gardiens de pierre qu'on voit derrière l'épée : pointe en bas, deux oreilles en haut, une tête de chien au centre. Il reste au même endroit, à la même taille ; le marteau de l'épée frappe la jante comme un gong, et la même salle se construit autour de lui.

| Niveau | Coup à (clip) | Le bouclier | La salle |
|---|---|---|---|
| 1 THE BASE | 0 s | quelques pixels gris de 60 px | un fond gris, un sol gris |
| 2 COLOR | 0,5 s | les mêmes pixels, en couleurs | mur indigo, rosace jaune, lave orange |
| 3 MORE PIXELS | 1,5 s | pixels de 24 px : planches, traverses, tête de chien | colonnes, rosace, feux |
| 4 PIXEL ART | 2,5 s | pixel art à 6 px, ombré et veiné | rosace détaillée, gardiens, tentures, feu et lave animés |
| 5 3D | 4 s | six planches et une tête taillée à la serpe, couleurs unies | la salle en blocs |
| 6 THE CRAFT | 5,5 s | chêne, jante de fer, tête forgée, rivets ; frise gravée au fer rouge (6,5 s) | pierre froide, jour gris, vasques éteintes |
| 7 THE DETAIL | 8 s | acier de Damas ; l'or coule dans les reliefs (9 s) ; crinière d'or (10 s) | clair de lune, braseros allumés, tentures |
| 8 THE POWER | 11,5 s | champ bleu, douze saphirs, cristaux ; quatorze lettres (12,5 s) ; veines et yeux allumés (14,5 s) | la lave coule, le cercle de runes s'allume |
| 9 LEGENDARY | 15,5 s | noir d'une seconde, puis émail bleu, 40 plumes d'ailes, laurier, halo ; l'épée de la vidéo précédente s'y loge (17,5 s) | le soleil dans la rosace |
| 1 / 9 | 20,75 s | une ligne de lumière compare les pixels gris et la forme légendaire, puis rend les pixels gris : la boucle | |

Détail caché : les quatorze lettres de la bande disent BEWARE OF THE DOG (dessinées par nous, ce ne sont pas des runes historiques). L'épée disait GOOD BOY.

## Deux horloges
Tout est compté à « l'heure du bouclier » dans `plan.py` ; l'instant du clip vaut l'heure du bouclier + 2,5 s (`P.OFF`). Les images de Blender portent l'heure du bouclier × 30 : le départ en pixels a pu être ajouté sans recalculer la forme légendaire. Dans les fichiers .blend, le numéro d'image est celui du clip.

## Hypothèse testée
S7 : une action = une amélioration du même objet, au même endroit. Ici avec un départ aussi pauvre que « Every jump », une caméra qui ne bouge jamais et une comparaison directe à la fin.
Réussite : balayés Instagram ≤ 30 %, perte 4→7 s ≤ 15 points, fin ≥ 38 %.

## Ce qu'il ne faut pas affirmer
Pas « sans logiciel 3D » : tout est calculé par Blender (Cycles), piloté par du code. Pas « jeu jouable ». Vrai : bouclier, décor, chien, animation et sons écrits en code avec Claude, sans modèle 3D, ni photo, ni son extérieur.

## Fichiers
`plan.py` (coups, niveaux, marteau, caméra : tout le minutage) · `pixels.py` (niveaux 1 à 4, dessinés sans Blender) · `formes.py` (silhouette, courbes, lettres, tête) · `bouclier.py` (les cinq modèles et leurs matières) · `decor.py` (la salle dans l'état de chaque niveau, les lumières, les animations) · `render.py` (Blender, niveaux 5 à 9) · `compose.py` (onde, étincelles, textes, comparaison) · `planche.py` (les neuf niveaux côte à côte) · `projet.py` (enregistre les modèles et les projets .blend) · `clip/sound.py`, `clip/montage.sh`, `clip/images.sh` · `cache/` (reliefs et têtes déjà calculés : effacer un fichier après avoir changé sa forme) · `rendu_mac.sh` (le long calcul), `rendu_mac_nuit.sh` (le même, en file d’attente derrière un autre calcul).

## Refaire
    V=/tmp/v; python3 -m venv $V && $V/bin/pip install bpy scipy scikit-image pillow opencv-python-headless
    for L in 5 6 7 8 9; do STEP=2 $V/bin/python render.py $L IMAGES 324 5; done                      # prévisualisation, dans le cloud
    ./rendu_mac.sh /Applications/Blender.app/Contents/MacOS/Blender IMAGES "5 6 7 8" 16               # version finale, sur le Mac
    ./rendu_mac.sh /Applications/Blender.app/Contents/MacOS/Blender IMAGES 9 24
    for i in 0 1 2 3; do $V/bin/python compose.py IMAGES SORTIE $i/4 & done; wait
    $V/bin/python clip/sound.py son.wav && clip/montage.sh SORTIE son.wav export/extra-73-A-legendary-shield.mp4
    for L in 5 6 7 8 9; do $V/bin/python projet.py modele $L bouclier-$L.blend; done                  # les cinq modèles
    for L in 5 6 7 8; do $V/bin/python projet.py version $L PJ/$L.blend; done; $V/bin/python projet.py projet PJ projet.blend
    for L in 5 6 7 8; do $V/bin/python projet.py scene $L niveau-$L.blend; done                       # un niveau complet, avec la salle dans son état du moment

Mesuré sur le Mac M1 Pro en 1080×1920 : 6,6 s par image au niveau 5, 22 à 23 s aux niveaux 6 à 8 (16 échantillons), 34 s au niveau 9 (24 échantillons). Les 404 images des niveaux 5 à 8 : 2 h 18.

## Pièges
- Pièces attachées au bouclier : les déplacer par `matrix_basis`, jamais par `matrix_world`, sinon la transformation compte deux fois (d'où le `shutter()` propre à ce dossier).
- L'émission bleue vire au blanc avec AgX : couleur très saturée (0, .30, 1), force faible.
- Une lettre trop grande touche le filet voisin : ses barres disparaissent. Taille .039 pour une bande de 65 mm.
- `PART=1/2` : découper la liste avant de retirer les images déjà faites, sinon le second passage en oublie la moitié.
- Le Python de Blender n'a que numpy : tout ce qui demande scipy ou skimage est calculé une fois et gardé dans `cache/`.
