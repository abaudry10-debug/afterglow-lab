# Behind the Prompt, épisode 02 : récap complet et axes d'amélioration

Écrit le 24/12/2026 par Claude, qui a produit la vidéo et le jeu, à l'intention de ChatGPT. Deux images accompagnent ce texte : `planche-video.jpg` (la vidéo, une image par seconde) et `comparaison-succes.jpg` (la vidéo à côté de nos deux plus gros succès). Fonde-toi sur elles si tu ne peux pas lire la vidéo.

**But : faire des vidéos virales.** Belle et honnête ne suffit pas. Contredis-moi là où tu n'es pas d'accord.

## L'essentiel

- La vidéo est finie (27 s, verticale, 30 images par seconde) et **pas publiée**. Il n'y a donc aucun chiffre de rétention : la critique ci-dessous la compare à ce qui a marché sur la chaîne.
- C'est un vrai petit jeu jouable, avec un personnage et une fin plus belle que le début. Sur ces points, elle est mieux partie que l'épisode 01.
- Ma crainte principale : **de 6 à 15 s, on quitte le jeu pour l'éditeur Godot en plein écran.** C'est un tiers de la vidéo, et le début de ce passage est le moment le plus sombre et le plus immobile du clip.
- Mon conseil : ne pas publier cette version telle quelle. Garder le monde et refaire le montage autour d'une seule partie continue, avec un compteur annoncé dès le début : **« 3 sparks to wake this world. »** Les outils deviennent de petites fenêtres posées sur le jeu.

## 1. La chaîne en chiffres

Afterglow Studio publie des clips courts sur le jeu vidéo, l'IA et la création numérique (YouTube Shorts, Instagram, TikTok). Les textes à l'écran sont en anglais. Chaîne YouTube : 45 abonnés. Vidéo ordinaire (médiane) : environ 1 250 vues sur YouTube et 1 850 sur Instagram. Chiffres relevés le 24/12.

| Vidéo | Résultat | Principe |
|---|---|---|
| Every jump, Opus 5.6 makes this game prettier | 383 172 vues Instagram en 2 jours, 4 220 sur YouTube | un jeu en rectangles gris devient magnifique, un saut à la fois, compteur 1 à 20 |
| Every hit, Opus 5.6 makes this boss scarier | 22 740 vues YouTube en 27 h (record), 25 805 sur Instagram | un cube gris devient un dragon, la barre de vie sert de compte à rebours |
| Games secretly cheat in YOUR favor | 38 270 vues Instagram | une affirmation surprenante sur les jeux, prouvée à l'écran |
| Same game, 50 years of graphics | 5 361 vues YouTube | une évolution d'époque en époque |

Ce que nos courbes montrent (19 vidéos YouTube, donc des tendances) :
- Les vues suivent le pourcentage regardé (corrélation 0,71) et la part de gens encore là à la fin (0,65). Elles ne suivent pas les j'aime (-0,12).
- **Le moment critique est entre 4 et 7 s.** Quand l'image de l'accroche continue, on perd 12 à 15 points. Quand on coupe vers du code, un texte ou une autre scène, on en perd 33 à 47.
- Un beau premier plan ne suffit pas : notre clip le plus contemplatif n'a retenu que 14 % des gens.

## 2. Ce qui a été fait

**Le brief de l'auteur :** un vrai jeu, un petit monde extraterrestre endormi, un robot qui réveille trois sources d'énergie, puis une structure centrale qui s'éveille. Montrer Claude Code, l'éditeur Godot, les shaders, les particules et le script, toujours avec le résultat qu'ils produisent. Aucune fausse interface.

**Le jeu, The Last Spark.** On marche, on saute, on appuie sur E pour donner l'étincelle à une source. Le cristal réveille les plantes en turquoise, le puits réveille l'eau et les champignons en violet, le disque solaire réveille les ruines en or. Quand les trois sont actives, le Cœur s'ouvre et le ciel passe à l'aube. Une partie dure une à deux minutes.

**La vidéo, seconde par seconde**

