# extra-48-A-ai-pause — « This AI has never lost. Not once. »

Clip de 25,0 s (1080 × 1920, 30 i/s, boucle parfaite) : `export/extra-48-A-ai-pause.mp4`.
Choisi le 20/12 à partir de l'analyse `journal/analyse-hooks-2026-12-20.md` : sujet « l'IA trouve une faille » (le plus fort de la chaîne),
accroche affirmation paradoxale (47–49 % de restés), résultat qui ne tombe qu'à la fin, image d'accroche qui continue sans coupe.
Pilier 2 / M1 / affirmation. Hypothèse testée : une réponse dans les dernières secondes garde ≥ 38 % jusqu'à la fin et dépasse 2 000 vues YouTube.

## Ce qui est vrai

- **Le jeu** (`sim.js`) : un jeu de blocs qui tombent écrit pour le clip (10 × 20, 7 pièces). La vitesse suit la table de la NES,
  resserrée (le niveau monte toutes les 5 lignes) ; au niveau 19 une ligne par image, puis notre jeu accélère encore (niveaux 24 et 29).
  La pièce apparaît au milieu ; plus la pile est haute et plus le jeu est rapide, moins elle a le temps d'aller loin (un déplacement toutes les 4 images).
- **L'IA** : pour chaque pièce, elle essaie toutes les positions atteignables et garde la mieux notée par 6 poids
  (lignes, hauteur totale, trous, bosses, hauteur max, puits). Elle a aussi une touche PAUSE, pressée si 4 autres poids le décident.
  Une fois en pause, le jeu ne reprend jamais. Au départ, les poids de la pause valent 0 : l'IA n'appuie jamais sur pause, la mutation doit la trouver.
- **L'entraînement** (`train.mjs`, graine 1, ~5 min sur 4 cœurs) : 100 IA par génération, 2 parties chacune, 200 générations.
  Score : 10 points par ligne, −300 si la partie est perdue ; la pause ne rapporte rien.
  - génération 1 : 200 parties perdues sur 200, 0 ligne en médiane ;
  - génération 3 : 200/200 perdues, 45 lignes en médiane ;
  - génération 5 : 198/200 perdues, 95 lignes (la vitesse maximale est atteinte), 2 premières pauses ;
  - génération 10 : 136 parties sur 200 finissent en pause ;
  - génération 200 : 184 pauses, 16 perdues ; 4 546 parties perdues en tout pendant l'entraînement.
- **Le champion** (`test.mjs`) : 200 parties de test jamais vues (graines 1000 à 1199) : **0 perdue, 200 pauses**, 96 lignes en médiane.
  Sans sa touche pause (mêmes poids, même graine), il perd les 200 ; la pause tombe en médiane 4 pièces avant la défaite.
- **Ce qu'on voit** : toutes les parties sont rejouées pièce par pièce par les vraies IA (`plan.js`) : génération 1 (une IA du milieu
  du classement), génération 3 (la partie perdue la plus proche de la médiane, 45 lignes), génération 5 (la meilleure IA qui a perdu,
  98 lignes), génération 200 (le champion, partie de test graine 1011 : 103 lignes, pause ; sans pause, GAME OVER 5 pièces plus tard).
  L'avance rapide est signalée à l'écran (▶▶ ×n). La minuterie de pause est une illustration (la partie ne reprend jamais).
- **La source** : Tom Murphy VII, « The First Level of Super Mario Bros. is Easy with Lexicographic Orderings and Time Travel »,
  SIGBOVIK 2013 (https://sigbovik.org/2013/proceedings.pdf) ; son IA « playfun » met Tetris en pause juste avant de perdre
  (Boing Boing, 02/05/2013, https://boingboing.net/2013/05/02/howto-play-tetris-forever.html). Notre jeu n'est pas Tetris : look, couleurs et code à nous.

## Déroulé (96 BPM, plan.js)

| Temps | Scène |
|---|---|
| 0–2,5 s | Le champion à vitesse max, en temps réel, juste avant sa pause. « This AI has never lost. / Not once. » ; pastilles THIS AI, 0 / 200 LOST |
| 2,5–3,1 s | Rembobinage jusqu'à la grille vide |
| 3,1–5,0 s | Génération 1 : « loses in seconds. » GAME OVER (200 / 200 LOST) |
| 5,0–7,5 s | Génération 3 : « 45 lines. Still loses. » |
| 7,5–12,5 s | Génération 5 : « it gets good… » puis « then MAX SPEED. » en temps réel, GAME OVER (198 / 200) |
| 12,5–18,75 s | Génération 200 : avance rapide, puis les 2,5 s de l'accroche rejouées : « Watch the next piece. » |
| 18,75–21,9 s | PAUSE (la musique s'arrête net, ding-ding) : « It found the only way / to never lose. » ; « Without pause: GAME OVER in 5 pieces. » |
| 21,9–25 s | « Real story: Tom Murphy's AI / paused Tetris forever. 2013. » ; « Our AI: 200 test games. 0 lost. 200 paused. » ; fondu vers l'image 0 |

## Son (`clip/music.mjs`)

Fond chiptune 96 BPM en ré mineur (Dm B♭ F C) qui se coupe net à la pause ; bruitages calés sur les vraies parties
(pose, lignes, niveau, GAME OVER, rembobinage), ding-ding de pause, tic-tac qui accélère avec la minuterie, accord de fin.
−14,2 LUFS, crête vraie −2,3 dBTP, décalage du son décodé : 0 échantillon. Son pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.

## Refaire

```
node ai-pause/train.mjs 1 200 && node ai-pause/test.mjs
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs ai-pause --out film/ai-pause --seconds 25 --size 1080x1920 --frames
node ai-pause/clip/make-clip.mjs
```
