# Rapport de production : Behind the Prompt, épisode 01

Ce qui est vrai, ce qui est accéléré, ce qui est mis en scène. À relire avant d'écrire une description ou de répondre à un commentaire.

## Vrai
- **Le monde** : tout est construit par Python et Geometry Nodes dans Blender. Aucun modèle téléchargé, aucune image générée par une IA d'images.
- **La fenêtre de Blender** : c'est le logiciel (4.0.2), pas une imitation. Les nœuds, réseaux et valeurs affichés sont ceux de la scène.
- **Le câble** entre « Scatter » et « Build » : tiré par un vrai geste de souris ; le tournage s'arrête si Blender n'a pas créé le lien.
- **Le compteur d'immeubles** : compté image par image dans la scène évaluée par Blender (`compte.json`), pas écrit à la main. 126, puis 660, puis 2 506 avec les neuf îles.
- **Le script** `make_world.py` : c'est le fichier qui construit la scène, écrit par Claude Code dans ce projet. La ligne surlignée est celle qui vient d'être exécutée.
- **La lumière des fenêtres** : une valeur de la matière des immeubles, qui part du centre ; ce n'est pas un effet de montage.

## Accéléré
- Le travail réel a pris une nuit (écriture, essais, corrections) ; le clip en montre 27 secondes.
- Les plans dans Blender sont filmés image par image (3 à 20 s de calcul par image) puis lus à 30 images par seconde.
- La phrase du prompt et le script s'affichent bien plus vite qu'ils n'ont été écrits.

## Mis en scène
- Densité, courbe des hauteurs, nombre d'îles, coucher de soleil : les valeurs sont changées par script pendant le tournage ; la souris montre l'endroit, elle ne tire pas le curseur.
- La flèche de la souris est agrandie, à la position exacte de la vraie souris.
- La ville qui sort du sol dans l'accroche et qui se replie à la fin : le réglage « Grow » de l'arbre Geometry Nodes, animé pour la caméra.
- Le prompt affiché est la traduction de la phrase d'origine d'alex (« construire une ville futuriste flottant au-dessus d'un océan, avec des bâtiments gigantesques, des routes lumineuses, des îles et une atmosphère cinématographique »). Il a été suivi de plusieurs briefs et de nombreuses corrections.
- `make_world.py` tient en 7 appels parce que le travail est dans `world.py` (environ 400 lignes denses).
- Le vol final et l'accroche sont calculés aux instants exacts du clip (`timeline.py`) : aucune image doublée ni sautée.
- Les plans plein écran sont calculés par Cycles (Blender 5.3), pas dans la fenêtre filmée ; halo, ombres bleutées et vignettage ajoutés au montage.

## À ne pas dire
- « Une seule phrase, sans retouche », « en temps réel », « filmé en une prise », « Claude clique dans Blender ».