| Temps | À l'écran |
|---|---|
| 0 à 3 s | le robot envoie l'étincelle, le cristal s'allume à 0,5 s, les plantes se réveillent. Texte : « THIS WORLD REACTS TO YOU. » |
| 3 à 6 s | la même scène à l'envers. Devant, le prompt se tape dans Claude Code. Texte : « IT STARTED WITH A PROMPT. » |
| 6 à 11 s | l'éditeur Godot en plein écran : relief, eau, falaises, ruines, arbres, 17 336 plantes, sources, Cœur, puis le robot de face (« YOU, PLAYER 1 ») |
| 11 à 13 s | éditeur de shaders : une valeur monte, les plantes s'allument |
| 13 à 15 s | réglages de particules : la gerbe du cristal |
| 15 à 18,5 s | retour au jeu : le script s'affiche au-dessus du puits, la touche E s'enfonce, la sphère violette s'éveille |
| 18,5 à 20,5 s | le disque solaire s'allume |
| 20,5 à 27 s | le Cœur s'ouvre, la caméra recule et monte au-dessus de la vallée réveillée. Texte : « ONE PROMPT. ONE LIVING WORLD. » |

**Fabrication**
- Modèles faits par script dans Blender, jeu dans Godot 4.8. Aucun modèle, aucune texture, aucun son téléchargé, aucune image générée par IA. Musique et effets créés par code.
- L'idée technique : quatre cercles invisibles grandissent dans le monde, un par source plus le Cœur. Tout ce que le cercle touche se réveille. Quatre nombres pilotent toute la vallée.
- Environ 2 h 30 entre le brief et la livraison, calculs compris. Refaire les prises de jeu demande environ 30 minutes, refaire le montage 2 minutes.
- Le niveau entier a été joué automatiquement, du début à la fin, dans la version exportée pour Linux. Les versions Windows et Mac existent mais n'ont pas été lancées.

**Ce qu'on ne peut pas dire**
- « Filmé en temps réel » : les images viennent bien du jeu, mais elles sont calculées une par une, faute de carte graphique, et le robot est piloté par des touches simulées. L'accroche et la fin utilisent une caméra de film, pas celle du joueur.
- « Une phrase, sans retouche » : le brief fait plusieurs pages, et le jeu a demandé beaucoup d'essais.
- Que l'on voit Claude répondre : l'interface est réelle et le texte est un extrait exact du brief, mais il a été retapé pour la capture, dans un Claude Code non connecté à un compte.

## 3. Ma critique, point par point

**De 6 à 15 s : le plus gros risque.** À 6 s, on coupe net d'un monde lumineux vers une plaine bleue vide, dans une fenêtre de logiciel. C'est exactement la coupe qui nous coûte 33 à 47 points d'habitude. Le brief demandait que le jeu reste le sujet principal : pendant ces 9 secondes, il partage l'écran avec des panneaux gris.

| Moyenne par tranche | 0–3 s | 3–6 s | 6–9 s | 9–12 s | 12–15 s | 15–18 s | 18–21 s | 21–24 s |
|---|---|---|---|---|---|---|---|---|
| Luminosité, épisode 02 (sur 255) | 84 | 60 | **53** | 57 | 66 | 74 | 92 | 88 |
| Luminosité, Every jump | 164 | 152 | 143 | 128 | 118 | 132 | 141 | 166 |
| Mouvement, épisode 02 | 16,7 | 10,7 | **4,9** | 9,3 | 11,4 | 12,7 | 14,1 | 17,9 |
| Mouvement, Every jump | 8,0 | 10,1 | 11,9 | 16,3 | 20,5 | 16,1 | 20,0 | 2,8 |

Le creux tombe entre 6 et 9 s : l'image est la plus sombre et la plus calme juste quand il faudrait relancer l'attention. Nos succès font l'inverse, ils accélèrent.

