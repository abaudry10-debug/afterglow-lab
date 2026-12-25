# The Crystal Rose (extra-72-A-crystal-rose, « Behind the Prompt »)

Un curseur de Blender bouge, la rose change : neuf curseurs mènent d'un pétale plat à une rose de cristal qui éclot. 25 s, 1080 × 1920, 30 images/s, sans voix, boucle.
État : **version finale livrée le 25/12**, à valider par l'auteur ; rien n'est publié.

## Déroulé
| Temps | À l'écran | Logiciel |
|---|---|---|
| 0–2,5 s | bouton de cristal, le curseur *Bloom* l'ouvre ; « EVERY SLIDER MAKES THIS ROSE MORE BEAUTIFUL » | nœud SPIRAL détouré |
| 2,5–3,7 s | tout se démonte jusqu'à une lame plate, compteur 9/9 → 0/9 | |
| 3,7–7,3 s | trois points de courbe tirés = la silhouette du pétale ; 1/9 *Cup*, 2/9 *Curl* | moitié basse : éditeur Geometry Nodes |
| 7,3–10,7 s | 3/9 *Petals* 1 → 34, empilés à 120° ; 4/9 *Angle* 120 → 137,5° : la spirale s'ouvre | nœud détouré, rose plein écran |
| 10,7–13,4 s | intérieur du groupe VEINS (132 nœuds), 5/9 *Grow* : les nervures poussent dans la vraie vue 3D, puis balayage vers l'image calculée, même caméra | fenêtre entière de Blender |
| 13,4–16,9 s | un câble tiré à la souris amène la couleur ; 6/9 *Transmission Weight* 0 → 0,88 : le cristal | moitié basse : Shader Editor |
| 16,9–18,8 s | studio éteint, 7/9 *Emission Strength* 0 → 10,8 : le cœur et les nervures s'allument | nœud détouré |
| 18,9–20,4 s | 8/9 *Amount* 0 → 420 poussières ; la caméra recule et découvre la sculpture | nœud détouré |
| 20,5–25 s | 9/9 *Bloom* 0,5 → 1, plan final, puis la rose se referme sur la première image | nœud détouré, puis plein écran |

## Principe : ce qui est affiché est ce qui calcule l'image
1. `save_blend.py` écrit le fichier `.blend`. `studio.py` l'ouvre dans la **vraie fenêtre** de Blender, `film_ui.py` tire les curseurs, les points et le câble avec la **vraie souris** et relit les valeurs dans Blender (`film/valeurs_*.json`, `film/souris_*.json`).
2. `flow.py` (tout le minutage) remplace les valeurs prévues par ces valeurs relues ; `render.py` calcule la rose avec elles.
3. `compose.py` réunit les deux : fenêtre ou nœud détouré (deux prises, fond noir et fond blanc), flèche posée à la position réelle de la souris, trait de lumière vers la partie qui change, textes.

Ajoutés au montage, donc pas de Blender : la flèche dessinée (la vraie est masquée pendant la prise), l'anneau du clic, les traits de lumière, les textes, le halo. À l'étape 7, l'éclat des rouges et des ors est renforcé à l'étalonnage, en proportion de la valeur *Strength* lue dans Blender (`heart` dans `compose.py`).

## Fichiers
`dsl.py` (écrire des nœuds en Python) · `rose_const.py`, `rose.py` (Geometry Nodes : BEND, PETAL MESH, PETAL, VEINS, SPIRAL) · `scene.py` (cristal, métal, cœur, tige, calice à engrenages, feuilles, poussières, lumières, caméra ; styles `ruby`, `opal`, `aurora`) · `flow.py` (minutage) · `studio.py`, `shots.py`, `film.py`, `film_ui.py`, `run.sh` (tournage de l'interface) · `render.py`, `rendu_mac.sh` (images) · `stills.py` (directions artistiques) · `hooks.py` (accroches) · `compose.py` (montage) · `synth.py`, `sound.py` (son) · `save_blend.py` (projet Blender).

## Refaire
    python3 -m venv /tmp/v && /tmp/v/bin/pip install bpy==5.2.3 ; pip install opencv-python-headless pillow scipy numba
    /tmp/v/bin/python save_blend.py rose.blend ruby [cles]          # « cles » : réglages et caméra animés, pour ouvrir et jouer dans Blender
    ./run.sh 0 rose.blend && FB=/tmp/fb0 PORT=7788 DISPLAY=:80 python3 film_ui.py hook petal spiral inside veins crystal core dust bloom
    STEP=2 PART=0/4 /tmp/v/bin/python render.py IMAGES 288 6        # prévisualisation, une image sur deux (les autres : flux optique)
    ./rendu_mac.sh /Applications/Blender.app/Contents/MacOS/Blender IMAGES 32        # version finale, carte graphique du Mac
    ./rendu_mac_nuit.sh BLENDER IMAGES 32 DOSSIER 390 630        # la même chose, en attendant d'abord la fin d'un autre calcul
    for p in 0 1 2; do PART=$p/3 python3 compose.py IMAGES MONTAGE & done; wait
    python3 sound.py SON && ./montage.sh MONTAGE SON/mix.wav sortie.mp4

La fenêtre filmée doit être la même version que le moteur (5.2.3 ici : Blender d'Ubuntu dans un chroot, car download.blender.org est bloqué dans le cloud).
Si la caméra change entre 10,7 et 13,2 s, refilmer `inside veins` : la vue 3D de Blender y est superposée au pixel près à l'image calculée.

## Temps mesurés
Mac d'Intech (M1 Pro, Blender 5.3.1, Metal), 1080 × 1920, 32 échantillons : pétale seul 7,7 s, rose blanche 16 s, passage au cristal 35 s, plan large 38 s, rose ouverte 92 s (171 s à 64 échantillons, sans différence visible). `flow.need` évite de calculer ce que la fenêtre de Blender cache (37 images entières, moitié basse de 215 autres). Vidéo finale : **6 h 40 pour 713 images à 32 échantillons**, 33,6 s par image en moyenne.
Cloud (4 cœurs), prévisualisation 288 × 512 à 6 échantillons, 4 calculs à 1 fil : 4 s par image en blanc, 25 à 40 s en cristal, soit 40 min pour 414 images.
Le flux optique (une image sur deux) déchire les images où des pétales apparaissent ou disparaissent : calculer toutes les images de 81 à 115 et de 223 à 263.
Transport des images : H.265 4:4:4 10 bits, crf 12, 64 Mo pour 713 images ; décodage avec `in_color_matrix=bt601`. Montage complet : 1 min dans le cloud.
Pièges : OpenCV ne lisse les traits (LINE_AA) que sur des images 8 bits ; les nervures ne se voient sur le pétale blanc que si l'épaisseur se creuse nettement autour d'elles (attribut `vd`).
