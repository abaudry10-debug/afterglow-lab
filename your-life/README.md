# extra-62-A-your-life : « Your life, as a video game. »

26,4 s, 1080×1920, 30 i/s, boucle (image et son). Fichier : `export/extra-62-A-your-life.mp4`.
Concept proposé par Claude, validé par l'auteur le 23/12, après « This world DOUBLES every second » jugé « un peu trop niche » : ici le sujet est la vie de celui qui regarde.

## Le principe
- **Le niveau est l'âge.** Une seule marche, sans coupe, de 1 à 80 ans, derrière un personnage neutre : seule l'écharpe jaune ne change jamais.
- **Le monde grandit avec lui** : dessin d'enfant au crayon, puis peinture, puis image réaliste.
- Les étapes : le chiot (5), le vélo et les amis (12), les parents qui s'arrêtent et font signe (18), la ville sous la pluie (21), deux parapluies qui deviennent un seul (26), l'enfant (36), puis les saisons et les années qui accélèrent (▶▶ ×2, ×4, ×8).
- Niveau 80, au sommet de la colline : tout s'arrête, on se retourne, et **toute la vie est là, reliée par un fil de lumière** jusqu'au dessin d'enfant. « Which level are you? »
- NEW GAME + : un bébé fait son premier pas, le crayon redessine le monde, niveau 1. Dernière image = première image.
- **Aucune mort montrée**, fin lumineuse (choix volontaire).

## Hypothèse testée
Un compteur que chacun compare à son âge (« et moi, j'en suis où ? ») garde mieux le milieu de vidéo qu'une liste d'améliorations (`every-jump`) et fait commenter : chacun a une réponse à la question.
À comparer au même âge : rétention à 9,6 s (l'adieu des parents), à 15,6 s, à 21 s (niveau 80), et surtout **partages et commentaires pour 1 000 vues**.
Risques annoncés : pas de jeu connu nommé ; 26,4 s, plus long que nos derniers clips ; l'émotion se joue dans la 2e moitié, donc tout dépend des 8 premières secondes.

## Fichiers
`plan.js` (âges, marche, caméra, chemin, textes du jeu) · `people.js` (personnages sculptés en code, âge continu, vélo, chien, parapluie) · `cast.js` (qui est là, quand) · `world.js` (maison, arbres, ville, collines) · `shaders.js` (matières, ciel, passage crayon → peinture → réaliste) · `gl.js` (outils, repris de every-bounce) · `engine.js` (lumières, passes, particules) · `ui.js` (textes) · `clip/` (tournage, son, montage).

## Refaire le clip
    node your-life/clip/render.cjs 4 1.5     # ~23 min, reprend là où il s'est arrêté (vider film/your-life/frames après un changement)
    node your-life/clip/make-clip.mjs        # son + montage → export/
Une image seule : `index.html?t=21.5`. Mélodie originale, son entièrement synthétisé. Son pas écouté par Claude (vérifié par mesures).