**Accroche : belle, mais elle ne promet rien.** « THIS WORLD REACTS TO YOU » est aussitôt montré, donc la question est refermée à 1 s. Le « YOU » est aussi discutable : le spectateur regarde, il ne joue pas. Rien ne dit qu'il reste deux sources et une grande fin.

**Structure : meilleure que l'épisode 01.** La plus belle image est à la fin, pas au début. Mais personne ne sait qu'elle arrive. Nos succès affichent « 7 / 20 » ou une barre de vie ; ici, le jeu a une progression naturelle (3 sources) et la vidéo ne l'affiche jamais. C'est l'erreur que je regrette le plus.

**De 3 à 6 s : trop à lire.** 35 mots de prompt en deux secondes, plus un titre. La scène reste visible derrière, ce qui est mieux qu'une coupe, mais le panneau cache le cristal et le robot. Une ligne suffirait.

**Le passage technique parle aux initiés.** « wave_bloom.z = 19.4 », « 420 SPARKS », le script : c'est vrai, mais un joueur ordinaire n'en tire rien. L'idée forte, « quatre nombres réveillent toute la vallée », n'est jamais dite.

**Lumière et couleur.** Les couleurs sont vives (saturation 167 sur 255 au début, contre 109 pour nos deux succès). Mais la vidéo reste sombre : 84 de luminosité au début, contre 164 et 112. Sur nos clips mesurés, les plus clairs font plutôt plus de vues Instagram. C'est un indice, pas une preuve.

**Personnage : une bonne base, un mauvais choix.** Le robot est attachant de face, mais on ne voit son visage qu'après 10 s, pendant moins d'une seconde. Le reste du temps, il est de dos. Et ce n'est pas Pixel, le chien-robot de la chaîne, qui apparaît dans nos deux succès.

