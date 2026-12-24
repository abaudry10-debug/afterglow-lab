# The Last Spark, version 3 (Behind the Prompt, épisode 02)

« 3 SPARKS TO WAKE THIS WORLD. » Un petit monde extraterrestre endormi, un robot, trois sources, un Cœur. Vrai jeu Godot 4.8, modèles faits dans Blender, clip vertical de 22,5 s monté à partir de prises du jeu. Identifiant : `extra-69-A-last-spark-v3`.

La version 2 reste intacte dans `../last-spark/`. Rien ici n'en dépend.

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
