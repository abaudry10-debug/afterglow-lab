# Audit complet de la chaîne Afterglow Studio — 16/12/2026

Ce rapport remplace l'audit du 15/12 : il s'appuie maintenant sur les vraies données de YouTube Studio (API YouTube Analytics, relevé du 15/12 à 23h55).

**Sources :**
- `journal/analytics/latest.json` : rétention, % regardé, vues engagées, partages, abonnés, trafic, public ;
- `journal/youtube.csv` : vues heure par heure, API publique ;
- `journal/publications.md` : textes publiés, captures TikTok et Instagram ;
- `journal/clips.md` et le code de chaque scène : accroche, structure, boucle ;
- les commentaires YouTube, tous lus.

**Mise en garde.** 14 vidéos en 7 jours sur une chaîne de 24 abonnés. Les 4 vidéos du 14 et du 15/12 ne sont pas encore dans Analytics (1 à 2 jours de retard). Chaque conclusion est une corrélation sur un petit échantillon ; elle est marquée comme **hypothèse** quand elle n'est qu'une piste.

**Lexique :**
- **Restés** = vues engagées / vues. C'est la part de spectateurs qui n'ont pas balayé, et le chiffre est vérifié contre Studio : 49 % pour le pixel ici, contre 50 % en capture.
- **Rétention à x** = part des spectateurs encore là à ce moment. Elle dépasse 100 % au début parce que les revisionnages des boucles comptent.
- **Perf. relative** = rétention comparée aux vidéos YouTube de même durée : 0,5 = la moyenne, plus haut = mieux.

---

## 1. Synthèse

- **Chaîne :** 24 abonnés, 18 162 vues YouTube. 99 % des vues viennent de non-abonnés et 95 % du flux Shorts : tout se joue sur la capacité d'une vidéo à retenir des inconnus dans le flux.
- **Un clip a nettement percé sur YouTube :** « 50 years of graphics », 5 216 vues. Il a aussi la meilleure rétention, de loin (perf. relative 0,75), et il a fait gagner 7 des 14 abonnés mesurés.
- **Un clip a percé sur Instagram :** « Games secretly cheat », 27 500 vues, contre ~300 d'habitude. Sur YouTube, il reste moyen : 2 628 vues, perf. relative 0,48. La viralité Instagram ne vient donc pas d'une rétention exceptionnelle. **Hypothèse :** elle vient des partages, à vérifier dans les statistiques du Reel.
- **Le plancher monte :** 300 à 900 vues à 24 h du 9 au 12/12, ~1 100 depuis le 14/12. Une partie des écarts récents vient de cet élan, pas du contenu.
- **Engagement faible :**
  - 6 commentaires YouTube en tout, et presque tous sur l'usage de l'IA ;
  - 4 partages YouTube au total ;
  - j'aime entre 0,4 et 2,4 % des vues.

---

## 2. Tableau de toutes les vidéos

Les vidéos sont triées par perf. relative. « ? » = donnée pas encore disponible.

