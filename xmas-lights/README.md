# extra-43-T-xmas-lights — « YOUR GPU vs. 100,000 CHRISTMAS LIGHTS »

Fichier : `export/extra-43-T-xmas-lights.mp4` (25,0 s, 1080×1920, 30 i/s). Produit le 18/12 (nuit), clip spécial Noël.

Demande de l'auteur (18/12) : « encore plus beau, plus puissant, plus impressionnant techniquement, pédagogique, dans l'ADN de ma
chaîne et dans le thème de Noël ». Sujet, concept, textes et montage choisis par Claude.

- **Pilier** 3 (expérience visuelle qui évolue) + 1 (comment les jeux trichent pour tenir 60 i/s) · **méthode** M1 (tout est calculé
  en code, aucune image extérieure, aucun code à l'écran)
- **Accroche** : défi / comparaison centrée sur le spectateur (« YOUR GPU vs. / **100,000** / CHRISTMAS LIGHTS ») lisible d'un coup à
  l'image 0, avec UNE ampoule allumée sur une maison enneigée et le compteur « LIGHTS ON 1 / GOAL 100,000 » (destination annoncée).
- **Gabarit** : E « escalade comptée » sans coupe (C2, C4, C5) + un retournement au milieu (le jeu rame → l'astuce → fluide).
  Trio différent du clip précédent (sky : pilier 3 / M1 / progression) par l'accroche (défi « YOUR ») et le retournement.

## Le déroulé (une seule prise)

| Temps | Image | Compteurs |
|---|---|---|
| 0 s | une ampoule, une maison enneigée la nuit ; accroche | LIGHTS ON 1, FPS 60 |
| 0,7 – 9 s | les ampoules s'allument par vagues depuis la première (1 → 10 → 100 → 1 000 → 10 000 → 30 000) ; « The naive way: every pixel checks EVERY light. » ; à 4,9 s, **« 1 PIXEL »** relié par un trait à chaque ampoule allumée (jusqu'à 30 000 traits) | FPS estimées : 60 → 24 → 13 → 6,6 ; l'image **saccade vraiment** (on ne montre que les images que la console aurait eu le temps de finir) ; « LAG » |
| 9 – 9,6 s | « THE TRICK » ; le son s'effondre | |
| 9,6 – 15,6 s | la vue devient une **carte de chaleur** (balayage) : chaque pixel prend la couleur du nombre de lumières de sa boîte, grille des tuiles, tranches de profondeur en alternance ; « Cut the view into 48,384 boxes. (24 × 42 tiles × 48 depth slices) » ; « Each box lists ONLY the lights that can reach it. » ; le même pixel n'est plus relié qu'aux lumières de sa boîte (2) | FPS 60, CHECKS PER PIXEL : la vraie moyenne mesurée sur l'image (~25) |
| 15,6 – 21,6 s | « Clustered shading. Used in DOOM (2016)… » ; « Now light them ALL. » : 30 000 → 100 000, la caméra s'élève au-dessus de la vallée | FPS 60 tout du long, moyenne mesurée ~80 → ~110 |
| 21,6 – 25 s | 100 000 atteint (en or) ; « 100,000 lights. 60 FPS. / Same picture. ~900× less math. » ; « Merry Christmas. » | |

## Ce que le moteur calcule vraiment (`engine.js`, WebGL2, écrit de zéro)

- **100 000 vraies lumières ponctuelles** (`world.js`) : guirlandes des toits (multicolores, blanc chaud, « stalactites » blanc froid,
  rouge et or), sapins décorés en spirale, guirlandes au-dessus de la rue, grand sapin de 17 m et son étoile, lampadaires. Chacune a sa
  position, son rayon d'influence (1,7 à 16 m), sa couleur, son intensité. Elles sont rangées dans l'ordre d'allumage (distance à la
  première). Exactement 100 000 (99 976 ampoules + 23 lampadaires + l'étoile).
- **Éclairage par grappes** (Olsson, Billeter & Assarsson, « Clustered Deferred and Forward Shading », HPG 2012) : à chaque image le
  processeur range chaque lumière allumée dans les boîtes (24 × 42 tuiles × 48 tranches de profondeur logarithmiques = 48 384) que sa
  sphère touche ; listes envoyées à la carte graphique en textures entières. Puis G-buffer (couleur, normale, émission, profondeur) et
  une passe d'éclairage où chaque pixel n'additionne que les lumières de sa boîte.
- **Les compteurs à l'écran sont mesurés** : « CHECKS PER PIXEL » après l'astuce = la moyenne, sur toute l'image, du nombre de lumières
  réellement parcourues par chaque pixel (écrit par le shader, relu chaque image). « checks 2 lights » = la vraie liste de la boîte de
  ce pixel. Le « ~900× » de la fin = 100 000 / la moyenne mesurée sur cette image.
- Le reste : village procédural (~270 maisons avec fenêtres, toits enneigés, cheminées), ~5 200 sapins de forêt (2 niveaux de détail),
  vallée et montagnes, ombres de la lune, neige qui scintille (facettes au hasard), flocons éclairés par les mêmes listes, halo,
  étalonnage. ~1 à 4 s par image en 1620×2880 dans le cloud (SwiftShader, sans carte graphique), 4 navigateurs en parallèle.

## Honnêteté

- **Les FPS sont une estimation**, signalée à l'écran (« est. · console · 1080p ») : console d'environ 10 TFLOPS (PS5 : 10,28),
  1920 × 1080 = 2 073 600 pixels, ~25 opérations par lumière et par pixel → ~3 300 lumières par pixel tiennent dans 1/60 s ; donc
  FPS ≈ 60 × 3 300 / nombre de lumières (60 au plus). C'est un ordre de grandeur (on ne compte que l'éclairage), pas une mesure.
  Après l'astuce, ~25 à 110 lumières par pixel rentrent largement dans le budget : 60 affiché.
