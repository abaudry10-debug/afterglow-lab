# Behind the Prompt, épisode 01, version intégrée

Révision du 24/12 : la ville reste plein écran du début à la fin et la technique vient se poser dessus. La version finale précédente (`../v2/`) et le prototype sont intacts ; ce dossier s'appuie dessus sans les modifier.

## Ce qui change
| Temps | Image de base | Technique posée dessus |
|---|---|---|
| 0–3,5 s | accroche (v2, inchangée) | aucune |
| 3,5–6 s | l'accroche à l'envers : la ville rentre dans le sol (images v2 réutilisées) | la vraie session de Claude Code, en incrustation translucide : la phrase, puis le script qu'il propose |
| 6–17,5 s | **un seul plan nouveau**, calculé pour cette version (`system.py`, 345 images) | éditeur de texte de Blender, puis vrais nœuds Scatter/Build, Skyline, Islands, Sunset amount |
| 17,5–27 s | vague de lumière, révélation, vol final (v2, inchangés) | aucune |

## Les deux aperçus
| | A, studio intégré | B, cause et effet (retenue) |
|---|---|---|
| Principe | la vraie fenêtre de Blender en incrustation | les vrais nœuds, sortis de la fenêtre et reliés à ce qu'ils changent |
| Surface prise par l'interface | 30 % de l'image, de 7,3 à 16,5 s | 6 à 15 % selon le nœud |
| Sur un téléphone | on reconnaît Blender, mais on regarde deux choses à la fois | l'œil suit le trait du réglage jusqu'aux immeubles |
| Limite | la ville et la technique restent deux images | moins « logiciel » : le nom de l'outil est écrit en petit au-dessus |

La version recommandée est B, avec la vraie fenêtre de Claude Code de A au début.

## Fichiers
| Fichier | Rôle |
|---|---|
| `flow.py` | le minutage des gestes, les réglages et la caméra du nouveau plan ; partagé par le rendu, les captures, le montage et le son |
| `system.py`, `rendu_mac.sh` | le rendu du plan (Cycles, 20 échantillons), reprend où il s'est arrêté |
| `tree.py` | le seul changement dans l'arbre de nœuds : la carte des rues passe par « Selection » |
| `studio3.py`, `shots3.py`, `run3.sh`, `film3.py` | les nœuds filmés en grand dans la vraie fenêtre de Blender, puis détourés (deux captures, fond noir et fond blanc) |
| `replay3.cjs` | rejoue la vraie session de Claude Code enregistrée par `../v2/record.py` |
| `edit3.py` | le montage (`--style a`, `b` ou `c`) |
| `music3.py` | la même musique, effets recalés |
| `compte.json`, `reperes.json` | immeubles comptés image par image ; position et date de naissance de chaque immeuble de l'île centrale |
| `world_facts.py` | courbe, îles et soleil : les mêmes formules que la scène, pour accrocher les traits aux objets |
| `save_blend.py` | fabrique le projet Blender du nouveau plan |

## Tout refaire
    R=/chemin/rushes      # avec hook, wave, reveal, finale et build de la v2 (voir ../v2/README.md)
    python3 system.py $R --count                                   # compte.json
    ./rendu_mac.sh /Applications/Blender.app/Contents/MacOS/Blender $R/system   # 345 images
    for k in "a" "b 0" "b 1" "b 2" "b 3" "b 4"; do python3 film3.py $R/noeuds $k; done    # Blender 4.0.2 sous Linux, run3.sh d'abord
    XTERM=.../node_modules/@xterm/xterm node replay3.cjs prise2.jsonl $R/session
    python3 music3.py son
    python3 edit3.py $R sortie.mp4 --style c --son son/mix.wav
Images de contrôle : `python3 edit3.py $R dossier --style b --stills 4.2,8.2,12.4,14.2`.

## Régler
- Déplacer un geste : les couples de `flow.py`. Si un geste change, il faut recalculer les images concernées (`system.py`), refilmer le nœud (`film3.py`) et relancer le son.
- Déplacer ou agrandir un nœud, un trait, un compteur : `CUT` et `tech_b` dans `edit3.py`, sans aucun calcul 3D.
- Changer la phrase ou le script : refaire une vraie session (`../v2/record.py`), jamais une fausse.

## Pièges
- Une courbe de nœud modifiée par script n'est pas recalculée au rendu sans `update_tag()` sur l'arbre et sur l'objet.
- Animer « Density Max » redistribue la moitié des immeubles à chaque image ; animer « Density Factor » en ajoute sans déplacer les autres.
- La session enregistrée contient un chemin personnel (17,5 à 18,2 s) : `replay3.cjs` coupe ce passage et le fichier `.jsonl` ne va jamais dans le dépôt.
