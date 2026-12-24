# The Last Spark (Behind the Prompt, épisode 02)

Un petit monde extraterrestre endormi, un robot, trois sources d'énergie, un Cœur. Vrai jeu Godot 4.8, modèles faits dans Blender, clip vertical de 27 s monté à partir de vraies prises de jeu et de vraies captures d'éditeur. Identifiant du clip : `extra-69-A-last-spark`.

## Jouer
Versions prêtes : Windows, macOS, Linux (livrées avec le clip, pas dans le dépôt). Une carte graphique compatible Vulkan, Metal ou Direct3D 12 est nécessaire.
- **macOS** : décompresser, puis clic droit sur l'application > Ouvrir (elle n'est pas signée par un compte développeur Apple). Si macOS refuse encore : Réglages Système > Confidentialité et sécurité > Ouvrir quand même.
- **Windows** : lancer `TheLastSpark.exe` (SmartScreen peut demander une confirmation). **Linux** : `./TheLastSpark.x86_64`.

| Touche | Action |
|---|---|
| WASD ou flèches | marcher |
| souris | regarder |
| Espace | sauter |
| E | donner l'étincelle à une source |
| Échap | libérer la souris |

But : réveiller les trois sources (le cristal, le puits, le disque solaire), puis rejoindre le Cœur. Une partie dure une à deux minutes.

## Ouvrir le projet
1. Installer Godot 4.8 (version standard). 2. Importer `game/project.godot`. 3. F5 pour jouer.
Dans la scène `scenes/main.tscn`, le nœud **WavePreview** a quatre curseurs (bloom, tide, ember, dawn) : ils réveillent le monde directement dans l'éditeur.

## Où sont les choses
| Dossier | Contenu |
|---|---|
| `game/scenes`, `game/props` | la scène principale et les éléments réutilisables (sources, Cœur, robot, arbres, ruines) |
| `game/scripts` | le jeu : `robot.gd`, `camera_rig.gd`, `source.gd`, `world.gd` (progression), `waves.gd` (état du monde), `heart.gd`, `garden.gd` et `scatter_layer.gd` (végétation), `land.gd` (terrain) |
| `game/shaders` | plantes, cristaux, pierre, sol, eau, ciel, lignes d'énergie ; tous lisent `life.gdshaderinc` |
| `game/tools` | `build.gd` (assemble la scène depuis les modèles), `takes.gd` et `director.gd` (prises du film, test du niveau), `count.gd` |
| `game/addons/film` | filme la vraie fenêtre de l'éditeur ; ne fait rien en temps normal |
| `blender` | `assets.py` + `kit.py` fabriquent les modèles ; `sources/*.blend` pour les ouvrir à la main |
| `video` | minutage, montage, musique, sons du jeu, capture de Claude Code |

**L'idée technique** : quatre cercles grandissent dans le monde, un par source plus le Cœur. Les shaders et les scripts lisent le même rayon : quand le cercle passe, la plante s'allume, la pierre s'éclaire, l'eau change, la lumière suit.

## Modifier
- Densité, taille, regroupement des plantes : nœud `Garden`, tableau `Layers`. Vitesse et saut du robot : nœud `Robot`. Vitesse des vagues : `world.gd`. Couleurs : `game/materials`.
- Déplacer un élément : à la main dans la scène, ou dans `tools/build.gd`. **Attention** : relancer `build.tscn` réécrit `main.tscn` et efface les retouches faites à la main.

## Tout refaire
    # modèles (Blender 4.0 ou plus), puis scène
    cd blender && blender -b -P assets.py -- ../game/models && cd ../game
    godot --headless --import && godot --headless res://tools/build.tscn
    # test : le niveau entier est joué au clavier et à la souris, sans écran
    godot --headless --fixed-fps 60 res://scenes/main.tscn -- --take=playthrough
    # sons du jeu ; versions jouables (modèles d'export Godot 4.8 installés)
    python3 ../video/game_audio.py
    mkdir -p ../build/{linux,windows,macos}; for p in Linux Windows macOS; do godot --headless --export-release $p; done
    # film : prises de jeu (hook, tide, ember, heart), éditeur (build, shader, particles, script), Claude Code
    godot --fixed-fps 30 --resolution 1080x1920 res://scenes/main.tscn -- --take=hook --out=RUSHES/hook
    FILM=build FILM_OUT=RUSHES/ed_build godot -e --fixed-fps 60 --resolution 1080x1920 res://scenes/main.tscn   # dans une copie du projet
    node ../video/replay.cjs ../video/captures/claude-code-session.jsonl RUSHES/cc
    # montage (numpy, scipy, numba, opencv, pillow, ffmpeg ; polices Inter et JetBrains Mono)
    cd ../video && python3 music.py SON && python3 edit.py RUSHES extra-69-A-last-spark.mp4 --son SON/mix.wav --plantes 17336
Les dossiers de sortie doivent exister. Images de contrôle : ajouter `--stills 0.5,4,9,16,24` (la sortie est alors un dossier).

## Fichiers livrés avec le clip (hors dépôt)
Dossier `clips/extra-69-A-last-spark/` des fichiers du projet : le MP4 final, `versions-jouables/`, `rushes/` (prises de jeu et captures d'éditeur), `son/` (musique, effets, mélange), `projet/` (tout le code source, modèles et scènes en un seul zip).
Pour remonter sans refilmer : extraire les MP4 de `rushes/` en images `%04d.jpg` à partir de 0000 dans les dossiers `hook`, `tide`, `ember`, `heart`, `ed_build`, `ed_shader`, `ed_particles`, puis `ed_script` (images fournies) et `cc` (`replay.cjs`).