- La « méthode naïve » (chaque pixel vérifie toutes les lumières) est la version la plus simple, pour expliquer ; les jeux d'avant les
  grappes avaient d'autres solutions (limite de 8 lumières par objet en OpenGL fixe, rendu différé avec volumes de lumière).
- La saccade est une illustration : on ne montre qu'une nouvelle image quand la console estimée l'aurait finie.
- L'image est la même dans les deux méthodes : au-delà de son rayon, une ampoule n'éclaire rien (fenêtre lissée), c'est le principe
  des grappes. La boucle du shader est plafonnée à 4 096 lumières par pixel (atteint seulement par quelques pixels très lointains du
  plan large).
- DOOM (2016) : rendu « clustered forward » (Tiago Sousa & Jean Geffroy, SIGGRAPH 2016 ; étude d'Adrian Courrèges, 2016).

## Son (`clip/sound.mjs`)

Adaptation originale de « Carol of the Bells » (Mykola Leontovych, « Shchedryk », 1916, domaine public ; on n'utilise que la mélodie,
pas les paroles anglaises de 1936) en sol mineur, 3 temps à 150 (une mesure = 1,2 s, les moments forts tombent sur les mesures).
Cloches seules au début, une étincelle par paquet d'ampoules ; cordes et basse ; **quand le jeu rame, la musique rame aussi** (chaque
image figée rejoue en boucle son petit morceau de son) ; arrêt de bande, silence, souffle inversé, impact sur la carte de chaleur ;
thème complet (chœur, pizzicati, grelots) ; montée vers 100 000 ; arrivée en sol majeur. −14 LUFS, crête ≤ −1,5 dBTP.
Son vérifié par mesures (volume de chaque partie, spectrogramme), **pas écouté par Claude : à écouter avant de poster.**

## Refaire

```
node xmas-lights/clip/render.cjs 4 1.5     # ~6 min, film/xmas-lights/video.mp4
node xmas-lights/clip/make-clip.mjs        # son + montage → export/
```
Aperçu d'un instant : `xmas-lights/index.html?t=12` (lent dans un navigateur sans carte graphique).
