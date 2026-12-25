# The Last Spark, version 4 (Behind the Prompt, épisode 02)

Le jeu ET la façon dont il est fait, dans la même image : le vrai Godot, en grand, lisible sur téléphone, relié à ce qu'il change. 24,5 s, boucle. Identifiant : `extra-69-A-last-spark-v4`. **Rien n'est publié.**

Mise en page validée par alex le 24/12 au soir (« Alterner A, C et B »). Les versions 2 (`../last-spark/`) et 3 (`../last-spark-v3/`) restent intactes. Ce qui est vrai et ce qui est ajouté : `RAPPORT-DE-PRODUCTION.md`. Textes de publication : `PUBLICATION.md`.

| Temps | Mise en page | Dans Godot | Dans le jeu |
|---|---|---|---|
| 0–4 s | **A** jeu plein cadre, inspecteur en grand | curseur Forest, 0 → 31 m | l'étincelle touche le cristal, la forêt s'ouvre |
| 4–7 s | **C** la caméra recule dans l'éditeur | Forest ramené à 0, puis remonté | la forêt s'endort, puis se réveille, dans la vue 3D |
| 7–12 s | **B** code au-dessus, jeu au-dessous | trois lignes de `water.gdshader` réactivées une à une | l'eau reprend sa couleur, ses vagues, sa lumière |
| 12–15 s | **A** | matière `stone.tres`, couleur Inlay Color | les ruines passent du noir à l'or, au rose, au cyan |
| 15–19 s | **B**, puis plein écran | `heart.gd` : `light_ring`, `sparks += 1`, `if sparks == 3`, `awaken()` | le dernier anneau s'allume, le Cœur s'ouvre |
| 19–24,5 s | **A** | curseur Dawn, puis les quatre | l'aube, la colline qui ouvre les yeux, la touche R, tout se rendort |

Logo de Godot (`video/images/godot.png`) : Andrea Calabró, licence CC BY 4.0.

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
| un texte, sa place, sa couleur, la durée d'une partie | `video/timeline.py` | `edit.py` (4 min) ; `music.py` aussi si les instants bougent |
| la taille d'un panneau, un trait de lumière, un surlignage | `video/edit.py` (une fonction par partie : `forest`, `editor`, `water`, `ruins`, `heart`, `dawn`) | `edit.py` |
| la force du fil de fer | `video/edit.py`, dernier paramètre de `game(...)` | `edit.py` |
| les couleurs des ruines | `game/tools/takes.gd` (`tune` de `ember`) | `prise.sh` pour `ember`, `captures.py`, `captures.sh` pour `R`, `edit.py` |
| les lignes de code montrées | `game/shaders/water.gdshader`, `game/scripts/heart.gd`, puis `video/captures.py` et `video/edit.py` (SHADER, SCRIPT) | `lagoon.sh`, `captures.sh` pour `B` ou `H`, `edit.py` |
| une caméra, un trajet du robot | `game/tools/takes.gd` | `film.sh` pour cette prise seule, `captures.py` + `captures.sh`, puis `edit.py` |
| une couleur, une lueur | `game/materials/*.tres` (dans Godot) | les prises concernées |
| le ciel, la lumière, la brume, l'aube | `game/scripts/atmosphere.gd`, `game/shaders/sky.gdshader` | les prises concernées |
| la vitesse des vagues | `game/scripts/waves.gd` (START, BOOST) | toutes les prises |
| la place d'un arbre, d'un galet, d'une ruine | à la main dans `game/scenes/main.tscn`, ou `game/tools/build.gd` | les prises concernées |
| un modèle | `blender/assets.py`, ou `blender/sources/*.blend` | étape 1 ci-dessous |
| la musique, un bruitage | `video/music.py` | `music.py`, puis `edit.py` |

**Attention** : `tools/build.gd` réécrit `main.tscn` et les matières. Choisir : soit on retouche à la main dans Godot, soit on passe par ce fichier.

Dans la scène, le nœud **WavePreview** a quatre curseurs (Forest, Water, Stone, Dawn) : ils réveillent le monde directement dans l'éditeur. Ce sont eux qu'on voit dans le clip.

