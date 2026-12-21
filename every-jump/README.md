# extra-54-A-every-jump — « Every jump, Opus 5.6 makes this game prettier. »

24,0 s, 1080×1920, 30 i/s, boucle (la fin est un bond, l'image 0 est un saut). Fichier : `export/extra-54-A-every-jump.mp4`.
Demande de l'auteur (21/12) : un clip très beau qui montre Opus 5.6 (sorti le 21/12) appliqué à notre contenu, avec le nom du modèle dans la vidéo.
Concept proposé par Claude, validé par l'auteur (« Allez on part là-dessus »).

## Le principe
- Pixel fait toujours la même course (`plan.js` : mêmes plateformes, mêmes sauts, mêmes pièces). À chaque atterrissage, une onde part de ses pattes
  et le monde passe à la version suivante : 20 versions, un saut par seconde.
- 1 rectangles · 2 couleur · 3 un héros · 4 pixel art · 5 un monde · 6 3D · 7 lumière · 8 ombres · 9 montagnes · 10 vraie roche · 11 eau · 12 arbres ·
  13 herbe · 14 coucher de soleil · 15 nuages · 16 brume · 17 fleurs · 18 îles volantes · 19 vie · 20 caméra de cinéma (elle passe derrière Pixel).
- **Comment les versions ont été faites** : par Claude Opus 5.6, en couches dans le même code. Les versions 1 à 5 ont été écrites ensemble, puis les
  versions 6 à 20 ensemble, puis des passes de réglage (voir l'historique git du dossier). Ce ne sont pas 20 séances séparées : ne pas l'affirmer dans les textes.
  Chaque version reste jouable seule : `index.html?v=7`. Pixel et les sapins viennent de clips précédents (`pixel-dog.js`, `pines.js`).

## Pourquoi cette forme
- « 3 Claude models » (654 vues, 23 % restés) : un clip dont le sujet est le modèle ne marche pas chez nous. Ici le sujet est le jeu qui se transforme.
- « 50 years of graphics » (5 350 vues, record YouTube) : une évolution continue, comptée et annoncée (C2, C5). Aucune coupe à 4–7 s (C4).
- **Hypothèse testée** : une progression comptée 1 → 20 avec destination visible garde ≥ 85 % à mi-vidéo et ≥ 38 % à la fin, même avec un nom d'IA dans l'accroche
  (nos accroches « ia-demande » ont 33 % de restés en médiane).

## Fichiers
`plan.js` (course, caméra, versions) · `flat.js` (versions 1 à 5, canvas 2D) · `world.js` (géométrie en code) · `engine.js` (versions 6 à 20, WebGL2 : ombres,
reflet plan, eau, panorama de nuages volumétriques cuit au chargement, brume, rayons, halo, profondeur de champ) · `ui.js` (textes) · `clip/` (tournage, son, montage).

## Refaire le clip
    node every-jump/clip/render.cjs 4 1.5     # ~10 à 30 min, reprend là où il s'est arrêté (vider film/every-jump/frames après un changement)
    node every-jump/clip/make-clip.mjs        # son + montage → export/
Son écrit en code (120 BPM, do majeur) : le thème commence en bips et gagne une couche à chaque version. Pas écouté par Claude (vérifié par mesures).
