# extra-40-T-ocean — « Every game ocean starts FLAT. »

Fichier : `export/extra-40-T-ocean.mp4` (25,0 s, 1080×1920, 30 i/s, boucle parfaite). Produit le 17/12.

Demande de l'auteur (17/12) : le prochain clip, mêmes règles que `ps1` (carte blanche, pédagogie, ADN de la chaîne), « encore plus travaillé et
plus beau », en prenant le temps qu'il faut.

- **Pilier** 3 (expérience visuelle : la mer des jeux, que tout joueur a regardée) + pédagogie · **méthode** M1 (tout est calculé en code,
  aucune image de jeu existant, aucun code à l'écran)
- **Accroche** : affirmation surprenante sur la plus belle image du clip (« Every game ocean / starts **FLAT.** » sur la mer finie au coucher
  du soleil, Pixel dans sa barque, le phare) ; 1,5 s plus tard la mer **se vide sous les yeux** et devient une feuille plate : l'accroche se prouve
  elle-même. La jauge « 7 TRICKS TO MAKE IT REAL » est pleine dans l'accroche, se vide avec la mer, puis se remplit technique après technique.
- **Gabarit** : E « escalade » (une seule caméra, aucune coupe, une technique par mesure, jauge 0 → 7 vers la destination déjà montrée)
- Trio différent du clip précédent (ps1 : pilier 1 / M1 / question → ici pilier 3 / M1 / affirmation).

## Pourquoi ce sujet (et cette accroche)

- **Veille** (journal/veille/niches.md) : « évolution des graphismes » et les explications visuelles de jeux sont ouvertes ; l'eau des jeux est un
  sujet que les joueurs remarquent et comparent (« which game has the best water »), rarement expliqué en le construisant.
- **Nos chiffres** (journal/enseignements.md) : l'image de l'accroche doit continuer et changer sans coupe (C4), une destination annoncée (C5),
  un sujet vécu (S1), un émerveillement qui dure jusqu'au bout (S2) : la fin est la même image que le début, la plus belle, et la vidéo boucle.
- **Accroche** : 1) la première image se comprend sans lire (une mer magnifique, A1) ; 2) la phrase la contredit ; 3) la preuve arrive à 1,5 s
  (la mer s'aplatit) ; 4) une nouveauté toutes les 2,5 s ensuite ; 5) on revient à l'image du début : envie de revoir.

## Les 7 techniques, et ce que le moteur fait vraiment

Le moteur (`engine.js`, WebGL2, écrit de zéro) dessine une vraie grille de **983 040 triangles** (éventail de 384 × 1 280 cases jusqu'à 4,5 km),
déformée dans le shader des sommets. Chaque technique est un vrai réglage du rendu, allumé en douceur par le plan (`plan.js`).

| # | Texte à l'écran | Ce que fait le moteur | Référence |
|---|---|---|---|
| 1 | 1 MILLION TRIANGLES · A flat grid. Every corner can move. | la grille, plate (hauteur 0), arêtes affichées | grille plate déformée : méthode standard (GPU Gems 1, ch. 1, Finch 2004 ; Tessendorf 2001) |
| 2 | ONE WAVE · Each corner bobs up and down. | une seule vague sinusoïdale (la houle, 27 m), exagérée ×2,2 pendant l'étape | onde sinusoïdale |
| 3 | 40 WAVES · Big swells + tiny ripples, added up. | 40 vagues de 27 m à 22 cm, directions en éventail, longueur d'onde liée à la vitesse (eau profonde ω² = g·k) ; rides fines au pixel | GPU Gems 1 ch. 1 (somme de vagues) |
| 4 | SHARP CRESTS · Each corner rolls in a little circle. | vagues de Gerstner : chaque point bouge aussi à l'horizontale, en cercle → crêtes pointues, creux larges | Gerstner, *Theorie der Wellen*, 1802 ; GPU Gems 1 ch. 1 |
| 5 | FRESNEL · Far away: a mirror. Up close: deep. | Fresnel (Schlick, 2 % de reflet à la verticale pour l'eau, ~100 % en rasant) : ciel, soleil, phare et barque reflétés au loin, eau profonde sous la caméra. Avant : une eau « peinte » en bleu | réflectance de l'eau ((1,33−1)/(1,33+1))² ≈ 2 % |
| 6 | LIGHT INSIDE · The sun shines through thin crests. | approximation de diffusion sous la surface : les crêtes hautes face au soleil s'allument en vert-bleu | approximation courante dans les jeux (pas une simulation physique) |
| 7 | FOAM · Where the water squeezes: white. | écume là où le jacobien des vagues de Gerstner est petit (la surface se resserre), découpée par un bruit | Tessendorf 2001 (jacobien → écume) |

Autour : ciel du soir calculé au pixel (dégradé selon le soleil, nuages éclairés par en dessous), phare et son faisceau tournant dans l'air
(un tour par boucle, il passe sur la caméra à 20,5 s), barque de Pixel (son vrai sprite 16×16 en voxels) qui flotte sur les mêmes vagues (seulement
celles plus longues que la barque), lanterne qui éclaire la barque et se reflète, reflets des objets dans l'eau, halo, mouettes (silhouettes 2D au loin),
grain. Tout boucle exactement sur 25 s : chaque vague fait un nombre entier d'oscillations par boucle.

Honnêteté :
- Le roulis des vagues est réglé à Σ Q·k·A = 1,5 (au-delà de la règle « ≤ 1 ») : vérifié, la surface ne se retourne jamais (jacobien minimal ≈ 0,3)
  parce que les vagues vont dans des directions différentes.
- « 40 waves » et « 1 million triangles » sont les chiffres de cet océan ; les jeux varient (de quelques vagues de Gerstner à des milliers par FFT).
- « In a game, all of it is redrawn 60 times a second » parle des jeux ; ce clip-ci est calculé image par image dans le cloud, sans carte graphique.
- La « lumière dans la crête » est une approximation, comme dans les jeux ; l'écume aussi n'est pas une simulation de fluide.

## Le déroulé (25 s, 96 BPM, une mesure de 2,5 s par technique)

| Temps | Image | Texte |
|---|---|---|
| 0–1,45 s | la mer finie au coucher du soleil, Pixel dans sa barque, le phare | 7 TRICKS TO MAKE IT REAL (jauge pleine) · Every game ocean / starts **FLAT.** |
| 1,45–2,5 s | tout s'éteint : la mer s'aplatit, la jauge se vide, la grille apparaît | — |
| 2,5–20 s | une technique par mesure, la caméra monte voir la grille puis redescend vers Pixel ; schéma animé en bas | TRICK n / 7 · nom · une phrase |
| 20–24,2 s | la mer finie ; le faisceau du phare passe sur nous | Not a single drop of water. · **Just math.** · In a game, all of it is redrawn 60 times a second. |
| 24,2–25 s | même image | l'accroche revient (raccord de boucle) |

## Le son (`clip/sound.mjs`)

96 BPM, Dmaj9 – Bm9 – Gmaj9 – Asus. L'accroche a toute la musique ; quand la mer se vide, tout tombe (son qui chute, souffle aspiré, coup sourd).
Puis une couche par technique : 1 arpège numérique, 2 basse et grosse caisse, 3 charleston et mélodie en cloche, 4 claquement, 5 cordes aiguës,
6 piano en écho, 7 chœur, étincelles et basse grave ; le filtre s'ouvre à chaque technique. La mer (bruit filtré qui respire) suit l'image :
muette sur la feuille plate, rendue par les vagues, sifflement d'écume avec la technique 7. Bruitages : cloche à chaque technique (une note plus haut),
déclics du compteur de triangles, vagues qui se lèvent, pétillement de l'écume, scintillement du faisceau, grand coup sur « Just math. ».
−14 LUFS, crête vraie ≤ −1,5 dBTP. Son pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.

## Tournage

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs ocean --out film/ocean --seconds 25 --size 1080x1920 --frames --query "scale=1.5"
node ocean/clip/make-clip.mjs
```
Réglages : `index.html?t=12` (un instant), `?scale=0.5` (essai rapide). Une image : ~1 s en ×0,5, ~3 s en ×1,5 (SwiftShader : le calcul des
40 vagues sur le million de sommets domine).
