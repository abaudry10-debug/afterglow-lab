# extra-53-A-hide-seek — « AI played hide and seek 380 million times » (AI Found a Loophole #1)

1er épisode de la série **AI Found a Loophole** (guidelines « Strategic Growth Update » adoptées par l'auteur le 20/12),
après Gaming Myths #1 (cartridge) et Games Are Cheating #1 (two-shooters).
23,0 s, 1080×1920, 30 i/s, boucle (image et son). Fichier : `export/extra-53-A-hide-seek.mp4`.

## Pourquoi ce sujet
- Retour de l'auteur (20/12) : le stock Fallout / gacha / GTA 6 / coffres / IA Tetris se comprend mal si l'on ne connaît pas le jeu.
  Le cache-cache, tout le monde le connaît : la prémisse se lit en 1 s, sans nom de jeu.
- Thème qui marche chez nous : l'IA ou le jeu qui triche / trouve une faille (meilleur thème, `journal/analyse-hooks-2026-12-20.md`) ;
  « It's going in circles. And it's winning. » (IA qui triche) est l'un des meilleurs départs YouTube.
- Expérience célèbre et vraie (OpenAI 2019), très partagée à l'époque mais peu reprise en Short animé lisible.
- Structure (guidelines + C2, C4, C5, C6, S5) : prémisse à l'image 0 (chercheur rouge, cacheurs bleus, « 380 MILLION times »),
  1er résultat à 0,55 s (FOUND!), un seul plan et une seule arène sans coupe, progression comptée (compteur GAMES PLAYED
  1 → 25 M → 100 M → 110 M → 380 M), chaque étape répond à la précédente (course aux armements), révélation au plus tard
  (box surfing à 14,5–17 s), puis l'explication courte, phrase de fin dans la dernière 1,5 s, boucle.
- Hypothèse testée : une course aux armements comptée (chaque palier = une nouvelle stratégie) retient jusqu'au bout
  comme « 50 years » (à juger : restés ≥ 47 %, perte 4→7 s ≤ 15 points, rétention à la fin ≥ 38 %).

## Déroulé (un seul plan, aucune coupe ; les nouvelles parties = les agents rétrécissent et réapparaissent, le compteur roule)
| s | Image | Texte |
|---|---|---|
| 0 | Arène, 2 cacheurs bleus, 1 chercheur rouge et son cône de vue | AI played hide and seek / 380 MILLION times. · GAMES PLAYED 1 |
| 0,55–0,95 | Le chercheur les voit : FOUND! | |
| 1,6–6,4 | 25 M : les cacheurs tirent 2 caisses dans les portes, les verrouillent (cadenas bleu) ; le chercheur compte puis tourne autour : HIDDEN ✓ (5,2 s) | 25 million games: / Hiders build a FORT. |
| 6,4–9,6 | 100 M : le chercheur pousse la rampe contre le mur, monte, saute dans le fort : FOUND! | 100 million: / Seekers use RAMPS. |
| 9,6–13,0 | 110 M : un cacheur sort verrouiller la rampe, on ferme les portes ; le chercheur essaie de pousser : LOCKED ×2, HIDDEN ✓ | 110 million: / Hiders LOCK the ramp. |
| 13,0–17,6 | 380 M : rampe verrouillée, une caisse libre ; le chercheur monte sur la rampe, saute sur la caisse, la caisse glisse avec lui (BOX SURFING, caméra qui s'approche), il saute dans le fort : FOUND! | 380 million: / Then a seeker did THIS. → It SURFED on a box. |
| 17,6–20,6 | Arène assombrie : This really happened. / OpenAI / 2019 · hide-and-seek experiment / THE BUG : Agents could still "walk" while NOT touching the ground. / Nobody taught it to surf. / Fix: hiders locked EVERY box. | |
| 20,6–22,6 | Retour à l'arène (le chercheur dans le fort) | It didn't break the rules. / It broke the PHYSICS. (21,5 s) |
| 22,6–23 | Nouvelle partie : retour à l'image 0, compteur à 1 | accroche |

## Faits (sources)
- Baker, Kanitscheider, Markov, Wu, Powell, McGrew, Mordatch, « Emergent Tool Use From Multi-Agent Autocurricula », OpenAI, 2019 (arXiv:1909.07528) :
  6 phases (running and chasing, fort building, ramp use, ramp defense, box surfing, surf defense) ;
  fort building après ~25 M d'épisodes, ramp use 75 M plus tard (~100 M), ramp defense 10 M plus tard (~110 M), box surfing après 380 M au total ;
  le surf marche parce que l'action de déplacement applique une force à l'agent qu'il touche le sol ou non ; 1 à 3 cacheurs, 1 à 3 chercheurs,
  phase de préparation (40 % de la partie) où les chercheurs sont immobiles ; aucun des deux camps ne peut déverrouiller ce que l'autre a verrouillé.
- MIT Technology Review, 17/09/2019 (mêmes paliers en nombre de parties).
- Simplifications signalées : arène, personnages, trajets inventés ; 2 cacheurs et 1 chercheur ; « 380 MILLION times » = le palier du box surfing
  (l'entraînement a continué ensuite) ; le mot « game » pour « episode ».
- Pas de logo ni de visuel d'OpenAI : le nom est cité en texte comme source (usage descriptif).

## Fabrication
- `plan.js` : tout l'état par instant T (pistes des agents et des objets, verrous, prises, résultats, compteur). `index.html` : dessin canvas 2D
  en projection trois quarts (dessus + face avant des volumes, tri par profondeur). `clip/music.mjs` : groove espiègle 120 BPM (Am F C E),
  tic-tac pendant que le chercheur compte, bruitages tirés du déroulé. `clip/make-clip.mjs` : montage, −14,1 LUFS, crête vraie −2,4 dBTP.
- Tourner : `CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs hide-seek --out film/hide-seek --seconds 23 --size 1080x1920 --frames`
  (690 images, ~1 min 15), puis `node hide-seek/clip/make-clip.mjs`.
- Son pas écouté par Claude (vérifié par mesures : volume par partie, raccord de boucle, crête du début) → à écouter avant de poster.
