# extra-64-A-exact-ai : « This AI does EXACTLY what you say. »

24 s, 1080×1920, 30 i/s. Fichier : `export/extra-64-A-exact-ai.mp4`.
Concept de Claude, demandé « plus tourné développement de jeu avec l'IA » et validé par l'auteur le 23/12, avec sa consigne : montrer de belles parties techniques, **pas de code à l'écran**.

## Le principe
Une IA construit un jeu en prenant chaque consigne au pied de la lettre. Un seul plan : la caméra fait le tour de Pixel pendant qu'il court.

| Temps | Consigne | Ce qu'on voit se construire | Le gag |
|---|---|---|---|
| 0 s | Make the dog bigger. | maquette grise, poignées d'échelle, ×1,8 → ×3,3 → ×6 | il écrase le décor |
| 3,9 s | Make it easier. | boîtes de collision, 10 → 0 | il ne reste qu'une ligne vide |
| 7,5 s | Make it beautiful. | fil de fer → volumes → matières → lumière | aucun : le grand moment visuel |
| 11,7 s | Remove the bugs. | contours de sélection, 15 → 0 | ce sont les papillons |
| 14,4 s | Make it realistic. | squelette → muscles → pelage (85 000 poils) | un vrai chien fait la sieste |
| 18,7 s | Make it impossible to lose. | cinq vitres | WAYS TO LOSE 0, WAYS TO PLAY 0 |
| 22 s | Undo everything. | tout le clip se rembobine jusqu'à l'image 0 | boucle |

Fin : « It heard your words. / Not what you meant. »

## Ce qu'il ne faut pas affirmer
- **Les gags sont écrits par nous.** Ce ne sont pas des réponses obtenues d'une IA ; aucun outil ne transforme un jeu ainsi en direct. Ne pas écrire « I asked AI to… » ni « real prompts ».
- Vrai : le monde, les personnages, l'animation, la musique et les bruitages sont écrits en code avec Claude ; les images 3D sont calculées par Blender (Cycles).
- Vrai et utile : suivre la lettre d'une consigne plutôt que l'intention est un problème connu en IA (« specification gaming »).

## Hypothèse testée
Une suite de consignes dont on devine la bêtise retient comme une escalade : perte 4→7 s ≤ 15 points (C4), rétention à mi-vidéo ≥ 80 %, plus de commentaires que la médiane (les gens proposent leur consigne). Risque : du texte à lire (A1) ; la 1re blague se comprend sans lire.

## Fichiers
`plan.py` (consignes, course, caméra, tous les temps) → `plan.json`, `plan.data.js` · `dog.py` (Pixel jouet, squelette, vrai chien) · `scene.py` (monde, matières, étapes de construction) · `render.py` (Blender) · `overlay.js` / `overlay.html` (consigne, contours, textes) · `clip/` (habillage, son, montage).

## Refaire le clip
    python3 -m venv /tmp/b/v && /tmp/b/v/bin/pip install bpy scipy scikit-image
    /tmp/b/v/bin/python exact-ai/plan.py                                      # après tout changement de plan.py
    /tmp/b/v/bin/python exact-ai/render.py film/exact-ai/3d 720 5 1 0/2 &     # deux moitiés en parallèle,
    /tmp/b/v/bin/python exact-ai/render.py film/exact-ai/3d 720 5 1 1/2       # ~3 h 30 sans carte graphique, reprend où il s'est arrêté
    node exact-ai/clip/compose.cjs                                            # habillage, ~2 min
    node exact-ai/clip/make-clip.mjs                                          # son + montage → export/
Brouillon : largeur 324, 4 échantillons, une image sur 4 (~5 min), puis `compose.cjs 4 4 DOSSIER`. Images 3D en 720×1280 agrandies, habillage en pleine définition.
