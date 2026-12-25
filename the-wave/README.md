# The Wave (Behind the Prompt, épisode 03, extra-71-A)

Une vague de 13 m naît d'une mer calme et frappe une côte rocheuse. On voit d'abord ses courbes en lignes de lumière, puis l'eau monte les remplir pendant qu'un vrai réglage de Blender passe de 0 à 1.

**État (25/12)** : direction B et prototype de 7 s validés par l'auteur (« Valider, avec plus de Blender à l'écran »). **Version finale de 25 s livrée le 25/12 dans la nuit**, à valider par l'auteur (`version-finale/` dans les fichiers du projet). Rien n'est publié.
Concept, dix accroches et storyboard : https://claude.ai/artifact/Efo8PdjgySEHTef2LyeAMp

## Ce qui est vrai à l'écran

- **La vague** est un vrai arbre Geometry Nodes nommé « The Wave » (`wave.py`). Le curseur *Wave* filmé est celui de cet arbre, et la valeur affichée est celle qui a calculé l’image (`film.py` est lu par le rendu, le montage et le son).
- **La vue 3D en fil de fer** est la vraie fenêtre de Blender (`tools_ui/view.py`), filmée avec les mêmes arbres, les mêmes valeurs et la même caméra que l'image finale : les deux se superposent au pixel près. Seule la version de Blender diffère (4.0.2 pour la capture, 5.3.1 pour le calcul) et le maillage y est allégé.
- **Les autres réglages filmés** agissent aussi vraiment : *Relief* de l'arbre « Rock layers » (falaises), *Sun Elevation* du nœud Sky Texture, *Chop* et *Foam* de « The Wave ».
- **Le nœud** est filmé dans la vraie fenêtre de Blender (`tools_ui/node.py`, 101 valeurs), puis détouré.
- **Les lignes de lumière** sont le même arbre appliqué à quelques lignes, avec *Wave* = 1. Le profil blanc et ses points carrés sont les vrais points de contrôle des courbes de `profiles.py`, projetés avec la caméra du rendu (`track.py`).
- **Ce n'est pas une simulation de fluide** : la forme est sculptée par des courbes, la petite houle vient d'un spectre océanique (transformée de Fourier), les gouttes suivent une trajectoire calculée (vitesse, gravité, âge). Ne jamais écrire « simulation ».
- Ajouté au montage : les textes, les traits verts et jaunes, la ligne de lumière entre les deux images, la pose des nœuds sur l'image. Les quatre lignes de texte résument la demande, ce n'est pas la copie d'un prompt.

## Fichiers

| Fichier | Rôle |
|---|---|
| `params/base.json`, `A.json`, `B.json`, `C.json` | **tous les réglages** : hauteur, position, forme, clapot, écume, lumière, caméra, couleurs, détails de la côte, embruns ; A, B et C ne contiennent que leurs différences |
| `film.py` | **tout le minutage du film de 25 s** : réglages, soleil, caméra, passages dans Blender, textes ; lu par le calcul, les captures, le montage et le son |
| `plan.py`, `compose.py`, `clip/sound.py` | les mêmes pour le prototype de 7 s (images telles que livrées : commit 110c8ba) |
| `profiles.py`, `wave.py`, `spectrum.py` | les six profils de la vague, l'arbre Geometry Nodes, la houle |
| `water.py`, `seafloor.py` | matière de l'eau (épaisseur traversée par le soleil, écume, fond visible), plan de la crique |
| `coast.py`, `sky.py`, `clouds.py` | falaises, rochers, phare, herbe ; ciel ; nuages calculés d'avance (`cache/`) |
| `spray.py`, `ribs.py` | gouttes, brume, eau blanche ; lignes de lumière |
| `scene.py`, `render.py` | assemble la scène ; calcule les images (reprend où il s'est arrêté) |
| `tools_ui/`, `captures/` | capture des vrais nœuds et de la vraie vue 3D ; nœuds détourés, valeur par valeur ; positions à l'écran |
| `overlay.py`, `grade.py`, `edit.py` | textes et nœuds, étalonnage, habillage du film |
| `clip/music.py`, `clip/montage.sh` | bande-son écrite en code, assemblage vidéo |

## Refaire une image ou le prototype

Dans le cloud : `python3 -m venv v && v/bin/pip install bpy scipy numba scikit-image pillow opencv-python-headless`.
Sur le Mac, rien à installer : Blender 5.3.1 suffit pour les images 3D.

```sh
python scene.py B test.png 540 12 1                      # une image ; on peut changer un réglage : wave.height=15 light.sun_elev=12
python render.py B images 720 8 1                        # toutes les images 3D du film (PLAN=plan : le prototype ; STEP=3 : une sur trois ; LIMIT=530 : s'arrête après 530 s)
./rendu_mac.sh B ../images/prototype-B 1080 16 1         # sur le Mac
python track.py B                                        # positions de la vague à l'écran, à refaire si film.py ou les réglages changent
python edit.py images vues composees                     # habillage (ajouter 3 si une image sur trois) ; vues = captures de tools_ui/view.py
python clip/music.py son.wav && clip/montage.sh composees son.wav the-wave.mp4 25 20
python save_blend.py B 5.4 the-wave-B.blend              # projet Blender à ouvrir à la main
python save_film.py the-wave-film.blend                  # projet du film, réglages, caméra et soleil animés
```

Refaire les captures (Blender avec fenêtre, sous Xvfb) : voir l'en-tête de `tools_ui/node.py` et de `tools_ui/view.py`.

## Temps mesurés

| Machine | Réglage | Par image |
|---|---|---|
| Mac d'Intech (M1 Pro) | 1080 × 1920, 32 échantillons | 109 s (A), 113 s (B), 174 s (C) |
| Mac d'Intech, film complet | 1080 × 1920, 16 échantillons | 730 images en 9 h 45, soit 48 s en moyenne |
| Cloud (4 cœurs) | 720 × 1280, 8 échantillons | 46 s (mer calme) à 120 s (vague et embruns) |
| Cloud | 270 × 480, 5 échantillons | 10 à 15 s |

La mémoire est le point faible du Mac (8 à 9 Go par calcul) : une seule scène à la fois.

## Refaire le montage sans rien recalculer

Les 681 images 3D finales sont gardées dans les fichiers du projet, `clips/extra-71-A-the-wave/film/sources/images-calculees/` : douze morceaux H.265 (`t00.mp4` à `t11.mp4`, 4:4:4 10 bits, plage complète, bt709), à la suite dans l'ordre des images. Les images 95 à 163 n'existent pas : la vue Blender couvre tout l'écran à ce moment-là (`film.hidden`). Les captures de la vue Blender sont dans `film/sources/vues-blender.tar`, le son dans `film/sources/film.wav`.

```sh
ffmpeg -i t00.mp4 -vf "scale=in_color_matrix=bt709:in_range=pc:out_range=pc:flags=accurate_rnd+full_chroma_int,format=rgb24" d00/%03d.png   # puis renommer avec les numéros de [f for f in range(750) if not film.hidden(f/30)]
for k in 0 1 2 3; do python edit.py images vues composees 1 $k/4 & done; wait                                                        # 2 min 30 sur 4 cœurs
```
