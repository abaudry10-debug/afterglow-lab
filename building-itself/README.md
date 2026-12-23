# extra-67-A-building-itself : « This video is building itself. »

28,8 s, 1080×1920, 30 i/s, boucle. Fichier : `export/extra-67-A-building-itself.mp4`.
Idée de l'auteur (« ce qui se passe entre le prompt et le rendu »), concept validé le 23/12 : une petite ville posée sur une boîte à musique ; **chaque outil ajoute une couche à l'image et un instrument à la musique**.

| Temps | Outil | Ce qu'on voit | L'instrument |
|---|---|---|---|
| 0 s | le prompt | il se tape, ses lettres deviennent la première lumière | touches, nappe |
| 1,8 s | Thinking | les mots tissent des liens | un cœur |
| 3,6 s | Code | une galaxie : une étoile par ligne de code du clip | cliquetis |
| 6 s | Terrain | les étoiles deviennent une grille, elle se soulève, la pluie creuse | basse, pluie |
| 8,4 s | Sculpting | un cube étiré devient une maison, puis 118 | percussions |
| 10,8 s | Materials | quatre câbles versent la couleur | accords |
| 13,2 s | Piano roll | chaque note allume des fenêtres | boîte à musique |
| 15,6 s | Animation | squelette de Pixel, on tire la courbe, il saute | chant |
| 19,2 s | Rendering | l'image finale se dévoile par carreaux | cordes, chœur |
| 21,6 s | Editing | l'image se range dans la timeline, les roues changent l'ambiance | tout s'étouffe |
| 24 s | — | la ville entière joue la musique complète | tout |
| 26,6 s | — | la caméra recule : tout tient dans la fenêtre du prompt, qui se retape | boucle |

## Ce qui est vrai, ce qui est reconstitué
- **Reconstitué** : les interfaces, la souris, l'ordre des étapes. Ne pas les présenter comme des captures de logiciels ; aucun logiciel n'est nommé.
- **Vrai** : une étoile = une instruction du code du clip (3 221, comptées par `code-lines.mjs`) ; les trois lignes montrées sont dans le code ; l'érosion est calculée avec 36 400 gouttes ; les fenêtres, les picots du cylindre et le son suivent la même partition ; les vignettes de la timeline sont de vraies images du clip.
- Le monde, la musique (mélodie originale) et les bruitages sont écrits en code avec Claude.

## Hypothèse testée
Une image incomplète ET une musique incomplète, avec neuf cases à remplir, gardent mieux le milieu de vidéo qu'une liste (C5) : rétention à mi-vidéo ≥ 80 %, fin ≥ 35 %.
Risques : ouverture sur fond noir avec un texte à lire (A1) ; sujet « outil » plutôt que vécu de joueur (S1).

## Refaire le clip
    node building-itself/code-lines.mjs              # après toute modification du code
    node building-itself/clip/render.cjs 4 1.5       # 864 images, ~8 min, reprend où il s'est arrêté
    node building-itself/clip/make-clip.mjs          # son + montage → export/
Une image : `index.html?t=25.4`. `thumbs/` : les vignettes de la timeline (images 1,2 · 3,0 · 4,6 · 7,0 · 9,6 · 12,4 · 14,9 · 18,5 · 20,6 s), à refaire si ces scènes changent.
`plan.js` temps, partition, caméra · `world.js` relief, érosion, ville, boîte · `dog.js` Pixel · `engine.js`, `shaders.js`, `gl.js` rendu WebGL2 (mode atelier et mode rendu) · `ui.js` outils · `clip/` rendu, son, montage.
