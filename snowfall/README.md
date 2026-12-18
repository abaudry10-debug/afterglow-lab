# extra-46-T-snowfall — un village de montagne sous la neige, en pixel art

Demande de l'auteur (18/12) : « Un autre clip pixel art, plus beau cette fois-ci, et change le paysage : fais de la neige »,
après `extra-45-T-campfire`. Même format : une vidéo **belle et reposante**, **sans musique** (l'auteur pose la sienne),
du son seulement là où l'image en appelle.

## Ce qu'on voit (30 s, plan fixe, boucle parfaite)

L'heure bleue, juste après le coucher du soleil, dans un village de montagne. Il neige doucement.
Au fond, de grands sommets enneigés prennent la dernière lueur rose du couchant (alpenglow), sous un ciel qui passe du pêche à l'indigo,
avec de longs nuages fins éclairés par en dessous et les premières étoiles. Devant les montagnes, deux crêtes de sapins poudrés de neige
et un viaduc de pierre sur lequel un petit train aux fenêtres allumées passe de droite à gauche (de 4 à 26 s).
Le village : neuf chalets aux toits chargés de neige, fenêtres chaudes (une s'éteint à 12,5 s, une autre à 21,3 s, elles se rallument),
fumée des cheminées, une chapelle et son clocher, de petits sapins. Un sentier tassé descend du village jusqu'à un banc sous un lampadaire,
avec les traces de pas de Pixel (le chien robot de la chaîne, son vrai sprite), assis sur le banc dans la lumière de la lampe.
Pixel cligne des yeux, respire, remue la queue et lève la tête quand le train passe. Vers 16,4 s, de la neige glisse d'une branche du grand sapin de droite.
Deux grands sapins chargés de neige encadrent l'image ; une clôture de bois enneigée suit la crête du premier plan.

Texte (version principale seulement) : « No camera. No footage. / Every snowflake is code. », en haut, qui s'efface avant 6 s.

## Ce qui est « plus beau » que le feu de camp

- **Résolution de pixel art plus fine** : 270 × 480 agrandi ×4 (au lieu de 180 × 320 ×6) : 2,25 fois plus de pixels, plus de détails, toujours des pixels nets.
- **Lumière** : contraste froid/chaud de l'heure bleue (neige bleutée, fenêtres et lampadaire orangés), sommets roses du couchant d'un côté, bleus de l'autre, couloirs de rocher.
- **Profondeur** : 6 plans (ciel, sommets, deux crêtes dans la brume, viaduc, village, premier plan) et 4 plans de neige qui tombe à des vitesses différentes
  (560 flocons lointains, 320 moyens, 100 proches, 16 tout contre l'objectif), qui s'allument en traversant la lumière du lampadaire.
- **Sapins** : étages à bouts de branches tombants, chacun chargé d'une « étagère » de neige ombrée en 3 tons.
- **Une histoire minuscule** : le sentier et les traces de pas mènent le regard du village à Pixel ; le train qui passe donne un événement au milieu.

## Comment c'est fait

Toute l'image est calculée par `scene.js`, pixel par pixel, dans une toile de **270 × 480**, agrandie **×4 sans lissage** (1080 × 1920).
Le même fichier tourne dans le navigateur (`index.html`) et dans Node (`clip/make-clip.mjs` : 900 images en ~15 s, envoyées brutes à ffmpeg).
Les plans fixes (ciel, montagnes, village, sol, grands sapins) sont calculés une fois et gardés avec un masque ; ce qui bouge est redessiné à chaque image.
Dégradés et lumières en bandes tramées (matrice de Bayer 4×4). Chaque mouvement fait un nombre entier de cycles en 30 s :
raccord de boucle mesuré à 30,0 dB entre la dernière et la première image, autant qu'entre deux images voisines (30,0 dB).

## Son

Pas de musique. `clip/sound.mjs` : un vent doux qui enfle et retombe, le train au loin (roulement grave et « ta-dam » des rails,
qui passe de droite à gauche comme dans l'image, sifflet lointain avec écho à son apparition), la neige qui tombe de la branche.
Mixé à **-28 LUFS** (crête -8,6 dBFS) pour rester sous une musique. Boucle sans couture. Son pas écouté par Claude (vérifié par mesures).

## Fichiers livrés (`export/`)

- `extra-46-T-snowfall.mp4` : texte au début + ambiance.
- `extra-46-T-snowfall-clean.mp4` : image seule, sans texte ni son : la base pour poser une musique.
- `extra-46-T-snowfall-ambiance.wav` : l'ambiance seule (30 s, en boucle), à mêler à la musique si besoin.

## Refaire

```
node snowfall/clip/make-clip.mjs      # ~1 min 20 : image, texte, son, montage → snowfall/export/
```
Aperçu : ouvrir `snowfall/index.html` (ou `?t=12`, `?ui=0` sans texte).
