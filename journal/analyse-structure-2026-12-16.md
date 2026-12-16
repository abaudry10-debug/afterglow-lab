# Analyse de structure des Shorts — 16/12/2026

Relevé YouTube Studio lancé le 16/12 à 14h56 UTC (`journal/analytics/latest.json`). Analytics s'arrête au **13/12** :
10 vidéos ont une courbe de rétention, les 5 plus récentes n'ont encore que le compteur public.
Méthode : la courbe de chaque vidéo (100 points) est ramenée à la seconde, puis **normalisée à 100 à 1 s**
(sinon les revisionnages du début, au-dessus de 100 %, faussent la lecture). « −20 » = 20 % des spectateurs présents à 1 s sont partis.
Chaque perte est mise en face de ce qui est à l'écran à cette seconde (déroulés dans le code des scènes et `journal/clips.md`).

## 1. Le constat principal : tout se joue entre 4 et 7 s, pas dans les 3 premières

Sur les 10 courbes, la chute des 3 premières secondes est faible et presque identique (−2 à −12).
La vraie falaise est **juste après l'accroche, entre 4 et 7 s** : c'est là que les vidéos se séparent.

| Vidéo | Restants à 4 s | à 7 s | Perte 4→7 s | Ce qui est à l'écran à 3–7 s |
|---|---|---|---|---|
| 50 years | 89 | 75 | **−14** | La même scène continue : rembobinage puis 1976 démarre, le chien court, aucun texte à lire |
| Triches 1 | 86 | 71 | **−15** | La même scène continue : le 1er saut raté/réussi, la ligne de code apparaît |
| Vallée ASCII | 98 | 78 | −20 | Zoom sur les lettres + « Look closer… / Every dot of colour is a character » |
| Musique en code | 92 | 69 | −23 | (déroulé non relu) |
| Trou noir | 87 | 63 | −24 | (déroulé non relu) |
| 3 modèles Claude | 94 | 67 | −27 | Passage au 1er des 3 jeux (coupe) |
| Un tweet (270 car.) | 94 | 62 | **−32** | Coupe vers le code : « This is the entire code. » (3,0 s) |
| Réveil (Vesper) | 97 | 57 | **−40** | Texte d'histoire à lire |
| Vitrine (Vesper) | 97 | 49 | **−48** | Montage de coupes rapides (colline, centrale, ruines…) |

**Lecture.** Le spectateur donne environ 4 s à la vidéo, puis décide sur ce qui *suit* l'accroche.
On le garde quand **l'image de l'accroche continue et change sous ses yeux** ; on le perd quand on coupe vers autre chose
(un montage, du code, un texte à lire). Les deux meilleurs clips n'ont pas de « 2e scène » à 4 s : leur 2e temps *est* la 1re image qui évolue.

## 2. Le corps : une escalade vers un but annoncé retient, une liste saigne

Perte par chapitre (en points, base 100 à 1 s) :

| Vidéo | Chapitre 1 | Chapitre 2 | Chapitre 3 | Chapitre 4 | Fin |
|---|---|---|---|---|---|
| 50 years (1976 → 1985 → 1991 → 1996 → 2026) | −17 | −12 | −6 | **−1** | −16 |
| Triches 1 (4 astuces de même poids) | −24 | −14 | −8 | −8 | — |
| Un tweet (code → 3 étapes de construction → musique) | −28 | −31 sur 6 s | −12 | −5 | |
| Trou noir | −41 jusqu'à 8 s | plateau 8–18 s (−10) | | | −13 |

- Dans « 50 years », **chaque époque coûte moins que la précédente** : entre 1996 et l'arrivée en 2026, la courbe est plate.
  La destination était promise dès l'image 0 (la 1re image *est* 2026) et chaque étape est visiblement plus belle que la précédente :
  le spectateur veut voir la suivante.
- Les triches perdent 8 points à chaque nouvelle astuce jusqu'au bout : 4 éléments de même poids, rien n'annonce que la 4e sera la meilleure.
- Le tweet perd le tiers de son public pendant l'explication (code + étapes) : c'est un cours, pas une évolution qu'on regarde.

## 3. La fin : la phrase de conclusion fait partir

« 50 years » perd 16 points dans ses 6 dernières secondes, après l'arrivée en 2026 et « Drawn entirely in code. / 0 image files. ».
Le trou noir perd 13 points sur la fin aussi. Une fois la promesse tenue, rien ne retient.
À l'inverse, toutes les courbes remontent en **performance relative** sur la fin : les boucles parfaites marchent (revisionnages).
→ La conclusion doit tomber dans la **dernière seconde et demie** et la vidéo doit repartir aussitôt sur l'image 0.

## 4. Les 5 vidéos récentes (compteur public seulement, Analytics arrive du 17 au 19/12)