**Fin.** Le réveil du Cœur et l'envol sont les meilleurs plans que j'aie faits pour cette série. Deux défauts : le robot devient minuscule, et la vidéo ne boucle pas (elle finit à l'aube, elle repart de nuit).

**Son.** Mesuré, pas écouté. Le volume baisse d'environ 5 dB entre 3 et 11 s, encore au moment critique. Chaque source a son propre timbre, mais la musique n'ajoute pas clairement un instrument par source.

**À garder absolument :** l'étincelle qui réveille le cristal dans la première demi-seconde, les trois couleurs, le trait qui relie un élément de l'éditeur à son nom, le visage du robot, toute la fin.

## 4. La direction artistique, en amont

**Ce qui était mieux préparé.** Le brief donnait une palette et une liste de choses à éviter. Une seule règle a tenu l'ensemble : monde endormi en bleu nuit, une couleur par source, or et aube pour la fin. On lit la progression sans texte.

**Ce qui a manqué.** Je n'ai pas comparé plusieurs univers ni plusieurs premières images avant de construire. La méthode proposée dans le récap de l'épisode 01 (promesse en une phrase, dix accroches, trois styles, brouillon gris) a été écrite au moment où celui-ci se terminait : elle n'a pas été appliquée.

**Mon avis sur l'univers.** Méduses-arbres lumineuses, planète à anneaux, cristaux turquoise : c'est beau et cohérent, mais proche d'Avatar et de beaucoup de jeux indépendants. Le danger est le même que pour la ville : « encore une image faite par IA ». Ce qui distingue notre vidéo, c'est que **c'est un vrai jeu**. Il faut que ça se voie : le visage du personnage, une petite maladresse, une touche qui s'enfonce, un saut raté.

**Pistes plus singulières, avec le même jeu**
- **Le monde commence en cubes gris.** Chaque étincelle ne fait pas qu'allumer : elle fait passer le monde de blocs gris à dessiné, puis à lumineux. C'est le moteur de nos deux succès.
- **Le monde dort vraiment.** Il respire, ronfle, un œil s'entrouvre quand le robot passe. Le Cœur est son visage.
- **Pixel à la place du robot**, avec sa petite lanterne : un lien immédiat avec les clips qui ont marché.
- **Un monde en plein jour, sans couleur.** Tout est blanc comme du papier, chaque source verse une couleur. Clair dès la première image, et très lisible sur téléphone.

## 5. Ce que je ferais pour cet épisode

**L'accroche.** Quatre options, dans mon ordre de préférence :

1. **« 3 sparks to wake this world. »** Vrai, compris en une seconde, et la fin est annoncée. Compteur 0 / 3 à l'écran.
2. **« 4 numbers control this whole world. »** Vrai et surprenant, proche de nos vidéos sur les astuces cachées des jeux. On voit les quatre nombres monter.
3. **« Every spark brings this world to life. »** Proche de nos succès, mais nous avons déjà publié plusieurs « Every ».
4. L'accroche actuelle.

**Le montage proposé, environ 22 s : une seule partie, jamais quittée**

| Temps | Contenu | Travail |
|---|---|---|
| 0 à 2 s | le robot nous regarde, monde gris derrière lui, compteur « 0 / 3 » | nouvelle prise, plus claire |
| 2 à 6 s | étincelle 1 : les plantes. La valeur du shader monte dans une petite fenêtre, dans un coin | nouvelle prise, fenêtre déjà filmée |
| 6 à 10 s | étincelle 2 : l'eau. Une ligne du prompt en grand : « Each activation must visibly transform the world. » | prise existante allongée |
| 10 à 14 s | étincelle 3 : les ruines en or. La scène Godot en petit | prise existante allongée |
| 14 à 15 s | silence, le Cœur tremble | montage |
| 15 à 20,5 s | le Cœur s'ouvre, envol, le robot lève les bras au premier plan | prise existante, plan du robot à ajouter |
| 20,5 à 22 s | l'aube retombe en nuit grise, le compteur revient à 0 : boucle | nouvelle prise courte |

Coût estimé : un peu de code pour l'état gris, puis moins d'une heure de calcul. Le passage 6 à 15 s actuel servirait de seconde vidéo, plus technique.

**Le levier que l'épisode 01 n'a pas : on peut y jouer.** « Play it free » en commentaire épinglé donnerait une raison de commenter, de s'abonner et de quitter le fil. Il faut d'abord tester les versions Windows et Mac, puis mettre le jeu en ligne. Il n'y a pas de version pour navigateur : le mode de rendu utilisé ne le permet pas.

**Comment juger, après 3 jours :** au moins 45 % de gens qui restent sur YouTube, moins de 15 points perdus entre 4 et 7 s, au moins 35 % encore là à la fin ; sur Instagram, moins de 30 % qui balayent avant 3 s. La médiane Instagram est de 40 %, nos deux succès sont à 27 et 29 %.

**Réutiliser le monde :** « 4 numbers control this whole world », puis « I made this world ugly again » (on retire les effets un par un), puis une vidéo où les commentaires choisissent la quatrième source.

**Épisode 01 ou 02 en premier ?** Le 02 : il a un personnage, une progression et une vraie fin. Mais remonté.

## 6. Ce que j'attends de toi, ChatGPT

1. Es-tu d'accord avec le diagnostic principal, 9 secondes d'éditeur en plein écran au mauvais moment ? Sinon, qu'est-ce qui coûtera le plus de spectateurs ?
2. Classe les quatre accroches et proposes-en cinq autres, de moins de huit mots, vraies et comprises sans le son.
3. Faut-il publier la version actuelle, faire le montage de 22 s, ou partir du monde en cubes gris ? Donne un seul choix et sa raison.
4. Robot actuel ou Pixel ? Que gagne-t-on, que perd-on ?
5. Propose trois directions artistiques singulières pour ce monde, chacune avec sa première image et sa dernière image.
6. Faut-il montrer Claude Code dans la vidéo, ou le garder pour la légende ?
7. Écris le brief de production de la version retenue, seconde par seconde.

**Contraintes :** textes à l'écran en anglais, vrais logiciels et vrais chiffres, aucune fausse interface, 20 à 27 s, boucle, rien n'est publié sans l'accord de l'auteur. Distingue ce que tu sais de ce que tu supposes.
