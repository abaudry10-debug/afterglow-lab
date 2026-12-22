# extra-55-T-hold-b — « Holding B NEVER caught a Pokémon. » (Gaming Myths #2)

24,0 s, 1080×1920, 30 i/s, boucle (Pixel relance une balle, elle retombe à la place de celle de l'image 0). Fichier : `export/extra-55-T-hold-b.mp4`.
Demande de l'auteur (21/12) : « Go fais quelque chose de beau et toujours dans le but de faire de vues ». Sujet proposé par Claude, validé.

## Ce que le clip affirme, et d'où ça vient
- **La touche B n'est jamais lue pendant la capture, et le résultat est décidé avant l'animation du lancer.** Lu dans le code désassemblé de
  Pokémon Rouge et Bleu (`pret/pokered`, `engine/items/item_effects.asm`, `ItemUseBall`) : le jeu tire ses nombres, range « capturé / raté » et le nombre
  de secousses dans `wPokeBallAnimData`, puis seulement lance l'animation (`TOSS_ANIM`). Aucune lecture de la manette dans cette routine.
- **Aucune touche ne change le taux de capture** : aussi écrit par Kotaku (article sur ce mythe). Calcul détaillé : Dragonfly Cave (« Gen I capture »).
- **Le mythe** : maintenir B (ou Bas + B, ou appuyer en rythme) aiderait à capturer.

## Ce qui est simulé
- La vraie formule, dans `plan.js` : Poké Ball, taux de capture 255 (le plus facile), PV pleins, sans statut → 86 chances sur 256, soit 33,6 %.
  L'étiquette « rolled 201, needed 85 or less » vient de ce calcul (201 est un exemple de tirage raté).
- 10 000 lancers de chaque côté, même calcul des deux côtés : **3 343 captures avec B, 3 344 sans**.
- **La suite de tirages a été choisie** pour que B mène au début (40 à 30 après 100 lancers) et que la fin soit serrée. Avec une suite quelconque, l'écart final
  reste sous 1,5 point dans 95 % des cas (mesuré sur 399 suites). C'est dit dans la description YouTube ; ne pas présenter l'avance de B comme typique.
- La créature, la balle (nervures dorées, fermoir étoilé) et les sons sont des dessins à nous : aucune image ni musique du jeu.

## Pourquoi cette forme
- Mythe que presque tout joueur a pratiqué, compris en 1 s, jeu nommé en haut dès l'image 0. La balle tremble à 0,35 s, s'ouvre à 1,55 s.
- Aucune coupe : un seul mouvement de caméra monte de la balle aux 20 000 balles, puis redescend. L'avance de B crée le doute, l'égalité (12,75 s) le lève,
  la deuxième moitié explique pourquoi (balle au ralenti qui porte déjà son résultat).
- **Hypothèse testée** : un mythe vécu + un duel de compteurs dont l'écart fond garde ≥ 85 % à mi-vidéo et perd ≤ 15 points entre 4 et 7 s.

## Fichiers
`plan.js` (formule, tirages, déroulé, caméra) · `world.js` (géométrie en code) · `engine.js` (WebGL2 : carte de lumière additive des balles capturées,
ombres de lune, herbe, halo, profondeur de champ) · `ui.js` (textes) · `clip/` (tournage, son, montage).

## Refaire le clip
    node hold-b/clip/render.cjs 4 1.5     # ~20 min, reprend là où il s'est arrêté (vider film/hold-b/frames après un changement)
    node hold-b/clip/make-clip.mjs        # son + montage → export/
Son écrit en code (120 BPM, la mineur) : boîte à musique, montée avec les lancers (chaque capture tinte, à gauche avec B, à droite sans), silence avant l'égalité.
Pas écouté par Claude (vérifié par mesures).
