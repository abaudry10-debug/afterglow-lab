# The Last Spark, version 4 (Behind the Prompt, épisode 02)

**État : prévisualisation, en attente de la validation d'alex. Pas encore de clip final.** But : garder l'image de la version 3 et montrer comment elle est faite, avec le vrai Godot, en grand et lisible sur téléphone. Identifiant : `extra-69-A-last-spark-v4`.

Les versions 2 (`../last-spark/`) et 3 (`../last-spark-v3/`) restent intactes. Rien ici n'en dépend, sauf les prises de la version 3 que la prévisualisation réutilise.

## Trois compositions
| | Ce qu'on voit | Le lien montré |
|---|---|---|
| **A** | le jeu plein cadre (75 %), l'inspecteur de Godot en grand (25 %) | la valeur du curseur Forest est le rayon de l'onde, en mètres ; un trait relie le curseur au bord de l'onde |
| **B** | le code du shader au-dessus (44 %), le lagon au-dessous (56 %) | trois lignes de `water.gdshader` sont en commentaire ; on les réactive une à une, l'eau reprend sa couleur, ses vagues, sa lumière |
| **C** | la caméra recule : le jeu est dans la vue 3D de Godot, avec l'arbre des nœuds et l'inspecteur | dans l'éditeur, le curseur Forest réveille vraiment la forêt : ramené à 0 elle dort, remonté elle s'éveille |

Logo de Godot (`video/images/godot.png`) : Andrea Calabró, licence CC BY 4.0.

Ce qui est vrai : chaque pixel de Godot vient d'une capture de l'éditeur ; le curseur, le code et la vue 3D changent réellement (réglés par un script, pas à la souris). Pendant la partie, c'est l'étincelle qui lance l'onde ; l'inspecteur de la composition A est photographié ensuite, aux valeurs de la prise. Ajoutés au montage : textes, logo, traits de lumière, surlignages, mètres affichés dans le monde.

## Refaire la prévisualisation
    cd video
    python3 apercu_captures.py PRISES CAPTURES       # écrit les consignes de tournage de l'éditeur (A, B, C)
    export POLICE=18
    bash editor.sh CAPTURES/A.json CAPTURES/A 2600x2000 3 420
    bash editor.sh CAPTURES/B.json CAPTURES/B 3500x2200 3 520
    for p in 0 1 2; do bash editor.sh CAPTURES/C$p.json CAPTURES/C$p 1500x2667 2 360; done
    bash lagoon.sh CAPTURES/lagoon 1080x1200 0:0:34 1:28:64 2:58:94 3:88:135
    python3 son_apercu.py SON_V3 CAPTURES/apercu.wav
    python3 apercu.py PRISES CAPTURES apercu.mp4 --son CAPTURES/apercu.wav
    python3 apercu.py PRISES CAPTURES IMAGES --stills 0.6,2.6,4.8,5.8,9.4,10.4

Tout ce qui suit vient de la version 3 et reste valable.

## Jouer
Versions prêtes pour Windows, macOS et Linux (livrées avec le clip, pas dans le dépôt). Il faut une carte graphique Vulkan, Metal ou Direct3D 12.
- **macOS** : décompresser, clic droit sur l'application > Ouvrir (elle n'est pas signée). Si macOS refuse encore : Réglages Système > Confidentialité et sécurité > Ouvrir quand même.
- **Windows** : `TheLastSpark.exe`. **Linux** : `./TheLastSpark.x86_64`.

| Touche | Action |
|---|---|
| WASD ou flèches, souris, Espace | marcher, regarder, sauter |
| E | donner l'étincelle à une source |
| R | à la fin, rendormir le monde et rejouer |
| Échap | libérer la souris |

## Ce que je veux changer, et où
| Je veux changer… | Fichier | À relancer |
|---|---|---|
| un texte, sa taille, sa couleur, la durée d'un plan | `video/timeline.py` | `edit.py` (3 min) ; `music.py` aussi si les instants bougent |
| la force du fil de fer, le curseur, le compteur | `video/timeline.py` (WIRE, TOOLS), `video/edit.py` | `edit.py` |
| une caméra, un trajet du robot | `game/tools/takes.gd` | `film.sh` pour cette prise seule, `ui.sh` si c'est `bloom`, `tide` ou `ember`, puis `edit.py` |
| une couleur, une lueur | `game/materials/*.tres` (dans Godot) | les prises concernées |
| le ciel, la lumière, la brume, l'aube | `game/scripts/atmosphere.gd`, `game/shaders/sky.gdshader` | les prises concernées |
| la vitesse des vagues | `game/scripts/waves.gd` (START, BOOST) | toutes les prises |
| la place d'un arbre, d'un galet, d'une ruine | à la main dans `game/scenes/main.tscn`, ou `game/tools/build.gd` | les prises concernées |
| un modèle | `blender/assets.py`, ou `blender/sources/*.blend` | étape 1 ci-dessous |
| la musique, un bruitage | `video/music.py` | `music.py`, puis `edit.py` |

