# extra-79-A-every-shot : « Every shot makes this space battle more real. »

28,0 s, 1080×1920, 30 i/s, boucle (le vaisseau frôle la caméra, le blanc remplit l'écran et se referme en rectangle sur le vaisseau en gros pixels de la première image). Fichier à publier : `export/extra-79-A-every-shot.mp4` (79 Mio).
Une copie allégée pour regarder sur téléphone, `extra-79-A-every-shot-telephone.mp4` (19 Mio), est gardée dans le dossier partagé du projet, pas dans le dépôt. Ne pas la publier.
Demande de l'auteur (26/12) : « every shoot, ou en français chaque tir, et le vaisseau tire un laser sur un autre qui crée une jolie explosion », calculé sur un PC Windows (RTX 3090) dont il disposait pour la journée.
Statut : prêt, à valider par l'auteur, non publié (voir `journal/clips.md`).
Aucune image, aucune vidéo, aucun modèle 3D, aucun son extérieur. Les vaisseaux, la planète et la flotte sont inventés : l'esprit d'une bataille spatiale de cinéma, sans modèle, son ni nom repris d'un film.

## Le principe
- Un tir par seconde, l'explosion pile sur la musique : son souffle s'ouvre en cercle et laisse voir la version suivante, vaisseaux **et** décor.
- 1 de gros pixels gris · 2 couleur · 3 de vrais vaisseaux en pixels · 4 pixel art · 5 une planète · 6 3D · 7 lumière · 8 débris · 9 vraies coques · 10 détails · 11 nébuleuse · 12 vrai métal, ennemi qui se brise ·
  13 vrai feu · 14 vraie planète · 15 astéroïdes · 16 lever de soleil · 17 une flotte · 18 ondes de choc · 19 la bataille entière · 20 le ralenti.
- La caméra part de la vue du dessus des vieux jeux et descend derrière le vaisseau.
- La fin : un croiseur de 420 m passe devant le soleil, ses lumières s'allument rangée par rangée, « ??? », le grand tir, les explosions en chaîne, puis le cœur saute au ralenti et le héros revient vers nous.
- **Comment les versions ont été faites** : par Claude, en couches dans le même code (1 à 5 ensemble, 6 à 20 ensemble, puis réglages). Ce ne sont pas 20 séances : ne pas l'affirmer dans les textes.

## Pourquoi cette forme
- Même recette que `every-strike` et `every-drift` : une barre de 20 traits qui annonce la fin, un début volontairement pauvre et très lisible, un seul ajout par seconde nommé à l'écran.
- **Hypothèse à tester** : une action complète chaque seconde (tir, impact, explosion) retient mieux qu'un seul objet qui s'améliore.
  À comparer : la rétention à 3 s et à 10 s avec `every-drift` et `every-strike`, au même âge et sur la même plateforme.

## Comment ça marche
Tout tourne dans Chrome, sur la carte graphique, avec WebGPU. Rien à installer.
- `plan.js` : le minutage, le vol, les tirs, la caméra, le ralenti. `geo.js`, `ships.js` : les formes et la casse des vaisseaux (1,2 million de triangles).
- `trace.js` : le lancer de rayons (soleil, lasers, feu, métal, planète et son atmosphère). `fire.js` : la simulation de fluide des explosions (jusqu'à 100 millions de cases pour la dernière). `ciel.js` : la nébuleuse et la planète. `monde.js` : les réglages de chaque version.
- `post.js` : étincelles, halo, ondes de choc, étalonnage. `flat.js` : versions 1 à 5. `compose.js` : les passages d'une version à l'autre. `ui.js` : les textes.
- `son.js` : la musique et les bruits, écrits en code (120 BPM, ré mineur). `mp4.js` : l'assemblage du fichier vidéo.
- `outils/serveur.py` : le serveur local. Il nettoie le grain des images avec la bibliothèque libre Open Image Denoise, prise dans le Blender installé sur le PC (ainsi que Python et la police Inter). Blender ne calcule aucune image.

## Refaire le clip (PC Windows avec une carte NVIDIA, depuis `Afterglow\every-shot`, avec Blender 5.2 et Node installés)
    & "C:\Program Files\Blender Foundation\Blender 5.2\5.2\python\bin\python.exe" -I outils\serveur.py   # à laisser ouvert
    node outils/page.mjs "son.html" "FIN son" 60 son                                                    # le son
    node outils/page.mjs "calcul.html?w=1080&spp=64&dir=r&ext=png&tag=grand" "FIN grand" 7200 grand     # les 800 images ; reprend là où il s'est arrêté
    node outils/page.mjs "montage.html" "FIN montage" 300 montage                                       # la vidéo, dans sortie\
    node outils/page.mjs "essais/controle.html?f=extra-79-A-every-shot.mp4" "FIN controle" 100 controle  # relit la vidéo finie
- Aperçu complet en 2 minutes : `calcul.html?w=360&spp=16&n=192&atlas=96&big=0.5&dir=apercu&ext=jpg&tag=apercu`, puis `essais/planche.html?de=0&a=28&pas=0.5&dir=apercu&tag=planche`.
- Après un changement de réglage, effacer les images concernées dans `sortie\r`.
- Le dossier `sortie\` (images calculées, essais) ne va pas dans le dépôt.

Son mesuré à −14 LUFS, crête sous −1,9 dBTP. Pas écouté par Claude.