| Vidéo | Durée | Vues YT (âge) | Restés | % regardé | Rétention 3 s / mi-vidéo / fin | Perf. rel. | Partages | Abonnés + | J'aime | IG | TikTok |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **50 years of graphics** | 25 s | 5 216 (2,4 j) | 40 % | **99 %** | 142 / **94** / **63** % | **0,75** | 1 | **7** | 0,7 % | 2 225 | 85 |
| ASCII landscape (« I asked AI ») | 28 s | 1 146 (3,4 j) | 42 % | 78 % | 139 / 70 / 44 % | 0,51 | 0 | 0 | **2,4 %** | ~130 | 70 |
| Black hole paddle (« I asked AI ») | 23 s | 1 180 (6,1 j) | 34 % | 75 % | 116 / 69 / 48 % | 0,50 | 0 | 0 | 1,5 % | ? | ~530 |
| Woke up in a lab (Vesper, histoire) | 22 s | 323 (5,2 j) | 26 % | 56 % | 115 / 38 / 26 % | 0,49 | 0 | 0 | 0,9 % | ? | 540 |
| **Games secretly cheat** | 26 s | 2 628 (2,1 j) | **48 %** | 76 % | 122 / 69 / 42 % | 0,48 | 1 | 0 | 0,9 % | **27 500** | 82 |
| Pixel in code (Vesper) | 12 s | 1 329 (6,3 j) | **49 %** | 81 % | 116 / 91 / 34 % | 0,45 | 1 | 2 | 1,2 % | ? | 539 |
| Game music 0 files (« I asked AI ») | 21 s | 888 (5,4 j) | 31 % | 68 % | 113 / 67 / 26 % | 0,45 | 0 | 0 | 0,6 % | ? | ~520 |
| Vesper « alone » (vitrine) | 24 s | 810 (4,2 j) | 32 % | 47 % | 111 / 36 / 16 % | 0,41 | 0 | 0 | 0,7 % | 171 | 503 |
| 3 Claude models | 29 s | 648 (4,4 j) | **23 %** | 57 % | 113 / 54 / 19 % | 0,31 | 0 | 1 | 0,5 % | ? | 520 |
| 270 characters (« I asked AI ») | 25 s | 1 081 (3,1 j) | 29 % | 50 % | 109 / 41 / 16 % | **0,28** | 0 | 2 | 1,2 % | 148 | 48 |
| AI learns to jump | 26 s | 1 809 (33 h) | ? | ? | ? | ? | ? | ? | 1,1 % | 890 | 261 |
| 1 ray vs 10,000 | 23 s | 1 112 (27 h) | ? | ? | ? | ? | ? | ? | 1,8 % | ? | 273 |
| Zoom into 1 pixel | 25 s | 1 282 (10 h) | ? | ? | ? | ? | ? | ? | 1,2 % | ? | ? |
| Cheat — Part 2 | 26 s | 1 334 (5 h) | ? | ? | ? | ? | ? | ? | 0,4 % | ? | ? |

Les 6 premiers TikTok sont tous entre 500 et 540 vues : c'était le démarrage du compte, avant son blocage du 12 au 14/12. Ces chiffres ne disent rien du contenu.

### Fiche de construction de chaque vidéo

