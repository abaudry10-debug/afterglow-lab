# Version « cinéma » (24 s), révision du 24/12

« 2,506 buildings. 14 designs. », brief de l'auteur : une caméra qui laisse admirer la ville, une première image qui donne envie sans lire. Les versions précédentes (`v2/`, `v3/`, `v4/`) ne sont pas modifiées ; celle-ci réutilise leur ville, leurs matières et leurs lumières.

État : **prévisualisation basse résolution envoyée, calcul final en attente de l'accord de l'auteur.**
Analyse, accroches comparées, chiffres : https://claude.ai/artifact/2tF6ZVhShpRm15ez9jujYY

- `flow5.py` : mise en scène partagée (plans, caméra, moments de chaque modèle)
- `tree5.py` : croissance réglable modèle par modèle dans les Geometry Nodes
- `shots5.py` : rendu (`--ids` : quel modèle est chaque immeuble ; `--camera quartier|lumieres` : accroches B et C de `hooks5.py`)
- `edit5.py` : montage ; `music5.py` : son ; `verifier5.py` et `chiffres.json` : comptage dans Blender ; `compte5.json` : immeubles debout image par image
- `rendu_mac.sh` : calcul final sur le Mac d'Intech, par plan entier (choix de l'auteur, 24/12 au soir) ; `rendu_pc.cmd` : la même chose pour le PC Windows, non utilisé

Prévisualisation : `python shots5.py film 0 24 30 6 3`, `python shots5.py ids 0 18.5 30 1 3 --ids`, puis `python edit5.py DOSSIER sortie.mp4 --son mix.wav`.
Final : 100 %, 24 échantillons, toutes les images.