## Relancer les rendus
Outils : Godot 4.8, Blender 4.0 ou plus, Python 3 (numpy, scipy, numba, opencv, pillow), ffmpeg, police Inter. Les scripts de tournage utilisent `xvfb-run` (Linux) ; sur Mac ou Windows, lancer la commande `godot` qu'ils contiennent.

    # 1. modèles puis scène (seulement si un modèle ou build.gd a changé)
    cd blender && blender -b -P assets.py -- ../game/models && cd ../game
    godot --headless --import && godot --headless res://tools/build.tscn
    # 2. tests, sans écran : une partie complète, puis « rejouer »
    godot --headless --fixed-fps 60 res://scenes/main.tscn -- --take=playthrough
    godot --headless --fixed-fps 60 res://scenes/main.tscn -- --take=replay
    # 3. prises du jeu : chaque plan est indépendant (bloom, tide, ember, heart, dawn), puis le lagon avec 0, 1, 2 et 3 lignes actives
    cd ../video
    bash film.sh PRISES                              # tout, 1080x1920
    bash film.sh PRISES "ember"                      # un seul plan
    bash prise.sh PRISES ember 39 133                # une partie d'un plan
    bash lagoon.sh CAPTURES/lagoon 1080x1200 0:0:34 1:28:64 2:58:94 3:88:135
    # 4. vrai éditeur Godot, aux valeurs de chaque prise (sur une copie du projet)
    python3 captures.py PRISES CAPTURES              # écrit les consignes
    bash captures.sh CAPTURES                        # tout ; ou seulement "R", "B"…
    # 5. musique, puis montage
    python3 music.py SON
    python3 edit.py PRISES CAPTURES extra-69-A-last-spark-v4.mp4 --son SON/mix.wav
    python3 edit.py PRISES CAPTURES IMAGES --stills 0.6,2.6,5.8,10.4,13.2,16,20        # images de contrôle
    python3 edit.py PRISES CAPTURES essai.mp4 --taille 540 --de 12 --a 15              # une partie, en petit
    # 6. versions jouables (modèles d'export Godot 4.8 installés)
    cd ../game && mkdir -p ../build/{linux,windows,macos}; for p in Linux Windows macOS; do godot --headless --export-release $p; done

Donner des chemins complets. Sans carte graphique : 7 à 9 s par image du jeu et par processus en 1080x1920, 3 à 10 min par capture de l'éditeur. L'éditeur plante parfois au lancement : `editor.sh` le relance.

**Remonter sans refilmer** : les prises et les captures sont livrées en MP4 dans `rushes/` et `captures/`. `bash rushes.sh MP4 DOSSIER` les redécoupe en images, puis étape 5.

## Où sont les choses
| Dossier | Contenu |
|---|---|
| `game/scenes`, `game/props` | la scène et ses éléments (sources, Cœur, robot, galets, arbres, ruines) |
| `game/scripts` | `robot.gd`, `source.gd`, `pebble.gd`, `heart.gd`, `world.gd` (progression), `waves.gd` (état du monde), `atmosphere.gd` (ciel et lumière), `garden.gd` et `scatter_layer.gd` (végétation), `land.gd` (terrain) |
| `game/shaders` | tous lisent `life.gdshaderinc` : c'est là que « endormi » devient « réveillé » |
| `game/tools` | `build.gd` (assemble la scène), `takes.gd` (les plans), `director.gd` (les filme), `count.gd` |
| `game/addons/film` | photographie le vrai éditeur (inspecteur, code, vue 3D) ; ne fait rien en temps normal |
| `blender` | `assets.py` + `kit.py` fabriquent les modèles ; `sources/*.blend` pour les ouvrir à la main |
| `video` | minutage (`timeline.py`), tournage du jeu et de l'éditeur, montage (`edit.py`, `image.py`), musique, sons du jeu |

**L'idée technique** : quatre cercles grandissent dans le monde, un par source plus le Cœur. Les shaders et les scripts lisent le même rayon. Quand le cercle passe, la plante s'ouvre, le galet ouvre les yeux, la pierre s'éclaire, le ciel suit.
