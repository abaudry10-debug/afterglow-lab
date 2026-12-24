# extra-70-A-legendary-sword : « Every hammer hit makes this sword more legendary. »

24 s, 1080×1920, 30 i/s, un seul plan, boucle. **État : brouillon**, à valider par l'auteur avant le long calcul.
Concept validé par l'auteur le 24/12 : une action = une amélioration, un seul sujet, un départ très pauvre, des dernières étapes magnifiques (décor et épée très détaillés dans Blender, animations de plus en plus belles).

## Le principe
Un marteau frappe douze fois. À chaque coup, une onde apporte le niveau suivant de la même épée, au même endroit.

| Niveau | Coup à | Ce qui s'ajoute | Le décor |
|---|---|---|---|
| 1 | 0 s | un bâton gris | tout en gros pixels gris |
| 2 | 0,5 s | COLOR | aplats de couleur |
| 3 | 1,5 s | A BLADE | une épée en gros pixels |
| 4 | 2,5 s | PIXEL ART | forge en pixel art, feu animé |
| 5 | 4 s | 3D | la même forge en volumes simples |
| 6 | 5,5 s | REAL STEEL | briques, vrai feu, enclume usée |
| 7 | 7 s | GOLDEN WINGS | la garde se déploie plume par plume |
| 8 | 8,5 s | A GEM | la gemme vole et s'enchâsse, cuir, râtelier, bougies |
| 9 | 10 s | A GREAT HALL | le mur disparaît : salle géante, rosace, gardiens de pierre, clair de lune |
| 10 | 12 s | RUNES | les runes s'allument le long de la lame, au sol, dans les yeux des gardiens |
| 11 | 14 s | FIRE | la lave coule, un feu bleu enveloppe la lame |
| 12 | 16 s | LEGENDARY | noir ; l'épée se dresse, sept lettres s'allument une à une (GOOD BOY) ; à 17,5 s le soleil entre par la rosace |
| → 1 | 21,5 s | | le douzième coup la brise, le bâton retombe, Pixel saute de joie : « He just wanted the stick. » |

Détail caché : les runes de la lame disent GOOD BOY.

## Hypothèse testée
S7 : « une action = une amélioration » marche mieux quand c'est le même objet, au même endroit, qui s'améliore (« Every jump », « Every hit ») que quand le lieu change à chaque étape (« Every door »). A6 : départ simple, clair et pauvre.
Réussite : balayés Instagram ≤ 30 %, perte 4→7 s ≤ 15 points, fin ≥ 38 %.

## Ce qu'il ne faut pas affirmer
Pas « sans logiciel 3D » : les niveaux 5 à 12 sont calculés par Blender (Cycles), piloté par du code. Pas « jeu jouable ». Vrai : épée, décor, chien, animation et sons écrits en code avec Claude, sans modèle 3D ni photo ni son extérieur.

## Fichiers
`plan.py` (coups, caméra, marteau, épée : tout le minutage) · `flat.py` (niveaux 1 à 4) · `sword.py` (l'épée) · `forge.py` (enclume, marteau, petite forge, grande salle) · `pixel.py` (Pixel) · `scenes.py` (assemblage et lumières de chaque niveau) · `kit.py`, `geom.py` (outils, repris de every-door) · `render.py` (Blender) · `compose.py` (ondes, étincelles, textes) · `clip/sound.py` (son du brouillon).

## Refaire
    V=/tmp/sword/v; python3 -m venv $V && $V/bin/pip install bpy scipy scikit-image pillow opencv-python-headless
    for L in 5 6 7 8 9 10 11 12; do STEP=2 $V/bin/python render.py $L IMAGES 324 6; done    # brouillon ; version finale : 1080, 20 échantillons ou plus, sans STEP
    for i in 0 1 2 3; do $V/bin/python compose.py IMAGES SORTIE $i/4 & done; wait
    $V/bin/python clip/sound.py son.wav

## Prévu pour la version finale (après l'avis de l'auteur)
- Niveaux 5 à 12 en 1080×1920, 30 images par seconde (~620 images, 20 échantillons) : sur le Mac, environ 17 à 28 s par image d'après l'épisode 01, soit 3 à 5 h.
- Passage de la caméra au ras de la lame au moment du soleil, puis recul (essai : `CAM=-.30,-1.05,1.78,0,0,1.70,33`).
- Arrêt de deux images à chaque impact ; gardiens et socle plus détaillés (déjà dans le code, pas dans le brouillon animé).
- Son : version finale à écrire et à faire écouter à l'auteur (Claude ne vérifie que par mesures).
