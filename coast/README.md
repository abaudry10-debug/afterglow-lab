# extra-47-T-coast — une soirée au bord de la mer, en pixel art, en 4 scènes

Demande de l'auteur (18/12) : « Prochain clip toujours du pixel art, un peu plus beau encore, un autre paysage, mais il a plusieurs scènes
qui se succèdent avec de légers mouvements de caméra, en conservant le côté calme », après `extra-45-T-campfire` et `extra-46-T-snowfall`.
Même format : une vidéo **belle et reposante**, **sans musique** (l'auteur pose la sienne), du son seulement là où l'image en appelle.

## Ce qu'on voit (36 s, 4 scènes de 9 s, boucle parfaite)

Une soirée sur une côte sauvage, de l'heure dorée à la nuit. Chaque scène dure 9 s ; la caméra glisse lentement (travelling ou panoramique vertical),
et chaque plan se décale selon sa profondeur (parallaxe). Les scènes se fondent l'une dans l'autre par un fondu de pixels tramés (1,6 s).

1. **Les falaises, à l'heure dorée** : le soleil au-dessus de la mer, son chemin de lumière qui scintille, des nuages fins éclairés par en dessous,
   une falaise dorée à gauche, deux rochers dans l'écume, des goélands, au loin une côte avec un minuscule phare ; herbe et fleurs à contre-jour au premier plan.
2. **La chaumière, au coucher du soleil** : le soleil touche la mer ; un sentier monte dans une prairie fleurie vers une chaumière blanche
   (fenêtres allumées, fumée de cheminée), un arbre couché par le vent, un muret de pierres sèches ; trois papillons ; Pixel (le chien robot de la chaîne)
   assis au bord du sentier regarde le coucher de soleil.
3. **La crique, juste après le coucher** : ciel rose et violet, premier croissant de lune et premières étoiles ; une arche de pierre et une aiguille dans la mer ;
   les vagues déferlent et l'écume monte sur le sable mouillé qui reflète le ciel, puis se retire (une vague toutes les 6,5 s).
4. **Le phare, à la nuit tombante** : ciel étoilé et Voie lactée, chemin de lune sur la mer ; sur un cap, un phare blanc et rouge dont le faisceau tourne
   (un tour en 8 s : il s'allonge, raccourcit, et la lanterne éclate quand il pointe vers nous), la maison du gardien éclairée ;
   Pixel, assis au bord de la falaise, regarde le phare. Puis la nuit se fond dans l'heure dorée du début : la boucle repart.

Texte (version principale seulement) : « No camera. No footage. / Every wave is code. », en haut, qui s'efface avant 6 s.

## Ce qui est « plus beau » que les deux précédents

- **4 décors au lieu d'un** et une histoire de lumière (doré → coucher → rose → nuit).
- **Mouvement de caméra fluide sans perdre le pixel art** : chaque plan est un calque peint en vrais pixels (270 × 480, un pixel = un carré de 4 × 4) ;
  les calques sont posés au pixel de l'écran près (1/4 de pixel d'art), donc la caméra glisse sans à-coups tandis que les pixels restent nets.
  6 à 10 plans de profondeur par scène.
- **Lumière** : contre-jour doré (falaise en colonnes éclairées, herbe aux pointes allumées), reflets et scintillements de la mer calculés en perspective, faisceau du phare en lumière additive.

## Comment c'est fait

- `lib.js` : bruit, tramage de Bayer, dégradés en bandes, calques, pose d'un calque sur l'image 1080 × 1920 avec le décalage de caméra.
- `scenes.js` : les 4 scènes (calques fixes peints une fois, calques animés repeints à chaque image : mer, écume, vagues, herbe, oiseaux, fumée,
  papillons, étoiles, faisceau, Pixel), le montage et les fondus tramés (matrice de Bayer 8 × 8 + bruit large : le fondu avance par nappes).
- La boucle : la 4e scène se fond dans la 1re exactement comme les autres fondus ; raccord mesuré à 30,4 dB entre la dernière et la première image,
  autant qu'entre deux images voisines (29,9 dB).
- `clip/make-clip.mjs` : 1 080 images calculées en ~27 s sur 4 cœurs (`clip/render-part.mjs` × 4), texte par la page, son, montage.

## Son

Pas de musique. `clip/sound.mjs` : une ambiance par scène, fondue avec l'image : la mer en contrebas et des goélands au loin (1), le vent dans l'herbe (2),
les vagues de la crique calées sur l'image (déferlante, écume qui monte, retrait) (3), une mer douce et des grillons (4).
Mixé à **-28 LUFS** (crête -11,7 dBFS) pour rester sous une musique ; scènes entre -25,7 et -30,8 LUFS. Boucle sans couture. Son pas écouté par Claude (vérifié par mesures).

## Fichiers livrés (`export/`)

- `extra-47-T-coast.mp4` : texte au début + ambiance.
- `extra-47-T-coast-clean.mp4` : image seule, sans texte ni son : la base pour poser une musique.
- `extra-47-T-coast-ambiance.wav` : l'ambiance seule (36 s, en boucle).

## Refaire

```
node coast/clip/make-clip.mjs      # ~2 min 20 : image, texte, son, montage → coast/export/
```
Aperçu : ouvrir `coast/index.html` (lent : chaque image est calculée ; `?t=12` image fixe, `?ui=0` sans texte).
