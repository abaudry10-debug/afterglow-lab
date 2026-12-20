# Afterglow Studio : export complet de l'usine à clips (20/12/2026, 19h30, heure de Paris)

> **À lire en premier (pour ChatGPT).** Ce document décrit tout ce qui a été mis en place pour produire et publier les Shorts d'Afterglow Studio. Il est à jour au 20/12/2026 au soir. Il suit l'ordre du brief « Autonomous Content & Video Factory » et de la « Strategy Update » du 16/12 (sections 1 à 13). Chaque section dit ce que le brief demandait, ce qui existe vraiment aujourd'hui, et ce qui manque. Viennent ensuite les chiffres complets, la fréquence de publication, la monétisation, une autocritique et les questions sur lesquelles on veut ton avis (section 20).
>
> On attend de toi un **audit critique et des recommandations concrètes, classées par impact** sur la croissance de la chaîne. Distingue ce qui repose sur des données de ce qui relève de l'opinion. Les chiffres sont réels : ils viennent de l'API YouTube Analytics et des captures d'écran de l'auteur. L'échantillon reste petit (25 vidéos en 12 jours).

---

## 0. Résumé en 15 lignes

- **Chaîne** : Afterglow Studio. YouTube Shorts @afterglowstudiodev, TikTok @afterglow.studio.dev, Instagram (compte Créateur). Les textes des vidéos sont en anglais. L'auteur, alex, est un développeur solo francophone qui a un emploi à plein temps.
- **Production** : Claude (IA) produit les clips de bout en bout dans un dépôt GitHub (`abaudry10-debug/afterglow-lab`) : sujet, scénario, rendu en code, son, montage, MP4 et textes de publication. L'auteur publie à la main.
- **Volume** : 50 « extras » et environ 15 clips du calendrier d'origine ont été produits. **25 vidéos ont été publiées** entre le 9 et le 20/12. **13 clips récents sont prêts mais pas publiés.**
- **Audience YouTube au 20/12 (18h)** : 29 abonnés, 35 682 vues, soit environ 3 100 vues par jour. 96 % des vues viennent du fil Shorts et 99 % de non-abonnés.
- **Plateau** : la plupart des clips font 1 000 à 1 800 vues en 24 h, puis s'arrêtent. Un seul a été relancé fortement : « Same game, 50 years of graphics » (5 351 vues, 10 des 29 abonnés). Sur Instagram, « Games secretly cheat » a fait **36 100 vues**, contre 1 500 à 2 000 d'habitude.
- **Ce qui prédit les vues** (19 courbes de rétention) : le % regardé (+0,71), la rétention à la fin (+0,65) et une faible perte entre 4 et 7 s (−0,66). **Les j'aime ne prédisent rien** (−0,12).
- **Meilleur sujet** : le jeu ou l'IA qui triche ou trouve une faille (2 301 vues médianes). **Meilleure accroche** : l'affirmation paradoxale, souvent avec « YOUR » (47 à 49 % de spectateurs restés).
- **Point faible principal** : depuis la stratégie du 16/12, 10 posts sur 11 utilisent la même méthode (rendu maison en code). 7 sur 11 relèvent du pilier « expériences visuelles », aucun du pilier « histoires et coulisses », et les clips sur des jeux connus déjà produits (Fallout 3, Genshin, GTA 6) **n'ont jamais été publiés**.
- **Goulot d'étranglement** : ce n'est plus la production, c'est la publication manuelle et le choix de quoi publier.

---

## 1. Identité et positionnement

**Ce que demandait le brief** : une chaîne gaming au sens large, « Gaming, but there's more to it. ». Vesper reste occasionnel et Pixel est facultatif. Les sujets prioritaires sont les mécaniques et secrets des jeux, les phénomènes vécus par les joueurs, l'IA, les simulations et les expériences visuelles.

