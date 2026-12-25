# Rapport : version « outils » de l'épisode 01 (24 s, 1080x1920, 30 images/s)

**Rien n'est publié.** Les versions précédentes (`version-finale/`, `version-integree/`, `version-2506/`, `version-cinema/`) sont intactes.

## Ce qui change
La version « cinéma » avait enlevé tous les outils. Ici, la vraie fenêtre de Blender est à l'écran dès la première image et revient à chaque moment ; chaque réglage montré change la ville sous les yeux, et la qualité d'image de la ville est gardée.

| Temps | Ce qu'on voit | Composition | Vrai réglage montré |
|---|---|---|---|
| 0 à 2,5 s | la même ville, moitié Blender, moitié image finale ; le trait passe | C | vue 3D et maillage |
| 2,5 à 5,5 s | les 14 modèles sortent un à un, leur ligne s'allume dans la liste ; puis une couleur par modèle | A puis C | liste des objets « House 01 » à « Tower 14 » |
| 5,5 à 8 s | un curseur remplit l'île, de 0 à 660 immeubles ; chaque copie garde la couleur de son modèle | A | Density Factor, 0 à 1 |
| 8 à 10,5 s | la courbe du logiciel et la ligne des toits montent ensemble | B | courbe Skyline, Factor 0 à 1 |
| 10,5 à 12,5 s | un nombre passe de 1 à 9, les îles arrivent, le compteur va jusqu'à 2 506 | C et panneau | Islands, 1 à 9 |
| 12,5 à 16 s | le soleil descend, puis les fenêtres s'allument du centre vers les bords | A | Sunset amount, 0,35 à 1 |
| 16 à 21,5 s | vol sous l'île, devant la cascade, le long du canal ; deux fois, une bande de vrai maillage traverse l'image | C | vue 3D et maillage |
| 21,5 à 24 s | toute la ville dans Blender, puis le trait revient à sa place de départ | C | vue 3D et maillage |

**Part réelle de l'écran** : la ville finie occupe 62 % de l'image en moyenne sur les 24 s, le logiciel 38 % (accroche 34 %, 14 modèles 55 %, curseur 29 %, courbe 50 %, îles 59 %, soleil et lumières 12 %, vol 15 %, fin 92 %). Blender est visible pendant 71 % du temps ; sa plus longue absence est de 2,5 s, quand la ville s'allume.

## Ce qui est vrai, et ce qu'il ne faut pas affirmer
- La fenêtre est la vraie fenêtre de Blender (4.0.2), filmée image par image. Aucune interface n'est dessinée.
- **Les valeurs sont changées par un script, pas à la main.** La flèche de souris est ajoutée au montage, à l'endroit du réglage.
- **La ville finale n'est pas calculée en direct** : chaque image a été calculée à l'avance dans Blender 5.3, avec la même valeur que celle affichée dans le panneau.
- La vue 3D et l'image finale ont la même caméra, au même instant : c'est la même scène, pas deux scènes ressemblantes.
- 14 modèles, 2 506 copies : comptés par Blender. La tour centrale est à part.
- Ajoutés au montage : titres, cadres dorés, traits dorés, trait de lumière blanc, couleurs des 14 modèles, flèche de souris, compteurs (leurs nombres viennent de Blender).
- Les vols de la fin et l'accroche sont ralentis : des images intermédiaires sont fabriquées à partir du mouvement entre deux images calculées.

## Aucun nouveau calcul de la ville
Toutes les images de la ville existaient déjà. Seule la fenêtre de Blender a été filmée à nouveau. Rien n'a tourné sur le Mac.

## Contrôles
Lancés avec `verifier6.py` sur le fichier final, et images regardées une par une aux changements de moment :
- 720 images, 24,0 s ; aucune image noire, aucune image figée ; les seules coupes sont celles prévues (2,5 / 8 / 10,5 / 12,5 / 16 / 21,5 s), toutes sur un temps de la musique.
- Boucle : l'écart entre la dernière et la première image (4,3) est celui de deux images voisines (3,8 à 5,0).
- Nombres comparés à ceux de Blender : 14 modèles, 660 immeubles au bout du curseur, 9 îles, 2 506 immeubles.
- Vitesse de l'image : 3 à 14 % de la largeur par seconde selon les moments, 5 à 21 % pendant le vol (mesuré sans les bandes de maillage, qui, elles, traversent l'image plus vite).
- Lisibilité regardée à 390 pixels de large (un téléphone) : titres, noms des 14 modèles, noms et valeurs des quatre réglages.
- Son : -14,0 LUFS, crête vraie -1,6 dBTP.

## À savoir
- **Le son a été composé et mesuré, mais pas écouté** : à vérifier avec un casque avant de publier.
