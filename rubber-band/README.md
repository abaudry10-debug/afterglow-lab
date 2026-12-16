# extra-29-T-rubber-band — « The car behind you is cheating »

Série **T** (technique, « comment les jeux marchent »). 26,25 s, 1080 × 1920, 30 i/s, boucle parfaite.
MP4 final : `export/extra-29-T-rubber-band.mp4` (H.264, AAC 256 kb/s, −14 LUFS, crête vraie −1,5 dBTP).
Textes de publication : `PUBLICATION.md`.

## Le concept

Le *rubber banding* des jeux de course : la voiture qui est derrière va secrètement plus vite. Le clip le montre
avec une vraie simulation, et la même course tourne deux fois : avec la ligne de code et sans.

| Temps | Scène | Ce qu'on voit |
|---|---|---|
| 0–5 s | Accroche | « The car behind you / is cheating. » affiché d'un coup. La voiture rose, dernière à +2,2 s, remonte tout le peloton avec une traînée lumineuse. Son écart à l'écran fond dès la 1re seconde. Elle passe 3e à 3,5 s, puis 2e à 4,9 s. |
| 5–10,6 s | Rayons X | Rembobinage, arrêt sur image, une étiquette apparaît sur chaque voiture : rose ×1,53. « Same car. Same engine. / +53% speed. In secret. ». La ligne `speed *= 1 + 0.25 * gap;` se tape, puis la colonne SPEED BOOST du classement s'affiche. |
| 10,6–16,25 s | Retournement | Rembobinage au 1er tour : YOU fait un tête-à-queue et tombe 4e. « But when YOU crash… / …it cheats for YOU. » Avec un coup de pouce allant jusqu'à ×1,24, YOU repasse 1er à 15,8 s. |
| 16,25–20 s | Sans la ligne | La ligne est barrée (DELETED). Arrivée de la course sans la ligne : YOU gagne seul avec 2,9 s d'avance, la dernière voiture arrive 4,7 s après. |
| 20–22,5 s | Avec la ligne | BACK ON. Arrivée au ralenti : les 4 voitures passent la ligne en 0,7 s. |
| 22,5–26,25 s | Fin | « Every race feels close. / Fair… or cheating? » La rose part en tête-à-queue au 2e tour : c'est l'instant juste avant l'accroche, donc la vidéo reprend sans coupure. |

## Pourquoi ce concept (choisi parmi 5)

| Concept | Accroche | Progression | Surprise | Réutilisation | Temps | Retenu |
|---|---|---|---|---|---|---|
| **The car behind you is cheating** (rubber banding) | question que tous les joueurs de course se sont posée | écart qui fond, multiplicateurs comptés | « ça t'aide aussi » + avec/sans | décor, voitures et montage d'`ai-cheat/` | ~1 h | **oui** |
| Your bad luck is tracked (compteur de malchance) | 1 000 coffres ouverts | histogramme | le compteur garanti | rien | ~1 h | non : moins visuel, plus statistique |
| Same jump at 0/50/150/300 ms ping | 4 sauts, 1 qui tombe | ping qui monte | la prédiction côté joueur | `game-juice/` | ~2 h | non : le lag est difficile à montrer honnêtement dans une vidéo |
| Why did it go through the wall? | balle qui traverse | image par image | sous-pas de calcul | rien | ~1 h | non : sujet plus étroit |
| The AI that learned to pause | pile qui monte, PAUSE | générations | ne jamais reprendre | `learn-jump/` | 3 h+ | non : il faudrait un vrai entraînement, trop long pour un 1er clip |

