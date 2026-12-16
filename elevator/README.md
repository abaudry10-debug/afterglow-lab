# extra-30-T-elevator — « Why are game elevators SO slow? »

Série **T** (technique, « comment les jeux marchent »). 23,75 s, 1080 × 1920, 30 i/s, boucle parfaite (image et son).
MP4 final : `export/extra-30-T-elevator.mp4` (H.264, AAC 256 kb/s, −14,1 LUFS, crête vraie −1,5 dBTP).
Textes de publication : `PUBLICATION.md`.

## Le concept

Les longs trajets d'ascenseur (et les couloirs, les fissures où l'on se faufile) cachent souvent un chargement :
le niveau suivant arrive en mémoire pendant que l'ancien est effacé. Le clip le montre avec une vraie simulation
de chargement par blocs, puis fait l'expérience : la même chose avec une cabine 5 fois plus rapide.

| Temps | Scène | Ce qu'on voit |
|---|---|---|
| 0–3,75 s | Accroche | Dans la cabine, Pixel tape du pied (« ••• »), la musique d'ascenseur sort du haut-parleur (notes ♪), les étages défilent lentement (B2 → B1 → 1). « Why are game elevators / SO slow? » affiché d'un coup ; un chrono « 0.5 s… AND COUNTING » sous l'image. |
| 3,75–8,75 s | Rayons X | Les murs s'effacent, la caméra recule : en haut, LEVEL 2 apparaît bloc par bloc ; en bas, LEVEL 1 se vide. « It's not an elevator. / It's a loading screen. » Le panneau montre NEXT LEVEL %, OLD LEVEL %, MEMORY (FULL) et « DOORS: LOCKED UNTIL 100% ». |
| 8,75–11,25 s | Arrivée | 100 % pile à l'arrivée : ding, les portes s'ouvrent sur le toit au coucher du soleil, Pixel sort en courant. « Doors open at 100%. / Not a second before. » |
| 11,25–18,75 s | L'expérience | Rembobinage. « What if it were 5× faster? » Même chargement, cabine ×5 (la musique d'ascenseur aussi, une octave plus haut) : les portes s'ouvrent à 28 %. Pixel court sur l'îlot chargé et tombe dans le vide. « You'd fall out of the world. » |
| 18,75–23,75 s | Fin | La caméra recule : le niveau finit de charger sans lui (« 100% LOADED · 7.2 s TOO LATE »). « Elevators. Corridors. Cracks. / Loading screens in disguise. » Rembobinage final jusqu'à la 1re image : la vidéo reprend sans coupure. |

## Pourquoi ce concept (choisi parmi 6)

D'après `journal/audit-complet-2026-12-16.md` et `journal/analytics/latest.md` (relevé du 15/12) :
- ce qui sépare le gagnant (« 50 years ») des autres, c'est la rétention à mi-vidéo (94 %) : une progression continue
  et comptée. Ici : un chrono, un pourcentage qui monte, des blocs qui apparaissent, puis une expérience ;
- les sujets que **vit le joueur** l'emportent (graphismes, triches) sur les sujets d'outil ;
- la 1re image doit se comprendre sans lire ni écouter : une cabine, un chien qui s'impatiente, des étages qui défilent ;
- la question de l'accroche a une réponse (à 5 s) puis une surprise (la chute) : le spectateur a une raison de rester.

| Concept | Accroche | Progression | Surprise | Réutilisation | Temps | Retenu |
|---|---|---|---|---|---|---|
| **Why are game elevators SO slow?** | une gêne que tout joueur a vécue | chrono, % chargé, mémoire | les portes trop tôt : la chute dans le vide | modèle rubber-band, Pixel de game-juice | ~1 h 30 | **oui** |
| Your bad luck is tracked (compteur de malchance) | 1 000 coffres | histogramme | le compteur garanti | rien | ~1 h | non : plus statistique, moins visuel |
| Guess the year | « What year is this? » | indices | la réponse | moteurs de fifty-years | ~1 h | non : trop proche de « 50 years » (risque de contenu jugé répétitif) |
| What the game sees (boîtes de collision) | la scène devient des boîtes | couches | — | surcouches de game-cheats | ~1 h | non : liste de couches, pas de vraie surprise |
| 1,000 people, 3 rules (foules) | deux foules se croisent | règle 1, 2, 3 | aucune collision | rien | ~2 h | non : simulation, pas vécue par le joueur |
| The AI that learned to pause | PAUSE | générations | ne jamais reprendre | learn-jump | 3 h+ | non : vrai entraînement trop long |

