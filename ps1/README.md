# extra-39-T-ps1 — « Why did PS1 games look like THIS? »

Fichier : `export/extra-39-T-ps1.mp4` (27,0 s, 1080×1920, 30 i/s, boucle parfaite). Produit le 17/12.

Demande de l'auteur (17/12, carte blanche) : le prochain clip, avec une touche de pédagogie comme `one-frame`, dans l'ADN de la chaîne,
« 10 fois plus travaillé et beau que les précédents », une accroche réfléchie, un rendu magnifique qui donne envie de rester jusqu'au bout.

- **Pilier** 1 (secret des jeux auxquels on joue : la PlayStation, que tout joueur reconnaît) + pédagogie · **méthode** M1 (tout est calculé en code,
  aucune image de jeu existant, aucun code à l'écran)
- **Accroche** : question + image qui répond déjà à moitié (« Why did PS1 games / look like **THIS?** » sur une scène PS1 qui tremble, avec
  ses textures qui gondolent et Pixel à moitié avalé par le sol) ; la jauge « 6 HARDWARE LIMITS » est visible dès l'image 0 (la destination)
- **Gabarit** : E « escalade » (une seule caméra, aucune coupe, une réparation par mesure, jauge 0 → 6 vers une destination annoncée)
- Trio différent du clip précédent (one-frame : pilier 3 / M1 / affirmation).

## Pourquoi ce sujet (et cette accroche)

- **Veille** (journal/veille/niches.md, 16/12) : « games in PS1 graphics » est **ouvert** (1,6 M de vues médianes, 16 petites chaînes y percent,
  les grosses prennent 25 %). Le style PS1 est à la mode (jeux d'horreur indé, filtres « PS1 ») ; l'explication de *pourquoi* il est comme ça est
  rarement montrée, et jamais réparée sous les yeux.
- **Nos chiffres** : nos deux succès (50 years, triches) parlent de ce que le joueur a vécu (S1) ; une évolution comptée vers une destination
  retient mieux qu'une liste (C2, C5) ; la falaise de 4–7 s se franchit quand l'image de l'accroche continue et change sous les yeux (C4) ;
  l'émerveillement qui dure jusqu'au bout fait les abonnés (S2) → la fin est l'image la plus belle du clip.
- **Accroche** : 1) reconnaissance immédiate sans lire (le look PS1 se reconnaît en 0,5 s, A1) ; 2) mouvement dès l'image 0 (la caméra bouge
  sans arrêt, c'est elle qui fait trembler les sommets) ; 3) une question dont le spectateur veut la réponse depuis l'enfance, et que l'image
  pose déjà ; 4) la promesse visible (6 pastilles vides) ; 5) un 1er changement à 2,2 s (le balayage de la 1re réparation), une nouveauté
  toutes les 3 s ensuite.

## Les 6 limites (toutes documentées) et ce que le moteur fait vraiment