**Attention** : `tools/build.gd` réécrit `main.tscn` et les matières. Choisir : soit on retouche à la main dans Godot, soit on passe par ce fichier.

Dans la scène, le nœud **WavePreview** a quatre curseurs (Forest, Water, Stone, Dawn) : ils réveillent le monde directement dans l'éditeur. Ce sont eux qu'on voit dans le clip.

## Relancer les rendus
Outils : Godot 4.8, Blender 4.0 ou plus, Python 3 (numpy, scipy, numba, opencv, pillow), ffmpeg, police Inter. `film.sh` et `ui.sh` utilisent `xvfb-run` (Linux) ; sur Mac ou Windows, lancer la commande `godot` qu'ils contiennent.

    # 1. modèles puis scène (seulement si un modèle ou build.gd a changé)
    cd blender && blender -b -P assets.py -- ../game/models && cd ../game
    godot --headless --import && godot --headless res://tools/build.tscn
    # 2. tests, sans écran : une partie complète, puis « rejouer »
    godot --headless --fixed-fps 60 res://scenes/main.tscn -- --take=playthrough
    godot --headless --fixed-fps 60 res://scenes/main.tscn -- --take=replay
    # 3. prises du jeu : chaque plan est indépendant (bloom, tide, ember, heart, dawn)
    cd ../video
    bash film.sh RUSHES                              # tout, 1080x1920
    bash film.sh RUSHES "tide"                       # un seul plan
    PASSES=beauty bash film.sh RUSHES "tide"         # l'image seule, sans fil de fer ni masque
    bash film.sh BROUILLON "tide" 540x960 2          # brouillon : une image sur deux
    # 4. vrai inspecteur de Godot, aux valeurs de chaque prise
    bash ui.sh RUSHES "bloom tide ember"
    # 5. nombre de plantes réveillées selon le rayon (une fois ; pas en --headless)
    godot --path ../game --script res://tools/count.gd -- RUSHES/census.json
    # 6. musique, puis montage
    python3 music.py SON
    python3 edit.py RUSHES extra-69-A-last-spark-v3.mp4 --son SON/mix.wav
    python3 edit.py RUSHES IMAGES --stills 0,2.2,7,11,15.2,18,21     # images de contrôle
    # 7. versions jouables (modèles d'export Godot 4.8 installés)
    cd ../game && mkdir -p ../build/{linux,windows,macos}; for p in Linux Windows macOS; do godot --headless --export-release $p; done

Donner des chemins complets pour RUSHES et SON. Sans carte graphique : 8 à 9 s par image et par processus en 1080x1920, donc environ 1 h pour toutes les prises avec 4 cœurs. Avec une carte graphique, quelques minutes.

**Remonter sans refilmer** : les prises sont livrées en MP4 dans `rushes/`, avec les données de caméra. `bash rushes.sh MP4 RUSHES` les redécoupe en images, puis étape 6.

## Où sont les choses
| Dossier | Contenu |
|---|---|
| `game/scenes`, `game/props` | la scène et ses éléments (sources, Cœur, robot, galets, arbres, ruines) |
| `game/scripts` | `robot.gd`, `source.gd`, `pebble.gd`, `heart.gd`, `world.gd` (progression), `waves.gd` (état du monde), `atmosphere.gd` (ciel et lumière), `garden.gd` et `scatter_layer.gd` (végétation), `land.gd` (terrain) |
| `game/shaders` | tous lisent `life.gdshaderinc` : c'est là que « endormi » devient « réveillé » |
| `game/tools` | `build.gd` (assemble la scène), `takes.gd` (les plans), `director.gd` (les filme), `count.gd` |
| `game/addons/film` | photographie le vrai inspecteur ; ne fait rien en temps normal |
| `blender` | `assets.py` + `kit.py` fabriquent les modèles ; `sources/*.blend` pour les ouvrir à la main |
| `video` | minutage, tournage, montage, musique, sons du jeu |

**L'idée technique** : quatre cercles grandissent dans le monde, un par source plus le Cœur. Les shaders et les scripts lisent le même rayon. Quand le cercle passe, la plante s'ouvre, le galet ouvre les yeux, la pierre s'éclaire, le ciel suit.
