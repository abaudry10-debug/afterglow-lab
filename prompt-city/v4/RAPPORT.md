# Rapport : version « 2,506 buildings. 14 designs. » (épisode 01, 24/12)

La version précédente (`version-integree/`) et tous ses rushes, scripts et projets Blender sont intacts.

## Ce qui change, et ce que ça a coûté
| Changement | Pourquoi | Coût |
|---|---|---|
| **Accroche neuve** (0–4 s) : gros plan clair du quartier nord, texte en haut dès la première image, puis recul sur l'île | l'ancienne était sombre, centrée sur la tour et son texte était à 81 % de la hauteur | plan nouveau, 120 images, environ 1 h sur le Mac, pause de veille comprise |
| **Une couleur par modèle** : les copies identiques s'allument, puis toute la ville prend 14 couleurs | l'idée se comprend sans lire | 35 min de masques dans le cloud, sans calcul de lumière ; puis montage |
| **Les 14 modèles côte à côte** (6–8 s), comptés un à un | montre ce que « 14 » veut dire : de vrais modèles, pas 14 immeubles | plan nouveau, 69 images, environ 20 min sur le Mac |
| Chaque modèle envoie sa lumière à ses copies (8–9 s) | relie les 14 modèles au système | montage |
| La construction garde les 14 couleurs, puis elles se fondent dans les vraies lumières | la partie technique était grise, elle devient la plus colorée | montage |
| Compteur refait : il suit les immeubles vraiment sortis du sol, et disparaît quand il ne bouge pas | l'ancien restait figé sur 124, puis sur 660 | recompté dans Blender en 1 min |
| « + 1 CENTRAL TOWER » | la tour centrale n'est ni dans les 14 ni dans les 2 506 | montage |
| Prompt réduit à sa première phrase, sans panneau, pendant que la ville se replie | aller à l'essentiel, garder la ville visible | montage, images existantes |
| Panneau de code et script retirés | demandé : pas de code brut | aucun |
| Hauteur, îles, couchant resserrés | même vue trop longtemps | montage, images existantes |
| Vol final : dessous de l'île, cascade, canal, tour, en 4 s au lieu de 7 | garder le plus fort, retirer les répétitions | montage, images existantes |
| **Boucle** : plongeon depuis le large jusqu'à la première image exacte | relance la lecture | montage : l'accroche à l'envers |
| Musique et effets réécrits pour ce rythme | énergie qui monte par paliers, sans creux au milieu ; une note par modèle | 40 s de calcul |

Durée : 22 s au lieu de 27. Images 3D nouvelles : 189 sur 660. Quatre images de l'accroche (22, 23, 46, 47) sont sorties filées à cause d'une erreur dans mon script de caméra : corrigée, puis images refaites dans le cloud (3 min chacune). Rien n'a été installé sur le Mac.

## Mesures
| | Version précédente | Cette version |
|---|---|---|
| Luminosité moyenne, 0–3 s (sur 255) | 70 | 129 |
| Intensité des couleurs, 0–3 s (écart moyen entre canaux) | 38 | 55 |
| Texte de l'accroche | à 0,35 s, à 81 % de la hauteur | dès la première image, entre 13 et 26 % de la hauteur |
| Niveau sonore | −14 LUFS | −14 LUFS, crête −0,8 dB dans le MP4 |

Repères : « Every jump » est à 169 de luminosité et « Every hit » à 109 sur la même mesure.

## Ce que cette vidéo ne prétend pas
- Pas « 2 506 modèles uniques » : 14 modèles copiés.
- Pas « une seule phrase, sans retouche » : le prompt est annoncé comme le départ (« It started with a prompt »).
- Pas de temps réel ni de prise unique : la description dit « sped up ».
- Les couleurs et les traits sont ajoutés au montage, à partir du vrai modèle et de la vraie position de chaque immeuble. La description le dit.
- Les nœuds visibles (Scatter, Skyline, Islands, Sunset amount) sont de vraies captures de Blender, avec les valeurs qui ont calculé l'image derrière.

## Contrôle « un inconnu qui défile »
Fait sur les images finales réduites à la taille d'un téléphone.
| Question | Réponse |
|---|---|
| La première image arrête-t-elle ? | Ville claire, dense et déjà en mouvement, texte lisible dès l'image 0 ; à 0,5 s une première tour s'allume. |
| Comprend-on 2 506 contre 14 ? | Oui sans son : « SAME DESIGN × 112 », puis toute la ville en 14 couleurs avant 4 s. |
| Une raison de rester après 2 s ? | Les copies s'allument, puis on attend de voir les 14. |
| Le processus est-il relié ? | Chaque couleur reste la même, des modèles isolés jusqu'à la ville entière. |
| De plus en plus impressionnant ? | 14 modèles, une île, neuf îles, couchant, lumières, vol. |
| La boucle a-t-elle du sens ? | Le plongeon finit exactement sur la première image. |

Point le plus fragile à mon avis : 4 à 6 s, le passage au prompt. C'est là que je regarderais la courbe de rétention en premier.

## Limites
- **Je ne peux pas écouter le son.** Je l'ai réglé par mesures (niveau par demi-seconde, équilibre grave/aigu, raccord de la boucle). Une écoute au casque et sur téléphone reste à faire par alex.
- « × 112 » et « × 134 » comptent les copies de toute la ville ; à cet instant, on n'en voit qu'une partie.
