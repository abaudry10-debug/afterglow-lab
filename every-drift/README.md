# extra-78-A-every-drift : « Every drift makes this car more real. »

28,0 s, 1080×1920, 30 i/s, boucle (la portière rouge remplit l'écran, le rouge se referme en rectangle : retour au premier plan). Fichier à publier : `export/extra-78-A-every-drift.mp4` (70 Mio).
**Ce fichier n'est pas dans le dépôt** : il n'existe que sur le PC Windows de l'auteur (`Documents\Afterglow\every-drift\export\`), trop lourd pour être envoyé par la conversation. Le dépôt et le dossier partagé gardent une copie allégée, `export/extra-78-A-every-drift-telephone.mp4` (19 Mio, mêmes 840 images en 1080×1920, 5,5 Mb/s) : pour regarder, pas pour publier.
Demande de l'auteur (26/12) : « D'un rectangle rouge à une supercar qui dérape la nuit sous la pluie, avec néons et reflets », calculé sur son PC Windows.
Statut : prêt, à valider par l'auteur, non publié (voir `journal/clips.md`).
Aucune image, aucune vidéo, aucun modèle 3D, aucun son extérieur. Voiture, rue et enseignes inventées, aucune marque.

## Le principe
- Un coup de volant par seconde, pile sur la musique : la fumée des pneus passe devant l'image et laisse voir la version suivante, voiture **et** décor.
- 1 un rectangle rouge · 2 couleur · 3 roues · 4 pixel art · 5 une ville · 6 3D · 7 lumière · 8 fumée · 9 vraies courbes · 10 détails · 11 une vraie rue · 12 reflets · 13 coucher de soleil ·
  14 vraie fumée · 15 nuit · 16 néons · 17 pluie · 18 flaques · 19 vitesse · 20 le ralenti.
- La caméra part de la vue du dessus des vieux jeux et descend jusqu'au ras de l'eau.
- La fin : coupure de courant, deux phares s'ouvrent, les néons s'allument un par un, « ??? », deux coups d'accélérateur, puis le dernier dérapage au ralenti sur la route mouillée.
- **Comment les versions ont été faites** : par Claude, en couches dans le même code (1 à 5 ensemble, 6 à 20 ensemble, puis réglages). Ce ne sont pas 20 séances : ne pas l'affirmer dans les textes.

## Pourquoi cette forme
- Même recette que `every-strike` : une barre de 20 traits qui annonce la fin, un début volontairement laid et très lisible, un seul ajout par seconde nommé à l'écran.
- **Hypothèse à tester** : un objet que tout le monde reconnaît dès la première seconde (une voiture rouge) retient mieux au début qu'un phénomène (éclair, explosion).
  À comparer : la rétention à 3 s et à 10 s avec `every-strike` et `every-bomb`, au même âge et sur la même plateforme.

## Comment ça marche
Tout tourne dans Chrome, sur la carte graphique, avec WebGPU. Rien à installer.
- `plan.js` : le minutage, la conduite, la caméra, le ralenti. `geo.js`, `car.js`, `city.js` : les formes de la voiture et de la rue (1,4 million de triangles).
- `trace.js` : le lancer de rayons (soleil, lampadaires, enseignes, phares, vernis, verre, route mouillée). `smoke.js` : la fumée, une petite simulation de fluide. `monde.js` : les réglages de chaque version.
- `post.js` : pluie, gerbes d'eau, halo, étalonnage. `flat.js` : versions 1 à 5. `compose.js` : les passages d'une version à l'autre. `ui.js` : les textes.
- `son.js` : la musique et les bruits, écrits en code (120 BPM, fa mineur). `mp4.js` : l'assemblage du fichier vidéo.
- `outils/serveur.py` : le serveur local. Il nettoie le grain des images avec la bibliothèque libre Open Image Denoise, prise dans le Blender portable du dossier Afterglow (ainsi que Python et la police Inter). Blender ne calcule aucune image.

## Refaire le clip (PC Windows avec une carte NVIDIA, depuis `Afterglow\every-drift`)
    & "..\blender-5.3.1\blender-5.3.1-windows-x64\5.3\python\bin\python.exe" -I outils\serveur.py            # à laisser ouvert
    .\outils\page.ps1 -Url "son.html" -Fin "FIN son" -Max 60                                                  # le son
    .\outils\page.ps1 -Url "calcul.html?w=1080&spp=32&dir=r&ext=png&tag=grand" -Fin "FIN grand" -Max 7200     # les 784 images ; reprend là où il s'est arrêté
    .\outils\page.ps1 -Url "montage.html" -Fin "FIN montage" -Max 200                                         # la vidéo, dans sortie\
    .\outils\page.ps1 -Url "essais/controle.html?f=extra-78-A-every-drift.mp4" -Fin "FIN controle" -Max 100   # relit la vidéo finie
- Aperçu complet en 2 minutes : `calcul.html?w=360&spp=10&dir=apercu&ext=jpg&tag=apercu`, puis `essais/planche.html?de=0&a=28&pas=0.5&dir=apercu&tag=planche`.
- Quelques images : `essais/scene.html?t=16.6:17,22.8:20&w=540&spp=24&cols=2&tag=essai`.
- Après un changement de réglage, effacer les images concernées dans `sortie\r`.
- Le dossier `sortie\` (images calculées, essais) ne va pas dans le dépôt.

Son mesuré à −14 LUFS, crête sous −2 dBTP. Pas écouté par Claude.