**Ce qui est en vigueur (décidé par l'auteur le 16/12)** :
- La programmation est un **moyen de fabrication, pas l'identité** de la chaîne. Le public visé est le gaming large.
- **4 piliers**, avec la part visée de chacun :
  1. Secrets des jeux auxquels on joue, **40 %** : jeux connus, anecdotes, bugs, mécaniques cachées.
  2. Phénomènes que vit le joueur, **25 %** : gacha, chance, lag, difficulté, matchmaking, frustration.
  3. Expériences visuelles qui évoluent, **20 %** : comparaisons, échelles, statistiques, transformations.
  4. Histoires et coulisses, **15 %** : développement, histoire du jeu vidéo, Vesper de temps en temps.
- **Vesper** (le jeu de l'auteur, exploration et énigmes, avec une démo gratuite) : au plus 1 clip sur 10. Ne jamais montrer la fin du chapitre 1 ni Azura (spoilers).
- **Pixel** (chien robot en pixel art, mascotte) : facultatif.
- **Séries**, indiquées par une lettre dans le nom du fichier : V Vesper, A IA et code génératif, N Nested, T technique (« comment marchent les jeux »).
- **Style** : premium, lisible, palette crépuscule (violets, oranges, or), polices Inter et JetBrains Mono. Ce style est devenu une option et non plus un gabarit.

**Évolution récente** (20/12, 17h40) : pour les clips « à rétention », alex veut **tout miser sur l'accroche et la rétention, avec une touche éducative**. Le style « brainrot » est accepté et la qualité visuelle compte peu. Premier clip dans ce sens : extra-50 « Always SWITCH chests » (le problème de Monty Hall avec des coffres, rendu en canvas 2D en environ 2 minutes).

**Deuxième veine, demandée par l'auteur** (18 au 20/12) : des **clips contemplatifs** très beaux, sans musique, en boucle de 30 s, en pixel art ou en 3D. L'auteur ajoute sa propre musique. Cinq clips de ce type existent (aurore, feu de camp, neige, côte, mer de nuages).

---

## 2. Organisation du travail (« minimum de travail humain »)

**Ce que demandait le brief** : Claude décide seul du sujet, du concept, de l'accroche, du scénario, des visuels, du montage et des textes. Il ne pose de questions que si c'est indispensable. Il livre un clip fini plutôt qu'un rapport, et ne publie jamais sans validation.

**Ce qui existe** :
- **Outil** : un projet Claude, avec un coordinateur qui parle avec l'auteur et des fils de travail, un par tâche (un clip, une analyse, une recherche). Le coordinateur garde une mémoire du projet : règles, préférences, pièges techniques.
- **Source de vérité** : le dépôt GitHub `afterglow-lab`. Il contient le code de chaque clip, les outils, le journal (`journal/`) et les instructions (`CLAUDE.md`). Les MP4 sont aussi copiés dans un dossier partagé du projet.
- **Autonomie accordée par l'auteur** :
  - Claude choisit les sujets lui-même, sans proposer de menu (consigne du 16/12, 14h56).
  - Claude pousse ses branches, ouvre des PR et **les fusionne lui-même dans main** quand le travail est vérifié (16/12).
  - Tous les outils utiles sont autorisés : HTML, Canvas, WebGL, Blender, Manim, Remotion, Godot (17/12).
  - **Rien n'est publié sur les réseaux sans validation explicite de l'auteur.**
- **Ce que fait l'auteur** :
  1. Il donne une consigne courte (« un clip encore plus beau », « fais un relevé »).
  2. Il publie à la main sur YouTube, TikTok et Instagram. Avant chaque post, il demande les textes au coordinateur (titre, description, commentaire épinglé, TikTok, Instagram), qui les envoie un par message pour qu'il puisse les copier.
  3. Il écoute le son avant de poster : l'IA ne peut pas écouter, elle vérifie le son par des mesures.
  4. Il envoie des captures d'écran pour TikTok et Instagram.
- **Temps humain estimé** : environ 5 minutes par post, plus la consigne de départ.

---

## 3. La bibliothèque de ressources réutilisables

Une scène correspond à un dossier, avec une page HTML qui sait se dessiner à l'instant t (`window.__render(t)`). La scène est donc filmable image par image, de façon déterministe.

| Famille | Dossiers (exemples) | Réutilisable pour |
|---|---|---|
| Simulations et jeux 2D en pixel art | `rubber-band/`, `elevator/`, `game-cheats/`, `game-cheats-2/`, `game-juice/`, `combo-bug/` | mécaniques de jeu, comparaisons OFF/ON |
| IA réellement entraînées | `learn-jump/`, `ai-cheat/` (voiture qui tourne en rond), `ai-flight/` (oiseaux), `ai-pause/` (IA qui met en pause), `brain-race/`, `maze-race/` | « l'IA apprend ou trouve une faille » |
| Moteurs 3D WebGL2 écrits de zéro | `one-frame/` (rendu différé, 1,94 M triangles), `ps1/` (vraies limites de la PS1), `ocean/` (vagues de Gerstner), `forest/` (pop-in, 1 M d'arbres), `sky/` (atmosphère physique du sol à l'orbite), `xmas-lights/` (100 000 lumières en clustered shading), `screen-zoom/`, `rays/` | « comment marchent les jeux », vitrines visuelles |
| Infographie et narration sans code | `fallout-train/` (M2), `gacha-pity/` (M3), `gta6-fps/` (M2), `map-scale/` (cartes à l'échelle) | jeux commerciaux nommés |
| Contemplatifs | `aurora/`, `campfire/`, `snowfall/`, `coast/`, `cloudsea/` (pixel art calculé en Node, rapide) | boucles calmes, fonds d'écran |
| Format rapide « brainrot éducatif » | `chests/` (canvas 2D, environ 2 min de tournage) | paradoxes, probabilités, quiz visuels |
| Anciens formats A et V | `fifty-years/`, `pixel-zoom/`, `tweet-world/`, `ascii-valley/`, `music-code/`, etc. | — |

**Outils** (`tools/`) :
- `film.mjs` filme une page avec Playwright, image par image.
- `yt-analytics.mjs` relève YouTube Studio.
- `ig-insights.mjs` relève Instagram (pas encore branché).
- `hook-report.mjs` produit le bilan des accroches.
- `veille-niches.mjs` fait la veille des sujets proches.
- `yt-stats.mjs` (ancienne API publique) ne fonctionne plus.

**Son** : chaque clip a son `clip/sound.mjs` ou `music.mjs`. Le son est écrit en code : synthèse, bruitages calés sur une grille de tempo, et parfois une mélodie du domaine public. Il n'y a aucune musique tendance.

---

## 4. Les 6 méthodes de production (stratégie visuelle)

Méthodes décidées le 16/12 :
- **M1** : simulation ou rendu maison.
- **M2** : illustration ou animation narrative sans code à l'écran.
- **M3** : données et graphiques.
- **M4** : vrai moteur de jeu libre, filmé automatiquement.
- **M5** : capture de gameplay par l'auteur (15 minutes au plus).
- **M6** : médias officiels ou séquences autorisées, droits vérifiés.

**Usage réel**, sur les 11 posts publiés depuis le 16/12 : **M1 10 fois, M3 1 fois. M2 publié 0 fois. M4, M5 et M6 jamais utilisés.** Des clips M2 et M3 existent (Fallout, Gacha, GTA 6 FPS) mais n'ont pas été publiés. Une piste M4 avait été identifiée (Chocolate Doom avec Freedoom, installable dans l'environnement cloud) et n'a jamais été lancée.

**Contraintes techniques** :
- Environnement cloud avec 4 cœurs et sans GPU. Le WebGL tourne en logiciel.
- Filmer 750 images en 1080×1920 prend 1 à 2 minutes pour une scène 2D, et beaucoup plus pour la 3D lourde (rendu parallèle).
- Blender s'installe par `pip install bpy`. Manim et Remotion fonctionnent. Godot s'installe depuis GitHub.

---

## 5. Choisir les concepts

**Processus actuel** (dans `journal/amelioration-continue.md`) :
1. Lire le bilan des accroches (`journal/analytics/hooks.md`) et les enseignements (`journal/enseignements.md`).
2. Choisir **une hypothèse à tester** par clip et l'écrire dans son README.
3. Consulter la **veille** (`journal/veille/niches.md`) :
   - Elle est relevée chaque lundi par l'API YouTube : pour chaque sujet, les 50 Shorts les plus vus en anglais sur 60 jours.
   - Elle mesure la demande, la part des vues prise par les chaînes de plus d'1 M d'abonnés, et les « percées » de petites chaînes (moins de 100 k abonnés, plus de 100 k vues et plus de 5 fois leurs abonnés).
   - Elle donne un verdict par sujet : ouvert, disputé ou verrouillé.
   - Elle ne fait que départager : nos propres chiffres passent avant.
4. Règle de variété : deux clips consécutifs ne partagent pas le même trio pilier + méthode + forme d'accroche. Le code est à l'écran dans un tiers des clips au plus.
5. Pour les jeux connus : ne jamais inventer de mécanique, distinguer fait documenté, estimation de la communauté et simulation illustrative, et citer la source.

**Veille du 16/12** (sujets ouverts, demande = vues médianes du top 10) :

| Sujet | Demande | Percées de petites chaînes |
|---|---|---|
| GTA 6 details | 19 M | 21 |
| GTA 6 map | 8,4 M | 23 |
| game map size comparison | 5,3 M | 35 |
| why games do this | 2,8 M | 21 |
| video games lie to you | 2,6 M | 8 |
| physics simulation game | 2,4 M | 27 |
| Minecraft facts | 2,0 M | 24 |
| games in PS1 graphics | 1,6 M | 16 |
| pixel art animation | 12 M | 39 |

Les sujets faibles sont le gacha et le pity, Doom, et les sujets « code ».

---

## 6. Apprendre des anciennes vidéos : le système de données

| Source | Comment | Fréquence |
|---|---|---|
| **YouTube Studio** : rétention seconde par seconde, % regardé, vues engagées, abonnés, partages, trafic, pays, âge | API YouTube Analytics avec OAuth, relevée par GitHub Actions (jeton permanent) et commitée dans `journal/analytics/` | 2 fois par jour, plus à la demande |
| Bilan des accroches : chaque clip comparé à la médiane de la chaîne | `tools/hook-report.mjs` produit `hooks.md` | à chaque relevé |
| **Instagram** | Prévu par l'API officielle (`ig-insights.mjs`), **pas encore branché** : l'appli Meta et le secret `IG_TOKEN` manquent. Pour l'instant, on lit des captures de la grille. | à la main |
| **TikTok** | Captures uniquement. **Aucune donnée depuis le 15/12.** | — |
| Registre des publications : pilier, méthode, forme d'accroche, hypothèse testée | `journal/hooks.csv` | à chaque publication |

**Limite** : YouTube Analytics a 3 jours de retard. Un clip n'est jugeable que 4 à 5 jours après sa sortie.

---

## 7. Les chiffres complets (relevé du 20/12, 18h UTC)

Les vues YouTube sont celles du compteur public. Les vues Instagram viennent des captures du 20/12 à 12h39. Définitions :
- **Restés** = vues engagées divisées par les vues, c'est-à-dire la part des spectateurs qui n'ont pas balayé.
- **Fin** = rétention à la dernière seconde, ramenée à 100 à 1 s.
- **Perte 4→7 s** = points perdus entre la 4e et la 7e seconde.

| Publiée | Vidéo | Vues YT | % j'aime | Vues IG | Restés | % regardé | Mi-vidéo | Fin | Perte 4→7 s | Abonnés |
|---|---|---|---|---|---|---|---|---|---|---|
| 20/12 19h | Why do trees POP IN? | 186 (1 h) | — | — | — | — | — | — | — | — |
| 20/12 12h | Your GPU vs. 100,000 Christmas lights | 1 118 (7 h) | — | — | — | — | — | — | — | — |
| 20/12 0h | A quiet night by the campfire (contemplatif) | **286** | — | 1 502 | — | — | — | — | — | — |
| 19/12 | Every game ocean starts FLAT | 1 177 | 0,8 | 1 531 | — | — | — | — | — | — |
| 18/12 | The car behind you is cheating | 1 254 | 1,0 | 1 887 | — | — | — | — | — | — |
| 18/12 | Zoom into the screen. 54 years deep. | 1 061 | 1,4 | 1 489 | — | — | — | — | — | — |
| 18/12 | Why did PS1 games look like THIS? | 1 841 | 1,3 | **4 581** | 45 % | 73 | 49 | 26 | 19 | 1 |
| 17/12 | How a game draws ONE frame | 2 382 | **2,6** | 1 495 | 47 % | 68 | 48 | 25 | 24 | 0 |
| 17/12 | Every GTA map, to scale | 1 628 | 0,8 | 1 824 | 45 % | 76 | 66 | 25 | 15 | 0 |
| 16/12 | AI wins a race by driving in circles | **2 889** | 0,7 | 2 951 | 47 % | 83 | 54 | **41** | 23 | 0 |
| 16/12 | Why are game elevators SO slow? | 1 270 | 0,6 | 1 465 | 46 % | 75 | 50 | 30 | 18 | 1 |
| 15/12 | Games secretly cheat — Part 2 | 1 839 | 0,4 | 2 127 | 49 % | 77 | 54 | 30 | **13** | 0 |
| 15/12 | Zoom into 1 pixel | 1 476 | 1,1 | 1 529 | **55 %** | 70 | 55 | 20 | 22 | 1 |
| 14/12 | 1 ray per pixel vs 10,000 | 1 270 | 1,7 | 1 909 | 46 % | 68 | 52 | 22 | 23 | 1 |
| 14/12 | AI learns to jump: gen 1 vs 1000 | 1 835 | 1,1 | 2 122 | 36 % | **85** | 60 | 38 | 17 | 0 |
| 13/12 | Games secretly cheat in your favor | 2 763 | 0,9 | **36 100** | 49 % | 79 | 52 | 31 | **12** | 0 |
| 13/12 | Same game, 50 years of graphics | **5 351** | 0,7 | 2 320 | 39 % | **109** | 62 | **45** | 14 | **10** |
| 12/12 | A whole world in 270 characters | 1 081 | 1,3 | 201 | 29 % | 50 | 36 | 13 | 33 | 3 |
| 12/12 | Landscape using only letters | 1 157 | 2,4 | 167 | 42 % | 78 | 50 | 31 | 20 | 0 |
| 11/12 | I'm making this game alone (Vesper) | 815 | 0,9 | 205 | 32 % | 49 | 33 | 15 | **47** | 0 |
| 11/12 | Same prompt, 3 Claude models | 654 | 0,6 | 163 | 23 % | 57 | 46 | 16 | 27 | 1 |
| 10/12 | I woke up in a lab (Vesper) | 325 | 0,9 | 157 | 26 % | 56 | 32 | 22 | 38 | 0 |
| 10/12 | AI wrote my game's music | 908 | 0,8 | 192 | 31 % | 68 | 54 | 21 | 21 | 0 |
| 09/12 | Black hole paddle game | 1 187 | 1,5 | 304 | 34 % | 74 | 54 | 37 | 24 | 0 |
| 09/12 | I draw every pixel of my game in code | 1 337 | 1,2 | 360 | 49 % | 82 | 76 | 30 | 33 | 2 |

Les vues Instagram du 9 au 12/12 sont faibles parce que le compte était vide à l'époque : elles ne sont pas comparables aux suivantes. **TikTok** : environ 250 vues par vidéo d'après la dernière capture (15/12). Le compte avait été freiné vers le 12/12, et il n'y a pas eu de suivi depuis.

**Médianes de la chaîne** (14 vidéos jugées) : 38 % de restés, 72 % regardé, 69 % de rétention à mi-vidéo, 1 199 vues sur les jours J0 à J2, 0 abonné pour 1 000 vues.

**Public YouTube** :
- Âge et genre : hommes de 25 à 34 ans 29 %, de 13 à 17 ans 20 %, de 18 à 24 ans 17 %. Les femmes font environ 17 % du total.
- Pays : France 6 138 vues (72 % regardé), USA 3 435 (**87 % regardé**), puis Russie, Canada, Indonésie, Philippines, Pays-Bas, Brésil. Les pays d'Asie du Sud-Est regardent 95 à 104 %.
- Appareils : mobile 74 %, ordinateur 10 %, TV 9 %.
- Abonnés : 282 vues seulement viennent d'abonnés (moins de 1 %).

### Par sujet (médianes)

| Sujet | Vues YT | % regardé | Fin | Perte 4→7 s | % j'aime |
|---|---|---|---|---|---|
| **Le jeu ou l'IA triche ou trouve une faille** | **2 301** | **81** | **35** | **15** | 0,8 |
| Graphismes à travers les années | 1 832 | 76 | 26 | 15 | 0,8 |
| Comment marche le rendu | 1 373 | 69 | 24 | 23 | **1,4** |
| IA outil, code, Vesper (anciens formats) | 994 | 63 | 22 | 30 | 1,1 |

### Par forme d'accroche

| Forme | Restés | Vues YT |
|---|---|---|
| Affirmation paradoxale, souvent avec « YOUR » (triches, IA en rond) | **47–49 %** | 1 839–2 889 |
| Comparaison d'années (50 years, rayons) | 39–46 % | 1 270–5 351 |
| Progression comptée (IA qui saute, carte GTA) | 36–45 % | 1 582–1 835 |
| Question (PS1, ascenseur, pixel) | 45–55 % | 1 267–1 841 |
| « I asked AI… », « I'm making… », mystère | 23–34 % | 325–1 187 |

---

## 8. Ce que les données nous ont appris

Chaque enseignement a un statut : hypothèse, soutenu ou contredit. Une règle n'entre dans le journal que si l'auteur la décide.

**Accroche**
- **A1, hypothèse forte** : une première image comprise sans lire et sans le son fait rester. Une accroche qui oblige à lire ou à écouter fait balayer.
- **A2** : une question de quiz fait balayer et ne fait pas commenter.
- **A3** : l'accroche centrée sur le spectateur (« YOUR ») marche.
- **A4** : une belle première image ne suffit pas.

**Corps du clip**
- **C1, soutenu** : la rétention à mi-vidéo sépare le gros succès des autres, plus que l'accroche.
- **C2, hypothèse forte** : une évolution continue, comptée et annoncée retient mieux qu'une liste de faits.
- **C4, soutenu sur 19 courbes** : la falaise se situe entre 4 et 7 s. On perd 12 à 15 points si l'image de l'accroche continue et change sous les yeux, et 33 à 47 points si on coupe vers une autre scène, du code ou un texte à lire.
- **C5** : une escalade vers une destination annoncée coûte de moins en moins par étape. Une liste d'éléments égaux perd la même part à chaque étape.
- **C6** : la phrase de conclusion fait partir les gens. Elle doit tomber dans la dernière 1,5 s, suivie aussitôt de la boucle.
- **C3** : la durée (de 12 à 29 s) n'a pas d'effet visible.

**Sujet et public**
- **S1, soutenu** : les sujets vécus par le joueur battent les sujets d'outil (modèles d'IA) et d'histoire (Vesper).
- **S2** : les abonnés viennent de l'émerveillement qui dure jusqu'au bout. « 50 years » a fait 10 des 29 abonnés.
- **S3, soutenu** : YouTube ne partage presque pas (environ 5 partages au total). Le partage se passe sur Instagram.
- **S4** : Instagram préfère les comparaisons d'époques (PS1 : 4 581 vues sur IG contre 1 841 sur YT). YouTube préfère les failles et les triches.
- **S5, hypothèse forte** : un résultat attendu jusqu'à la dernière seconde fait les vues. La rétention à la fin doit dépasser 35 %.
- **J'aime contre vues** : les j'aime récompensent la beauté (ONE frame : 2,6 %, mais 25 % à la fin). Les vues récompensent l'attente d'un résultat (IA en rond : 0,7 % de j'aime, mais 41 % à la fin).
- **Contemplatif** (nouveau, 1 seul clip) : le feu de camp fait 286 vues sur YouTube et 1 502 sur Instagram. Piste : c'est un format Instagram, pas YouTube.

**Garde-fous** : 25 vidéos seulement, et les vues varient du simple au quintuple sans raison visible. On juge sur les restés, le % regardé et la rétention à mi-vidéo et à la fin, pas sur les vues seules.

---

## 9. Scénario et montage

**Format** : vertical 1080×1920, 30 i/s, 20 à 30 s, aucun visage, aucune voix. Le clip doit se comprendre sans le son. Il boucle de préférence : la dernière image raccorde à la première.

**Règles d'accroche en vigueur** :
- Du mouvement et du sens dès l'image 0.
- Le texte s'affiche d'un coup.
- Un premier « résultat » avant 1 s.
- L'accroche pose une question que la fin résout.

**Gabarits identifiés** :
- **E, escalade comptée vers une destination annoncée** : 50 years, carte GTA, PS1, ciel, lumières de Noël.
- **R, rumeur → démenti → révélation** : Fallout.
- **D, chiffre officiel → ce qu'il cache → preuve par les données** : Gacha.
- **B, budget** : GTA 6 FPS.
- **OFF/ON en écran partagé** : triches, juice.
- **Entraînement d'IA, génération 1 → N** : IA qui saute, IA en rond, IA qui met en pause.

**Zones sûres** : le contenu se termine vers y ≈ 1570, et environ 100 px restent libres à droite pour les boutons des applis.

**Son** : les bruitages du jeu sont calés sur les événements. Un fond musical écrit en code est possible, environ 5 dB en dessous, et il s'efface quand le jeu fait un gros son. Pas de musique tendance. Les contemplatifs sont livrés en 3 versions : sans son ni texte (pour la musique de l'auteur), avec ambiance et texte, et l'ambiance seule.

**Honnêteté** :
- Les entraînements d'IA, les rendus et les simulations sont réels. Les chiffres à l'écran viennent du vrai calcul.
- Une estimation est signalée à l'écran (« ILLUSTRATION », « estimate »).
- Chaque description porte la mention « Built with Claude (AI) as a coding partner. ».

---

## 10. Automatisation de la chaîne de production

1. Choisir le sujet (section 5) et écrire `plan.js`, la chronologie partagée par l'image et le son.
2. Coder la scène (`index.html`, `sim.js`, `engine.js`…) qui se dessine à l'instant t.
3. Si besoin, faire un vrai entraînement (`train.mjs` → `trained.json`).
4. Filmer : `node tools/film.mjs <dossier> --seconds N --size 1080x1920 --frames`, soit des images JPEG via Playwright.
5. Générer le son en code (`clip/sound.mjs`).
6. Assembler (`clip/make-clip.mjs`) avec ffmpeg : H.264, AAC 256 k, −14 LUFS, crête vraie ≤ −1 dBTP.
7. Vérifier par des mesures : planche d'images, raccord de boucle, niveaux de chaque partie, absence d'images noires.
8. Livrer : le dossier du clip dans le dépôt (PR fusionnée) et une copie dans le dossier partagé.

**Temps réels observés** :
- Format rapide en canvas 2D : environ 30 à 60 minutes au total.
- Clip 2D pixel art avec simulation : 1 à 2 h.
- Vitrine 3D (WebGL, des millions de triangles) : 2 à 4 h de travail machine.
- Contemplatif pixel art en Node : environ 30 minutes.

---

## 11. Qualité et export

Paramètres : 1080×1920, 30 i/s, H.264, AAC 256 kb/s, −14 LUFS, crête vraie ≤ −1 dBTP. Pour une boucle qui s'ouvre sur un choc, on utilise un pré-roulage AAC.

Vérifications automatiques : cadrage, textes, fautes, images noires, synchronisation audio par mesures. L'IA **n'entend pas le son**, d'où le rappel systématique à l'auteur d'écouter avant de poster.

---

## 12. Livrables de chaque clip

Le dossier du clip contient :
- le MP4 ;
- les sources de la scène et les scripts de tournage et de montage ;
- un `README.md` (production, hypothèse testée, verdict de veille, sources, droits) ;
- un `PUBLICATION.md` avec :
  - le titre YouTube avec un emoji ;
  - la description en 2 à 4 lignes, la mention « Built with Claude (AI) as a coding partner. » et 4 ou 5 hashtags ;
  - le commentaire épinglé, sous forme de question simple ;
  - une légende TikTok ;
  - une légende Instagram qui finit par « Send this to the friend who… », parce qu'Instagram compte les partages en message.

---

## 13. Boucle d'amélioration continue (décidée le 16/12)

`produire → publier → relever (automatique) → analyser → apprendre → produire`

- Chaque clip teste **une** hypothèse, choisie dans la colonne « prochain test » des enseignements.
- À la publication, une ligne est ajoutée à `hooks.csv`.
- Le relevé est automatique, 2 fois par jour.
- Quand un clip devient jugeable, on met à jour `enseignements.md`.
- Chaque semaine, un bilan large et une relecture de la veille.
- Un enseignement « soutenu » est **proposé** à l'auteur. Il ne devient une règle que s'il le décide.

**Ce qui coince** :
- Le registre `hooks.csv` n'est pas tenu pour les 4 derniers posts, qui sont marqués « à enregistrer ».
- TikTok et Instagram ne sont pas relevés automatiquement.
- Les 3 jours de retard d'Analytics font qu'on produit souvent le clip suivant avant de connaître le résultat du précédent.

---

## 14. Fréquence de publication

- **Règle encore inscrite dans le journal** : 2 posts par jour au plus par plateforme, vers 12h30 et 19h (heure de Paris), avec au moins 4 h d'écart.
- **Conclusion de l'analyse du 18/12, reconfirmée le 20/12 : jusqu'à 3 posts par jour et par plateforme.** L'auteur a demandé une décision fondée sur des données et non sur ses goûts, et refuse de faire des tests sur sa chaîne. Le journal n'a pas encore été modifié.
  - **Prouvé** : Buffer (11,4 M de posts TikTok, chaque compte comparé à lui-même) montre que le gain continue jusqu'à environ 1,5 post par jour. Les gains se font surtout sur les meilleurs posts.
  - **Probable** : Creafico (2 706 comptes TikTok, comparaison entre comptes) montre qu'à 3 posts par jour ou plus, la vue médiane par post baisse de 89 % et le total de la semaine reste le même.
  - **Prouvé** : des plafonds d'envoi existent, ainsi que des règles contre le spam et le contenu répétitif. Depuis octobre 2026, YouTube réduit la portée des Shorts produits en masse sur un même gabarit.
  - **Inconnu** : le plafond propre à notre chaîne.
  - **Ce qui ferait monter à 4** : si, à 3 par jour, les Shorts gardent 1 000 à 1 800 vues chacun pendant deux semaines.
- **Rythme réel** : environ 2 posts par jour sur YouTube depuis le 9/12. Sur Instagram, à peu près le même rythme. Sur TikTok, c'est irrégulier.

---

## 15. Monétisation (vérifiée le 20/12)

**Palier 1 de YouTube** : 500 abonnés, 3 vidéos sur 90 jours et **3 M de vues Shorts sur 90 jours**. Il ouvre les Super Thanks, les abonnements payants et YouTube Shopping, sans pub. Il ne change pas en 2027.

**Palier pub** : 1 000 abonnés et 10 M de vues Shorts sur 90 jours. Le seuil passe à **20 M au 1/2/2027** pour les nouveaux candidats.

**Revenu par tranche de 1 000 vues Shorts** (estimation fluxnote, 2026) : 0,06 à 0,10 $ en France, 0,10 à 0,32 $ aux USA.

**Où en est la chaîne** :
- Environ 3 100 vues et 2,5 abonnés par jour, soit 1 abonné pour environ 1 250 vues.
- Sur 90 jours, cela fait environ 280 000 vues, **9 % du seuil du palier 1**. Il faudrait environ 33 000 vues par jour, onze fois plus qu'aujourd'hui.
- Les abonnés suivraient d'eux-mêmes : environ 2 400 au moment d'atteindre les 3 M de vues.

**Ce que ça rapporterait** :
- Palier 1 : estimé à 0 à 20 € par mois.
- Palier pub, à 10 M de vues sur 90 jours : 200 à 600 $ par mois.

**Pistes, par ordre d'impact** :
1. Faire grossir l'audience, ce qui multiplie tout le reste.
2. Vendre des produits sans attendre de seuil : les boucles contemplatives en fonds d'écran animés, ou des packs de code des rendus pour développeurs, sur itch.io, Gumroad ou Ko-fi, avec un lien en bio.
3. Vesper : wishlists Steam et ventes du jeu.
4. Sponsors d'outils de développement ou de rendu, dès 5 000 à 10 000 abonnés.
5. Des vidéos longues de plus de 8 minutes montées à partir des Shorts : le revenu par tranche de 1 000 vues serait environ 10 à 30 fois plus élevé.

Aucune de ces pistes n'est lancée. TikTok (Creator Rewards) demande 10 000 abonnés et des vidéos de plus d'une minute. Instagram n'a pas de programme simple en France.

---

## 16. Réserve de clips prêts, pas encore publiés (13)

| Clip | Accroche | Pilier / méthode | Remarque |
|---|---|---|---|
| extra-48-A-ai-pause | « This AI has never lost. Not once. » | 2 / M1 / affirmation | Vrai entraînement, d'après Tom Murphy (2013). Conseillé pour le 22/12 à 19h. Teste S5. |
| extra-50-T-chests | « Always SWITCH chests. It DOUBLES your loot. » | 2 / M1 / affirmation | Monty Hall, style brainrot, 1 000 vraies parties. |
| extra-31-T-fallout-train | « This train isn't a train. » | 1 / M2 / affirmation | Jeu nommé (Fallout 3), sourcé PC Gamer. |
| extra-32-T-gacha-pity | « You're not unlucky. You're being counted. » | 2 / M3 / progression | Genshin. La veille juge le sujet faible. |
| extra-33-T-gta6-fps | « Why can't GTA 6 run at 60 FPS? » | 1 / M2 / question | La vague GTA 6 vieillit. |
| extra-35-T-combo-bug | « Combos were never supposed to exist » | 1 / M1 | Street Fighter II. |
| extra-37-A-pick-a-bird | « Pick a bird. Only 1 makes it. » | 2 / M1 | Vrai entraînement d'IA. |
| extra-27-T-juice | « Same game. 6 lines of code apart. » | 1 / M1 / comparaison | Code à l'écran. |
| extra-42-T-sky | « Fly up until the sky turns BLACK. » | 3 / M1 / défi | Vitrine. |
| extra-44, 46, 47, 49 | Contemplatifs : aurore, neige, côte, mer de nuages | — | Plutôt pour Instagram. Versions sans son pour la musique de l'auteur. |

Il y a aussi des clips de saison : boule à neige (24/12) et feux d'artifice (31/12).

---

## 17. Écarts entre la stratégie et la réalité (autocritique)

1. **Mix éditorial non respecté.** Sur les 11 posts depuis le 16/12, on a 7 posts du pilier 3, 2 du pilier 2, 2 du pilier 1 et 0 du pilier 4, alors que la cible est 40/25/20/15. Les jeux commerciaux nommés, qui étaient la nouvelle priorité, ne sont apparus que dans la carte de GTA. Les clips Fallout, Gacha et GTA 6 FPS dorment dans la réserve.
2. **Une seule méthode** : M1 dans 10 cas sur 11. On produit ce qu'on sait bien faire (des vitrines de rendu 3D), alors que les données montrent que le **rendu plafonne autour de 1 400 vues** et que la faille ou la triche fait 2 300.
3. **Les demandes « encore plus beau »** de l'auteur ont orienté la production vers la beauté, qui fait des j'aime mais pas des vues. Depuis le 20/12, l'orientation passe à « accroche et rétention d'abord ».
4. **Le plateau de 1 000 à 1 800 vues** : YouTube donne un premier lot puis s'arrête. Seuls les clips avec une fin forte (au moins 38 %) sont relancés.
5. **Engagement quasi nul sur YouTube** : 0 à 2 commentaires par vidéo (souvent au sujet de l'IA) et environ 5 partages en tout. Les commentaires épinglés en forme de question ne prennent pas.
6. **Conversion en abonnés très faible** : 1 pour 1 250 vues. Il n'y a ni série ni rendez-vous qui donne une raison de s'abonner. Seul « 50 years » a converti.
7. **Données incomplètes** : TikTok n'est plus suivi depuis le 15/12, Instagram n'est pas branché à l'API, et le registre `hooks.csv` a du retard.
8. **Goulot humain** : 13 clips attendent. La publication est manuelle, sans programmation à l'avance, et le texte est envoyé à la demande.
9. **Public français en tête mais textes en anglais** : les USA regardent mieux (87 % contre 72 %). Aucun test de version française, ni de sous-titres, ni de titres traduits.
10. **Contemplatifs** : 5 produits, 1 publié. 286 vues sur YouTube, ce qui ne convient pas à ce format. Leur place serait plutôt Instagram ou un produit à vendre.

---

## 18. Ce qui a été mis en place depuis le premier audit

Ce qui suit répond aux demandes du brief initial et de la Strategy Update :

| Demande | État au 20/12 |
|---|---|
| Inventaire des ressources et réutilisation des prototypes | Fait. La bibliothèque compte plus de 50 dossiers, plusieurs moteurs 3D sont réutilisables, et des modèles sont identifiés par type de clip. |
| Analyser les performances avant chaque clip | Fait : relevé automatique, bilan des accroches, enseignements avec statut, analyses du 16/12 (structure) et du 20/12 (accroches). |
| 5 concepts par clip, meilleur rapport potentiel / temps | Fait au début. Depuis, Claude choisit directement, à la demande de l'auteur (pas de menu). |
| Clips finis, livrables complets | Fait pour chaque clip : MP4, README, textes de publication, sources. |
| Ne jamais publier sans accord | Respecté. |
| 4 piliers, 6 méthodes, variété | Inscrit dans les règles, **mal appliqué** (voir section 17). |
| Jeux connus nommés, faits sourcés | 4 clips produits (Fallout, Genshin, GTA ×2, SF2), **1 seul publié**. |
| Mise à jour des journaux sans détruire l'historique | Fait (`publications.md`, `decisions.md`, `clips.md`). |
| Statistiques YouTube Studio branchées en permanence | Fait (OAuth, GitHub Actions, jeton permanent). |
| Instagram branché | Code prêt, **connexion non faite**. |
| Veille des contenus proches | Faite, avec un relevé chaque lundi. |
| Fréquence de publication tranchée par les données | Conclusion : 3 par jour. **Pas encore inscrite** dans les règles. |
| Monétisation chiffrée | Faite le 20/12. Aucune piste de revenu lancée. |

---

## 19. Prochaines étapes déjà prévues

- Publier extra-48 « This AI has never lost » le 22/12 à 19h, pour tester S5 (fin ≥ 38 %, au moins 2 000 vues YouTube).
- Juger les clips du 18 au 20/12 dès que leurs courbes arrivent (21 au 23/12). Ce sera la première mesure de la nouvelle orientation « accroche et rétention ».
- Brancher Instagram (le secret `IG_TOKEN` est à créer par l'auteur).

---

## 20. Questions pour toi (ChatGPT)

Réponds point par point, avec une recommandation concrète et le niveau de preuve (données, mécanisme connu des plateformes, ou opinion).

1. **Sortir du plateau de 1 000 à 1 800 vues** : quels leviers précis feraient passer plus de clips au-delà du premier lot YouTube ? Lesquels sont liés au contenu et lesquels à la publication (titre, heure, première image, boucle) ?
2. **Mix éditorial** : faut-il garder les 4 piliers et leurs proportions, ou se recentrer sur ce que montrent les données (failles et triches, paradoxes, comparaisons d'époques) ? Quelle proportion donner aux vitrines de rendu, qui plaisent par leur beauté mais plafonnent ?
3. **Un format de série récurrent** (par exemple « Games secretly cheat #N » ou « This AI found a loophole #N ») pour faire monter la conversion en abonnés : bonne idée ou risque de contenu répétitif aux yeux de YouTube ?
4. **Les 13 clips en réserve** : dans quel ordre les publier sur les 7 prochains jours, à 2 ou 3 par jour, sachant qu'on est à Noël ?
5. **Fréquence** : 3 par jour par plateforme est-il le bon choix pour une chaîne de 29 abonnés ? Faut-il des rythmes différents selon YouTube, TikTok et Instagram ?
6. **Plateformes** : Instagram semble préférer les comparaisons d'époques et les contemplatifs, YouTube les failles. Faut-il des versions ou des légendes différentes par plateforme, voire une sélection différente ?
7. **Langue et public** : la France est le 1er pays, les USA regardent le mieux. Faut-il des titres ou sous-titres en français, ou une deuxième chaîne en français ?
8. **Engagement** : comment obtenir des commentaires et des partages sur des Shorts sans voix ni visage ?
9. **Méthodes M4, M5 et M6** (moteur libre, capture par l'auteur en 15 minutes, médias officiels) : lesquelles valent l'effort pour le pilier « jeux connus », et avec quels sujets précis ?
10. **Monétisation** : par quoi commencer réalistement, avec 3 100 vues par jour et l'auteur disponible environ 30 minutes par jour ? Boutique itch.io de fonds d'écran, Vesper, vidéos longues compilées, autre chose ?
11. **Processus** : qu'est-ce qui manque à notre boucle d'amélioration continue, ou qu'est-ce qui est trop lourd ? Quel tableau de bord minimal suivre chaque semaine ?
12. **Ce qu'on ne voit pas** : quels angles morts ou erreurs de raisonnement repères-tu dans tout ce document ?

---

*Sources principales : `journal/` du dépôt `abaudry10-debug/afterglow-lab` (`decisions.md`, `enseignements.md`, `amelioration-continue.md`, `analyse-hooks-2026-12-20.md`, `analytics/latest.md`, `veille/niches.md`, `clips.md`, `publications.md`) ; Google Aide YouTube (YPP) ; Tubefilter (changements 2027) ; fluxnote (RPM Shorts par pays) ; Buffer (fréquence TikTok et Instagram) ; Creafico (TikTok benchmark 2026).*