## Honnêteté

- Le chargement est **réellement simulé** (`sim.js`, déterministe) : un disque qui lit 24 blocs par seconde, une mémoire
  de 190 blocs (un niveau en fait 162), l'ancien niveau libéré à 15 blocs par seconde. Les pourcentages, « FULL », 28 %,
  9,2 s et « 7.2 s TOO LATE » affichés sont ceux du calcul. Les blocs se chargent du plus proche de la porte au plus loin.
- Les deux trajets font tourner **le même chargement** ; seule la vitesse de la cabine change (×5), et en ×5 les portes
  s'ouvrent à l'arrivée au lieu d'attendre 100 %. Pixel ne tient debout que sur un bloc chargé : la chute vient du calcul.
- Les chiffres (disque, mémoire, taille des blocs, durée du trajet) sont **nos réglages**, choisis pour que l'effet se voie.
  Le clip ne prétend pas montrer comment un jeu précis est codé et ne cite aucun jeu. Il dit seulement que des ascenseurs,
  couloirs et fissures servent à cacher des chargements, ce qui est une pratique connue du métier.

## Fichiers

- `sim.js` : le monde (20 × 18 blocs de 32 px), le chargeur (disque, mémoire, ordre des blocs), la cabine (vitesse en
  trapèze), Pixel (course, chute). Le même fichier sert à la page et à Node.
- `plan.js` : la chronologie (38 temps à 96 BPM) et l'heure du trajet montrée à chaque instant. Partagé par l'image et le son.
- `art.js` : le décor en pixel art, tout en code (toit au coucher du soleil, labo souterrain, cage, murs vus de la cabine).
- `sprites.js` : Pixel, repris de `game-juice/sprites.js` (le sprite de Vesper).
- `index.html` : la page du clip. `window.__render(T)` dessine l'instant T.
- `clip/music.mjs` : tout le son, en code. La musique d'ascenseur (bossa en ré majeur) passe par un petit haut-parleur :
  c'est le son de la cabine. Ronronnement qui suit la vraie vitesse, un tic par bloc chargé (hauteur = %), alarme
  mémoire pleine, ding, porte, pas, sifflet de chute, nappe du vide, rembobinages.
- `clip/make-clip.mjs` : assemblage, repris de `rubber-band/` (−14 LUFS, limiteur, pré-roulage AAC, vérifications).

## Refaire le clip

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs elevator --out film/elevator --seconds 23.75 --size 1080x1920 --frames
node elevator/clip/make-clip.mjs            # → elevator/export/extra-30-T-elevator.mp4
node elevator/clip/make-clip.mjs --audio    # le son seul, avec le volume de chaque scène et la liste des bruitages
```

## Vérifications faites

- 713 images (23,75 s à 30 i/s), 1080 × 1920, H.264 ; AAC 256 kb/s ; −14,1 LUFS ; crête vraie −1,5 dBTP ; son décodé
  calé sur l'original (décalage 0 échantillon) ; aucune image noire (blackdetect).
- Planche d'images toutes les 0,8 s et images clés relues : textes, cadrage (rien sous y = 1570 ni dans les 110 px de
  droite du panneau), raccord de boucle (dernière image = la cabine de la 1re image).
- Le son n'a **pas été écouté** par Claude : vérifié par mesures (volume de chaque scène : −14,5 / −14,5 / −12,6 / −13,6 /
  −17,0 LUFS ; instants des bruitages). **À écouter avant de poster.**
