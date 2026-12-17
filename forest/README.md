# extra-41-T-pop-in — « Why do trees POP IN? »

Fichier : `export/extra-41-T-pop-in.mp4` (25,0 s, 1080×1920, 30 i/s, boucle parfaite). Produit le 17/12.

Demande de l'auteur (17/12) : « Prochain clip fais encore plus beau et plus fort, toujours une touche de pédagogie. » Sujet choisi seul
(consigne du 16/12 : décider sans proposer de menu).

- **Pilier** 2 (phénomène de joueur : le « pop-in », les arbres qui changent d'un coup au loin, que tout joueur a vu) + pédagogie
- **Méthode** M1 (tout est calculé en code : une vraie forêt d'un million d'arbres, aucune image de jeu existant, aucun code à l'écran)
- **Accroche** : question, avec l'image qui répond déjà à moitié : « Why do trees / **POP IN?** » sur un survol de la forêt au coucher du
  soleil, pendant que de vrais pops se produisent et sont entourés (6 arbres qui changent de niveau, chacun avec son « pop » dans le son).
- **Gabarit** : E « escalade » à rebours (un compteur de triangles qui explose, puis 4 astuces qui le font tomber), une seule caméra, aucune coupe.
- Trio différent du clip précédent (ocean : pilier 3 / M1 / affirmation → ici pilier 2 / M1 / question).

## Hypothèse testée et veille

- **Hypothèse** (enseignements.md, A2, colonne « Prochain test ») : une accroche **question** marche si l'image répond déjà à moitié
  (ici on *voit* les arbres sauter pendant qu'on lit la question). Comparer aux clips « question » (ascenseurs, GTA 6 FPS).
- **Appliqué** (hypothèses fortes, pas des règles) : 1re image lisible sans le son (A1), l'image de l'accroche continue sans coupe (C4),
  une évolution comptée (C2 : le compteur), phrase de fin dans les dernières secondes puis la boucle (C6).
- **Veille** (journal/veille/niches.md) : « why games do this » est *ouvert* (2,8 M de demande, 21 percées de petites chaînes) ;
  « low vs ultra graphics » *disputé*. Les explications visuelles de jeux sont ouvertes ; le pop-in est un sujet que les joueurs
  commentent (« the pop-in in this game is insane ») et rarement montré de l'intérieur.

## Le déroulé (25 s, 96 BPM, une mesure de 2,5 s par étape)

| Temps | Image | Texte | Compteur (triangles par image) |
|---|---|---|---|
| 0–1,75 s | survol de la forêt au soleil couchant ; de vrais pops entourés | Why do trees **POP IN?** | — |
| 1,75–2,5 s | la forêt disparaît de l'horizon vers nous ; il reste un arbre | — | — |
| 2,5–5 s | l'arbre seul, en fil de fer ; Pixel assis à son pied | 1 TREE · Every needle is made of triangles. | 6 800 (le vrai modèle) |
| 5–7,5 s | la forêt repousse depuis lui jusqu'à l'horizon, la caméra monte | × 1,000,000 · A whole forest. Redrawn 60 times a second. | monte jusqu'à 6,8 milliards |
| 7,5–10 s | vue de haut : le champ de la caméra du jeu (éventail doré) ; les arbres hors champ deviennent gris et s'effacent | TRICK 1 · SKIP IT · Not on your screen? Not drawn. | → ~411 millions |
| 10–12,5 s | les arbres se colorent selon leur modèle (cyan, vert, or), anneaux de distance | TRICK 2 · FAR = SIMPLE | → ~6,7 millions |
| 12,5–15 s | le lointain devient rose : des photos d'arbre sur 2 triangles ; la caméra redescend | TRICK 3 · A PHOTO | → ~380 000 |
| 15–17,5 s | on est la caméra du jeu, on avance : les arbres sautent d'un modèle à l'autre, entourés (« LOD 2 → 1 ») | THE POP | en direct |
| 17,5–20 s | même vol, le passage se fait en fondu (pixel par pixel) et plus loin | TRICK 4 · THE FIX | en direct |
| 20–24,2 s | la forêt finie, le lac, le soleil | 1,000,000 trees. · Only 1 triangle in **34,000 is drawn.** · Now you'll spot the pop in every game. | en direct |
| 24,2–25 s | on recule vers le début | l'accroche revient (raccord de boucle) | — |

## Ce que le moteur fait vraiment

Moteur WebGL2 écrit pour le clip (`engine.js`), monde dans `world.js`, sapins dans `trees.js`, plan dans `plan.js`.

- **1 000 000 d'arbres**, posés un par un (`world.js`) : 2 millions de places candidates sur 5,8 × 5,8 km, gardées selon la densité de la
  forêt (clairières, pentes, altitude, lac), puis exactement les 1 000 000 de tirages les plus bas. Le compteur « 1,000,000 trees on the map »
  est compté par le moteur dans l'image.
- **Les modèles** (`trees.js`), comptés par le moteur : LOD 0 = 6 800 triangles (30 étages de branches, aiguilles découpées au pixel),
  LOD 1 = 1 052, LOD 2 = 82 (4 cônes), LOD 3 = 2 (l'imposteur : 3 photos de l'arbre LOD 0, de côté, à 45° et de dessus, calculées au
  chargement, couleur + normale, éclairées en direct).
- **Chaque image, le processeur choisit les arbres comme un jeu** (`select` dans `engine.js`) : hors du champ de la caméra du jeu → rien ;
  sinon un niveau selon la distance ; avec le fondu, les deux niveaux en tramage complémentaire (4 × 4 Bayer). Le compteur affiche la somme
  des triangles réellement envoyés pour cette image (étapes 6, 7 et la fin), ou ce que le jeu enverrait sans l'astuce suivante (étapes 2 à 5).
- **Les pops entourés sont de vrais pops** : `plan.js` refait le même calcul image par image (30 i/s) sur le trajet de la caméra et
  garde les 6 changements de niveau les plus visibles de l'accroche et de l'étape 6 ; le son en a la liste.
- Autour : relief de 6 km avec ombres (carte d'ombre 2048²), sol qui s'assombrit sous la forêt (densité comptée sur les vrais arbres),
  lac qui reflète (deuxième passe à demi-résolution), ciel du soir et nuages, brume des vallées et perspective aérienne, rayons du soleil,
  halo, vent dans les cimes (boucle entière), Pixel en voxels (son vrai sprite 16 × 16).

Honnêteté :
- « 6.8 billion » = 1 000 000 × 6 800 : ce que coûterait la forêt si chaque arbre était dessiné en détail ; le clip ne le dessine jamais.
- Vues de haut (étapes 3 à 5) : la caméra filmée est séparée de la caméra du jeu, qui reste sur la butte. Les arbres sont choisis par la
  caméra du jeu ; les couleurs de l'étape 4 montrent le modèle qu'elle choisirait sans imposteur (au loin, ces arbres sont dessinés en
  imposteur teinté : vus de 600 m, le dessin est le même).
- Les distances de passage sont les nôtres (40 / 105 / 230 m « trop courtes » pour l'accroche et l'étape 6, 60 / 180 / 600 m + fondu de
  28 m ensuite) ; chaque jeu règle les siennes. « 1 triangle in 34,000 » est le rapport de l'image de fin, calculé par le moteur.
- « Redrawn 60 times a second » parle des jeux ; ce clip est calculé image par image dans le cloud, sans carte graphique.

Références : niveaux de détail (Clark, *Hierarchical geometric models for visible surface algorithms*, 1976) ; imposteurs / « textured
clusters » (Maciel & Shirley, 1995), photos d'arbres sous plusieurs angles (méthode courante, p. ex. les imposteurs octaédriques de
Fortnite, 2018) ; fondu tramé entre niveaux (« LOD cross-fade » de Unity, « Dithered LOD Transition » d'Unreal).

## Le son (`clip/sound.mjs`)

96 BPM, Emaj9 – C#m9 – Amaj9 – B6sus. L'accroche a toute la musique, le vent dans les aiguilles et des oiseaux du soir ; quand la forêt
disparaît, tout tombe (son qui chute, souffle aspiré, coup sourd). Puis une couche par étape : 1 boîte à musique, 2 basse et grosse caisse,
3 charleston et mélodie en cloche, 4 claquement, 5 cordes, 6 piano en écho, 7 chœur ; le filtre s'ouvre à chaque étape. Bruitages : un
« pop » sur chacun des 12 pops entourés (à l'image près), une cloche par étape, déclics du compteur qui monte, souffle de la forêt qui
repousse, glissando vers le grave quand le compteur tombe, grand coup sur la phrase de fin. La forêt (vent, oiseaux) suit le nombre d'arbres.
−14 LUFS. Son pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.

## Tournage

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs forest --out film/forest --seconds 25 --size 1080x1920 --frames --query "scale=1.5"
node forest/clip/make-clip.mjs
```
Réglages : `index.html?t=12` (un instant), `?scale=0.5` (essai rapide). Chargement ~7 s (placer le million d'arbres). Une image : 4 à 8 s en ×1,5.
