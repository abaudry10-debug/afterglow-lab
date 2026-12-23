# extra-65-T-snake-garden : « Can this snake fill the WHOLE board? »

23,0 s, 1080×1920, 30 i/s, boucle parfaite (image et son). Fichier : `export/extra-65-T-snake-garden.mp4`.
Idée de l'auteur (Snake « avec des graphismes très très poussés », qui donne envie de rester), concept proposé par Claude, validé le 23/12.

## Le principe
- Un dragon-serpent de lumière joue à Snake dans un jardin flottant, la nuit. Le compteur part de 176 cases libres et doit arriver à 0.
- 0 s : gros plan, il passe à ras de sa queue · 1,2 s : 1er fruit · 3,3 s : tout le plateau, le compteur prend la place du titre · 3 à 16 s : il accélère de 5 à 26 cases par seconde, sa couleur se déroule (turquoise → violet → or) et le jardin éclot à chaque fruit · 16,4 s : « 1 square left », tout s'arrête · 17,7 s : « FULL. »
- **La surprise** : les 6 912 écailles se soulèvent et se posent à plat : elles dessinent Pixel (72 × 96 carreaux). Chaque écaille porte déjà un peu de la clarté de son futur carreau pendant la partie. Clin d'œil à 20 s.
- 21 s : le portrait s'envole en commençant par la queue ; il reste un serpent de 16 cases, exactement dans la position du départ.
- **Musique** : « Dans l'antre du roi de la montagne » (Grieg, 1875, domaine public), synthétisée en code. Une croche tous les deux coups du serpent : la musique accélère avec lui.

## Ce qui est vrai, ce qu'il ne faut pas affirmer
- La partie est vraiment jouée (`game.js`) : fruits tirés au hasard sur les cases libres, collisions vérifiées à chaque coup, 256 coups, 23 fruits, 62 virages au dernier moment devant son propre corps.
- C'est un algorithme qui joue (il garde un trajet passant par toutes les cases libres), pas un humain ni une IA qui a appris.
- **La partie a été choisie** parmi des dizaines de milliers de tirages de fruits (`search.mjs`) : courte, pleine de frôlements, et finissant dans la position du départ. Ne pas écrire « first try » ni « random game ».
- Règle maison : le serpent commence à 16 cases et chaque fruit l'allonge de 8 (le dernier de 1).

## Hypothèse testée
Un compte à rebours vers un but que tout le monde comprend (plateau plein) + une récompense cachée à la fin = au moins 80 % à mi-vidéo et 35 % à la fin (S5, C5), avec une image soignée pour les j'aime (S4).

## Fichiers
`game.js` (règles et algorithme) · `search.mjs` (cherche une belle partie) · `plan.js` (tempo, chemin, caméra) · `meshes.js` · `portrait.js` (Pixel de face) · `shaders.js` · `engine.js` · `ui.js` · `clip/` (tournage, son, montage).

## Refaire le clip
    node snake-garden/search.mjs 3 256           # d'autres parties ; reporter graine et tirages dans plan.js (SEED, PICKS)
    node snake-garden/clip/render.cjs 4 1.5      # ~15 min, reprend là où il s'est arrêté (vider film/snake-garden/frames après un changement)
    node snake-garden/clip/make-clip.mjs         # son + montage → export/
Autre portrait à révéler : changer `portrait.js`, rien d'autre. Son pas écouté par Claude (vérifié par mesures).
