# Enseignements tirés des chiffres

Ce que les statistiques nous apprennent, clip après clip. Mis à jour à chaque bilan (voir `journal/amelioration-continue.md`).
Ce ne sont **pas des règles** : une règle n'entre dans `decisions.md` que si l'auteur la décide.
Chaque enseignement a un statut :

- **hypothèse** : vu sur 1 ou 2 clips, à tester exprès ;
- **soutenu** : vu sur au moins 3 clips comparables, rien de contraire ;
- **contredit** : un test exprès a donné l'inverse (on le garde pour ne pas le retester) ;
- **proposé en règle** : soumis à l'auteur, en attente de sa décision ; **règle** : décidé, voir `decisions.md`.

Indicateurs (définis dans `tools/hook-report.mjs`) : restés, rétention à 3 s, perf. relative à 3 s (0,5 = moyenne de YouTube),
rétention à mi-vidéo, % regardé, abonnés et partages pour 1 000 vues, vues J0–J2.

## Accroche (les 3 premières secondes)

| # | Enseignement | Clips qui le montrent | Statut | Prochain test |
|---|---|---|---|---|
| A1 | Une 1re image comprise sans lire et sans le son fait rester ; une accroche qui demande de lire ou d'écouter fait balayer. | pour : pixel (49 % restés), triches (48 %), vallée ASCII (42 %) · contre : 3 modèles (23 %), musique « Listen. » (31 %) | hypothèse forte | prochain clip : 1re image muette et lisible en 0,5 s |
| A2 | Une question de quiz en accroche (« Opus, Haiku or Sonnet? ») fait balayer et ne fait pas commenter. | 3 modèles (23 % restés, 0 commentaire) | hypothèse (1 clip) | une accroche question « pari » (« Which one…? ») avec l'image qui répond déjà à moitié |
| A3 | L'accroche centrée sur le spectateur (« YOUR ») marche. | triches 1 (48 %) | hypothèse (1 clip) | partie 2 (même accroche) à juger dès que ses J0–J2 arrivent |
| A4 | Un beau premier plan ne suffit pas à retenir. | 270 caractères (perf. 3 s 0,29, la pire) | hypothèse | — |
| A5 | L'ouverture lente n'est pas forcément punie si l'image est claire. | pixel (ouverture lente, meilleur taux de restés) | hypothèse (1 clip, ancien) | — |

## Corps du clip (mi-vidéo et fin)

| # | Enseignement | Clips qui le montrent | Statut | Prochain test |
|---|---|---|---|---|
| C1 | La rétention à mi-vidéo sépare le gros succès des autres, plus que l'accroche. | 50 years (94 % à mi-vidéo, restés moyens) contre vitrine, 270 caractères, réveil (36–41 %) | soutenu (5 clips) | — |
| C2 | Une évolution continue, comptée et annoncée retient mieux qu'une liste, et qu'une démonstration sans repère. | 50 years > triches > 270 caractères | hypothèse forte | même sujet en « progression comptée » contre « 4 astuces » |
| C3 | La durée (12 à 29 s) ne montre pas d'effet propre. | 14 clips | hypothèse | — |

## Sujet et public

| # | Enseignement | Clips qui le montrent | Statut | Prochain test |
|---|---|---|---|---|
| S1 | Les sujets que vit le joueur battent les sujets d'outil (modèles d'IA) ou d'histoire (Vesper). | haut : 50 years, triches · bas : 3 modèles, vitrine, réveil | soutenu | technique pure (rayons, zoom) : à juger dès que leurs données arrivent |
| S2 | Les abonnés viennent de l'émerveillement qui dure jusqu'au bout. | 50 years : 7 des 14 abonnés mesurés | hypothèse | — |
| S3 | YouTube ne partage presque pas : le partage se mesure sur Instagram (captures). | 4 partages YouTube au total | soutenu | — |

## Journal des bilans

Le plus récent en haut. Une ligne par bilan : date, clips jugés, ce qui a bougé dans les tableaux ci-dessus.

- **16/12** — Création du fichier à partir de l'audit complet du 16/12 et du premier `journal/analytics/hooks.md`. Données Analytics jusqu'au 13/12 : 6 clips jugeables. En attente : IA qui saute, rayons, zoom, triches 2, puis les clips du 16/12.
