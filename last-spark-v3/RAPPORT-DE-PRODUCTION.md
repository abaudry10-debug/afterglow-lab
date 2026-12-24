# Rapport de production, Behind the Prompt 02, version 3

## Trois compositions comparées, une choisie
| Proposition | Ce qu'on voit | Avis |
|---|---|---|
| **A. Le curseur relié à la source** | une ligne du vrai inspecteur de Godot ; un trait de lumière va du curseur à la source touchée | on comprend la cause : la valeur monte, la vague avance |
| **B. L'onde en fil de fer** | sur le bord de la vague, l'image laisse place à la vue fil de fer du moteur | on voit l'effet traverser le monde, sans panneau |
| **C. La courbe posée dans le décor** | la courbe de vitesse de la vague flotte dans le monde et devient des particules | joli de près, illisible sur un téléphone |

**Choix : A et B ensemble.** Le curseur est la cause, l'onde est l'effet, le jeu occupe toujours tout l'écran. Images dans `compositions/`.

## Ce que montre chaque plan
| Temps | Image | Ce qui est vrai, ce qui est arrangé |
|---|---|---|
| 0–5,5 s | le robot, puis le cristal et la forêt | prise du jeu ; le robot reçoit de vrais appuis de touches, écrits à l'avance ; caméra de film à la place de celle du joueur |
| 5,5–9,5 s | le puits, l'eau | idem |
| 9,5–13 s | le disque solaire, les ruines | idem |
| 13–16,5 s | le Cœur tremble et s'ouvre | idem ; dans une vraie partie, l'énergie met environ 3 s à rejoindre le Cœur, le montage coupe ce trajet |
| 16,5–22,5 s | l'aube sur la vallée, la touche R, le sommeil | idem ; la touche R existe dans le jeu, le retour au sommeil est celui du jeu ; une demi-seconde immobile est coupée à 22,1 s |

**Le curseur** : l'éditeur Godot a été ouvert sur une copie du projet, et son inspecteur photographié pour chaque image avec le rayon que la vague avait à cet instant dans la prise. L'interface et les nombres sont vrais. Ce n'est pas quelqu'un qui bouge le curseur pendant la partie : dans le jeu, c'est l'étincelle qui lance la vague.
**Le fil de fer** : la même prise, refaite dans la vue « Wireframe » de Godot, montrée seulement sur le bord de la vague (masque calculé par le jeu).
**Ajouts du montage** : textes, compteur, étincelle qui vole vers le compteur, trait de lumière, touches E et R, halo doux.
**Pas de temps réel** : la machine de production n'a pas de carte graphique. Godot a calculé chaque image en plusieurs secondes, avec une horloge fixe de 30 images par seconde.

## Nombres vérifiables (`game/tools/count.gd`)
17 128 plantes : 16 403 suivent la première vague, 292 la deuxième, 433 la troisième. 370 pierres et cristaux, 16 arbres, 44 éléments de ruines, 24 galets vivants, une colline.

## Outils réellement utilisés
Claude Code (Opus 5.6) a écrit les scripts Blender, le GDScript, les shaders, le montage et le son, à partir des briefs d'alex. Blender 4.0.2 pour les modèles, Godot 4.8 (Forward+) pour le jeu et toutes les images, Python et ffmpeg pour le montage, la musique et les effets. Aucun modèle, texture, son ou image pris ailleurs ; seule la police Inter vient de l'extérieur.

## Nouveau dans le jeu par rapport à la version 2
Monde endormi en cendre pâle, étincelle portée dans les mains, arbres qui s'ouvrent comme des parapluies, puits qui devient fontaine, reflets de l'eau sur les pierres, galets qui ouvrent les yeux, colline géante derrière le Cœur, lever de soleil, touche R pour rejouer.

## Limites connues
- Versions Windows et macOS exportées mais non lancées ici. Fluidité à vérifier sur une vraie machine.
- Le son n'a été contrôlé que par des mesures (niveau, crêtes, équilibre), pas à l'oreille.