| Vidéo | Vues à 6 h | à 24 h | à 48 h | Dernier relevé | Lecture |
|---|---|---|---|---|---|
| 50 years (repère) | 1 193 | 3 349 | 5 183 | 5 270 | le seul qui a continué après 24 h |
| Triches 1 (repère) | 1 082 | 2 011 | 2 616 | 2 713 | |
| L'IA apprend à sauter | 1 226 | 1 742 | 1 811 | 1 811 (+51 h) | très bon départ puis arrêt net : suspect au milieu (à vérifier sur la courbe) |
| 1 ray per pixel | 574 | 1 110 | — | 1 220 (+45 h) | départ lent, 2,9 % de j'aime |
| Zoom into 1 pixel | 1 070 | 1 377 | — | 1 380 (+28 h) | arrêté à 24 h |
| Triches 2 | **1 353** | — | — | 1 743 (+22 h) | meilleur départ de la chaîne, mais 0,4 % de j'aime |
| Ascenseurs | — | — | — | 844 (+4 h) | dans la moyenne haute |

Les deux sujets « technique pure » (rayons, zoom) plafonnent vers 1,2–1,4 k comme annoncé par l'enseignement S1.
La partie 2 des triches confirme que la suite reprend le public (portée), pas encore qu'elle le retient.

## 5. Les clips prêts, relus avec ces constats

| Clip prêt | Ce qui se passe à 3–7 s | Risque | Correction proposée |
|---|---|---|---|
| Fallout train | L'image se fige, la caméra descend sous la carte, la rumeur à lire, tampon FALSE à 5,6 s | **élevé** : détour par la rumeur pile dans la fenêtre critique, image figée | Garder le train en mouvement ; tampon FALSE dès ~3,5 s ; une seule ligne de texte |
| Gacha pity | Graphique « 0.6 % », ligne plate au ras du sol, 2 phrases | moyen : graphique immobile + lecture | Laisser le compteur de vœux tourner pendant l'explication ; montrer la ligne qui commence à monter avant 7 s |
| GTA 6 à 60 FPS | La ville se vide, ralenti ×36, 2 phrases | moyen : on retire l'image d'accroche | Garder la ville pleine et poser la barre 16,7 ms dessus ; une phrase |
| Juice (6 lignes) | 1re ligne tapée sur la même scène | faible : même scène, effets **cumulés** jusqu'à « ALL 6 TOGETHER » = escalade | à publier tel quel, c'est le plus proche de la structure de « 50 years » |
| Rubber band, IA triche | Même scène qui continue (course) | faible à 3–7 s ; format OFF/ON ensuite | à publier ; regarder si la courbe saigne par étape comme les triches |

## 6. La structure recommandée (gabarit « escalade »)

| Temps | Ce qu'on fait | Pourquoi (courbes) |
|---|---|---|
| 0–0,5 s | Image en mouvement qui est déjà le sujet ; ≤ 6 mots ; si possible **la destination** (« 1976 → 2026 ») | les 3 premières s se ressemblent : l'accroche ne suffit pas, elle doit promettre une suite |
| 0,5–3 s | 1er changement visible **sur la même image**, sans coupe | 50 years, triches |
| **3–7 s** | Pas de coupe vers une autre scène, pas de code, pas de bloc à lire ; un compteur ou une jauge qui avance | la falaise de 4–7 s (−14 contre −32 à −48) |
| 7–20 s | 3 à 5 étapes, **chacune plus forte que la précédente**, jauge « où on en est / où on va », transitions dans l'image | 50 years : −17, −12, −6, −1 ; liste égale : −8 à chaque étape |
| 20–24 s | Arrivée = la plus belle image ; la phrase de fin dans la dernière 1,5 s ; boucle immédiate sur l'image 0 | fin de 50 years −16 après la conclusion |

Règles de lecture : une ligne de texte toutes les 3 s au plus ; un chiffre plutôt qu'une phrase.

## 7. Prochain clip conseillé

**« Every open world, to scale: 1986 → GTA 6 »** — pilier 3 (expérience visuelle), M3 (données), accroche *progression* avec destination.
- Veille : « game map size comparison » **ouvert** (5,3 M de recherche, 15 % pour les grosses chaînes, des petites chaînes à 5–6 M de vues) ;
  « GTA 6 map » ouvert mais très fréquenté par des comparaisons Rockstar contre Rockstar : notre angle est **la chronologie de tout le jeu vidéo**,
  pas GTA 5 contre GTA 6.
- Hypothèse testée : C2/C4 — l'escalade vers une destination annoncée retient-elle **hors du sujet « graphismes »** ?
  (sépare l'effet de la structure de l'effet du sujet de « 50 years »).
- Déroulé : 0 s la carte de GTA 6 en entier, un minuscule carré en haut à gauche, « Every open world. / To scale. 1986 → 2026 »
  → la caméra plonge dans le carré (1986), puis **un seul dézoom continu** : chaque carte apparaît à sa vraie taille autour des précédentes,
  qui deviennent des points ; compteur km² et année qui défilent ; l'arrivée sur GTA 6 dans les 3 dernières secondes ; boucle sur l'image 0.
- Points d'attention : surfaces très discutées selon les sources (citer, marquer « approx. ») ; formes de cartes **dessinées par nous**
  (silhouettes simplifiées, pas de captures) ; 6 à 8 cartes au plus pour garder des étapes de ≥ 2,5 s.

## Limites

10 courbes, une seule vidéo très au-dessus des autres : ce sont des tendances fortes, pas des preuves. Les courbes YouTube des Shorts
sont lissées et incluent les boucles. À revérifier dès que les courbes des 17–19/12 arrivent (IA qui saute, rayons, zoom, triches 2, ascenseurs).
