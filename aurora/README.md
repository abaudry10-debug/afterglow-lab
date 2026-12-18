# extra-44-T-aurora — une nuit d'hiver sous une aurore boréale

Demande de l'auteur (18/12) : une vidéo très esthétique, dans l'ADN de la chaîne, mais cette fois pour être **belle et reposante** ;
**sans musique** (l'auteur pose la sienne par-dessus), du son seulement si un élément de l'image en appelle.

## Ce qu'on voit (30 s, une seule prise, boucle parfaite)

Un lac de montagne la nuit, au bord duquel un petit chalet en rondins a ses fenêtres allumées et sa cheminée qui fume.
Pixel (le chien robot de la chaîne, en voxels) est assis dans la neige et regarde l'aurore boréale qui ondule au-dessus des montagnes ;
le lac, calme, la reflète. Il neige doucement. La caméra dérive lentement en pivotant autour du chalet (le premier plan reste en place,
les sapins proches glissent devant, le ciel tourne à peine). Tout ce qui bouge fait un nombre entier de cycles en 30 s : la fin rejoint le début.

Texte (version principale seulement) : « No camera. No footage. / Every snowflake is code. », qui s'efface avant 6 s. Le reste est sans texte.

## Comment c'est fait

Tout est calculé en WebGL2 dans `index.html`, image par image. Le moteur est celui de la forêt d'extra-41 (`forest/`), passé en hiver et en nuit :

- **1 000 000 de sapins** (`world.js`, `trees.js`) en 3 niveaux de détail + imposteurs, choisis à chaque image comme dans un jeu ;
  8 sapins posés à la main autour de la rive ; une terrasse plate ajoutée au relief pour le chalet.
- **L'aurore** (`engine.js`, `aurora()`) : 3 rideaux verticaux au nord, entre ~100 et ~300 km d'altitude. Pour chaque pixel on cherche
  (point fixe, 5 itérations) à quelle altitude le rayon traverse chaque rideau, qui ondule ; la couleur dépend de cette altitude
  (vert de l'oxygène en bas, rouge-violet en haut, lisière rose), plus brillante là où le rideau est vu par la tranche, avec des rayons verticaux qui glissent.
  Coût presque nul (pas de marche de rayon), donc calculé aussi dans chaque pixel du lac pour le reflet.
- **Le ciel** : étoiles (une par case d'une grille sur le cube, taille réglée sur le pixel pour rester nettes), Voie lactée discrète, lueur verte à l'horizon.
- **La neige** : au sol (congères, sous-bois plus gris, roche dans les pentes, paillettes qui scintillent quand la caméra bouge),
  sur les branches (sur ce qui regarde vers le haut, par plaques), sur le toit et les rondins.
- **Le chalet** (`cabin.js`) : rondins, toit enneigé, cheminée en pierre, porte, 3 fenêtres ; 3 lumières chaudes éclairent la neige, les sapins, Pixel et la fumée.
- **La fumée** : 90 bouffées qui montent et s'étirent avec le vent (3 trajets par boucle). **Les flocons** : 30 000, dans une boîte fixe du monde, flou de bouge.
- **Le lac** : miroir presque parfait (reflet plan à demi-résolution + aurore et étoiles recalculées), fine bordure de glace.
- Lune derrière la caméra (lumière froide, longues ombres des sapins), brume au ras du lac, halo, étalonnage, grain.

## Son

Pas de musique. `clip/sound.mjs` : un vent doux (bruit rose filtré, rafales lentes) et le crépitement très lointain du feu, mixés à **-30 LUFS**
pour rester sous une musique. Boucle sans couture (la fin est fondue dans le début). Son pas écouté par Claude.

## Fichiers livrés (`export/`)

- `extra-44-T-aurora.mp4` : texte au début + ambiance.
- `extra-44-T-aurora-clean.mp4` : image seule, sans texte ni son : la base pour poser une musique.
- `extra-44-T-aurora-ambiance.wav` : l'ambiance seule (30 s, en boucle), à mêler à la musique si besoin.

## Refaire

```
node aurora/clip/render.cjs 4 1.5     # ~20 min sur 4 cœurs : film/aurora/frames/
node aurora/clip/make-clip.mjs        # texte, son, montage → aurora/export/
```
Aperçu : ouvrir `aurora/index.html` (ou `?t=12&scale=0.5`, `?ui=0` sans texte).

## Honnêteté

Le paysage est inventé ; les couleurs de l'aurore suivent la physique (vert 557,7 nm de l'oxygène vers 100–200 km, rouge 630 nm plus haut,
lisière rose-violette de l'azote), mais sa forme est stylisée. La neige ne tombe pas sur le lac (les flocons ne sont dessinés qu'à moins de 40 m).
