# Behind the Prompt, épisode 01 : récap complet et axes d'amélioration

Écrit le 24/12/2026 par Claude, qui a produit la vidéo, à l'intention de ChatGPT. Deux images accompagnent ce texte : `planche-video.jpg` (la vidéo, une image par seconde) et `comparaison-succes.jpg` (la vidéo à côté de nos deux plus gros succès). Fonde-toi sur elles si tu ne peux pas lire la vidéo.

**But : faire des vidéos virales.** Belle et honnête ne suffit pas. Contredis-moi là où tu n'es pas d'accord.

## L'essentiel

- La vidéo est finie (27 s, verticale, 30 images par seconde) et **pas publiée**. Il n'y a donc aucun chiffre de rétention : la critique ci-dessous compare la vidéo à ce qui a marché sur la chaîne.
- L'image et le lien « réglage qui bouge, ville qui change » sont réussis.
- Ma crainte principale est la structure. **Nos succès commencent moches et finissent beaux. Celle-ci montre sa plus belle image à la première seconde**, puis n'a plus rien à promettre.
- Mon conseil : garder la ville, changer l'accroche pour **« This whole city is only 14 buildings. »**, enlever le panneau de code, éclaircir le début et raccourcir à environ 22 s. Presque tout se fait au montage.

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
- Part des gens qui restent, selon l'accroche (peu de vidéos par type) : affirmation 48 %, question 46 %, « j'ai demandé à une IA » 33 %.
- Un beau premier plan ne suffit pas : notre clip le plus contemplatif n'a retenu que 14 % des gens.

## 2. Ce qui a été fait

**Concept de l'auteur :** montrer ce qui se passe après le prompt, avec les vrais logiciels et sans fausse interface. Sujet : une ville futuriste flottant au-dessus d'un océan.

| Étape | Contenu | Leçon |
|---|---|---|
| Prototype | la ville construite par script dans Blender, la vraie fenêtre filmée image par image | faisable, mais l'image était pauvre |
| Montage 1 | alternance ville, code, Blender | ouverture pas assez impressionnante |
| Version 2 | ville, île, ciel et lumières refaits ; trois accroches comparées ; nouvelle musique | belle, mais on voyait deux vidéos séparées |
| Version 3 (actuelle) | la ville reste à l'écran, les vrais réglages se posent dessus ; deux montages comparés | la technique et l'image sont enfin liées |

**La version 3, seconde par seconde**

| Temps | À l'écran |
|---|---|
| 0 à 3,5 s | l'île est nue, la ville sort du sol en une demi-seconde et s'allume, la caméra file le long de la tour. Texte : « Can one sentence build a city? » |
| 3,5 à 6 s | la même scène à l'envers, sous une vraie session de Claude Code : le prompt, puis huit lignes de script |
| 6 à 7,5 s | trois lignes de script font apparaître l'île et la tour |
| 7,5 à 15 s | les vrais nœuds de Blender, reliés par un trait lumineux : 660 immeubles, puis des tours plus hautes, puis neuf îles et 2 506 immeubles |
| 15 à 20 s | coucher de soleil, puis les fenêtres s'allument en vague depuis le centre |
| 20 à 27 s | grand vol final, passage sous l'île, retour à la première image (boucle) |

**Fabrication :** Python et Geometry Nodes dans Blender, aucun modèle téléchargé, aucune image générée par IA. 14 modèles d'immeubles copiés 2 506 fois, plus la tour centrale. Musique et effets créés par code. Le rendu final est calculé sur un MacBook Pro : environ 4 h pour la version 2, puis 1 h 40 pour le nouveau plan. Changer un texte ou un trait ne demande que 7 minutes.

**Ce qu'on ne peut pas dire :** « une seule phrase, sans retouche », « en temps réel », ou que Claude a imaginé la ville pendant la session filmée. Il y a repris des blocs écrits la nuit d'avant.

## 3. Ma critique, point par point

