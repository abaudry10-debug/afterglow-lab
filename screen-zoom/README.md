# extra-36-T-screen-zoom — « Zoom into the screen. 54 years deep. »

Fichier : `export/extra-36-T-screen-zoom.mp4` (24,0 s, 1080×1920, 30 i/s, boucle parfaite : un vrai zoom infini). Produit le 16/12.

Demande de l'auteur (16/12) : une vidéo « vitrine », visuellement très impressionnante et très belle, dans le contexte de la chaîne.
Concept proposé par Claude et validé par l'auteur avant la production.

- **Pilier** 3 (expérience visuelle) · **méthode** M1 (tout est dessiné et calculé en code ; aucun code à l'écran, aucune image de jeu existant)
- **Accroche** : progression avec destination (« Zoom into the screen. / **54 years deep.** » + compteur 2026, la caméra plonge déjà)
- **Gabarit** : E « escalade » (une seule caméra, aucune coupe, une époque par mesure, compteur qui descend jusqu'à la destination annoncée)

## Hypothèses testées

- **C4** (`journal/enseignements.md`) : aucune coupe du tout, l'image de l'accroche continue et change sous les yeux de 0 à 24 s.
- **C5** : escalade comptée (2026 → 1972) vers une destination annoncée dans l'accroche.
- **S2** : l'émerveillement qui dure jusqu'au bout fait-il des abonnés ? (la boucle relance le clip sans raccord visible)
- **A1** : 1re image comprise sans lire ni écouter (une télé dans un salon, la caméra y entre).

## Le déroulé (une mesure de 3 s par monde, 80 BPM)

| Temps | Monde | Comment il est fait |
|---|---|---|
| 0–3 s | Le salon (2026, la vraie vie) : nuit, baie vitrée sous la pluie, ville floue, quelqu'un sur le canapé | **lancer de rayons** (raymarching de champs de distance, WebGL) : lumière de la télé tirée de l'image du jeu, reflets sur le parquet, gouttes qui coulent sur la vitre |
| 3–6 s | Le jeu de 2026 : rue de bord de mer au coucher du soleil, après la pluie, néons, palmiers, écran géant | **lancer de rayons** : sol mouillé qui reflète tout (y compris le jeu de l'écran géant), flaques, gouttes, nuages |
| 6–9 s | 2001 : salle d'arcade en polygones, brouillard violet | Canvas 2D vectoriel, petite projection 3D |
| 9–12 s | 1996 : chambre en polygones « qui tremblent » | 320×240, sommets calés sur la grille, couleurs 15 bits tramées |
| 12–15 s | 1991 : salon en coupe, 16 bits (enfant sur un pouf, chat) | 256×192, pixel art |
| 15–18 s | 1985 : rue la nuit, 8 bits, vitrine « TV » | 256×192, palette de 13 couleurs |
| 18–21 s | 1977 : grosse télé à antennes dans un coucher de soleil en bandes | 160×120 |
| 21–24 s | 1972 : deux raquettes, une balle. La balle s'arrête en plein vol, on entre dedans : c'est le salon du début | 128×96 ; « Where it all began. » ; l'accroche revient à 23,3 s |

Le compteur d'années défile pendant chaque plongée et se pose quand le monde est établi, avec une étiquette :
RAY TRACED, POLYGONS, WOBBLY 3D, 16-BIT, 8-BIT, BIG PIXELS, 2 PADDLES. 1 BALL.

**Rien n'est copié** : tous les décors, personnages et machines sont inventés et dessinés en code. Aucun nom de jeu, de console ou de marque
à l'écran. Le héros de 1985 a été recoloré (casquette jaune, veste bleu-vert) pour ne ressembler à aucun personnage connu.
Les années sont des repères de style, pas des dates de consoles.

## Comment c'est construit

- `plan.js` : les 8 mondes (taille, écran, cadrage établi), le zoom `z(t)` (lent quand un monde est établi, rapide dans la traversée)
  et la caméra : un zoom autour d'un point fixe entre deux cadrages, donc aucune dérive.
- `lib.js` : le compositeur. Il dessine le monde courant (et son parent s'il ne remplit pas l'image), puis, dans son écran,
  le monde suivant, et ainsi de suite tant que l'écran fait plus d'un pixel. Le dernier (la balle de 1972) contient le premier.
- `gl.js`, `room.js`, `street.js` : les deux mondes de 2026, calculés par lancer de rayons à la résolution de l'image
  (seule la partie visible est calculée ; l'écran est sauté, le jeu suivant y est posé net). L'image du jeu suivant est passée
  au shader en texture : elle éclaire la pièce et se reflète dans le parquet et dans la rue mouillée.
- `y2001.js`, `pixel-eras.js` : les autres époques. `ui.js` : textes, compteur, halo lumineux.
- `clip/sound.mjs` : la bande-son (voir ci-dessous) ; `clip/make-clip.mjs` : le montage (repris de map-scale).

Tournage : `CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs screen-zoom --out film/screen-zoom --seconds 24 --size 1080x1920 --frames`
puis `node screen-zoom/clip/make-clip.mjs`. Réglage d'un monde seul : `index.html?frames&layer=3`.

## Le son

Un seul thème (Fmaj7 – G6 – Em7 – Am9, 80 BPM), une mesure par monde, joué par chaque époque avec ses instruments :
pluie et piano feutré (salon), nappes et cordes pincées (2026), piano électrique et breakbeat (2001), cordes et cloche
avec grande réverbération en 12 bits (1996), synthèse FM (1991), deux carrées + triangle + bruit (1985), une seule voix carrée
un peu fausse (1977), puis seulement les bips de la balle, tirés de sa vraie trajectoire (1972).
Avant d'entrer dans un écran, on entend déjà le monde suivant, étouffé, qui s'ouvre pendant la plongée ; un souffle monte
et un éclat de verre marque chaque passage. −14 LUFS.
**Son pas écouté par Claude** (vérifié par mesures : volume de chaque mesure, crête, raccord de boucle) → à écouter avant de poster.