Ce qui a décidé (d'après `journal/audit-complet-2026-12-16.md`) :
- c'est un phénomène **vécu par le joueur**, ce qui ressort comme le plus fort ;
- l'accroche pose une **question à laquelle la fin répond** ;
- la progression est **comptée** à l'écran (écart, multiplicateurs, classement), contrairement à une liste d'astuces ;
- il y a une **révélation tardive** : « ça t'aide aussi », puis la comparaison avec et sans la ligne ;
- la fin pose une question d'**avis** (« Fair… or cheating? ») : d'après l'audit, les commentaires viennent du débat ;
- le sujet prolonge les « Games secretly cheat » (27,5 k vues sur Instagram) sans être une « partie 3 ».

## Honnêteté

- Les deux courses sont **réellement simulées** (`sim.js`, déterministe). Les écarts, les multiplicateurs, les
  classements et les temps d'arrivée affichés sont ceux du calcul. Rien n'est animé à la main.
- La seule différence entre les deux courses est la ligne `speed *= 1 + 0.25 * gap;`, où `gap` est le retard en
  secondes sur le 1er.
- Les deux tête-à-queue sont **scriptés** : YOU au 1er tour, PINK au 2e. Ce sont les mêmes dans les deux courses.
- L'intensité (0,25 par seconde de retard) est **notre réglage**, choisi pour que l'effet se voie. Le clip ne prétend
  pas que c'est la valeur d'un jeu en particulier, ni comment un jeu commercial est codé. Il ne cite aucun jeu.
- Le niveau d'adresse des voitures est lui aussi notre réglage : YOU 1,00, PINK 0,94, BLUE 0,89, GREEN 0,85.

## Fichiers

- `sim.js` : le circuit fermé, la limite de vitesse en virage, les voitures, la ligne de rubber banding et la course
  enregistrée pas à pas (1/60 s). Le même fichier sert à la page et à Node.
- `plan.js` : la chronologie (scènes calées sur un tempo de 96 BPM) et l'heure de course montrée à chaque instant.
  Partagé par l'image et le son.
- `art.js` : le décor en pixel art, repris d'`ai-cheat/art.js` (herbe, lac du couchant, arbres, lampadaires,
  voitures 9 × 5) et adapté à un circuit fermé (bordures, damier, tribune).
- `index.html` : la page du clip. `window.__render(T)` dessine l'instant T.
- `clip/music.mjs` : tout le son, écrit en code. Les moteurs suivent la vraie vitesse de chaque voiture, et la rose
  « hurle » quand elle est poussée. S'y ajoutent les crissements, les dépassements, les cloches d'arrivée,
  l'interface et une musique en ré mineur ~7 dB sous le jeu. Elle se réduit à une nappe quand la ligne est supprimée.
- `clip/make-clip.mjs` : le mastering et l'assemblage, repris d'`ai-cheat/clip/make-clip.mjs` (même limiteur
  corrigé, même pré-roulage AAC). `--audio` sort le son seul avec le volume de chaque scène.

## Refaire le clip

```sh
# l'image, image par image (≈ 1 min 30)
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs rubber-band --out film/rubber-band --seconds 26.25 --size 1080x1920 --frames
# le son + l'assemblage + les vérifications (durée, décalage du son, crête, nombre d'images)
node rubber-band/clip/make-clip.mjs
```

`CLIPS_TOOLS` indique où trouver Playwright. Sans cette variable, `film.mjs` le cherche dans le dépôt Vesper.

## Vérifications faites

- 788 images à 30 i/s (26,27 s) ; H.264 1080 × 1920 ; AAC 48 kHz stéréo, 256 kb/s.
- Son : −14,0 LUFS intégré, crête vraie −1,5 dBTP mesurée sur le MP4 final (ebur128), décalage son/image de
  0 échantillon après décodage. Volume par scène : entre −15,2 et −12,7 LUFS, sans trou ni pic.
- Aucune image noire (`blackdetect`). Planche de 21 images et images pleine taille vérifiées : textes, cadrage,
  zones sûres (rien d'important sous y = 1570 ni dans les 110 px de droite du panneau).
- Boucle : la fin montre la course de 15,6 s à 19,2 s, et l'accroche reprend à 19,2 s : l'image raccorde, le son
  aussi (rendu en boucle).
- **Pas d'écoute réelle possible** : le son a été vérifié par mesures uniquement. À écouter avant de poster.

## Sources externes

Aucune. Pas d'image, de son ni de police téléchargés : Inter et JetBrains Mono sont installées sur le système. Tout
le reste est dessiné et synthétisé par le code.