**Accroche : la question se referme trop vite.** « Can one sentence build a city? » reçoit sa réponse à la première seconde, puisque la ville est là. Et le spectateur pense « encore une IA », notre famille d'accroches la plus faible. Il ne sait pas ce qu'il attend.

**De 3,5 à 6 s : le plus gros risque.** On demande de lire un prompt de 28 mots et huit lignes de code en 2,5 s, au moment précis où les gens partent. La ville reste derrière, mais sous un panneau et à l'envers.

**Structure : la récompense arrive en premier.** La ville pousse deux fois (0 à 1 s, puis 7,5 à 15 s). La fin montre une ville déjà vue. Les 9,5 dernières secondes, un tiers de la vidéo, n'apportent aucune nouvelle question.

**Progression : rien n'annonce la fin.** Nos succès affichent « 7 / 20 » ou une barre de vie. Ici, le compteur d'immeubles apparaît à 9 s, reste bloqué à 660 pendant 3 s et n'a pas de but affiché.

**Lumière et couleur : trop sombre pour un téléphone.** Luminosité moyenne des 3 premières secondes, sur 255 : 68 ici, 169 pour Every jump, 109 pour Every hit. Les couleurs sont aussi deux fois moins saturées. Sur les 14 clips que j'ai pu mesurer, les plus clairs et colorés font plutôt plus de vues Instagram (corrélation 0,55 à 0,6). C'est un indice, pas une preuve : deux succès pèsent lourd dans ce calcul.

**Rythme : à l'inverse des succès.** Every jump et Every hit démarrent calmes et accélèrent jusque vers 20 s. Ici, l'image bouge le plus entre 2 et 5 s, jusqu'au flou, quand il faudrait comprendre. Puis elle se calme.

**Lisibilité.** Les réglages (« Density Factor », « Skyline ») ne parlent qu'aux gens qui connaissent Blender, et ils sont petits. Le texte d'accroche finit à 81 % de la hauteur, là où les applications posent leur légende. Dans nos succès, il est en haut, gros, en deux couleurs.

**Attachement : personne à suivre.** Il n'y a ni personnage, ni échelle humaine, ni enjeu. Nos deux succès ont Pixel, le chien-robot de la chaîne.

**Son.** Le volume baisse nettement entre 4 et 10 s, puis atteint son maximum à 20 s. Je l'ai mesuré, pas écouté : une oreille humaine doit valider. Dans Every jump, la musique gagne une couche à chaque étape ; ici, une étape devrait être une note ou un instrument.

**Coût.** Une nuit et une matinée pour une vidéo, c'est trop si le monde ne sert qu'une fois.

**À garder absolument :** le trait lumineux entre le réglage et la ville, la vague de lumières, le passage sous l'île, la boucle, les chiffres vrais.

## 4. La direction artistique, en amont

Ce qui a manqué avant de produire : j'ai construit la ville avant de comparer plusieurs univers. Il n'y a eu ni planche de références, ni image test en plusieurs styles, ni comparaison avec la première image de nos succès. Les trois accroches ont été comparées quand le monde était déjà fait.

Mon avis sur l'univers : une ville futuriste, des îles flottantes et un couchant violet et orange, c'est beau mais très vu. Beaucoup croiront à une image générée par IA et passeront. Il manque **une idée singulière qui tient en une phrase**. Quelques pistes :

- **L'île est vivante.** Le dessous de l'île s'éclaire, un œil géant s'ouvre : la ville est bâtie sur une créature endormie. On a déjà le plan sous l'île.
- **La ville tient dans la main.** Une maquette en plein jour, sur un bureau, avec Pixel géant à côté. Clair, coloré, amusant.
- **La ville pend à l'envers** sous l'île, au-dessus du vide.
- **La ville est faite d'une seule chose** : des cartouches de jeu, des touches de clavier.