| Vidéo | 1re image | Texte de la 1re seconde | 1re récompense | Progression | Révélation finale | Boucle |
|---|---|---|---|---|---|---|
| 50 years | Pixel saute devant un soleil couchant en 2026 | « Same game. / 50 years of graphics. » | Immédiate (beau plan) | 1976 → 1985 → 1991 → 1996 → 2026, compteur d'années | Retour au 2026 | Parfaite |
| Games secretly cheat | Deux Pixel foncent vers le même bord | « Games secretly cheat / in YOUR favor. » | ~1 s (l'un tombe, l'autre passe) | 4 astuces numérotées, code à l'écran | Non (une liste) | Parfaite |
| Cheat Part 2 | La tourelle tire, en haut il est touché, en bas c'est raté | Idem + pastille PART 2 | 0,6 s | 4 astuces | Non | Parfaite |
| AI learns to jump | 100 Pixel en pagaille | « AI learns to jump. » + GEN 1 | Immédiate (chaos) | Gen 1 → 10 → 80 → 91 → 1000 | Le 1er qui réussit (gen 91), puis 89/100 | Parfaite |
| Pixel in code | Accroche qui se tape | « I draw every pixel… » | Lente | Le chien se dessine | Le chien fini | ? |
| ASCII landscape | Vallée en lettres au coucher du soleil | « I asked AI to paint a landscape using only letters. » | Immédiate (beau plan) | Du jour à la nuit | Non | Non |
| Black hole | La balle avalée par le trou noir | Accroche affichée d'un coup | Immédiate | Partie de casse-briques | Non | Oui |
| 270 characters | Vol sur des montagnes | « I asked AI for something beautiful. / It fit a whole world in one tweet. » | Immédiate (beau plan) | Vol, puis le code | Le code de 270 caractères | Parfaite |
| Game music | 2 s de jeu | « My game's music is 100% code. Listen. » | Demande le son | Le prompt, puis le jeu | Non | Oui |
| Vesper « alone » | Tour radio dans le désert rouge | « I'm making this game ALONE. » | Beaux plans | Plans du jeu | Non | Carte de fin |
| Woke up in a lab | Dehors figé dans la chaleur | « Earlier… » | Mystère | Retour en arrière au labo | Question ouverte | Carte de fin |
| 3 Claude models | 3 jeux côte à côte | « Opus, Haiku or Sonnet? » | Immédiate | Les 3 jeux | Le spectateur juge | Oui |
| 1 ray vs 10,000 | Écran partagé bruit / image propre | « Same scene. / Only the number of rays changes. » | Immédiate (contraste) | Compteur de rayons ×2 | L'image propre | Parfaite |
| Zoom into 1 pixel | Paysage, un cercle pulse | « Zoom into 1 pixel. / How deep does it go? » | 2,6 s (le pixel remplit l'écran) | Pixel → nombres → bits → code | Le code qui dessine tout | Parfaite |

Le temps avant la 1re récompense n'a été mesuré au dixième de seconde que pour les clips récents (0,6 s pour les triches 2, ~1 s pour les triches 1). Pour les autres, j'en donne une description, pas une mesure.

---

## 3. Les vidéos les plus performantes

**50 years of graphics**, la seule vraie réussite sur YouTube :
- Son départ est **moyen** : 40 % de restés, moins que les triches ou le pixel. **Ce n'est donc pas l'accroche qui l'a fait gagner.**
- Ce qui la distingue, c'est **la suite** : 94 % encore là à mi-vidéo (la moyenne des 9 autres mesurées est ~60 %), 63 % à la fin, 99 % regardé, et un revisionnage au début de 160 %, le plus haut. Chaque époque est une nouvelle récompense, annoncée par un compteur : on reste pour voir la suivante.
- Le sujet parle à tous les joueurs, sans rien à expliquer (« les graphismes de mon enfance »).
- C'est la seule vidéo qui convertit : 7 abonnés gagnés.

**Games secretly cheat** :
- Le **meilleur départ** mesuré (48 %) : deux Pixel, l'un tombe, l'autre passe, c'est compris en une seconde.
- Mais la rétention est ensuite moyenne (69 % à mi-vidéo, 42 % à la fin, perf. relative 0,48) : une liste de 4 astuces s'essouffle plus qu'une évolution continue.
- C'est sur Instagram qu'elle a percé (27,5 k). **Hypothèse :** un fait « le jeu t'aide en secret » se raconte et s'envoie à un ami.

**Pixel in code** : excellent départ (49 %) et excellent milieu (91 %), mais seulement 34 % à la fin. Pour une vidéo de 12 s, la fin décroche.

**Le cas « AI learns to jump »** n'est pas encore dans Analytics. Son départ en vues est le 2e de la chaîne (1 218 vues à +5 h).

---

## 4. Les vidéos les moins performantes

| Vidéo | Ce qui cloche (d'après les courbes) |
|---|---|
| **270 characters** | Perf. relative 0,28, la pire. Le départ est correct, mais la moitié part avant la mi-vidéo (41 %) et il en reste 16 % à la fin. Un beau vol sans progression ni enjeu : rien n'annonce ce qui vient. |
| **3 Claude models** | Le pire départ (23 % de restés). « Opus, Haiku or Sonnet? » ne veut rien dire pour le grand public, et le titre parle d'un outil. |
| **Vesper « alone »** | 36 % à mi-vidéo, 16 % à la fin. Une vitrine de jeu inconnu, sans question ni progression. |
| **Woke up in a lab** | 26 % de restés, 323 vues. Une histoire d'un jeu que personne ne connaît, et « Earlier… » demande un effort. Sa perf. relative (0,49) est pourtant correcte : ceux qui restent sont accrochés, mais ils sont trop peu. |
| **Game music** | 31 % de restés. « Listen. » exige le son, et il faut lire le prompt. |

---

## 5. Les 10 enseignements les plus importants

1. **La rétention au milieu de la vidéo sépare le gagnant des autres, pas l'accroche.** 50 years : 40 % de restés, dans la moyenne, mais 94 % à mi-vidéo. Les plus faibles tombent à 36–41 % à mi-vidéo (vitrine, 270 caractères, réveil).
2. **Une évolution continue, comptée et annoncée retient mieux qu'une liste ou une démonstration.** Les années de 50 years (94 % à mi-vidéo) font mieux que les 4 astuces des triches (69 %), elles-mêmes mieux qu'un vol sans repère (41 %). C'est une hypothèse forte, sur peu de cas.
3. **Un beau visuel seul ne suffit pas** : ça contredit l'idée du 13/12. « 270 characters » a un très beau premier plan et la pire rétention (perf. relative 0,28). « ASCII landscape » et « 50 years » sont beaux eux aussi, mais ils ont une évolution (le jour qui tombe, les époques).
4. **Ce qui fait rester au début, c'est une 1re image comprise sans lire et sans le son, pas la vitesse de l'accroche.** Le meilleur taux est celui d'une ouverture lente mais claire (pixel, 49 %) et d'une ouverture directe et visuelle (triches, 48 %). Les pires demandent de lire ou d'écouter : 3 modèles (23 %), musique (31 %).
5. **Les sujets que vit le joueur l'emportent sur les sujets d'outil ou d'histoire.** En haut : graphismes, triches, IA qui apprend. En bas : modèles Claude, histoire de Vesper, vitrine. À vérifier pour la technique pure (rayons, zoom) quand Analytics les aura.
6. **Les abonnés viennent de l'émerveillement qui dure** : 7 des 14 abonnés mesurés viennent de 50 years, la vidéo la plus regardée jusqu'au bout. Les autres en font 0 à 2.
7. **YouTube ne partage presque pas (4 partages au total). Le partage se joue sur Instagram.** Pour mesurer ce qui se partage, il faut les statistiques des Reels.
8. **Les commentaires viennent du débat sur l'IA, pas des questions épinglées.** Les 6 commentaires YouTube portent presque tous sur « pourquoi utiliser l'IA ? ». Les questions de quiz épinglées (« Which one surprised you? ») n'ont rien déclenché. Sur Instagram, les triches ont provoqué des avis de joueurs sur les réglages.
9. **La durée ne montre aucun effet.** De 12 s (pixel) à 29 s (3 modèles), les écarts suivent le contenu, pas la longueur. Seule la fin du clip de 12 s chute, alors que son milieu tient.
10. **Pas de preuve d'un avantage des suites.** La partie 2 démarre au même rythme que la partie 1 (~285 vues par heure contre ~300) avec 0,4 % de j'aime, le plus bas. Elle semble relancer la partie 1 (+370 vues ce jour-là). À juger à +48 h avec Analytics.

---

## 6. Les 20 nouveaux concepts

Ces concepts sont choisis d'après les enseignements :
- un phénomène que le joueur a vécu ;
- une évolution continue et comptée ;
- une révélation qui répond à l'accroche ;
- un ressort de réaction : un avis, une expérience vécue, ou un fait à envoyer à un ami.

Tous se font avec nos moteurs et notre style. Aucun ne copie un jeu existant.

Difficulté : ★ quelques jours de travail, ★★★ moteur nouveau ou entraînement long.

1. **« The car behind you is cheating »** (rubber banding)
   - **Accroche :** dernière ligne droite, la voiture distancée revient d'un coup ; texte « How did it catch up? ».
   - **Progression :** la course avec un compteur de vitesse caché sur chaque voiture, puis le multiplicateur révélé (×1,15 pour le dernier, ×0,95 pour le premier).
   - **Révélation :** le jeu ralentit aussi le premier.
   - **Réaction :** « I KNEW it » ; les joueurs racontent leur course perdue ; débat juste ou injuste.
   - **Difficulté :** ★★ (on a la course de l'IA qui triche).
   - **Pourquoi :** tous les joueurs de course l'ont ressenti.
2. **« Your bad luck is tracked »** (compteur de malchance)
   - **Accroche :** 1 000 coffres ouverts en accéléré ; « 1% drop rate… but nobody waits 300 chests? ».
   - **Progression :** histogramme des attentes, d'abord sans protection, puis avec.
   - **Révélation :** un compteur garantit l'objet au 100e coffre.
   - **Réaction :** les joueurs partagent leurs pires attentes.
   - **Difficulté :** ★.
   - **Pourquoi :** les jeux à butin parlent à un public immense.
3. **« Same jump at 0, 50, 150, 300 ms ping »**
   - **Accroche :** 4 Pixel sautent sur la même plateforme ; seul celui à 300 ms tombe.
   - **Progression :** le ping monte ; on voit l'écart entre ce que voit le joueur et ce que voit le serveur.
   - **Révélation :** l'astuce qui cache le lag (prédiction côté joueur).
   - **Réaction :** « What's your ping? » ; les joueurs en ligne se reconnaissent.
   - **Difficulté :** ★★.
   - **Pourquoi :** une expérience universelle du jeu en ligne.
4. **« Why did he go through the wall? »**
   - **Accroche :** une balle très rapide traverse un mur fin ; « It hit the wall. It went through. ».
   - **Progression :** on ralentit image par image ; la balle est avant le mur, puis après, jamais dedans.
   - **Révélation :** la correction (sous-pas de calcul) ; elle repasse et rebondit.
   - **Réaction :** les joueurs racontent leurs bugs de traversée.
   - **Difficulté :** ★.
   - **Pourquoi :** une question visuelle, une réponse nette.
5. **« The AI that learned to pause the game »**
   - **Accroche :** une IA joue à un jeu de blocs qui tombent, la pile monte… et l'écran se fige sur PAUSE.
   - **Progression :** générations ; la récompense « ne pas perdre » ; elle découvre la pause.
   - **Révélation :** la seule façon de ne jamais perdre, c'est de ne jamais reprendre.
   - **Réaction :** « genius or cheating? », dans la lignée du clip de l'IA qui triche.
   - **Difficulté :** ★★ (jeu de blocs original, pas une reprise d'un jeu connu).
   - **Pourquoi :** une histoire réelle de la recherche (Tom Murphy, 2013), drôle et surprenante.
6. **« This AI learned to walk… sort of »**
   - **Accroche :** des créatures en bâtons se tortillent ; « Gen 1: chaos. ».
   - **Progression :** générations ; elles avancent de plus en plus vite.
   - **Révélation :** la meilleure n'a pas appris à marcher, elle exploite un défaut de la physique pour glisser.
   - **Réaction :** les gens rient et débattent de « marcher » contre « tricher ».
   - **Difficulté :** ★★★.
   - **Pourquoi :** comique et visuel, et vraiment réel.
7. **« 1,000 people, 3 rules, no collisions »** (foules)
   - **Accroche :** deux foules de 500 se croisent dans un couloir sans se heurter.
   - **Progression :** règle 1 seule (chaos), puis 2, puis 3 ; des files se forment toutes seules.
   - **Révélation :** les 3 lignes de code.
   - **Réaction :** « that's literally my train station ».
   - **Difficulté :** ★.
   - **Pourquoi :** une émergence spectaculaire, comprise sans le son.
8. **« Your game's camera is hiding a box »**
   - **Accroche :** Pixel court, un cadre invisible apparaît autour de lui.
   - **Progression :** la zone morte, puis l'anticipation (la caméra regarde devant), puis le lissage ; les trois activés un par un.
   - **Révélation :** sans eux, la même course donne le mal de mer (écran partagé).
   - **Réaction :** « I'll never unsee it ».
   - **Difficulté :** ★.
   - **Pourquoi :** c'est sous les yeux de tous les joueurs, et personne ne le voit.
9. **« Every footstep is the same sound »**
   - **Accroche :** le même pas joué 10 fois à l'identique, c'est mécanique.
   - **Progression :** variation de hauteur, puis de volume, puis 3 variantes.
   - **Révélation :** c'est un seul fichier son.
   - **Réaction :** « now I can't unhear it ».
   - **Difficulté :** ★.
   - **Pourquoi :** un test pour savoir si un clip *sonore* peut marcher, en contradiction volontaire avec l'enseignement 4.
10. **« The water is a lie »**
    - **Accroche :** un lac reflète parfaitement le décor au crépuscule.
    - **Progression :** la caméra tourne ; le reflet, c'est le monde retourné.
    - **Révélation :** il n'y a pas de reflet, il y a un deuxième monde à l'envers.
    - **Réaction :** « mind blown », à envoyer à un ami.
    - **Difficulté :** ★★.
    - **Pourquoi :** beau **et** révélateur, la combinaison qui retient.
11. **« Why the moon follows you »** (parallaxe)
    - **Accroche :** Pixel court, la lune reste au même endroit.
    - **Progression :** vue de côté : 6 calques qui glissent à des vitesses différentes, compteur de vitesse par calque.
    - **Révélation :** la lune glisse à la même vitesse que toi.
    - **Réaction :** souvenirs de voiture (« like the moon on the highway »).
    - **Difficulté :** ★.
    - **Pourquoi :** une évolution visuelle continue, beau rendu.
12. **« 1,000 ants find the shortest path »**
    - **Accroche :** des fourmis errent au hasard, chaos.
    - **Progression :** des traces apparaissent, le chemin se resserre, compteur de longueur.
    - **Révélation :** personne ne connaît le chemin, c'est la piste qui le trouve.
    - **Réaction :** émerveillement et partage.
    - **Difficulté :** ★★.
    - **Pourquoi :** du même type que 50 years (une évolution à regarder).
13. **« What the game sees »**
    - **Accroche :** une belle scène se change d'un coup en boîtes et en lignes.
    - **Progression :** boîtes de collision, puis carte de déplacement des ennemis, puis zones de déclenchement, ajoutées couche par couche.
    - **Révélation :** le joueur vit dans un monde de rectangles.
    - **Réaction :** « so that's why I fell there ».
    - **Difficulté :** ★ (nos surcouches de débogage existent déjà).
    - **Pourquoi :** une révélation pure, avec une forte envie de partager.
14. **« I opened my save file »**
    - **Accroche :** « 12 coins » à l'écran, puis le fichier en hexadécimal.
    - **Progression :** trouver l'octet ; 12 → 255 → 9 999.
    - **Révélation :** la sauvegarde n'est qu'une liste de nombres.
    - **Réaction :** souvenirs de triche d'enfance, avec des codes et des astuces.
    - **Difficulté :** ★.
    - **Pourquoi :** nostalgie et transgression.
15. **« Comment a number, I'll build your world »**
    - **Accroche :** 3 mondes générés par les graines 1, 2 et 3, tout différents.
    - **Progression :** la graine change, le monde se reconstruit en direct.
    - **Révélation :** le même code, un nombre de différence.
    - **Réaction :** **un appel à participer**, et la vidéo suivante montre les mondes des commentateurs.
    - **Difficulté :** ★★.
    - **Pourquoi :** c'est le seul format qui *crée* des commentaires utiles et une série.
16. **« A punch lasts 0.05 seconds »**
    - **Accroche :** un coup de poing au ralenti ×20.
    - **Progression :** images de démarrage, de coup actif, de récupération, avec un compteur d'images.
    - **Révélation :** la fenêtre où le coup touche dure 3 images.
    - **Réaction :** les joueurs de combat débattent.
    - **Difficulté :** ★★.
    - **Pourquoi :** une communauté passionnée et bavarde.
17. **« Guess the year »**
    - **Accroche :** une même scène dans un rendu mystère ; « What year is this? ».
    - **Progression :** 3 indices visuels.
    - **Révélation :** l'année.
    - **Réaction :** les paris en commentaire, une réponse à avis.
    - **Difficulté :** ★ (les moteurs de 50 years existent).
    - **Pourquoi :** il reprend ce qui a fait le succès de 50 years, sous forme de jeu.
18. **« One of them is an AI »**
    - **Accroche :** deux parties côte à côte ; « Which one is human? ».
    - **Progression :** des indices (hésitations, erreurs).
    - **Révélation :** la réponse.
    - **Réaction :** les votes en commentaire.
    - **Difficulté :** ★★ (il faut une vraie partie jouée par l'auteur).
    - **Pourquoi :** un défi, et une réponse que chacun veut connaître.
19. **« Easy vs Hard: what actually changes »**
    - **Accroche :** le même ennemi, 2 difficultés ; en difficile, il esquive.
    - **Progression :** les vraies valeurs (temps de réaction 0,8 → 0,2 s, précision).
    - **Révélation :** l'ennemi n'est pas plus intelligent, il est plus rapide.
    - **Réaction :** « that's why Hard feels unfair ».
    - **Difficulté :** ★★.
    - **Pourquoi :** une expérience de joueur partagée.
20. **« That elevator is a loading screen »**
    - **Accroche :** Pixel dans un long couloir étroit ; « Why is this corridor so long? ».
    - **Progression :** vue d'en haut ; la salle suivante se charge pendant qu'il marche, avec une barre de chargement cachée.
    - **Révélation :** couloirs, ascenseurs et portes lentes sont des écrans de chargement.
    - **Réaction :** « I KNEW those elevators were slow for a reason ».
    - **Difficulté :** ★★.
    - **Pourquoi :** un secret que les joueurs soupçonnent.

---

## 7. Les 5 expériences prioritaires

Limite commune à toutes : à ce stade, les vues d'une vidéo varient du simple au quintuple pour des raisons qu'on ne contrôle pas (heure, concurrence, humeur du flux). Un test sur 1 paire de vidéos ne prouve rien. Il faut **au moins 3 paires** et une **seule différence** par paire. On regarde surtout **restés**, **rétention à mi-vidéo** et **perf. relative**, plutôt que les vues. Analytics fournit ces chiffres chaque jour.

1. **Accroche, à vidéo identique.**
   - **Comment :** deux versions du même clip avec seulement les 2 premières secondes différentes (par exemple une question contre une affirmation), en Reels d'essai Instagram, montrés à des non-abonnés, ou en repost TikTok.
   - **Indicateurs :** restés, rétention à 3 s, partages Instagram.
   - **Limite :** Instagram ne publie pas le détail de ses tests. Juger seulement des écarts nets (plus de 10 points de restés).
2. **Évolution continue contre liste.**
   - **Comment :** un même sujet monté en « progression comptée » (1 → 10 → 100 → 1 000) puis en « 4 astuces ».
   - **Indicateurs :** rétention à mi-vidéo, % regardé.
   - **Limite :** deux montages d'un même sujet doivent sortir à des jours comparables (même heure, même jour de semaine).
3. **Révélation tôt contre tard.**
   - **Comment :** la réponse à 40 % de la vidéo contre à 90 %.
   - **Indicateurs :** courbe de rétention (le décrochage arrive-t-il juste après la révélation ?) et revisionnage (rétention au début au-dessus de 100 %).
   - **Limite :** l'effet se lit dans la forme de la courbe, pas dans un chiffre unique.
4. **Durée : 15 s contre 25 s.**
   - **Comment :** le même contenu, coupé à 15 s.
   - **Indicateurs :** % regardé, perf. relative (déjà corrigée de la durée), vues.
   - **Limite :** un % regardé plus élevé sur un clip court est mécanique. La perf. relative et les vues tranchent.
5. **Question d'avis contre question de quiz en commentaire épinglé.**
   - **Comment :** alterner « Cheating or genius? » et « Which one surprised you? » sur 6 vidéos.
   - **Indicateurs :** commentaires pour 1 000 vues.
   - **Limite :** les nombres sont minuscules (0 à 2 commentaires). Il faut cumuler plusieurs vidéos avant de lire quoi que ce soit.

---

## 8. Les données encore manquantes

| Donnée | Pourquoi elle compte | Comment l'obtenir |
|---|---|---|
| **Statistiques des Reels Instagram** (partages, enregistrements, temps de visionnage, abonnés) | C'est là que la chaîne a percé. Sans ces chiffres, la piste « le partage fait la viralité » reste une hypothèse. | Captures (pas d'API sans compte professionnel relié à une appli Meta) |
| **TikTok** (visionnage complet, temps moyen, part « Pour toi ») | Comparer les plateformes | Captures, ou export TikTok Studio |
| « Ont continué de regarder » officiel | Déjà approché par vues engagées / vues (écart de 1 à 3 points) | Studio, si besoin d'un chiffre exact |
| Impressions et taux de clics | Peu utiles pour les Shorts : le flux n'a pas de vignette à cliquer | — |
| Analytics des 4 vidéos récentes | Juger l'IA qui saute, les rayons, le zoom et la partie 2 | Arrivent d'ici 1 à 2 jours (relevé quotidien) |
| Les commentaires Instagram et TikTok | YouTube n'en a que 6 | Captures |

**Fiabilité du relevé automatique :** le jeton actuel est en mode test et expire vers le 22/12. Il faut publier l'appli Google pour qu'il dure (environ 15 min, voir la conversation du 16/12).
