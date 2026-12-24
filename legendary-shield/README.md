# extra-73-A-legendary-shield : « Every hit, Opus 5.6 makes this shield more legendary. »

22 s, 1080×1920, 30 i/s, caméra fixe, boucle. Suite de l'épée (`legendary-sword/`, extra-70), dont aucun fichier n'est modifié. **Rien n'est publié sans l'accord de l'auteur.**
Brief de l'auteur (24/12) : même direction artistique que l'épée, un bouclier fantastique ancien, cinq étapes toutes reconnaissables, de vraies modifications du modèle, cinq versions enregistrées à part.

## L'idée
C'est le bouclier des gardiens de pierre qu'on voit derrière l'épée : pointe en bas, deux oreilles en haut, une tête de chien au centre. Il reste au même endroit, à la même taille, sous la même lumière ; seul l'objet change. Le marteau de l'épée frappe la jante comme un gong.

| Version | Coup à | Ce qui change dans le modèle | Pièces ajoutées ensuite |
|---|---|---|---|
| 1 THE BASE | 0 s | six planches brutes, deux traverses, une tête taillée à la serpe | |
| 2 THE CRAFT | 1 s | chêne raboté, jante de fer en huit tronçons, tête forgée aux yeux de laiton, six pattes de fer | rivets (2 s), frise gravée (3 s) |
| 3 THE DETAIL | 4,5 s | acier de Damas, rinceaux en relief, corde et tresse d'or, tête d'argent | l'or coule dans les reliefs (5,5 s), crinière d'or (7 s) |
| 4 THE POWER | 8,5 s | champ bleu, douze saphirs taillés sertis de griffes, neuf grappes de cristal qui percent la jante | quatorze lettres (10 s), veines et yeux qui s'allument (12 s) |
| 5 LEGENDARY | 13 s | noir d'une seconde, puis émail bleu, 40 plumes d'ailes, couronne de laurier, halo | l'épée de la vidéo précédente tombe et se loge dans le bouclier (15 s) |
| 1 / 5 | 18,5 s | une ligne de lumière compare les planches et la forme légendaire, puis rend les planches : la boucle | |

Détail caché : les quatorze lettres de la bande disent BEWARE OF THE DOG (dessinées par nous, ce ne sont pas des runes historiques). L'épée disait GOOD BOY.

## Hypothèse testée
S7 : une action = une amélioration du même objet, au même endroit. Ici avec cinq grandes étapes au lieu de douze, une caméra qui ne bouge jamais et une comparaison directe à la fin.
Réussite : balayés Instagram ≤ 30 %, perte 4→7 s ≤ 15 points, fin ≥ 38 %.

## Ce qu'il ne faut pas affirmer
Pas « sans logiciel 3D » : tout est calculé par Blender (Cycles), piloté par du code. Pas « jeu jouable ». Vrai : bouclier, décor, chien, animation et sons écrits en code avec Claude, sans modèle 3D, ni photo, ni son extérieur.

## Fichiers
`plan.py` (coups, étapes, marteau, caméra : tout le minutage) · `formes.py` (silhouette, courbes, lettres, tête) · `bouclier.py` (les cinq versions et leurs matières) · `decor.py` (la salle de l'épée, les lumières, les animations) · `render.py` (Blender) · `compose.py` (onde, étincelles, textes, comparaison) · `projet.py` (enregistre les modèles et le projet .blend) · `clip/sound.py`, `clip/montage.sh` · `cache/` (reliefs et têtes déjà calculés : effacer un fichier après avoir changé sa forme) · `rendu_mac.sh` (le long calcul).

## Refaire
    V=/tmp/v; python3 -m venv $V && $V/bin/pip install bpy scipy scikit-image pillow opencv-python-headless
    for L in 1 2 3 4 5; do STEP=2 $V/bin/python render.py $L IMAGES 288 5; done                      # prévisualisation, dans le cloud
    ./rendu_mac.sh /Applications/Blender.app/Contents/MacOS/Blender IMAGES "1 2 3 4" 16               # version finale, sur le Mac
    ./rendu_mac.sh /Applications/Blender.app/Contents/MacOS/Blender IMAGES 5 24
    for i in 0 1 2 3; do $V/bin/python compose.py IMAGES SORTIE $i/4 & done; wait
    $V/bin/python clip/sound.py son.wav && clip/montage.sh SORTIE son.wav export/extra-73-A-legendary-shield.mp4
    for L in 1 2 3 4 5; do $V/bin/python projet.py modele $L bouclier-$L.blend; done                  # les cinq modèles
    for L in 1 2 3 4; do $V/bin/python projet.py version $L PJ/$L.blend; done; $V/bin/python projet.py projet PJ projet.blend

Mesuré sur le Mac M1 Pro en 1080×1920 : 23 s par image à 16 échantillons (version 2), 35 s à 24 échantillons (version 5).

## Pièges
- Pièces attachées au bouclier : les déplacer par `matrix_basis`, jamais par `matrix_world`, sinon la transformation compte deux fois (d'où le `shutter()` propre à ce dossier).
- L'émission bleue vire au blanc avec AgX : couleur très saturée (0, .30, 1), force faible.
- Une lettre trop grande touche le filet voisin : ses barres disparaissent. Taille .039 pour une bande de 65 mm.
- `PART=1/2` : découper la liste avant de retirer les images déjà faites, sinon le second passage en oublie la moitié (corrigé ici ; le script de l'épée a encore ce défaut).
- Le Python de Blender n'a que numpy : tout ce qui demande scipy ou skimage est calculé une fois et gardé dans `cache/`.
