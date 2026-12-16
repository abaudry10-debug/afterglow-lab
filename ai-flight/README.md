# extra-37-A-pick-a-bird — « Pick a bird. Only 1 makes it. »

Clip de 26,0 s (1080×1920, 30 i/s, 780 images), série A (IA). Demandé par l'auteur le 16/12 : « une IA apprend à jouer
à un jeu d'oiseau qui passe entre des tuyaux », avec une accroche forte, de la rétention, et quelque chose à apprendre
sans nuire au divertissement. Accroche B choisie par l'auteur (« Pick a bird. Only 1 makes it. »), effet « wow » demandé.

## Le jeu : un jeu à nous

Même mécanique que le genre « un bouton pour battre des ailes, passer entre des colonnes », rien d'autre de repris :
pas de nom de jeu, pas de tuyaux verts, pas d'oiseau jaune. Ici : 100 oiseaux en origami lumineux, chacun de sa couleur,
entre des colonnes de cristal au néon, la nuit, sous une aurore, au-dessus d'une ville qui se reflète dans l'eau.
Le plafond et le sol sont mortels. 50 portes, puis la ligne d'arrivée.

## L'IA : un vrai entraînement (`sim.js`, `train.mjs` → `trained.json`)

- Chaque oiseau voit **2 nombres** : la distance jusqu'à la sortie de la prochaine porte et la hauteur de son ouverture
  par rapport à lui. Il a **1 bouton** : battre des ailes (au plus une fois toutes les 0,18 s).
- Son cerveau : un réseau de 2 entrées (+ 1 constante) → 4 neurones → 1 sortie (17 poids).
- Algorithme génétique (celui d'« AI learns to jump » et d'« AI cheats ») : 100 oiseaux par génération, note = distance
  parcourue ; les 4 meilleurs sont gardés, les autres sont des enfants des meilleurs, avec de petites mutations.
- Parcours fixe (graine 7), le même pour tous ; chaque oiseau part d'une hauteur à lui (éventail de 500 px).
- Germe 6 : meilleur nombre de portes par génération 22, 28, 28, puis 48 de la génération 4 à la 10 (personne ne passe
  la porte 49), puis à la **génération 11, un seul oiseau sur 100 passe les 50 portes**. C'est la course du clip.
  Sur 10 germes essayés, le 1er oiseau arrivé apparaît entre la génération 4 et la 11 ; le 6 est gardé pour son plateau.
- Génération 11 : 59 vivants après la porte 1, 37 après la 4, 7 après la 31 ; à la porte 49, les 6 autres survivants
  s'écrasent au même instant sur la colonne du haut (ils arrivent trop haut) ; le gagnant passe dessous.
- La « carte du cerveau » est calculée à chaque image : pour chaque point de l'écran, ce que le réseau ferait si l'oiseau
  était là (orange : battre, bleu : attendre), et la frontière entre les deux. Le gagnant a appris une seule règle :
  battre des ailes quand il est à plus de ~50 px sous le centre de l'ouverture, quelle que soit la distance.
  Montrés aussi : le meilleur de la génération 1 (mort à la porte 23) et celui de la 4 (mort à la porte 49).

Tout ce qui vole à l'écran est rejoué depuis les vrais poids (la simulation tombe juste au bit près dans Node et dans
Chromium) ; la page vérifie qu'un seul oiseau arrive et que les instants de la porte 49 et de l'arrivée sont les bons.
Seule exception, signalée : après la ligne d'arrivée (l'entraînement s'arrête là), le gagnant fait un vol de parade.

## Le déroulé (`plan.js`, 120 BPM, 52 temps)

| Temps | Scène | Texte |
|---|---|---|
| 0–4,5 s | course en temps réel, 63 crashs | Pick a bird. / Only 1 makes it. |
| 4,5–8 s | les 2 nombres sur un oiseau (le gagnant), le bouton FLAP | Each bird is an AI. / It sees 2 numbers. |
| 8–14,5 s | accéléré ×5, la carte du cerveau ; GEN 1 → GEN 4 → GEN 11 | This is its brain. / Orange = flap. / It took 11 generations to draw that line. |
| 14,5–17,5 s | la porte 49 en rouge, cœur qui bat | Gate 49. / Gens 4 to 10 got stuck here. |
| 17,5–20,5 s | ralenti ×0,4, zoom, les 6 crashs, couronne | 7 left. → 6 crash at once. → ONLY 1. |
| 20,5–23 s | l'arrivée (porte 50) sur le temps 44, éclat doré | Was it yours? |
| 23–26 s | vol de parade, fondu vers l'image 0 (boucle) | It never saw the game. / Just 2 numbers. |

Une seule course du début à la fin : l'image ne change jamais de scène (enseignement C4), progression comptée vers
un but annoncé (ALIVE, GATE n/50 : C2, C5), phrase de fin dans la dernière 1,5 s (C6), accroche « YOUR » (A3, via « Pick »).

## Le son (`clip/sound.mjs`)

Tiré des vrais événements : chaque crash (regroupés à 25 ms près, plus gros quand plusieurs oiseaux tombent ensemble,
plus graves au ralenti), chaque battement d'ailes des 100 oiseaux (souffle très court), une note de la gamme de la
mineure par porte passée par le gagnant ; montée jusqu'au mur, coup sourd au crash des 6, cloche sur « ONLY 1 »,
cloche et étincelles à l'arrivée. Fond synthwave 120 BPM (la m – fa – do – sol) qui se vide pendant le mur (cœur qui bat).
−14,1 LUFS, crête vraie −2,0 dBTP, limiteur au plus −6,6 dB (sur les gros coups). Son pas écouté par Claude
(mesures seulement) → à écouter avant de poster.

## Refaire

    node ai-flight/train.mjs
    CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs ai-flight --out film/ai-flight --seconds 26 --size 1080x1920 --frames
    node ai-flight/clip/make-clip.mjs          # → ai-flight/export/extra-37-A-pick-a-bird.mp4
    node ai-flight/clip/make-clip.mjs --audio  # le son seul, ses mesures
