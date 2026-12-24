# Version « outils », proposition du 24/12 au soir

L'auteur a écarté la version « cinéma » (`../v5/`) : il ne restait que le visuel, plus aucun outil de conception. Ici, la vraie fenêtre de Blender est à l'écran dès la première image et chaque réglage montré change la ville. Les versions précédentes sont intactes.

État : **trois compositions et un extrait de 12 s envoyés, en attente du choix de l'auteur.** Aucune image de la ville n'a été recalculée : `system/` (v3) et `wave/` (v2) sont réutilisées.

- `studio6.py`, `run6.sh` : la fenêtre de Blender 4.0.2 (éditeur de nœuds en grand, ou vue 3D plein écran)
- `vue6.py` : la vue 3D posée exactement sur la caméra du film (longueur focale x 2,0834, décalage de 4 pixels corrigé au montage)
- `film6.py` : filme chaque geste, image par image, aux valeurs de `../v3/flow.py`
- `edit6.py` : le montage (A panneau, B deux zones, C bascule)

    R=/chemin/rushes      # avec system/ et wave/
    ./run6.sh 0; for g in densite courbe iles soleil; do DISPLAY=:80 PORT=7788 FB=/tmp/fb0 python3 film6.py $R/v6 $g; done
    ./run6.sh 1 vue; DISPLAY=:81 PORT=7789 FB=/tmp/fb1 python3 film6.py $R/v6 vague .9 2.5      # puis : vue 8.4 9.8, vue 13 15.1
    python3 edit6.py $R extrait.mp4
