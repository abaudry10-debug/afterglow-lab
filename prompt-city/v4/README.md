# Behind the Prompt, épisode 01, version « 2,506 buildings. 14 designs. »

Version « rétention d'abord » demandée par alex le 24/12. Les versions précédentes (`../v2/`, `../v3/`) et leurs vidéos sont intactes ; ce dossier réutilise leurs images et n'en remplace aucune.

**L'idée** : une couleur = un modèle d'immeuble, du début à la fin. On voit les copies s'allumer partout, puis les 14 modèles côte à côte, puis la ville qui se remplit de ces 14 couleurs, puis les vraies lumières.

## Les chiffres, comptés dans Blender (`verifier.py`, `chiffres.json`)
| | Nombre | Ce que c'est |
|---|---|---|
| **14** | modèles d'immeubles | 6 bas (« House 01 » à « 06 ») et 8 tours (« Tower 07 » à « 14 »), 14 maillages tous différents |
| **2 506** | immeubles | copies de ces 14 modèles placées par l'arbre Geometry Nodes : 660 sur l'île centrale, 1 846 sur les 8 autres |
| 1 | tour centrale | modèle à part, dans aucun des deux nombres ; la vidéo l'annonce par « + 1 CENTRAL TOWER » |
| non comptés | villes lointaines | 7 silhouettes de 150 tours à l'horizon, faites des mêmes 14 modèles |

« × 112 » et « × 134 » dans l'accroche : copies des modèles « Tower 09 » et « Tower 10 » dans toute la ville.

## Le montage
| Temps | Image | Origine |
|---|---|---|
| 0–4 s | le quartier nord éclairé de face, puis recul ; copies identiques qui s'allument, puis les 14 couleurs | **plan nouveau** `open`, 120 images |
| 4–6 s | la ville rentre dans le sol pendant que le début du vrai prompt s'écrit | accroche v2 à l'envers |
| 6–8,3 s | les 14 modèles sortent un à un de l'île nue, puis se changent en traits de lumière | **plan nouveau** `designs`, 69 images |
| 8,3–14,5 s | densité, hauteur, îles, couchant : les vrais nœuds et leur effet | plan `system` et nœuds filmés de la v3, resserrés |
| 14,5–17 s | les couleurs se fondent dans les lumières de la ville | `wave` v2 |
| 17–21 s | dessous de l'île, cascade, canal, tour | `finale` et `hook` v2, enchaînés |
| 21–22 s | plongeon jusqu'à la première image (boucle) | `open`, à l'envers |

## Fichiers
| Fichier | Rôle |
|---|---|
| `flow4.py` | minutage, caméras des deux plans nouveaux, place des 14 modèles ; partagé par le rendu, le montage et le son |
| `shots4.py` | rendu des deux plans, et des masques « quel modèle est ce bâtiment ? » (`ids:…`) pour tous les plans |
| `edit4.py` | montage : couleurs, textes, compteur, traits, étalonnage |
| `synth.py`, `music4.py` | musique et effets, entièrement synthétisés |
| `save_blend.py` | projet Blender des deux plans nouveaux, prêt à ouvrir (`behind-the-prompt-01-2506.blend`, 189 images animées) |
| `verifier.py`, `chiffres.json` | les nombres ci-dessus |
| `debout.py`, `debout.json` | combien d'immeubles sont vraiment sortis du sol, image par image, pendant la première vague |

## Tout refaire
    R=/chemin/rushes      # hook, wave, finale (v2), system et noeuds (v3)
    blender --factory-startup -b -P shots4.py -- designs $R/designs 100 24     # 69 images
    blender --factory-startup -b -P shots4.py -- open $R/open 100 24           # 120 images
    for p in open designs system wave; do python3 shots4.py ids:$p $R/ids/$p 100 1; done
    python3 verifier.py chiffres.json ; python3 debout.py debout.json
    python3 music4.py son
    python3 edit4.py $R sortie.mp4 --son son/mix.wav
Images de contrôle : `python3 edit4.py $R dossier --stills 0,1.2,2.4,3.8`. Changer un texte, une couleur ou un trait ne demande que le montage (3 min).