Le moteur (`engine.js`, WebGL2, écrit de zéro) dessine la même scène (`scene.js`, **6 044 triangles**, autant qu'une scène de jeu PS1) en
mode « PS1 », où chaque limite se coupe à part, puis en mode moderne. Les limites ne sont pas des filtres posés sur une image : le rendu les fait.

| # | Texte à l'écran | Ce que faisait la PS1 | Ce que fait le moteur | Source |
|---|---|---|---|---|
| 1 | NO DECIMALS · Every corner snaps to a whole pixel. | le GPU ne reçoit que des coordonnées entières (X, Y signés sur 11 bits) ; le GTE calcule en virgule fixe, pas de FPU | chaque sommet arrondi au pixel entier d'une grille 216 × 384 | psx-spx (GPU) ; Hackaday 06/02/2026 |
| 2 | NO PERSPECTIVE · Textures ignore depth, so they warp. | « The PSX doesn't support perspective correct rendering » : interpolation linéaire à l'écran | coordonnées de texture et couleurs interpolées à plat (astuce uv·w / w) ; les grandes dalles du sol (4 m, 2 triangles) gondolent | psx-spx ; Hackaday |
| 3 | NO DEPTH BUFFER · It guesses what's in front. | pas de Z-buffer : les jeux triaient les triangles par distance moyenne (table d'ordre) avant de les peindre | tri des triangles par distance moyenne, en 2 048 seaux, à chaque image, sans test de profondeur : le sol passe devant Pixel, la bannière clignote | Hackaday (pas de Z-buffer) ; tri par table d’ordre : pratique documentée des jeux PS1 |
| 4 | 15-BIT COLOR · 32 shades per color, then dithering. | image en 15 bits (5 bits par couleur) avec la trame 4 × 4 de la console | même calcul, même matrice (−4 +0 −3 +1 / +2 −2 +3 −1 / …), division par 8 | psx-spx (dithering) |
| 5 | 320 × 240 · Your phone has 27× more pixels. | définitions de 256 × 224 à 640 × 240 (progressif), 320 × 240 courante | rendu en 216 × 384 (82 944 pixels, l'équivalent vertical de 320 × 240 = 76 800), agrandi sans lissage ; 1080 × 1920 = 27 × 76 800 | Wikipedia (spécifications) |
| 6 | 1 MB OF VIDEO RAM · Screen AND textures had to fit. | 1 Mo de mémoire vidéo pour l'image (double tampon) et toutes les textures ; pas de filtrage des textures ni de mipmaps | textures 64 × 64 sans filtrage → 1024 × 1024 avec mipmaps et filtrage anisotrope (une texture de 1024 × 1024 en RGBA = 4 Mo) | psx-spx (VRAM) ; Hackaday |
| + | + 32 YEARS · Light. Shadows. Reflections. | (1994 → 2026) lumière calculée aux sommets (Gouraud) | lumière au pixel avec relief des matériaux, carte des ombres (4096², PCF), reflet plan du marbre poli, lumière volumétrique (les rayons qui passent par les fenêtres, calculés avec la carte des ombres), poussière dans la lumière, flammes animées, mer calculée au pixel, ciel et nuages, halo, courbe filmique | — |

Honnêteté : le jeu de chaque limite est fidèle au principe documenté ; la grille 216 × 384 est l'équivalent vertical de 320 × 240 (le clip est vertical) ;
le son de la PS1 était de qualité CD : la musique qui « s'améliore » n'est qu'une image sonore, rien n'est affirmé sur le son.
« 27× » compare 1080 × 1920 (cette vidéo, la plupart des téléphones) à 320 × 240.

**Pixel** (le chien de Vesper, l'ADN de la chaîne) est au milieu de la cour : son vrai sprite 16×16, chaque pixel devenu un cube.

## Le déroulé (27 s, 80 BPM, une mesure de 3 s par limite)

| Temps | Image | Texte |
|---|---|---|
| 0–2,2 s | la cour en mode PS1 complet : tout tremble, le sol gondole, Pixel est à moitié avalé par le sol | 6 HARDWARE LIMITS (6 pastilles vides) · Why did PS1 games / look like **THIS?** |
| 2,2–18 s | une réparation toutes les 3 s : un balayage de gauche à droite (0,8 s) répare la limite ; schéma animé « PS1 (1994) / FIXED » en bas | FIXED n / 6 · nom · une phrase |
| 18–19,9 s | la scène réparée, encore éclairée comme en 1994 | 1 MB OF VIDEO RAM |
| 19,9–21 s | la lumière moderne arrive en cercle depuis le côté du soleil ; compteur 1994 → 2026 | **+ 32 YEARS** · Light. Shadows. Reflections. |
| 21–26,1 s | l'image moderne ; rayons, poussière, reflets | Same 6,044 triangles. / **32 years apart.** |
| 26,1–27 s | la PS1 revient par blocs (raccord de boucle) | l'accroche réapparaît |

## Le son (`clip/sound.mjs`)

80 BPM, Fmaj9 – Em9 – Dm9 – Cadd9. Dès l'accroche : arpège carré, nappe, basse. Une couche par réparation : 1 arpège en triangle,
2 grosse caisse, 3 charleston et mélodie en cloche, 4 caisse claire et cordes, 5 piano en écho, 6 cloche aiguë ; la lumière : chœur et basse grave.
La « fidélité » suit l'image : la musique ondule (retard modulé, comme une bande) tant que l'image tremble, la 1re réparation l'arrête,
et un filtre s'ouvre un peu à chaque réparation. Bruitages : un souffle qui traverse l'écran avec chaque balayage, un déclic + une cloche
(une note plus haut à chaque fois), des déclics de compteur, une montée et un grand coup quand la lumière arrive, des éclats au retour à la PS1.
−14 LUFS, crête vraie ≤ −1,5 dBTP. Son pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.

## Tournage

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs ps1 --out film/ps1 --seconds 27 --size 1080x1920 --frames --query "scale=1.5"
node ps1/clip/make-clip.mjs
```
Réglages : `index.html?t=12` (un instant), `?scale=1` (plus rapide). Images PS1 : ~0,1 s ; images modernes : ~1 s en ×1, ~2,5 s en ×1,5 (SwiftShader).
