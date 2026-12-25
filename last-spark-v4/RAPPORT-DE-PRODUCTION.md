# Rapport de production, Behind the Prompt 02, version 4

## Part réelle du jeu et du logiciel
Mesurée sur chaque image du clip, en surface d'écran (panneaux de Godot d'un côté, image du jeu de l'autre ; dans la partie C, le jeu est l'intérieur de la vue 3D).

| Partie | Jeu | Godot |
|---|---|---|
| 0–4 s, la forêt | 76 % | 24 % |
| 4–7 s, dans l'éditeur | 60 % | 40 % |
| 7–12 s, le puits et le lagon | 58 % | 42 % |
| 12–15 s, les ruines | 75 % | 25 % |
| 15–19 s, le Cœur | 81 % | 19 % |
| 19–24,5 s, l'aube et la boucle | 81 % | 19 % |
| **Tout le clip** | **72 %** | **28 %** |

Godot est visible pendant 21,9 s sur 24,5, dès la première image.

## Ce qui est montré de la technique
| Partie | Dans Godot | Ce que ça fait, pour de vrai |
|---|---|---|
| Forêt | nœud WavePreview, propriété **Forest** (mètres) | rayon de la vague : une plante s'ouvre quand la distance au cristal est plus petite que ce nombre |
| Éditeur | la fenêtre entière : arbre de la scène, vue 3D, inspecteur | dans l'éditeur, ce curseur agit directement : à 0 la forêt dort, remonté elle se réveille |
| Eau | `water.gdshader`, lignes 35 à 37 | `color`, `swell` et `light` : la couleur, le relief des vagues, les reflets lumineux |
| Ruines | matière `stone.tres`, **Inlay Color**, avec la sphère d'aperçu de Godot | la couleur des incrustations de toutes les pierres |
| Cœur | `heart.gd`, fonction `_on_energy` | allume un anneau, compte les étincelles, ouvre le Cœur à la troisième |
| Aube | **Dawn**, puis les quatre curseurs | le même principe pour le ciel et la lumière ; la touche R ramène les quatre à zéro |
| Bord des vagues | la vue **Wireframe** du moteur | la même prise, refaite en fil de fer, visible seulement là où la vague passe |

## Ce qui est vrai, ce qui est arrangé
- **Chaque pixel de Godot vient d'une capture du vrai éditeur** (Godot 4.8), ouvert sur une copie du projet. Rien n'est dessiné. Le montage recadre, agrandit et rapproche des morceaux de la même fenêtre (barre du haut, nom du nœud, lignes utiles) et assombrit les lignes qui ne servent pas.
- **Les réglages sont changés par un script, pas à la souris.** Aucun pointeur n'est montré.
- **Forêt et aube** : pendant la partie, c'est l'étincelle qui lance la vague, pas le curseur. L'inspecteur est photographié ensuite, aux valeurs exactes de chaque image de la prise.
- **Éditeur (4–7 s)** : là, c'est bien la propriété qui endort et réveille la forêt, dans la vue 3D. La caméra de la vue est celle de la prise ; les cadres de sélection ne sont pas affichés.
- **Eau** : la même prise a été filmée quatre fois, avec 0, 1, 2 puis 3 lignes actives ; le montage passe de l'une à l'autre au moment où la ligne se réactive. Dans l'éditeur, les lignes sont réellement mises en commentaire puis rétablies.
- **Ruines** : la couleur de la matière change réellement pendant la prise (animée par script) ; dans le jeu normal, elle reste dorée. La sphère d'aperçu est celle de Godot, monde réveillé.
- **Cœur** : le code affiché est celui qui tourne. Le surlignage suit l'ordre d'exécution, étalé sur une demi-seconde pour qu'on ait le temps de lire. `await wait(0.7)` est la vraie attente.
- **Le robot** reçoit de vrais appuis de touches, écrits à l'avance ; la caméra de film remplace celle du joueur. Machine sans carte graphique : images calculées une par une avec une horloge fixe, pas de capture en temps réel.

**Ajoutés au montage** : les textes, le logo de Godot, les traits de lumière, les surlignages, les mètres affichés dans le monde, la touche R, les halos, le mouvement des panneaux.

## Ce qui a changé depuis la version 3
| Version 3 | Version 4 |
|---|---|
| une petite ligne d'inspecteur, sans titre | de vrais panneaux, texte d'environ 37 px, lisible sur un téléphone |
| on voit que ça se réveille | on voit **quel réglage** réveille quoi |
| une seule idée technique, le curseur | curseur, scène, shader, matière, script, fil de fer |
| éditeur jamais montré en entier | la caméra recule : le jeu était dans Godot |
| compteur 0/3 à l'écran | le script compte vraiment les étincelles |
| 22,5 s | 24,5 s |

Gardé : monde endormi, étincelle dans les mains, arbres qui s'ouvrent, puits-fontaine, reflets, galets vivants, Cœur, colline qui ouvre les yeux, lever de soleil, R pour rejouer.

Dans le jeu, le code a été rendu lisible pour être montré (`water.gdshader`, `heart.gd`, `life.gdshaderinc`) ; le résultat à l'écran est le même.

## Vérifications
- Partie complète et « rejouer » joués sans erreur par l'autopilote, dans le projet et dans la version Linux exportée.
- Niveau sonore, crêtes, boucle et lisibilité à 390 px de large mesurés sur le fichier final.

## Limites connues
- Versions Windows et macOS exportées mais non lancées ici. Fluidité à vérifier sur une vraie machine.
- Le son n'a été contrôlé que par des mesures, pas à l'oreille.

## Outils réellement utilisés
Claude Code (Opus 5.6) a écrit les scripts Blender, le GDScript, les shaders, le montage et le son, à partir des briefs d'alex. Blender 4.0.2 pour les modèles, Godot 4.8 (Forward+) pour le jeu, l'éditeur et toutes les images, Python et ffmpeg pour le montage, la musique et les effets. Viennent de l'extérieur : la police Inter et le logo de Godot (Andrea Calabró, CC BY 4.0).
