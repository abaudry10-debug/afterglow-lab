# Version « outils » de l'épisode 01 (24 s)

L'auteur a écarté la version « cinéma » (`../v5/`) : il ne restait que le visuel, plus aucun outil de conception. Ici, la vraie fenêtre de Blender est à l'écran dès la première image et chaque réglage montré change la ville. Les versions précédentes sont intactes.

Proposition (trois compositions, extrait de 12 s) acceptée par l'auteur le 24/12 (« Oui, en mélangeant A, B et C »). **Vidéo complète montée le 24/12, à valider, non publiée.** Aucune image de la ville n'a été recalculée : `system/` (v3), `wave/` et `finale/` (v2), `v4/designs/` et `v4/ids/` (v4) sont réutilisées. Voir `RAPPORT.md` et `PUBLICATION.md`.

- `flow6.py` : le minutage, et d'où vient l'image de chaque instant (partagé par la capture, le montage et le son)
- `studio6.py`, `run6.sh` : la fenêtre de Blender 4.0.2 (éditeur de nœuds en grand, ou vue 3D plein écran)
- `vue6.py` : la vue 3D posée exactement sur la caméra du film (longueur focale x 2,0834, décalage de 4 pixels corrigé au montage)
- `film6.py` : filme chaque geste, image par image, aux valeurs de `../v3/flow.py`
- `edit6.py` : le montage (A panneau, B deux zones, C bascule)

- `music6.py` : musique et effets ; `verifier6.py` : contrôles ; `monter6.sh` : encodage

    R=/chemin/rushes      # avec system/ wave/ finale/ v4/designs v4/ids
    ./run6.sh 0; for g in densite courbe iles soleil; do DISPLAY=:80 PORT=7788 FB=/tmp/fb0 python3 film6.py $R/v6 $g; done
    ./run6.sh 1 vue; export DISPLAY=:81 PORT=7789 FB=/tmp/fb1; python3 film6.py $R/v6 vue 13 15.1; python3 film6.py $R/v6 plein 0 2.2 2.5 4.8 16.4 18.4 19.5 21.3 21.2 24      # 20 min ; se partage entre plusieurs fenêtres (run6.sh 3 vue, 4 vue…)
    ./run6.sh 2 "" liste; DISPLAY=:82 PORT=7790 FB=/tmp/fb2 python3 film6.py $R/v6 liste
    python3 music6.py $R/v6/son; python3 edit6.py $R - 0 24 $R/v6/final; ./monter6.sh $R/v6/final $R/v6/son/mix.wav video.mp4; python3 verifier6.py video.mp4 $R

Refaire un seul moment : `python3 edit6.py $R - T0 T1 $R/v6/final`, puis `monter6.sh`.