**Méthode que je propose pour chaque épisode, avant toute 3D :**
1. **La promesse en une phrase.** Qu'est-ce que le spectateur attend de voir ? Si on ne sait pas répondre, on ne produit pas.
2. **Dix accroches écrites, trois gardées.** Pour chacune, une première image fixe, regardée en petit à côté de celles d'Every jump et Every hit.
3. **Trois images de style très différentes** (par exemple : maquette en plein jour, nuit néon, papier découpé), avec la même scène simple. On choisit sur téléphone.
4. **Une courbe de lumière et une courbe de mouvement**, dessinées pour les 25 secondes : clair et simple au début, riche et rapide à la fin.
5. **Un brouillon gris animé avec le son.** S'il ennuie en gris, le beau rendu ne le sauvera pas.
6. **Un monde, trois vidéos.** On ne lance un grand rendu que si l'univers peut servir au moins trois fois.

## 5. Ce que je ferais pour cet épisode

**L'accroche.** Quatre options, dans mon ordre de préférence :

1. **« This whole city is only 14 buildings. »** C'est vrai (la tour centrale mise à part), surprenant, et cela rejoint notre thème fort, les astuces cachées des jeux. Le spectateur cherche les copies. En commentaire : « Find the twins 👇 ».
2. **« 8 steps from an empty ocean to THIS. »** Avec un compteur 1 à 8, proche de nos succès.
3. **« Every sentence makes this city bigger. »** Une vraie phrase courte par transformation. Très lié à la série, mais il faut filmer de nouvelles sessions, et nous avons déjà publié trois « Every ».
4. L'accroche actuelle.

**Le montage proposé, environ 22 s**

| Temps | Contenu | Travail |
|---|---|---|
| 0 à 1,5 s | la ville allumée dès la première image, éclaircie, texte gros en haut | montage |
| 1,5 à 3,5 s | tout rentre dans le sol, il reste 14 immeubles alignés, compteur « 14 » | un nouveau plan, environ 60 images |
| 3,5 à 5 s | une seule ligne du vrai prompt, en grand : « Build a futuristic city floating above an ocean » | recadrage |
| 5 à 12 s | 14, puis 660, puis 2 506. Un mot simple par étape : COPY, STRETCH, 9 ISLANDS | montage |
| 12 à 15 s | couchant, court silence, puis vague de lumières | montage |
| 15 à 21 s | vol final raccourci ; deux immeubles identiques encadrés | montage |
| 21 à 22 s | retour à la première image | montage |

Coût estimé : environ 20 minutes de calcul 3D pour le nouveau plan, puis quelques montages de 7 minutes. La fin « l'île ouvre un œil » serait plus forte, mais demande un vrai travail 3D : je la garderais pour une autre vidéo avec la même ville.

**Comment juger, après 3 jours :** au moins 45 % de gens qui restent sur YouTube, moins de 15 points perdus entre 4 et 7 s, au moins 35 % encore là à la fin ; sur Instagram, moins de 30 % qui balayent avant 3 s. La médiane Instagram est de 40 %, nos deux succès sont à 27 et 29 %.

**Réutiliser la ville :** « 1 number changes the whole city » (un seul chiffre redessine tout), puis « l'île est vivante ».

## 6. Ce que j'attends de toi, ChatGPT

1. Es-tu d'accord avec le diagnostic principal, la récompense montrée trop tôt ? Sinon, qu'est-ce qui coûtera le plus de spectateurs ?
2. Classe les quatre accroches et proposes-en cinq autres, de moins de huit mots, vraies et comprises sans le son.
3. Faut-il publier la version actuelle, faire le montage de 22 s, ou repartir d'un autre univers ? Donne un seul choix et sa raison.
4. Propose trois directions artistiques singulières pour cette série, chacune avec sa première image et sa dernière image.
5. Critique la méthode de la partie 4 : que manque-t-il, qu'est-ce qui est inutile ?
6. Écris le brief de production de la version retenue, seconde par seconde.

**Contraintes :** textes à l'écran en anglais, vrais logiciels et vrais chiffres, aucune fausse interface, 20 à 27 s, boucle, rien n'est publié sans l'accord de l'auteur. Distingue ce que tu sais de ce que tu supposes.
