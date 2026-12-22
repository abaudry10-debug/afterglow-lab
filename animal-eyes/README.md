# extra-57-T-animal-eyes — « Your dog sees this game like THIS. »

24,0 s, 1080×1920, 30 i/s, boucle. Fichier : `export/extra-57-T-animal-eyes.mp4`.
Demande de l'auteur (22/12) : un clip « plus visuel ». Concept proposé par Claude, validé (« Allez »).

## Le clip
Un seul monde (vallée d'automne, coquelicots, champs rayés), un seul mouvement de caméra, six regards. Le monde est dessiné une fois par image ;
seule la « traduction » change. Chaque changement a la forme de l'œil : ligne, pupille ronde, facettes, fente, douze bandes, œil humain.
Le fil : la balle rouge de Pixel (perdue pour le chien, confondue avec une balle orange par la crevette-mante, retrouvée par toi).

## Ce que le clip affirme, et d'où ça vient (vérifié le 22/12)
- **Chien : pas de rouge, du bleu et du jaune.** Deux types de cônes (429 et 555 nm), vision proche d'un humain daltonien rouge-vert ; il voit aussi
  4 à 8 fois moins de détails (PMC5717654). « No red » = il ne distingue pas le rouge : l'objet reste visible, en brun-jaune sombre.
- **Aigle : 2× plus net.** Aigle d'Australie, 140 cycles par degré, contre environ 60 pour nous (étude de Duke, 2018, phys.org). Pas « 8× », chiffre courant mais non retenu.
- **Abeille : ultraviolet.** Récepteurs à 344, 436 et 544 nm (PMC4035557) ; des fleurs jaunes comme le bouton d'or ont un centre sombre et des
  motifs visibles seulement en ultraviolet, autour du nectar (Wikipédia, « Nectar guide »).
- **Pit viper : chaleur.** Seuls les crotales et cousins, certains boas et pythons en sont capables, d'où « PIT VIPER » et pas « SNAKE ». Image très floue en vrai (Wikipédia, « Infrared sensing in snakes »).
- **Crevette-mante : 12 capteurs de couleur, moins bonne que nous pour distinguer deux couleurs.** Elle échoue sous 15 à 25 nm d'écart, un humain distingue environ 5 nm
  (Thoen et al., Science 2014, d'après National Geographic).

## Ce qui est interprété (écrit à l'écran et dans la description)
- L'ultraviolet et la chaleur sont invisibles pour nous : couleurs choisies (UV → bleu, bleu → vert, vert → rouge ; chaleur → violet à blanc), verdure assombrie.
- La vue de la crevette-mante (couleurs éclatantes, puis douze aplats) est une image de l'idée, pas une simulation : personne ne sait ce qu'elle perçoit.
- La vision en facettes de l'abeille n'est qu'une transition ; son image réelle est bien plus floue. La chaleur est montrée plus nette que ce qu'un serpent perçoit.
- Aigle : le flou « With your eyes… » est accentué pour se lire sur un téléphone ; l'écart réel est d'environ 2×.
- Chien : moyenne de deux simulations de daltonisme (protan et deutan), un peu floutée.

## Pourquoi cette forme
- Première image : l'écran coupé en deux, « YOU / YOUR DOG », compris sans son. La même image continue ensuite (enseignement C4).
- **Hypothèse testée** : un même monde qui se transforme à chaque étape, sans coupe, avec une surprise gardée pour la fin (la crevette-mante), garde ≥ 80 % à mi-vidéo.

## Fichiers
`plan.js` (course, caméra, yeux, transitions) · `world.js` (géométrie en code) · `engine.js` (WebGL2 : deux images par rendu, lumière visible et « invisible » ; `FS_EYES` = les yeux)
· `ui.js` (textes ; emojis Noto Color Emoji, licence libre) · `clip/` (tournage, son, montage).

## Refaire le clip
    node animal-eyes/clip/render.cjs 4 1.5     # ~22 min, reprend là où il s'est arrêté (vider film/animal-eyes/frames après un changement)
    node animal-eyes/clip/make-clip.mjs        # son + montage → export/
Son écrit en code (120 BPM, ré majeur) : le même thème rejoué par chaque animal. Pas écouté par Claude (vérifié par mesures).
