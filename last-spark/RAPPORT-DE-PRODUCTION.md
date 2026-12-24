# Rapport de production, Behind the Prompt 02

## Outils réellement utilisés
| Outil | Rôle |
|---|---|
| Claude Code (Opus 5.6) | a écrit les scripts Blender, le GDScript, les shaders, le montage et le son, à partir du brief d'alex |
| Blender 4.0.2 | tous les modèles, fabriqués par script (`kit.py`, `assets.py`), avec occlusion cuite dans les couleurs de sommets |
| Godot 4.8, Forward+ | le jeu, l'éditeur filmé, toutes les images de jeu |
| Python (numpy, numba, OpenCV, Pillow), ffmpeg | montage, étalonnage, musique et effets synthétisés |

Aucun modèle, texture, son ou image pris ailleurs. Seules les polices (Inter, JetBrains Mono) viennent de l'extérieur.

## Ce que montre chaque plan
| Temps | Image | Ce qui est vrai, ce qui est arrangé |
|---|---|---|
| 0–3 s | prise de jeu | le robot est commandé par de vrais événements clavier ; caméra de film à la place de celle du joueur |
| 3–6 s | la même prise à l'envers, Claude Code devant | vraie interface de Claude Code v2.1.358 ; le texte est un extrait mot pour mot du brief, tapé pour la capture. Le brief complet a été envoyé dans le projet, pas dans ce terminal. Ce Claude Code n'était pas connecté à un compte : l'image est coupée au-dessus de la ligne qui le dit, et aucune réponse n'est montrée |
| 6–11 s | éditeur Godot | vraie fenêtre, vraie scène ; un plugin change des valeurs réelles (relief, visibilité, croissance du jardin, taille) pour que la scène se remonte dans l'ordre. L'exposition et le contraste de la vue 3D sont plus forts que dans le jeu pour y voir clair |
| 11–13 s | éditeur de shaders | le shader commun à toutes les plantes ; la valeur affichée est celle envoyée au shader |
| 13–15 s | inspecteur de particules | la vraie gerbe du cristal, 420 particules |
| 15–18,5 s | prise de jeu, caméra du joueur | le script affiché est `robot.gd` ; les lignes surlignées suivent les instants réels, légèrement étalés pour être lisibles |
| 18,5–27 s | prises de jeu | caméra du joueur, puis caméra de film pour le Cœur et l'envol final |

**Pas de temps réel** : la machine de production n'a pas de carte graphique. Godot a calculé chaque image en rendu logiciel (plusieurs secondes par image) avec une horloge fixe de 30 images par seconde. Les images sont celles du jeu ; la fluidité sur une vraie carte graphique n'a pas pu être mesurée ici.

## Techniques
- **Un état du monde, quatre cercles** : `waves.gd` et `life.gdshaderinc` partagent la même formule. Aucune plante n'est animée une par une.
- **Végétation** : 17 336 plantes placées par règles (hauteur, pente, distance aux chemins, bosquets), graine fixe, affichées par paquets (MultiMesh).
- **Shaders** : plantes translucides qui ploient au passage du robot, cristaux à cœur lumineux, veines d'énergie au sol, gravures des ruines, eau avec reflet, planète, aurore, aube.
- **Robot** : marche calculée (jambes, bras, tête, écharpe), regard vers la source la plus proche, lanterne dans le dos.
- **Test automatique** : le niveau entier est joué au clavier et à la souris simulés, dans le projet et dans la version Linux exportée. Les trois sources, le Cœur et l'escalier final sont atteints en 35 s.

## Limites connues
- Versions Windows et macOS exportées mais non lancées ici. Performances à vérifier sur une vraie machine.
- Pas de version web : le rendu utilisé (Forward+) n'y est pas disponible.
