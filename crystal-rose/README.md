# The Crystal Rose (extra-72-A-crystal-rose, « Behind the Prompt »)

Un curseur de Blender bouge, la rose change : neuf curseurs mènent d'un pétale plat à une rose de cristal qui éclot. 25 s, 1080 × 1920, 30 images/s, sans voix, boucle.
État : **prévisualisation**. Le calcul final attend l'accord de l'auteur ; rien n'est publié.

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
| 18,9–20,4 s | 8/9 *Amount* 0 → 261 poussières ; la caméra recule et découvre la sculpture | nœud détouré |
| 20,5–25 s | 9/9 *Bloom* 0,5 → 1, plan final, puis la rose se referme sur la première image | nœud détouré, puis plein écran |

## Principe : ce qui est affiché est ce qui calcule l'image
1. `save_blend.py` écrit le fichier `.blend`. `studio.py` l'ouvre dans la **vraie fenêtre** de Blender, `film_ui.py` tire les curseurs, les points et le câble avec la **vraie souris** et relit les valeurs dans Blender (`film/valeurs_*.json`, `film/souris_*.json`).
2. `flow.py` (tout le minutage) remplace les valeurs prévues par ces valeurs relues ; `render.py` calcule la rose avec elles.
3. `compose.py` réunit les deux : fenêtre ou nœud détouré (deux prises, fond noir et fond blanc), flèche posée à la position réelle de la souris, trait de lumière vers la partie qui change, textes.

Ajoutés au montage, donc pas de Blender : la flèche dessinée (la vraie est masquée pendant la prise), l'anneau du clic, les traits de lumière, les textes, le halo.

## Fichiers
`dsl.py` (écrire des nœuds en Python) · `rose_const.py`, `rose.py` (Geometry Nodes : BEND, PETAL MESH, PETAL, VEINS, SPIRAL) · `scene.py` (cristal, métal, cœur, tige, calice à engrenages, feuilles, poussières, lumières, caméra ; styles `ruby`, `opal`, `aurora`) · `flow.py` (minutage) · `studio.py`, `shots.py`, `film.py`, `film_ui.py`, `run.sh` (tournage de l'interface) · `render.py`, `rendu_mac.sh` (images) · `stills.py` (directions artistiques) · `hooks.py` (accroches) · `compose.py` (montage) · `synth.py`, `sound.py` (son) · `save_blend.py` (projet Blender).

## Refaire
    python3 -m venv /tmp/v && /tmp/v/bin/pip install bpy==5.2.3 ; pip install opencv-python-headless pillow scipy numba
    /tmp/v/bin/python save_blend.py rose.blend ruby [cles]          # « cles » : réglages et caméra animés, pour ouvrir et jouer dans Blender
    ./run.sh 0 rose.blend && FB=/tmp/fb0 PORT=7788 DISPLAY=:80 python3 film_ui.py hook petal spiral inside veins crystal core dust bloom
    STEP=2 PART=0/4 /tmp/v/bin/python render.py IMAGES 288 6        # prévisualisation, une image sur deux (les autres : flux optique)
    ./rendu_mac.sh /Applications/Blender.app/Contents/MacOS/Blender IMAGES 32        # version finale, carte graphique du Mac
    for p in 0 1 2; do PART=$p/3 python3 compose.py IMAGES MONTAGE & done; wait
    python3 sound.py SON && ./montage.sh MONTAGE SON/mix.wav sortie.mp4

La fenêtre filmée doit être la même version que le moteur (5.2.3 ici : Blender d'Ubuntu dans un chroot, car download.blender.org est bloqué dans le cloud).
Si la caméra change entre 10,7 et 13,2 s, refilmer `inside veins` : la vue 3D de Blender y est superposée au pixel près à l'image calculée.
