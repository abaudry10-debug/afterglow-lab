# extra-58-T-slow-light — « What if light was SLOW? »

24,0 s, 1080×1920, 30 i/s, boucle. Fichier : `export/extra-58-T-slow-light.mp4`.
Idée proposée par Claude le 22/12, choisie par l'auteur (« ensuite fais le clip what if light was slow »).

## Le clip
Une baie de nuit, un village blanc en terrasses, une lampe. La lumière avance à 12 m/s (43 km/h).
1. **0 à 5 s** : Pixel allume la lampe, une bulle de lumière grandit et gravit le village. « 300,000 km/s → 43 km/h ».
2. **5 à 6 s** : la lampe s'éteint, mais sa lumière continue d'éclairer les maisons.
3. **6 à 8,5 s** : trois éclairs, trois bulles rouge, verte et bleue l'une dans l'autre.
4. **8,5 à 12,5 s** : le reflet de Pixel saute une seconde après lui.
5. **13 à 19,4 s** : le jour se lève, Pixel court jusqu'à 98 % de la vitesse de la lumière : bleu devant, rouge et sombre derrière, monde courbé.
6. **19,4 à 24 s** : le vrai soleil. Sa lumière a 8 minutes. S'il disparaissait, on le saurait 8 minutes plus tard. Noir, clic, boucle.

## Ce que le clip affirme, et d'où ça vient (vérifié le 22/12)
- **25 millions de fois plus lente** : 299 792 458 / 12 = 24 982 705.
- **1 seconde de retard au miroir** : Pixel est à 6 m, aller-retour 12 m à 12 m/s.
- **Bleu devant, rouge derrière, plus lumineux devant, espace déformé, objets vus dans le passé** : les effets montrés par le jeu du MIT
  « A Slower Speed of Light » (https://gamelab.mit.edu/games/a-slower-speed-of-light/) ; aberration : Wikipédia, « Relativistic aberration ».
- **8 minutes** : la lumière du Soleil met en moyenne 8 min 20 s ; s'il disparaissait, on ne le remarquerait pas avant (phys.org, avril 2013).

## Ce qui est exact dans l'image
- Chaque point est éclairé avec le retard distance / 12 m/s, pour la lampe, l'air et le soleil. Les ombres portées aussi.
- Pendant la course, chaque sommet du décor passe par la vraie transformation (x' = γ(x + βr)) : la courbure n'est pas un effet dessiné.

## Ce qui est simplifié (« artist's view » à l'écran, et dans la description)
- La caméra voit tout de suite ce qui est éclairé : on n'ajoute pas le trajet de la surface jusqu'à elle, sauf pour le miroir (retard de Pixel).
- L'effet Doppler et l'effet « phare » sont fortement adoucis : à 98 % de la vitesse de la lumière, presque tout sortirait du visible.
- La lampe éclaire plus loin qu'une vraie, et le bord de chaque bulle est renforcé pour se lire. L'air est légèrement brumeux, sinon on ne verrait pas la lumière passer.
- Le lever du soleil est accéléré ; à la fin, l'ombre balaie la baie plus vite que 12 m/s.

## Pourquoi cette forme
- Première image : la bulle de lumière dans le noir et la question, compris sans son. La même image continue et grandit pendant 8 s, sans coupe (C4).
- **Hypothèse testée** : une question « et si… » dont la réponse se voit dès l'image 0, avec un fait réel gardé pour la fin (le Soleil),
  perd ≤ 15 points entre 4 et 7 s et garde ≥ 35 % à la fin (S5).
- Risque connu : le sujet n'est pas un jeu nommé ; il compte sur la curiosité et la beauté, moins forts que la triche sur YouTube (S4).

## Fichiers
`plan.js` (temps, lampe, course, caméra) · `world.js` (baie, village, digue, Pixel) · `engine.js` (WebGL2 : lumière retardée, bulles dans l'air, miroir, relativité)
· `ui.js` (textes) · `clip/` (tournage, son, montage).

## Refaire le clip
    node slow-light/clip/render.cjs 4 1.5     # ~25 min, reprend là où il s'est arrêté (vider film/slow-light/frames après un changement)
    node slow-light/clip/make-clip.mjs        # son + montage → export/
Son écrit en code (120 BPM, la mineur puis do majeur). Pas écouté par Claude (vérifié par mesures).
