# extra-80-A-every-step : « Every step makes this T-Rex more real. »

28,0 s, 1080×1920, 30 i/s, boucle (le T-Rex se jette sur la caméra, on finit dans sa gueule, noir, et les gros pixels verts repartent sur le noir). Fichier à publier : `export/extra-80-A-every-step.mp4` (84 Mio).
Une copie allégée pour regarder sur téléphone, `extra-80-A-every-step-telephone.mp4` (15 Mio), est gardée dans le dossier partagé du projet, pas dans le dépôt. Ne pas la publier.
Demande de l'auteur (26/12) : « Allez va pour le t rex », dans la série `every-jump`, `every-hit`, `every-drift`, `every-shot`, calculé sur un PC Windows (RTX 3090) dont il disposait pour la journée.
Statut : prêt, à valider par l'auteur, non publié (voir `journal/clips.md`).
Aucune image, aucune vidéo, aucun modèle 3D importé, aucun son extérieur. L'animal est inventé d'après ce qu'on sait du T-Rex : rien n'est repris d'un film (ni forme, ni cri, ni nom).

## Le principe
- Un pas par seconde, pile sur la musique : la poussière s'ouvre en cercle depuis le pied et laisse voir la version suivante, l'animal **et** le décor.
- 1 de gros pixels verts sur une ligne grise · 2 couleur · 3 pixel art · 4 jungle en pixels et volcan · 5 3D à facettes, sans lumière · 6 lumière · 7 dents · 8 muscles · 9 peau · 10 vraies plantes ·
  11 boue, empreintes et flaques · 12 des plumes (pour rire, et parce que la question se pose vraiment) · 13 sans plumes · 14 coucher de soleil · 15 arbres géants · 16 nuit · 17 pluie · 18 peau mouillée · 19 orage · 20 le ralenti.
- Au début il se tient très droit, la queue basse, comme sur les vieilles images de dinosaures. Il se redresse à l'horizontale entre les versions 3 et 8, comme on le représente aujourd'hui.
- La fin : tout s'assombrit, « ??? », il s'arrête, tourne la tête vers nous, un éclair tombe et il rugit au ralenti. Puis il bondit et la caméra entre dans sa gueule.
- **Comment les versions ont été faites** : par Claude, en couches dans le même code, en un après-midi. Ce ne sont pas 20 séances : ne pas l'affirmer dans les textes.

## Pourquoi cette forme
- Même recette que les autres clips de la série : une barre de 20 traits qui annonce la fin, un début volontairement pauvre et très lisible, un seul ajout par seconde nommé à l'écran.
- **Hypothèses à tester** : un personnage vivant retient mieux qu'un véhicule ; la version à plumes provoque des commentaires. À comparer avec `every-shot` et `every-drift`, au même âge et sur la même plateforme (rétention à 3 s et à 10 s, commentaires pour 1 000 vues).

## Comment ça marche
Les versions 5 à 20 sont calculées par **Blender** (moteur Cycles, lancer de rayons sur la carte graphique), mais Blender est entièrement conduit par du code : aucune forme, matière ou animation n'a été faite à la main.
- `squelette.py` : les mesures de l'animal. `sculpt.py` : le corps, sculpté par des formules (960 000 triangles). `accessoires.py` : dents, griffes, yeux, langue, crête.
- `marche.py` : la marche, le poids, la queue, la tête, le rugissement, la caméra. `plan.py` : le minutage. `export.py` : le donne au montage et au son.
- `peau.py`, `noeuds.py` : la peau et les matières. `monde.py` : la jungle, la boue, les empreintes. `effets.py` : boue projetée, pluie, éclairs, plumes. `simple.py` : les versions 5 à 9.
- `rendu.py` : calcule les images. `developpe.py` : exposition, halo, grain. `passes.py` puis `pixel.py` : les versions 1 à 4, dessinées point par point à partir du même animal.
- `compose.js` : les passages d'une version à l'autre. `ui.js` : les textes. `son.js` : la musique et les bruits, écrits en code (120 BPM, mi phrygien) ; il est fabriqué par `outils/mkson.py` à partir de `son_corps.js` et des instruments de `../every-shot/son.js` : modifier `son_corps.js`, pas `son.js`. `mp4.js` : l'assemblage du fichier vidéo.

## Refaire le clip (Windows, carte NVIDIA, Blender 5.2, Python 3.12 avec numpy, Pillow, OpenCV et scikit-image, Node ; depuis `every-step`, dans Git Bash)
    python sculpt.py && python accessoires.py                                 # l'animal, 20 s
    outils/bl.sh passes.py m=0 ; outils/bl.sh passes.py m=1 ; python pixel.py # les versions 1 à 4
    outils/lot.sh "5 6 7 8 9 10 11 12 13" l=1080 spp=96 dir=r                 # les versions 5 à 13 ; reprend là où il s'est arrêté
    outils/lot.sh "14 15 16 17 18 19 20" l=1080 spp=72 dir=r                  # les versions 14 à 20
    python developpe.py r rp ; python export.py                               # développement des images, minutage
    "/c/Program Files/Blender Foundation/Blender 5.2/5.2/python/bin/python.exe" -I outils/serveur.py   # à laisser ouvert
    node outils/page.mjs son.html "FIN son" 60 son                            # le son
    node outils/page.mjs montage.html "FIN montage" 300 montage               # la vidéo, dans sortie/
    node outils/page.mjs "montage.html?debit=5&nom=extra-80-A-every-step-telephone" "FIN montage" 300 tel   # la version légère
    python outils/livrer.py                                                   # export/ : morceaux, code, empreintes
    node outils/page.mjs "essais/controle.html?f=extra-80-A-every-step.mp4" "FIN controle" 100 controle
- Essai rapide d'une image : `outils/essai.sh e 540 40 18:530` (version 18, image 530), résultat dans `sortie/ep`.
- Après un changement de réglage, effacer les images concernées dans `sortie/r`. Changer seulement la lumière générale ne demande que `developpe.py`.
- Avant le montage, lancer `python outils/sauts.py rp` : il signale les images où le sol change d'un coup. Le moteur de rendu a raté une fois (17 images de la version 13 avec un sol noir, sans message d'erreur) ; il suffit de les refaire : `outils/bl.sh rendu.py v=13 de=399 a=415 l=1080 spp=96 dir=r refaire=1`.
- Le dossier `sortie/` (images calculées, essais) ne va pas dans le dépôt.

Son mesuré à −14 LUFS, crête sous −1,9 dBTP. Pas écouté par Claude.
