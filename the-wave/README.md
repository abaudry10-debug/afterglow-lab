# The Wave (Behind the Prompt, épisode 03, extra-71-A)

Une vague de 13 m naît d'une mer calme et frappe une côte rocheuse. On voit d'abord ses courbes en lignes de lumière, puis l'eau monte les remplir pendant qu'un vrai réglage de Blender passe de 0 à 1.

**État (25/12)** : direction B choisie par l'auteur, accroches et storyboard écrits, prototype de 7 s livré (210 images, 4 h 20 de calcul dans le cloud). La production (25 s) attend la validation du prototype. Rien n'est publié.
Concept, dix accroches et storyboard : https://claude.ai/artifact/Efo8PdjgySEHTef2LyeAMp

## Ce qui est vrai à l'écran

- **La vague** est un vrai arbre Geometry Nodes nommé « The Wave » (`wave.py`). Le curseur *Wave* filmé est celui de cet arbre, et la valeur affichée est celle qui a calculé l'image (`plan.py` est lu par le rendu, le montage et le son).
- **Le nœud** est filmé dans la vraie fenêtre de Blender (`tools_ui/node.py`, 101 valeurs), puis détouré.
- **Les lignes de lumière** sont le même arbre appliqué à quelques lignes, avec *Wave* = 1. Le profil blanc et ses points carrés sont les vrais points de contrôle des courbes de `profiles.py`, projetés avec la caméra du rendu (`track.py`).
- **Ce n'est pas une simulation de fluide** : la forme est sculptée par des courbes, la petite houle vient d'un spectre océanique (transformée de Fourier), les gouttes suivent une trajectoire calculée (vitesse, gravité, âge). Ne jamais écrire « simulation ».
- Ajouté au montage : le texte, le trait vert, la pose du nœud sur l'image.

## Fichiers

| Fichier | Rôle |
|---|---|
| `params/base.json`, `A.json`, `B.json`, `C.json` | **tous les réglages** : hauteur, position, forme, clapot, écume, lumière, caméra, couleurs, détails de la côte, embruns ; A, B et C ne contiennent que leurs différences |
| `plan.py` | minutage du prototype : curseur, caméra, lignes, écume, textes |
| `profiles.py`, `wave.py`, `spectrum.py` | les six profils de la vague, l'arbre Geometry Nodes, la houle |
| `water.py`, `seafloor.py` | matière de l'eau (épaisseur traversée par le soleil, écume, fond visible), plan de la crique |
| `coast.py`, `sky.py`, `clouds.py` | falaises, rochers, phare, herbe ; ciel ; nuages calculés d'avance (`cache/`) |
| `spray.py`, `ribs.py` | gouttes, brume, eau blanche ; lignes de lumière |
| `scene.py`, `render.py` | assemble la scène ; calcule les images (reprend où il s'est arrêté) |
| `tools_ui/`, `captures/` | capture du vrai nœud ; ses 101 images détourées ; positions à l'écran |
| `overlay.py`, `grade.py`, `compose.py` | textes et nœud, étalonnage, habillage final |
| `clip/sound.py`, `clip/montage.sh` | son écrit en code, assemblage vidéo |

## Refaire une image ou le prototype

Dans le cloud : `python3 -m venv v && v/bin/pip install bpy scipy numba scikit-image pillow opencv-python-headless`.
Sur le Mac, rien à installer : Blender 5.3.1 suffit pour les images 3D.

```sh
python scene.py B test.png 540 12 1                      # une image ; on peut changer un réglage : wave.height=15 light.sun_elev=12
python render.py B images 720 8 1                        # toutes les images 3D (STEP=3 : une sur trois ; LIMIT=530 : s'arrête après 530 s)
./rendu_mac.sh B ../images/prototype-B 1080 16 1         # sur le Mac
python track.py B                                        # positions de la vague à l'écran, à refaire si plan.py ou les réglages changent
python compose.py images composees                       # habillage (ajouter 3 si une image sur trois)
python clip/sound.py son.wav && clip/montage.sh composees son.wav prototype.mp4
python save_blend.py B 5.4 the-wave-B.blend              # projet Blender à ouvrir à la main
```

Refaire la capture du nœud (Blender avec fenêtre, sous Xvfb) : voir l'en-tête de `tools_ui/node.py`.

## Temps mesurés

| Machine | Réglage | Par image |
|---|---|---|
| Mac d'Intech (M1 Pro) | 1080 × 1920, 32 échantillons | 109 s (A), 113 s (B), 174 s (C) |
| Cloud (4 cœurs) | 720 × 1280, 8 échantillons | 46 s (mer calme) à 120 s (vague et embruns) |
| Cloud | 270 × 480, 5 échantillons | 10 à 15 s |

La mémoire est le point faible du Mac (8 à 9 Go par calcul) : une seule scène à la fois.

## À corriger pour la version de 25 s

- Deux ou trois lignes de lumière traînent sur l'eau, en bas à droite, entre 4,6 et 5,3 s : arrêter les lignes les plus proches de la caméra avant le creux de la vague.
- Le prototype est calculé en 720 × 1280 puis agrandi ; la version finale doit l'être en 1080 × 1920.
