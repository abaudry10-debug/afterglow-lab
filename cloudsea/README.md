# extra-49-T-cloudsea — au-dessus d'une mer de nuages, au lever du soleil

Demande de l'auteur (20/12) : « un clip beau et apaisant, de la qualité la plus forte possible, avec des animations légères mais bien présentes ;
je rajouterai une musique par-dessus ; très beau visuellement, en te basant sur ce que tu sais faire de mieux ». Sujet et mise en scène choisis par Claude.

## Ce qu'on voit (30 s, une seule prise, boucle parfaite)

Le sommet d'une montagne au lever du soleil, au-dessus d'une mer de nuages dorée. Au premier plan, une herbe sèche qui s'allume à contre-jour
et ondule sous les rafales ; à gauche, un pin seul, penché, aux coussins d'aiguilles (façon pin japonais) ; au bord de la falaise,
Pixel (le chien robot de la chaîne, en voxels) assis de profil, l'œil allumé, qui regarde la vallée. Au loin, des sommets percent les nuages
et y projettent leur ombre ; très haut, des voiles de cirrus.

Ce qui bouge (doucement, tout le temps) : la mer de nuages coule avec le vent et ses bords se transforment ; 6 rafales traversent l'herbe ;
le pin se balance ; 4 oiseaux traversent le ciel en planant, avec quelques battements ; des poussières dorées dérivent dans la lumière ;
Pixel remue la queue 3 fois et frémit d'une oreille ; les cirrus dérivent ; la caméra flotte à peine (20 cm, 0,2°).

## Pourquoi ce choix

- Les 4 contemplatifs précédents sont tous de nuit ou en pixel art (aurore, feu de camp, neige, bord de mer) : ici le jour qui se lève,
  en 3D « réaliste », avec le meilleur moteur du dépôt (l'atmosphère physique d'extra-42).
- La mer de nuages : un paysage que peu de gens ont vu en vrai, qui calme, et qui se prête à une animation lente continue (le flot des nuages).
- Premier plan à contre-jour (herbe, pin, Pixel) : profondeur, silhouettes lisibles en petit, et l'ADN de la chaîne (Pixel).

## Comment c'est fait (`engine.js`, WebGL2, un seul shader plein écran)

- **Ciel** : le moteur d'atmosphère d'extra-42 (Hillaire 2020 : transmittance, diffusion multiple, marche par pixel) ; soleil à 1,1° au-dessus
  de l'horizon, air un peu plus brumeux (Mie × 2). Aucune couleur de ciel peinte : l'orange vient de l'air traversé.
- **Mer de nuages** (entre 1,2 et 3 km ; œil à 3,45 km) : un dessus en « choux-fleurs » (bruit « billow » sur 3 échelles), bords effilochés
  par un bruit 3D qui évolue ; ombre propre vers le soleil sur 3 km (5 échantillons, soleil rasant = relief marqué) ; diffusion multiple
  approchée (4 octaves) ; ombre des sommets sur les nuages.
- **Sommets** : cônes déformés par un bruit « érodé », neige selon l'altitude et la pente, ombres portées.
- **Cirrus** à 8 km : bruit étiré et déformé, éclairés par en dessous.
- **Premier plan, en mètres** : rocher (carte des hauteurs, fissures), **herbe** (touffes de 8 brins par case de 15 cm, chaque brin = 2 cônes
  courbés, pliés par une rafale qui avance ; translucide à contre-jour), **pin** (tronc et branches en cônes, 21 coussins d'aiguilles en
  champ de distance bruité, lumière qui traverse les bords), **Pixel** (son vrai sprite 16 × 16 extrudé en 16 × 16 × 20 voxels, parcours
  de grille), ombres du pin, de Pixel et du rocher.
- **Finition** : rayons du soleil (flou radial du ciel dégagé), halo, courbe ACES, oiseaux (silhouettes calculées), poussières, grain, vignetage.

Coût : ~20 s par image en 1080 × 1920 dans le cloud (SwiftShader, sans carte graphique), 4 navigateurs en parallèle : ~1 h 20 pour 960 images.

## La boucle

Tout est périodique sur 30 s (nombre entier de cycles), sauf les nuages et les cirrus qui coulent : on calcule 32 s, et les 2 dernières
secondes sont fondues dans les 2 premières (courbe douce). Rien d'autre ne change pendant ce fondu : aucune image fantôme.

## Son

Pas de musique (l'auteur pose la sienne). `clip/sound.mjs` : vent doux et froissement de l'herbe calé sur les 6 rafales de l'image,
à -30 LUFS, seulement dans la version avec texte et en WAV séparé. Son pas écouté par Claude.

## Fichiers livrés (`export/`)

- `extra-49-T-cloudsea-clean.mp4` : l'image seule, sans texte ni son : **la base pour poser la musique**.
- `extra-49-T-cloudsea.mp4` : « No camera. No footage. / Every blade of grass is code. » qui s'efface avant 6 s + l'ambiance.
- `extra-49-T-cloudsea-ambiance.wav` : l'ambiance seule (30 s, en boucle), à mêler à la musique si besoin.

## Refaire

```
node cloudsea/clip/render.cjs 4 1      # ~1 h 20 sur 4 cœurs : film/cloudsea/frames/ (reprend où il s'est arrêté)
node cloudsea/clip/make-clip.mjs       # boucle, texte, son → cloudsea/export/
```
Aperçu : ouvrir `cloudsea/index.html?t=12&scale=0.5`.

## Honnêteté

Paysage inventé. Le flot des nuages est accéléré (~35 m/s, un vrai serait ~5 à 10 m/s) pour qu'on le voie bouger en 30 s.
Les couleurs du ciel et des nuages sortent du calcul de la lumière ; le pin et les poussières sont stylisés.
