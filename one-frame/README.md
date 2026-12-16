# extra-38-T-one-frame — « How a game draws ONE frame. »

Fichier : `export/extra-38-T-one-frame.mp4` (24,0 s, 1080×1920, 30 i/s, boucle parfaite). Produit le 16/12.

Demande de l'auteur (16/12, carte blanche) : un clip magnifique visuellement, avec une bonne accroche, dans l'ADN de la chaîne,
« qui montre ta puissance, bien plus poussé que tout ce qu'on a fait », avec une touche de pédagogie sur un thème de la chaîne.

- **Pilier** 3 (expérience visuelle) + pédagogie (comment marchent les jeux) · **méthode** M1 (tout est calculé en code, aucun code à l'écran, aucune image de jeu existant)
- **Accroche** : affirmation + promesse (« How a game draws / **ONE frame.** ») sur une image coupée en deux : en haut l'image finale au coucher du soleil, en bas le même monde en fil de fer, la ligne remonte déjà
- **Gabarit** : E « escalade » (une seule caméra, aucune coupe, une couche par mesure, jauge LAYER n / 10 vers une destination annoncée : l'image finale)

## Ce qui est plus poussé que les clips précédents

Un **vrai moteur de rendu de jeu**, écrit de zéro pour ce clip (`engine.js`, WebGL2), du même type que ceux des jeux actuels
(rendu « différé ») : chaque image du clip passe réellement par les 10 étapes montrées, dans cet ordre.
La scène entière (≈ 1,94 million de triangles) est construite en code au chargement (`scene.js`) : aucun fichier 3D, aucune texture, aucune image.

| Couche | Ce que calcule le moteur (vraiment) |
|---|---|
| 1 TRIANGLES | le maillage : terrain, montagnes, temple (colonnes cannelées), cyprès, pins, chênes, rochers, 150 000 brins d'herbe, fleurs, Pixel en voxels, le plan d'eau ; les 2,9 millions d'arêtes, lignes cachées retirées |
| 2 DEPTH | la distance de chaque pixel (G-buffer) |
| 3 NORMALS | l'orientation de chaque surface (G-buffer) |
| 4 COLOR | la couleur des matériaux, calculée au pixel à partir de la position (marbre taché, mousse, sable mouillé, neige…) |
| 5 SUNLIGHT | soleil seul : luminosité = angle entre la surface et le soleil, lumière qui traverse les feuilles et l'herbe |
| 6 SHADOWS | carte des ombres : la scène redessinée **depuis le soleil** (encart « THE SUN'S VIEW » = cette vraie carte de profondeur, recadrée sur le temple) |
| 7 SKY LIGHT | lumière du ciel + occlusion ambiante (SSAO) ; le ciel et ses nuages apparaissent |
| 8 REFLECTIONS | la scène redessinée **à l'envers** sous la surface (reflet plan), vagues, transparence selon la profondeur, écume |
| 9 FOG + LIGHT RAYS | brouillard selon la distance et l'altitude, rayons de lumière (flou radial depuis le soleil) |
| 10 GLOW + COLOR | halo (bloom), courbe filmique, étalonnage chaud/froid, vignette, grain |

Une seule image calculée montre deux étapes à la fois : chaque pixel sait s'il est au-dessus ou au-dessous de la ligne de balayage.
Calcul : 1620×2880 (×1,5, pour lisser les arêtes) réduit à 1080×1920, ~3 s par image sur le processeur du cloud.
Honnêteté : le moteur fait les mêmes étapes qu'un jeu, mais il n'a pas besoin de tenir 60 images par seconde ici (rendu image par image).

**Pixel** (le chien de Vesper, l'ADN de la chaîne) est assis sur un rocher face au lac : son vrai sprite 16×16, chaque pixel devenu un cube, l'œil lumineux.

## Le déroulé (24 s, 120 BPM, une mesure par couche)

| Temps | Image | Texte |
|---|---|---|
| 0–1,1 s | image finale en haut, fil de fer en bas ; la ligne remonte et tout devient fil de fer | How a game draws / **ONE frame.** |
| 1,1–3,5 s | fil de fer, compteur de triangles 0 → 1 940 080 | LAYER 1/10 · TRIANGLES · Everything is made of triangles. |
| 3,5–20 s | une couche toutes les 2 s, la ligne balaie de haut en bas (0,5 s) | LAYER n/10 · nom · une phrase |
| 20–21,7 s | l'image finale | FINAL FRAME · 10 layers. 1 picture. |
| 21,7–24 s | l'image finale ; à 23 s le fil de fer remonte depuis le bas (raccord de boucle) | A game does all this / **60× a second.** |

La caméra fait une petite boucle fermée en 24 s (parallaxe constante, jamais d'arrêt). Vagues, vent dans l'herbe et les arbres : périodiques sur 24 s.

## Hypothèses testées

- **C4** : aucune coupe, l'image de l'accroche continue et change sous les yeux (balayage toutes les 2 s, une nouveauté par mesure).
- **C5** : escalade comptée vers une destination annoncée (LAYER 1/10 → 10/10, jauge).
- **A1** : première image comprise sans lire ni écouter (la même scène, belle en haut, en fil de fer en bas).
- **S1** : un sujet de « comment marchent les jeux » très visuel (sans nom de jeu) tient-il comme 50 years ?

## Le son (`clip/sound.mjs`)

La musique se construit comme l'image : une couche d'instruments de plus à chaque couche du rendu (Gmaj9 – D/F# – Em9 – Asus4, 120 BPM).
1 arpège carré · 2 basse · 3 arpège scintillant · 4 nappe · 5 mélodie en cloche · 6 grosse caisse · 7 charleston et cordes · 8 piano en écho
· 9 chœur · 10 caisse claire, tout le monde. À 1,08 s (l'image vient d'être démontée), tout s'éteint d'un coup sauf l'arpège.
Bruitages : déclics du compteur de triangles, souffle qui suit chaque balayage, petite cloche (une note plus haut à chaque couche), coup sourd à l'image finale.
−14 LUFS. Son pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.

## Tournage

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs one-frame --out film/one-frame --seconds 24 --size 1080x1920 --frames --query "scale=1.5"
node one-frame/clip/make-clip.mjs
```
Réglages : `index.html?t=12` (un instant), `?scale=1` (plus rapide). ~1,5 s par image en ×1, ~3 s en ×1,5 (SwiftShader, 4 cœurs).
