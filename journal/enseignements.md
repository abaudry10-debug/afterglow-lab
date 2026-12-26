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
| A6 | Les deux plus gros succès commencent simples, clairs et calmes, puis s'enrichissent et accélèrent ; ils ne montrent pas la récompense au début. Luminosité moyenne 0–3 s (sur 255) : every-jump 169, every-hit 109, prompt-city 68. | pour : every-jump, every-hit · 14 clips mesurés : clarté et vues Instagram, Spearman 0,55 ; saturation 0,60 (deux succès pèsent lourd, clips d'avant le 16/12 non mesurés) | hypothèse (24/12) | prompt-city : comparer sa perte 4→7 s et sa fin aux succès si elle est publiée |
| A7 | Sur TikTok, l'ouverture volontairement laide fait partir plus vite que sur Instagram : « Every jump » garde ~56 % du public à 3 s contre 73 % (mesures voisines, pas identiques), et ceux qui restent aiment autant (26 j'aime pour 1 000 vues sur les deux). Autre cause possible : le public, à 75 % en France. | Every jump (captures du 26/12) | hypothèse (1 clip) | `every-jump/tiktok/` : le monde fini d'abord, puis les rectangles |

## Corps du clip (mi-vidéo et fin)

| # | Enseignement | Clips qui le montrent | Statut | Prochain test |
|---|---|---|---|---|
| C1 | La rétention à mi-vidéo sépare le gros succès des autres, plus que l'accroche. | 50 years (94 % à mi-vidéo, restés moyens) contre vitrine, 270 caractères, réveil (36–41 %) | soutenu (5 clips) | — |
| C2 | Une évolution continue, comptée et annoncée retient mieux qu'une liste, et qu'une démonstration sans repère. | 50 years > triches > 270 caractères | hypothèse forte | même sujet en « progression comptée » contre « 4 astuces » |
| C3 | La durée (12 à 29 s) ne montre pas d'effet propre. | 14 clips | hypothèse | — |
| C4 | La falaise est entre 4 et 7 s, juste après l'accroche : on garde quand l'image de l'accroche continue et change sous les yeux, on perd quand on coupe vers une autre scène, du code ou un texte à lire. | perte 4→7 s : 50 years −14, triches −15 · tweet (coupe vers le code) −32, réveil (texte) −40, vitrine (montage) −48 | soutenu (19 courbes, 20/12 : 12–15 points perdus si l'image continue, 33–47 si coupe) | Fallout, Gacha, GTA 6 refaits en v2 (image d'accroche qui continue à 3–7 s) : comparer leur perte 4→7 s aux clips d'avant |
| C5 | Une escalade vers une destination annoncée coûte de moins en moins par étape ; une liste d'éléments égaux perd la même part à chaque étape. | 50 years −17/−12/−6/−1 par époque · triches −24/−14/−8/−8 | hypothèse (2 clips) | extra-34 « Every GTA map. To scale. » (gabarit escalade, sujet hors graphismes) |
| C6 | La phrase de conclusion fait partir : elle doit tomber dans la dernière 1,5 s, suivie aussitôt de la boucle. | 50 years −16 après l'arrivée, trou noir −13 | hypothèse | — |

## Sujet et public

| # | Enseignement | Clips qui le montrent | Statut | Prochain test |
|---|---|---|---|---|
| S1 | Les sujets que vit le joueur battent les sujets d'outil (modèles d'IA) ou d'histoire (Vesper). | haut : 50 years, triches · bas : 3 modèles, vitrine, réveil | soutenu | technique pure (rayons, zoom) : à juger dès que leurs données arrivent |
| S2 | Les abonnés viennent de l'émerveillement qui dure jusqu'au bout. | 50 years : 7 des 14 abonnés mesurés | hypothèse | — |
| S4 | Instagram préfère les comparaisons d'époques ; YouTube préfère les failles et triches. Les j'aime vont à la beauté, les vues à l'attente d'un résultat. | PS1 4 581 IG / 1 832 YT ; ONE frame 2,6 % de j'aime mais fin 25 % ; IA en rond 0,7 % de j'aime, fin 41 % | hypothèse (20/12) | — |
| S5 | Un résultat attendu jusqu'à la dernière seconde fait les vues (rétention à la fin ≥ 35 %). | 50 years, IA en rond, IA qui saute contre ONE frame, rayons, pixel | hypothèse forte (19 courbes) | « This AI has never lost » (pause) |
| S6 | Sur Instagram, les vues suivent le peu de balayés à 3 s et le % regardé ; il faut en plus une réaction (j'aime, enregistrements) pour dépasser quelques milliers de vues. | 22 Reels depuis le 13/12 : Spearman −0,66 et +0,71 · Every jump et triches 1 ont les deux · IA en rond retient mais ne fait pas réagir (3 046 vues) | hypothèse forte (23/12) | — |
| S7 | Le format « Every X makes this Y » (transformation comptée à chaque geste) porte le succès, pas seulement l'actualité d'Opus 5.6. | pour : Every jump 403 183 vues IG · la voiture 119 968 en 4 h 33, sans nommer Opus 5.6 à l'écran · le boss 29 907 IG et 36 096 YT · la porte 14 081 IG · contre : l'épée 3 604 IG à +23 h, alors qu'elle nomme Opus 5.6 | soutenu sur Instagram (26/12) | extra-79 et 80, au même âge : un sujet reconnu en 1 s (voiture, dragon) fait-il mieux qu'un objet moins parlant (épée) ? |
| S8 | L'écart entre réseaux vient de l'élargissement après le premier test, pas du clip : un même fichier peut faire 180 fois plus sur un réseau que sur un autre, et le gagnant change selon le réseau. Un clip ne se juge donc jamais sur TikTok seul. | 6 clips relevés sur les trois réseaux le 26/12 (307 à 714 vues sur TikTok, 1 440 à 403 183 sur Instagram) | hypothèse forte (26/12) | TikTok Studio : rétention et pays des spectateurs de la voiture |
| S3 | YouTube ne partage presque pas : le partage se mesure sur Instagram (captures). | 4 partages YouTube au total | soutenu | — |

## Journal des bilans

Le plus récent en haut. Une ligne par bilan : date, clips jugés, ce qui a bougé dans les tableaux ci-dessus.

- **26/12 (18h06)** — Relevé des trois réseaux demandé par l'auteur. La voiture : 119 968 vues Instagram en 4 h 33, 23 % balayés (record du compte), contre 1 099 sur YouTube et 673 sur TikTok. S7 passe à « soutenu sur Instagram », S8 ajouté (écart entre réseaux). Détail : `publications.md`, « Relevé des trois réseaux du 26/12 ».
- **23/12 (15h45)** — Premier relevé Instagram automatique (30 Reels). « Every jump » : 337 691 vues, meilleur taux de balayés du compte (26 %), 73 % regardé, 26 j'aime pour 1 000 vues. Ajout de S6 et S7. Détail : fin de `publications.md`.

- **21/12 (23h)** — Relevé demandé par l'auteur. Nouvelles courbes (clips du 18–19/12) : la voiture qui triche a la meilleure accroche de la chaîne (54 % restés) mais le corps le plus faible (55 % regardé, 15 % à la fin) : la prémisse « le jeu triche » accroche, l'explication fait partir (soutient S5 : il faut une récompense gardée pour la fin). Océan : 42 % restés, 18 % à la fin. Écran : 78 % regardé, 28 % à la fin. Feu de camp : 13 % restés, 288 vues (le contemplatif ne marche pas sur YouTube, S4). Compteur public : cartouche 1 195 vues en 11 h (meilleur départ depuis PS1), Noël 1 126, pop-in 1 078 ; la vidéo du 21/12 à 19h03 (titre de l'océan par erreur) est un autre clip, « This sea is 8 sine waves », pas un repost : 276 vues en 4 h, à suivre sous son vrai titre. Clip proposé : « Holding B NEVER caught a Pokémon » (Gaming Myths #2).
- **20/12 (12h)** — Analyse complète demandée par l'auteur (`journal/analyse-hooks-2026-12-20.md`, 19 courbes, vues Instagram par captures). Nouveaux constats : les j'aime ne prédisent pas les vues (Spearman −0,12) ; le % regardé (+0,71), la fin (+0,65) et la perte 4→7 s (−0,66) les prédisent. Les j'aime vont aux clips beaux (ONE frame 2,6 %, ASCII 2,4 %), les vues aux clips qui font attendre un résultat (50 years fin 45 %, IA en rond 41 %, IA qui saute 38 %). C4 passe à « soutenu » (19 courbes). Par sujet : faille/triche 2 301 vues YT médianes > années 1 832 > rendu 1 373 > IA-outil/Vesper 994. Hypothèse S4 ajoutée (Instagram préfère les comparaisons d'époques : PS1 4 581). Clip proposé pour tester S5 : « This AI has never lost » (IA qui met le jeu en pause).

- **18/12 (18h)** — Analytics toujours arrêté au 15/12 : aucun nouveau clip jugeable. Compteur public : premier lot de 1 000 à 1 800 vues en 24 h puis arrêt pour la plupart ; relancés au-delà : 50 years (5,3 k), IA qui tourne en rond (2,9 k, +388 en 20 h), triches 1 (2,8 k). ONE frame : 3,1 % de j'aime (record), PS1 1,6 k en 16 h. Rien ne bouge dans les tableaux tant que les courbes du 16 au 18/12 ne sont pas arrivées ; piste à vérifier pour S1 : le « paradoxe de joueur » lisible en une image est le point commun des clips relancés.

- **16/12 (15h)** — Analyse seconde par seconde des 10 courbes de rétention (`journal/analyse-structure-2026-12-16.md`) : ajout de C4 (falaise 4–7 s), C5 (escalade contre liste), C6 (fin). Compteur public : IA qui saute arrêtée à 1,8 k, zoom à 1,4 k, rayons 1,2 k ; triches 2 meilleur départ (1 353 à 6 h). Courbes des clips du 14 au 16/12 attendues du 17 au 19/12.

- **16/12** — Création du fichier à partir de l'audit complet du 16/12 et du premier `journal/analytics/hooks.md`. Données Analytics jusqu'au 13/12 : 6 clips jugeables. En attente : IA qui saute, rayons, zoom, triches 2, puis les clips du 16/12.
