# Behind the Prompt, épisode 01, version finale (« Can one sentence build a city? »)

Clip extra-68-A-prompt-city, 27 s, 1080×1920, 30 i/s. Le prototype (`../city.py`, `../stages.py`…) et le montage n° 1 (`../cut1*.py`) sont intacts : tout ce qui est ici s'appuie dessus sans les modifier.

## Ouvrir et explorer
Ouvrir `behind-the-prompt-01.blend` (livré avec le clip, Blender 5.3 ou plus). Textures incluses. La ligne de temps porte cinq repères, un par caméra : `hook` (1–150), `wave` (151–225), `reveal` (226–285), `finale` (286–495), `scale` (496–585). Ctrl+F12 recalcule la séquence avec les réglages du rendu final.
L'arbre Geometry Nodes « City » est sur l'objet `City` : densité, courbe `Skyline`, nombre d'îles, progression `Grow` se changent à la main.

## Fichiers
| Fichier | Rôle |
|---|---|
| `make_world.py` | le script montré à l'écran : 7 appels, un par élément du monde |
| `world.py` | ce qu'il appelle : matières, 14 modèles d'immeubles, flèche, île de roche, cascades, arbre Geometry Nodes, ciel, nuages |
| `sky.py`, `to_exr.py` | le ciel : nuages calculés en volume (numba), rangés dans `sky.exr` et `cloud0..3.exr` (déjà fournis) |
| `flight.py` | les caméras et leurs réglages de rendu (Cycles, 28 échantillons, débruiteur, flou de mouvement) |
| `render_final.sh` | tous les plans plein écran à la suite, reprend où il s'est arrêté |
| `hooks.py` | les trois accroches comparées, même étalonnage, même question, même son |
| `studio2.py`, `shots2.py`, `film2.py`, `run2.sh` | les plans filmés dans la vraie fenêtre de Blender |
| `timeline.py` | le minutage, partagé par l'image et le son |
| `edit.py`, `music.py` | le montage et la bande-son |
| `save_blend.py` | fabrique le projet Blender livré |
| `record.py` | enregistre une vraie session de Claude Code (à lancer sur une machine où Claude Code est connecté) |

## Tout refaire
    R=/chemin/rushes
    # 1. plans plein écran : Blender 5.3 avec carte graphique (18 à 23 s par image sur un MacBook Pro M1 Pro, environ 4 h en tout)
    ./render_final.sh /Applications/Blender.app/Contents/MacOS/Blender $R
    # 2. plans d'interface : Blender 4.0.2 sous Linux (apt install blender xdotool), `blender -b -P ../prefs.py` une seule fois
    for c in build:3.6 nodes:6.2 life:2; do k=${c%:*}; CUT=$k ./run2.sh 0; DISPLAY=:80 PORT=7788 FB=/tmp/fb0 python3 film2.py $R/$k 0 ${c#*:} 1; done
    # 3. son puis montage (python3 avec numpy, scipy, numba, pillow, opencv-python-headless ; ffmpeg ; polices Inter et JetBrains Mono)
    python3 music.py son
    python3 edit.py $R extra-68-A-prompt-city.mp4 --son son/mix.wav
Images fixes de contrôle : `python3 edit.py $R dossier --stills 0.1,2,5,12,25`. Un seul plan à refaire : effacer ses images dans `$R/<plan>` et relancer la même commande.

## Accroches comparées
Trois versions de 3 s, même question, même son (`hooks.py`, dossier `accroches/` de la livraison).
| | Ce qu'on voit | Avis |
|---|---|---|
| A, immersion | vol le long de la flèche | la plus rapide, mais la ville est déjà là : rien ne se passe |
| B, échelle | du sommet au grand large | la première image la plus forte ; l'île devient petite et la fin du clip est déjà montrée |
| **C, surprise (retenue)** | l'île nue, la ville sort du sol, s'allume, puis le vol de A | la seule où quelque chose se transforme, et l'image répond à la question |

## Rushes livrés
`rushes/hook.mp4` et `rushes/finale.mp4` contiennent exactement les images du clip. Pour remonter : extraire chaque MP4 dans `<rushes>/<plan>/%04d.png` (`ffmpeg -i X.mp4 -start_number 0 -vf "scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24"`), y ajouter `temps.json` (`python3 -c "import json, timeline; json.dump(timeline.clip_times('hook'), open('temps.json', 'w'))"`, idem pour `finale`), et extraire `interface-blender.tar`.

## Régler
- Changer la ville : `make_world.py` (nombre d'îles, hauteur de la flèche), `SKYLINE`, `CANAL` et les fonctions `low_kit`/`tall_kit` dans `world.py`.
- Changer un mouvement : `KEYS` (le chemin), `HOOK` et `END` (la vitesse), `reveal` (le grand recul) dans `flight.py`.
- Changer un raccord : `SEG` et `MAP` dans `timeline.py` ; la musique suit.

## Pièges
- Dans Blender 4.0, les nuages demandent `blend_method='BLEND'` ; une matière sans brouillard relié s'affiche en noir.
- La capture d'un câble demande toutes les images (pas = 1 à 3) : avec un pas plus grand, Blender ne crée pas le lien et `film2.py` s'arrête.
- Un seul Blender à la fois sur un Mac de 16 Go.
