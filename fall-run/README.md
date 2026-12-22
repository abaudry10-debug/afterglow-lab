# extra-56-A-fall-run — « We told AI to run. It did THIS. » (AI Found a Loophole #2)

24,0 s, 1080×1920, 30 i/s, boucle (image et son). Fichier : `export/extra-56-A-fall-run.mp4`.
Demandé par l'auteur le 22/12 (« un concept intéressant pas trop abordé »), concept choisi par Claude.

## Pourquoi ce sujet
- Thème le plus fort de la chaîne (IA ou jeu qui trouve une faille), compris en 1 s sans connaître de jeu.
- Différent de hide-seek (#1) : plein jour, stade, vue de côté, **vraie évolution** (pas une reconstitution animée à la main), personnages à visage.
- Structure : chute dès l'image 0 (1er choc à 0,8 s), même piste du début à la fin, escalade comptée (1,2 → 5,0 → 9,8 → 19,9 m, drapeaux des records),
  deux autres triches ensuite, phrase de fin à 22,5 s, boucle.
- **Hypothèse testée** : une vraie évolution comptée, avec un gag physique à chaque étape, garde ≥ 38 % à la fin et perd ≤ 15 points entre 4 et 7 s.

## Déroulé
| s | Image | Texte |
|---|---|---|
| 0–2 | La championne de la génération 50 bascule et roule | We told AI to RUN. / It did THIS. |
| 2–4 | Génération 1 : un tas de blocs qui s'écroule, 1,2 m | It just FLOPS. |
| 4–6 | Génération 10 : 4,2 m de haut, 5,0 m | It gets TALLER. |
| 6–8,5 | Génération 20 : 7,6 m de haut, 9,8 m | Even TALLER. |
| 8,5–13 | Génération 50 : 10,7 m de haut, tombe puis roule, 19,9 m | It just FALLS. → Then it ROLLS. |
| 13–15,5 | Elle sourit, drapeau doré | It also happened in 1994 / to Karl Sims. · SCORE = average speed · Falling counts. |
| 15,5–18,5 | 2e épreuve : une tour, 11,8 m sans bouger, puis elle s'effondre | Another test: JUMP. / Score = height → It's just TALL. |
| 18,5–22 | 3e épreuve : la créature bascule sur la tête, le pied (bloc doré) finit à 8,9 m | New rule: lift your / LOWEST block. → It FLIPS OVER. |
| 22–24 | Boucle à 23,6 s | It did exactly / what we asked. |

## Ce qui est vrai
- Source : Lehman et al., « The Surprising Creativity of Digital Evolution » (arXiv:1803.03453), relue le 22/12 (par extraits, pas en entier).
  - Karl Sims, 1994 : note = vitesse moyenne au sol pendant 10 s simulées ; créatures hautes et rigides qui tombent, certaines font des pirouettes.
  - Krčah (**autre expérience**) : note 1 = hauteur max du centre de gravité → tours immobiles ; note 2 = hauteur max du bloc le plus bas au départ
    → un poteau à grosse tête qui bascule tête la première, sans sauter.
- **Les créatures du clip sont les nôtres** : vraie évolution dans un vrai moteur physique 2D (planck.js, licence MIT), 200 créatures par génération,
  2 à 8 blocs de 0,15 à 3 m, muscles, 9,8 m/s². Mêmes trois notes que ci-dessus. Les trois triches sont réapparues sans être demandées.
- **Réglage à connaître** : le résultat dépend de la force des muscles. Force 3 (celle du clip) : chute dans les 2 essais faits (graines 1 et 2, la 2 est montrée).
  Force 8 : un petit sauteur à 1,1 m/s. Force 30 (muscles aussi plus rapides) : elles galopent à 4,2 m/s. C'est dit dans la description.
- Libertés : visages, couleurs, stade ; physique montrée 1,2 à 2 fois plus vite ; les créatures des deux « sauts » sont montrées en miroir ;
  la tour reste figée 1,5 s au départ (sa note est atteinte au tout premier instant, puis elle s'effondre ; celles de Krčah restaient debout).

## Fabrication
- `sim.js` (créatures et physique), `train.mjs` (évolution, ~40 s sur 4 cœurs) ; les trois évolutions du clip :
  `node fall-run/train.mjs run 2 50 3 r.json`, `… jump1 1 40 3 a.json`, `… jump2 1 50 3 b.json`, puis `node fall-run/pick.mjs r.json a.json b.json`
  (→ `trained.json`, `creatures.js` ; le rejeu est comparé au score de l'entraînement).
- `plan.js` : montage et vitesse ; chocs, poussière, secousses et bruitages viennent des vrais impacts. `index.html` : canvas 2D.
- Son en code (`clip/music.mjs`) : fanfare de stade 120 BPM, foule, sifflet de chute ; −14,1 LUFS, crête vraie −2,3 dBTP.
  Pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.
- Tourner : `CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs fall-run --out film/fall-run --seconds 24 --size 1080x1920 --frames`,
  puis `node fall-run/clip/make-clip.mjs`.
