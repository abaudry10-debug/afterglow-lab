# extra-45-T-campfire — une nuit au coin du feu, en pixel art

Demande de l'auteur (18/12) : « Fais pareil mais en pixel art cette fois et avec un feu de camp », après `extra-44-T-aurora` :
une vidéo **belle et reposante**, dans l'ADN de la chaîne, **sans musique** (l'auteur pose la sienne), du son seulement là où l'image en appelle (ici, le feu).

## Ce qu'on voit (30 s, plan fixe, boucle parfaite)

Un feu de camp au bord d'un lac de montagne, la nuit. Pixel (le chien robot de la chaîne, son vrai sprite) est assis à côté et regarde le feu ;
à droite une petite tente éclairée de l'intérieur par une lanterne. Au-dessus : un croissant de lune, la Voie lactée, des étoiles qui scintillent,
une étoile filante (vers 19 s). Les montagnes enneigées se reflètent dans le lac, avec un chemin de lune qui scintille.
Les flammes dansent, des braises montent, la fumée part avec la brise, quelques lucioles clignotent, l'herbe ondule, Pixel cligne des yeux,
respire et remue la queue de temps en temps. Deux grands sapins encadrent l'image.

Texte (version principale seulement) : « No camera. No footage. / Every pixel is code. », en haut, qui s'efface avant 6 s.

## Comment c'est fait

Toute l'image est calculée par `scene.js`, pixel par pixel, dans une toile de **180 × 320**, agrandie **×6 sans lissage** (1080 × 1920, pixels nets).
Le même fichier tourne dans le navigateur (`index.html`) et dans Node (`clip/make-clip.mjs` : 900 images en ~15 s, envoyées brutes à ffmpeg).

- **Look pixel art** : dégradés du ciel en bandes tramées (matrice de Bayer 4×4), lumière du feu quantifiée en 6 anneaux tramés, halo en anneaux.
- **Lumière** : chaque surface a une couleur « de jour » éclairée par la lune (bleu froid) et par le feu (orange), qui vacille ;
  les faces tournées vers le feu (pierres, Pixel, tente, sapins) sont plus éclairées.
- **Flammes** : un bruit qui monte (périodique : il fait un nombre entier de tours en 30 s), découpé en 5 couleurs.
- **Montagnes** : des pics en triangle avec une face éclairée par la lune et une arête en zigzag, neige en haut, brume au pied ; reflet dans le lac avec des rides.
- **Particules** : 46 braises, 48 bouffées de fumée, 11 lucioles, chacune avec une période qui divise 30 s.

## Son

Pas de musique. `clip/sound.mjs` : le feu tout près (souffle qui suit le vacillement des flammes de l'image, craquements, quelques « pops »),
deux grillons au loin, le clapotis du lac au rythme des vaguelettes. Mixé à **-28 LUFS** pour rester sous une musique. Boucle sans couture.
Son pas écouté par Claude (vérifié par mesures).

## Fichiers livrés (`export/`)

- `extra-45-T-campfire.mp4` : texte au début + ambiance.
- `extra-45-T-campfire-clean.mp4` : image seule, sans texte ni son : la base pour poser une musique.
- `extra-45-T-campfire-ambiance.wav` : l'ambiance seule (30 s, en boucle), à mêler à la musique si besoin.

## Refaire

```
node campfire/clip/make-clip.mjs      # ~1 min : image, texte, son, montage → campfire/export/
```
Aperçu : ouvrir `campfire/index.html` (ou `?t=12`, `?ui=0` sans texte).
