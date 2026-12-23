# Behind the Prompt, épisode 01 : « Building a world from a single prompt »

Clip prévu : extra-68-A-prompt-city, 27 s, 1080×1920, 30 i/s. **État : prototype et méthode de tournage prêts, vidéo complète pas encore produite** (étape demandée par l'auteur le 23/12).
Diagnostic, workflow et storyboard : https://claude.ai/artifact/1NrfQSjPZk6tVTcfcnzpWk

## Le principe
Une ville futuriste au-dessus de l'océan, vraiment construite dans Blender par Python et Geometry Nodes, et filmée dans la **vraie fenêtre de Blender** (aucune interface reconstituée).

## Fichiers
- `make_city.py` : le script montré à l'écran, exécuté ligne par ligne pendant le tournage.
- `city.py` : ce qu'il appelle (matières, 8 modèles d'immeubles, arbre Geometry Nodes, ciel, océan, vol final).
- `stages.py` : la mise en scène ; `at(T)` règle la vue, les valeurs et l'éditeur visible à l'instant T.
- `studio.py` : prépare la fenêtre portrait et écoute le pilote. `film.py` : le pilote (souris réelle via xdotool, copie de l'écran image par image).
- `prefs.py` : taille d'interface et écran d'accueil. `run.sh N` : lance l'instance N (une par écran virtuel).

## Refaire
    apt-get install -y blender xdotool imagemagick                 # Blender 4.0.2, dépôt Ubuntu
    blender -b -P prefs.py                                          # une seule fois
    blender -b -P city.py -- ville.blend                            # la scène, à ouvrir dans Blender
    ./run.sh 0 && DISPLAY=:80 PORT=7788 FB=/tmp/fb0 python3 film.py SORTIE 5 8.5
Rendu Cycles : `pip install bpy` (5.3, avec le débruiteur OpenImageDenoise, absent du paquet Ubuntu), puis ouvrir `ville.blend`.

## Ce qui est réel, ce qui ne l'est pas
- Réel : les fenêtres, les nœuds, l'exécution du script, les câbles branchés par événements de souris (le tournage s'arrête si Blender n'a pas créé le lien).
- Changé par script, pas par glissement de souris : densité, courbe, graine, nombre d'îles, ciel.
- Rejoué : la frappe du script (écrit avant). Ajouté : la flèche agrandie, à la position de la vraie souris ; les transitions de croissance.
- Ne pas dire « filmé en temps réel » ni « une seule phrase, sans retouche ».

## Pièges
- `bpy.ops.wm.read_factory_settings` efface les préférences d'interface : vider la scène à la main.
- Changer `show_region_*` sans contexte de fenêtre fait planter Blender (utiliser `temp_override`).
- Tirer un câble : appuyer pile sur la prise puis avancer de quelques pixels, sinon Blender commence une sélection au lasso.
- Attendre la compilation des matières (`is_job_running('SHADER_COMPILATION')`) avant de filmer en vue « Rendered ».
