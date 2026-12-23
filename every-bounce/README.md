# extra-61-A-every-bounce : « Every bounce, Opus 5.6 makes this world prettier. »

24,0 s, 1080×1920, 30 i/s, boucle parfaite (image et son). Fichier : `export/extra-61-A-every-bounce.mp4`.
Troisième de la série après `every-jump` (44,9 K vues Instagram en un après-midi, 22/12) et `every-hit`. Concept proposé par Claude, validé par l'auteur le 22/12 au soir :
même potentiel viral, des améliorations au fil de la vidéo, beau, un peu hypnotique, qui montre ce que sait faire Opus 5.6.

## Le principe
- Une bille avec Pixel dedans descend une spirale de bassins. **Chaque rebond est une note du Canon de Pachelbel** (vers 1680, domaine public) et envoie une onde qui améliore le monde.
- 24 améliorations : couleur · lumière · ombres · verre · eau · reflets · pierre · fleurs · feuilles · nuages · cascades · coucher de soleil · pétales · carpes koï · nuit · étoiles · lueur · lucioles · lune · lanternes · aurore · méduses · poussière d'étoiles · galaxie.
- Le Canon accélère de lui-même : 8 rebonds d'une seconde, 16 d'une demi-seconde, puis la variation rapide (42 rebonds en 6 s) pendant que la caméra s'envole : la spirale est une galaxie.
- 22,5 s : la bille touche le bassin central, la lumière avale tout, retour au monde gris. Les dernières notes montent vers la première : la musique boucle sans couture.
- **Comment c'est fait** : code écrit par Claude Opus 5.6 en couches successives, pas en 24 séances : ne pas l'affirmer dans les textes. La mélodie est de Pachelbel, l'interprétation est synthétisée.
  Chaque version se voit seule : `index.html?v=9&t=9.2`.

## Hypothèse testée
Un rebond qui tombe pile sur la note d'une mélodie que tout le monde connaît (on attend la suite) + un rythme qui accélère gardent plus de monde à mi-vidéo que `every-jump`, et la boucle sans couture fait dépasser 100 % regardé.
À comparer au même âge : rétention à 8,5 s (le rythme double), à 16,5 s (l'envol) et à 23 s. Risque annoncé : troisième « Every… » de suite.

## Fichiers
`plan.js` (partition, spirale, bille, caméra, ondes) · `meshes.js` (vasques, lotus, feuilles, cascades, lanternes, méduses) · `shaders.js` (ciel, matières, eau, verre, particules) · `gl.js` (outils, repris de every-hit) · `engine.js` (ambiances, passes) · `ui.js` (textes, mélodie en points) · `clip/` (tournage, son, montage).

## Refaire le clip
    node every-bounce/clip/render.cjs 4 1.5     # ~8 min, reprend là où il s'est arrêté (vider film/every-bounce/frames après un changement)
    node every-bounce/clip/make-clip.mjs        # son + montage → export/
Son pas écouté par Claude (vérifié par mesures).
