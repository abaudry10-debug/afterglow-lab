# Audit éditorial d'Afterglow Studio : 16/12/2026

Ce document complète `audit-complet-2026-12-16.md` (l'analyse des chiffres) sans le remplacer. Il ne modifie aucune règle : les propositions ci-dessous sont des pistes à valider par l'auteur.

**Données utilisées :**
- YouTube Analytics : relevé du 15/12 à 23h55, avec 1 à 2 jours de retard. Les 4 vidéos du 14 et du 15/12 n'y figurent pas encore.
- API publique : relevé du 15/12 à 22h13. Le relevé de ce matin a échoué (erreur 403, clé refusée par l'API).
- Captures Instagram et TikTok de `publications.md`.
- `clips.md` et les 2 clips récents qui ne sont pas sur main : rubber-band, et l'ascenseur, dont la copie est dans le dossier du projet.

---

## 1. Verdict

Nous avons un **processus de production** solide :
- des simulations déterministes ;
- un vrai entraînement d'IA ;
- un son écrit en code ;
- une boucle parfaite.

Nous n'avons pas encore de **stratégie éditoriale**. Depuis le 13/12, presque tous les clips ont la même forme : Pixel dans un décor pixel art au crépuscule, une simulation maison, une ligne de code tapée à l'écran, un avant/après, puis une boucle. Même la liste des 20 idées de l'audit chiffré suit ce moule : 19 sur 20 sont des simulations maison avec Pixel, et 2 sont déjà tournées (rubber-band et l'ascenseur).

Les chiffres disent pourtant autre chose :
- **Ce qui marche, c'est le sujet vécu par le joueur**, pas le code. Les 2 succès parlent des graphismes de son enfance (50 years) et d'un secret qui l'aide sans qu'il le sache (triches, 27,5 k vues sur Instagram).
- **Tous nos clips parlent de jeux qui n'existent pas.** Pas un seul ne nomme ni ne montre un jeu que le spectateur connaît. Or c'est la première porte d'entrée d'un public gaming large.

---

## 2. Les familles de vidéos déjà produites

| Famille | Publiés | En réserve | Résultats YouTube | Verdict |
|---|---|---|---|---|
| **A. Vesper, vitrine et histoire** (V) | Pixel in code, Woke up in a lab, Vesper « alone » | ~6 (sonde, chaleur, énigme, métro, day 1 vs today…) | 323 à 1 329 vues, perf. rel. 0,41 à 0,49 | Faible hors coulisses. Le jeu est inconnu du spectateur. |
| **B. « I asked AI » : beau code génératif** (A créatif) | trou noir, musique, 3 modèles, vallée ASCII, 270 caractères | **~12** (snake, synthwave, planètes, pluie, boule à neige, feux, lanternes…) | 648 à 1 180 vues, perf. rel. 0,28 à 0,51 | La famille la plus faible. C'est aussi la plus grosse réserve. |
| **C. Évolution comptée** (« same X, only Y changes ») | 50 years, 1 ray vs 10 000, zoom into 1 pixel | — | 5 216 ; ~1 100 ; ~1 300 | La meilleure rétention, mais seulement quand le sujet est vécu (les graphismes). La technique pure plafonne. |
| **D. IA qui apprend, algorithmes en duel** | AI learns to jump | ai-cheat, survivant, labyrinthe, cerveaux | 1 809 vues, 890 sur Instagram | Bon départ. Une seule publication : pas encore jugé. |
| **E. Secrets de game design simulés** (T) | triches 1 et 2 | **juice, rubber-band, ascenseur** | 2 628 + Instagram 27,5 k ; partie 2 : 1 334 vues en 5 h | La meilleure famille actuelle, mais au bord de l'usure. |

---

## 3. Les formats qui se ressemblent trop

1. **Le gabarit T : 5 clips en 4 jours avec la même grammaire.** Les triches 1 et 2, juice, rubber-band et l'ascenseur partagent tous ces éléments :
   - Pixel dans un décor crépuscule ;
   - une simulation déterministe ;
   - une ligne de code tapée ;
   - un avant/après ou une version « sans la ligne » ;
   - un rembobinage ;
   - un fond lo-fi à 96 BPM ;
   - une boucle.

   Juice reprend l'écran partagé OFF/ON des triches à l'identique. Rubber-band et l'ascenseur suivent le même schéma : un secret, la ligne de code, puis l'expérience sans la ligne. **Les 4 clips prêts sortent tous de ce moule.** Les publier à la suite installerait la répétition que tu veux éviter.
2. **Une accroche recyclée :** « Same game / Same scene / Same jump… only X changes ». On la trouve sur 50 years, rays, juice et les deux versions TikTok, et la variante « 5× faster » de l'ascenseur est construite pareil.
3. **Le code est à l'écran dans presque chaque clip** : une ligne tapée, un panneau de code, « 0 image files ». Même quand le sujet est le joueur, le récit finit par parler de programmation, ce que tu ne veux plus en faire le sujet.
4. **Pixel et la palette crépuscule partout.** C'est bon pour la reconnaissance de la marque, mais dans le flux, deux clips de suite se confondent.
5. **« I asked AI to make something beautiful »** : 5 publiés, 12 en réserve, même promesse. Les chiffres ont déjà tranché : c'est la famille la plus faible.

---

## 4. Les performances

**YouTube** (la seule plateforme mesurée de façon fiable) :
- 24 abonnés, 18 162 vues ;
- 95 % des vues viennent du flux Shorts et 99 % de non-abonnés ;
- le plancher monte : de 300–900 vues à 24 h à ~1 100 depuis le 14/12.

Ce qui sépare le gagnant des autres, c'est la **rétention à mi-vidéo**, pas l'accroche :
- 50 years : 94 % à mi-vidéo, 73 % à 90 %, 7 des 14 abonnés mesurés ;
- les plus faibles tombent sous 41 % à mi-vidéo (270 caractères, vitrine, réveil).

**Instagram** : c'est le seul réseau qui a rendu une vidéo virale.
- Les triches ont fait 27,5 k vues, contre ~300 habituellement.
- C'est très probablement porté par le partage d'un fait (« le jeu t'aide en secret ») : à confirmer avec les statistiques du Reel.
- C'est aussi le seul réseau où les joueurs commentent sur le fond (réglage du coyote time, la pique).

**TikTok** : on ne peut pas interpréter les chiffres. Le compte a été bloqué du 12 au 14/12 et repart vers ~250 vues par vidéo.

**Engagement** : il est très faible partout.
- 6 commentaires YouTube en tout, presque tous sur « pourquoi l'IA ».
- 4 partages YouTube.
- Les questions de quiz épinglées n'ont rien déclenché.

**Limite** : 14 vidéos en 7 jours, deux succès seulement. Ce sont des tendances, pas des preuves.

---

## 5. Ce qui n'a pas été exploré

| Territoire | Pourquoi c'est une opportunité |
|---|---|
| **De vrais jeux, nommés** (0 clip) | Le spectateur reconnaît le jeu dès la 1re seconde. Le nom fait le travail de l'accroche, et la règle qui l'interdisait a été supprimée le 15/12. |
| **Anecdotes et coulisses de jeux célèbres** (bugs devenus des fonctionnalités, astuces de développeurs) | Des faits vérifiables, faciles à partager, et qui marchent sans le son. C'est le ressort des triches, appliqué à des jeux connus. |
| **La culture joueur** : gacha et loot, battle royale, infiltration, jeux de combat, speedrun | Des communautés énormes qui commentent beaucoup. Aucun clip ne leur parle. |
| **Les échelles et les données** : tailles de cartes, probabilités | Une progression comptée naturelle : le ressort de 50 years. |
| **L'humour et l'absurde** (sketch de « logique de jeu ») | Le contenu gaming le plus partagé. Jamais essayé. |
| **La participation** (votes, défis, épisodes décidés par les commentaires) | Notre point le plus faible (6 commentaires). C'est aussi le seul moyen de donner envie de suivre la chaîne. |
| **Filmer un vrai jeu en autonomie** | Aucun outil pour l'instant. Doom est faisable dans le cloud : moteur libre (Chocolate Doom, GPL), contenus libres (Freedoom, BSD), tous deux installables ici, et des démos rejouables à l'identique. |

---

## 6. Proposition de stratégie (à valider, rien n'est appliqué)

**Quatre piliers éditoriaux.** Ce sont des sujets, pas des méthodes de fabrication.

| Pilier | Part conseillée | Exemple |
|---|---|---|
| 1. **Les secrets des jeux auxquels tu joues** (jeux nommés) | ~40 % | le train de Fallout 3 |
| 2. **Les phénomènes que vit le joueur** (chance, lag, ennemis, difficulté) | ~25 % | la pity des jeux gacha |
| 3. **Les expériences visuelles qui évoluent** (le modèle 50 years) | ~20 % | les cartes à l'échelle |
| 4. **Histoires et coulisses** (dont Vesper, au plus 1 clip sur 10) | ~15 % | le bug qui a inventé les combos |

**Six méthodes de fabrication, au service du pilier :**
- M1 : simulation maison ;
- M2 : illustration ou animation de récit, sans code à l'écran ;
- M3 : données et graphiques ;
- M4 : vrai moteur libre filmé dans le cloud (Doom) ;
- M5 : capture courte par l'auteur, environ 15 min ;
- M6 : médias officiels, après vérification des droits.

**Règle de variété proposée :**
- deux clips à la suite ne partagent jamais le même gabarit (pilier + méthode + forme d'accroche) ;
- au plus 1 clip sur 3 montre du code à l'écran.

Chaque clip serait étiqueté (pilier, méthode, gabarit) dans `clips.md` pour le vérifier.

---

## 7. Dix concepts

Grille utilisée :
- **Potentiel /5** : force de l'accroche, compréhension immédiate, taille du public, partage.
- **Temps Claude** : travail technique estimé.
- **Temps humain** : ce que ça te coûte.

Aucun ne reprend le gabarit T (ligne de code + OFF/ON).

| # | Concept | Pilier / méthode | Jeux cités | Pot. | Difficulté | Temps Claude | Temps humain |
|---|---|---|---|---|---|---|---|
| 1 | **« You're not unlucky. You're being counted. »** On simule 100 000 joueurs qui ouvrent des bannières : l'histogramme des attentes se dessine en direct, puis arrive le mur à 90 tirages et le pic vers 74. Question épinglée : « What's your worst pity? » | 2 / M3 + M1 | Genshin Impact (90 tirages garantis : officiel ; la « soft pity » ~74 a été mesurée par les joueurs, à présenter comme telle) | **5** | ★ | 1,5 h | 0 |
| 2 | **« This train is a man wearing a hat. »** Le métro roule, la caméra traverse la carrosserie : dedans, un personnage court, le train posé sur la tête. Révélation, puis « Games are held together with tape ». Illustré dans notre style, sans copier le jeu. | 1 / M2 | Fallout 3 (DLC Broken Steel, fait confirmé par PC Gamer et Kotaku) | **5** | ★ | 1 h | 0 |
| 3 | **« Must have been the wind. »** Un sketch : un garde voit le joueur, « ! », cherche 10 s, puis repart en patrouille alors que le joueur est sous son nez. Révélation : une jauge d'alerte qui se vide exprès, sinon l'infiltration serait injouable. | 2 / M2 + M1 | Skyrim (la réplique culte), Metal Gear (le « ! ») | **4** | ★ | 1,5 h | 0 |
| 4 | **« Every open world, on top of Paris. »** Les cartes de jeux posées à l'échelle sur Paris, de la plus petite à la plus grande (progression comptée), puis la chute : la Terre entière (Flight Simulator). | 3 / M3 + OpenStreetMap (licence ODbL, attribution) | GTA V, Skyrim, Zelda BotW, Flight Simulator… | 4 (5 si GTA VI fait l'actualité) | ★★ | 3 h | 0 |
| 5 | **« Doom isn't random. It reads this list. »** Le vrai moteur de Doom filmé : chaque dégât et chaque décision d'un monstre vient d'une table de 256 nombres fixe. C'est pour ça que les démos se rejouent à l'identique et que les speedrunners la manipulent. | 1 / **M4** | Doom (table rndtable : code source publié, documentée par le Doom Wiki) | 3,5 | ★★ (1re fois), puis ★ | 3–4 h, puis ~1 h par clip | 0 |
| 6 | **« The bug that invented combos. »** Deux combattants de notre style, un compteur d'images : le coup s'annule dans le suivant et le combo naît d'un bug que le designer a gardé. | 4 / M2 | Street Fighter II (récit de Noritaka Funamizu, rapporté par Game Developer) | 4 | ★★ | 2 h | 0 |
| 7 | **« Why everyone lands in the same spot. »** 100 joueurs sautent de l'avion ; chacun suit une règle simple (le butin, la proximité), des zones bondées émergent et la moitié meurt en 30 s. Question : « Where do YOU land? » | 2 / M1 | Fortnite, PUBG, Warzone (mentionnés, rien de copié) | 4 | ★★ | 2 h | 0 |
| 8 | **« Low vs Ultra: what actually changes. »** Le même plan d'un vrai jeu en Bas puis en Ultra, avec zooms et annotations : ombres, distance d'affichage, herbe. | 3 / **M5** | un jeu Microsoft (règles d'usage du contenu : vidéos YouTube autorisées, monétisation comprise selon la clarification de 2015, à revérifier) | 4 | ★ | 1 h | **~15 min** (2 captures selon un protocole fourni) |
| 9 | **« The comments build this game. »** Série participative. Épisode 1 : un niveau vide, et le commentaire le plus aimé décide de la prochaine fonctionnalité. Chaque épisode montre le résultat. | participation / M1 | — | 3 (risqué : peu de commentaires aujourd'hui) | ★★ | 2 h, puis 1 h par épisode | 0 |
| 10 | **« This heat wave is fake. »** Une coulisse de Vesper : comment le jeu simule la chaleur (ondulations, couleur, son), effet par effet. C'est une illusion graphique, pas une vitrine. | 4 (Vesper) / M2 | — | 2,5 | ★ | 1 h | **dépend** : le dépôt Vesper n'est pas dans l'environnement cloud |

---

## 8. Les trois meilleurs : potentiel de croissance par heure de production

1. **Pity : « You're not unlucky. You're being counted. »**
   - **Pourquoi :** le plus grand public des dix (les joueurs de gacha et de jeux à butin) et une émotion forte (la frustration).
   - **Ce qu'on sait déjà :** la progression comptée qui a fait 50 years.
   - **Ce que ça teste :** un appel à commentaire naturel, alors que les commentaires sont notre point faible.
   - **Coût :** 1,5 h, aucune ressource externe.
2. **Le train de Fallout 3.**
   - **Pourquoi :** le fait « je ne pourrai plus jamais ne pas le voir » à l'état pur, le ressort de partage des triches sur Instagram, avec un jeu célèbre.
   - **Ce que ça teste :** le premier clip sans code à l'écran.
   - **Coût :** 1 h.
3. **« Must have been the wind. »**
   - **Pourquoi :** il ouvre l'humour, un territoire jamais testé, sur un mème connu de tous les joueurs, avec une vraie révélation de game design derrière.
   - **Coût :** 1,5 h.

Ces trois concepts sont de trois formes différentes (expérience chiffrée, révélation, sketch) et nomment tous un jeu connu. Publiés entre les 4 clips T déjà prêts, ils cassent la répétition.

**Investissement à prévoir ensuite :** le n° 5 (Doom). Il ne fait pas partie des trois meilleurs pour un seul clip, mais il crée la seule chaîne de capture d'un vrai jeu **sans toi**, réutilisable pour des dizaines de faits sur Doom.

---

## 9. Ce qu'il faut décider

- Valider ou modifier les 4 piliers et la règle de variété avant de les inscrire dans `decisions.md` (rien n'est inscrit pour l'instant).
- Choisir l'ordre de publication des 4 clips T prêts. Conseil : pas deux à la suite.
- La réserve de ~12 clips « I asked AI » : la garder pour les creux plutôt que de la publier en priorité.
- La clé de l'API YouTube publique est refusée ce matin (403) : à regarder dans les réglages de l'environnement cloud.

Sources des faits cités :
- [PC Gamer, le train de Fallout 3](https://www.pcgamer.com/heres-whats-happening-inside-fallout-3s-metro-train) ;
- [Doom Wiki, générateur pseudo-aléatoire](https://doomwiki.org/wiki/Random) ;
- [Game Developer, Street Fighter II](https://gamedeveloper.com/business/-i-street-fighter-ii-i-designer-opens-up-about-the-cancelling-bug-) ;
- [Wiki Genshin, vœux](https://genshin-impact.fandom.com/wiki/Wish) ;
- [Xbox Wire, règles d'usage du contenu (2015)](https://news.xbox.com/en-us/2015/01/15/game-content-usage-rules-clarification/).

Le statut de sortie de GTA VI (prévu pour novembre 2026) n'a pas été confirmé dans cet audit.
