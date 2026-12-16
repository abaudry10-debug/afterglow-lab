# extra-32-T-gacha-pity — « You're not unlucky. You're being counted. » (Genshin Impact)

Série **T** (comment les jeux marchent). 23,0 s, 1080 × 1920, 30 i/s, H.264 (High, yuv420p), AAC 48 kHz 256 kb/s.
MP4 final : `export/extra-32-T-gacha-pity.mp4` (−13,9 LUFS, crête vraie −1,5 dBTP). Textes de publication : `PUBLICATION.md`.

| Pilier | Méthode | Forme d'accroche | Gabarit |
|---|---|---|---|
| 2. Phénomènes que vit le joueur (la malchance au gacha, jeu nommé) | **M3** : données et graphiques (+ une simulation de 100 000 joueurs, signalée) | **progression** (compteur de pity qui monte dès l'image 0) + phrase « You're not unlucky. You're being COUNTED. » | **D** « chiffre officiel → ce qu'il cache → la preuve par les données » (nouveau) |

Ce qui change par rapport à Fallout 3 (le clip précédent, pilier 1 / M2 / affirmation) et à rubber-band / elevator :
fond clair façon infographie (pas de nuit, pas de crépuscule), pas de Pixel, pas de code à l'écran, pas de OFF/ON,
pas de rembobinage, pas de lo-fi. Le son est celui d'un tirage (clics, cloche dorée), avec une horloge dessous : le compte à rebours.

**Hypothèse testée** (boucle d'amélioration continue) : une question sur le vécu du spectateur, posée à l'écran à la fin
(« What's your worst pity? ») et reprise en commentaire épinglé, fait commenter plus que la médiane de la chaîne
(commentaires pour 1 000 vues), sans faire baisser les restés. À juger aussi : la rétention à mi-vidéo d'un clip « données »
(enseignement C2 : une évolution comptée et annoncée retient).

## Le déroulé

**v2 (16/12)** : d'après l'analyse de rétention (`journal/analyse-structure-2026-12-16.md`, la falaise de 4–7 s), le compteur de l'accroche ne s'arrête plus à 3,2 s : il continue sur la courbe (étiquette « PULL 36: 0.6% » → « PULL 73 », clics de vœux plus doux), et la scène suivante reprend au vœu 73. La flèche « barely above zero » est retirée. Ancienne version : `export/extra-32-T-gacha-pity-v1.mp4`.

| Temps | Scène | Ce qu'on voit |
|---|---|---|
| 0–3,2 s | Accroche | Bandeau « GENSHIN IMPACT · 5★ ODDS ». « You're not unlucky. / You're being **COUNTED**. » affiché d'un coup. Un compteur « PULLS SINCE YOUR LAST 5★ » monte de 1 à 36 (11 vœux par seconde), la jauge 0 → 90 se remplit, les cartes des vœux défilent (gris 3★, un violet 4★ tous les 10). |
| 3,2–7,4 s | La chance officielle | « The official odds of a 5★: **0.6%** per pull » (badge OFFICIAL · SHOWN IN THE GAME). Sur le graphique « chance par vœu », la ligne dorée se trace au ras du sol (« barely above zero »). « At 0.6%, the average wait would be **167 pulls**. » |
| 7,4–12,4 s | La montée | « But from pull 74, the odds **climb**. » La ligne grimpe d'une marche par vœu (« PULL 80: 42.6% »…), badge violet « +6% EVERY PULL · measured by players (~25M pulls) », jusqu'à « PULL 90: 100% » : « Pull 90: **guaranteed**. (official rule) ». La ligne plate reste en pointillés. |
| 12,4–18,4 s | 100 000 joueurs | « 100,000 players. Each pulls until gold. » (badge SIMULATION · USING THE ODDS ABOVE). L'histogramme se remplit : un tapis bas jusqu'à 73, puis un pic doré entre 74 et 80. « AVERAGE: 62 » (ligne rouge), « 62 pulls on average. **Not 167.** », « 64% land here » au-dessus de 74–90. |
| 18,4–23 s | Fin | La jauge finit 85 → 90 : éclat doré, grande étoile 5★. « It's not just luck. / It's a **COUNTDOWN**. » Bulle « What's your worst pity? ». Dans la dernière demi-seconde la jauge se vide : la fin raccorde à l'image 0 (compteur à 1). |

Mention permanente en bas : « Rates: official (0.6% · 1.6% · 90) · Pull 74+ ramp: player data / Chart: simulated players · no game footage ».

## Ce qui est vérifié (et comment c'est dit)

**Fait documenté (officiel, HoYoverse)** — bannière personnage (« Character Event Wish ») :
- probabilité de base d'un 5★ : **0,6 %** par vœu ; probabilité « consolidée » (garantie comprise) : **1,6 %** ;
- un 5★ **au plus tard au 90e vœu** (« guaranteed at least once per 90 attempts ») ;
- un 4★ au moins tous les 10 vœux (le clip le montre dans les cartes de l'accroche, sans le dire).
Ces chiffres sont affichés dans le jeu (page « Details » de chaque bannière) et dans les annonces officielles de bannières sur HoYoLAB.
Relevé via le wiki de la communauté, qui reproduit cette page : https://genshin-impact.fandom.com/wiki/Wish (lu le 16/12/2026).
Annonce officielle trouvée : https://www.hoyolab.com/article/32621202 (non lisible depuis l'environnement cloud : son API est bloquée par le réseau ; le texte n'a pas été relu mot pour mot).

**Estimation de la communauté (les joueurs l'ont mesurée ; HoYoverse ne l'a jamais publiée)** — la « soft pity » :
- à partir du **74e vœu**, la chance monte d'environ **6 points par vœu** (6,6 % au 74e, 12,6 % au 75e…) jusqu'à 100 % au 90e ;
- source : analyse de Cgg sur ~25 millions de vœux de la base genshin-wishes.com (juin 2021), HoYoLAB : https://www.hoyolab.com/article/497840 ;
  confirmée par la bibliothèque KeqingMains (« Soft pity is 74 on the featured character/standard banner ») :
  https://library.keqingmains.com/evidence/general-mechanics/gacha
- à l'écran : badge violet « measured by players (~25M pulls) », et « Pull 74+ ramp: player data » dans la mention.

**Contrôle de cohérence (calcul fait ici)** : ce modèle (0,6 % jusqu'au 73e, +6 points par vœu ensuite, 100 % au 90e) donne une attente
moyenne de **62,3 vœux**, soit **1,605 %** par vœu : exactement le 1,6 % « consolidé » officiel. Le modèle des joueurs et le chiffre officiel concordent.
Part des joueurs qui ont leur 5★ entre le 74e et le 90e : **64,4 %** (calcul exact) ; vœu le plus fréquent : le 77e.

**Simulation illustrative** : l'histogramme vient de 100 000 joueurs simulés dans `index.html` (graine fixe) qui tirent avec ces chances
(moyenne simulée 62,33, 64,5 % entre 74 et 90). Les chiffres écrits à l'écran (62, 64 %) sont ceux du calcul exact.
Badge à l'écran : « SIMULATION · USING THE ODDS ABOVE ».

**Ce que le clip ne dit pas** : rien sur le 50/50 ni sur « Capturing Radiance » (le personnage mis en avant), ni sur la bannière d'armes
(autres chiffres : soft pity vers 63–65, garantie à 80 ; KeqingMains / Cgg) ; il ne prétend pas montrer le code du jeu. « 167 pulls » est le calcul
1 / 0,006 = 166,7 (ce qu'on attendrait si la chance restait à 0,6 %), présenté au conditionnel (« would be »).

## Droits des médias

- Aucune image, vidéo, son, logo, police ni personnage du jeu. Les cartes, étoiles et graphiques sont dessinés en code (Canvas 2D) dans ce dossier.
  Les couleurs or / violet / gris des raretés sont une convention générale des jeux de tirage, pas un élément graphique propre au jeu.
- « Genshin Impact » est cité pour désigner le jeu (usage descriptif) ; les taux sont des faits publiés.
- Polices : Inter / Inter Display (SIL Open Font License).
- Le son est entièrement synthétisé en code (`clip/sound.mjs`) : aucun échantillon extérieur.
- Aucune capture d'un autre créateur n'a été téléchargée.

## Fichiers

- `plan.js` : la chronologie (scènes et temps forts) et les chiffres (`P.ODDS`, `P.chance(n)`), partagés par l'image et le son.
- `index.html` : toute l'infographie, en Canvas 2D ; la simulation des 100 000 joueurs tourne au chargement (~0,1 s) ;
  `window.__render(T)` dessine l'instant T ; `window.__stats` donne les chiffres simulés et exacts. S'ouvre tel quel dans un navigateur (boucle).
- `clip/sound.mjs` : le son en code. Un clic par vœu (qui monte un peu à chaque fois), un arpège cristallin pour le 4★, un coup + « plop » sur 0.6%,
  un bip de moniteur continu pendant que la ligne plate se trace, une gamme qui monte d'une note par vœu de 74 à 90, une cloche à « guaranteed »,
  une averse de petits clics pendant que l'histogramme se remplit, un coup sur la moyenne, la cloche dorée + étincelles sur le 5★, un souffle qui
  descend quand la jauge se vide. Dessous : une horloge (tic-tac 2 par seconde, le compte à rebours) et une nappe (la mineur → fa → mi → do majeur au 5★)
  qui enfle pendant la montée, ~10 dB sous les bruitages. Filtre et limiteur repris de `fallout-train/` (plafond −2,2 dB).
- `clip/make-clip.mjs` : assemblage, repris de `fallout-train/` (−14 LUFS, limiteur, pré-roulage AAC, vérifications).

## Refaire le clip

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs gacha-pity --out film/gacha-pity --seconds 23 --size 1080x1920 --frames
node gacha-pity/clip/make-clip.mjs            # → gacha-pity/export/extra-32-T-gacha-pity.mp4
node gacha-pity/clip/make-clip.mjs --audio    # le son seul, avec le volume de chaque scène et la liste des bruitages
```
Filmer : ~1 min ; montage : ~30 s.

## Vérifications faites

- 690 images (23,0 s à 30 i/s), 1080 × 1920, H.264 High yuv420p ; AAC 48 kHz 256 kb/s ; −13,9 LUFS intégré ; crête vraie −1,5 dBTP ;
  son décodé calé sur l'original (décalage 0 échantillon) ; aucune image noire (blackdetect).
- 12 images clés relues (0 ; 0,5 ; 3,4 ; 5,8 ; 8,8 ; 10,6 ; 13,5 ; 16 ; 17,2 ; 19 ; 20 ; 21,4 s) : textes lisibles, rien sous la zone
  des boutons à droite ni sous la légende en bas (tout le texte entre y = 140 et y = 1570).
- Chiffres affichés recalculés (62,3 vœux, 1,605 %, 64,4 %) et comparés au 1,6 % officiel.
- **Son pas écouté par Claude** (mesures seulement : volume par scène, crêtes, spectre) → à écouter avant de poster.
  Volume par scène (fenêtres de 400 ms) : accroche −13,4, chance officielle −16,7 (plus calme : le bip de la ligne plate), montée −15,3,
  joueurs −13,2, fin −13,6 LUFS. Le limiteur travaille jusqu'à 6,5 dB sur les coups (cloche « guaranteed », 5★) pendant ~1,7 s au total.
