# Règles et décisions

Ce qu'on a décidé, pourquoi, et ce qui pourrait le faire changer. Le plus récent en haut de chaque section.

## Règles en vigueur

- **Rythme** (par compte, toutes séries confondues : V Vesper, A « I asked AI… », N Nested, T technique « comment les jeux marchent ») :
  - TikTok et YouTube Shorts : 2 posts/jour au plus — 19h le clip du calendrier, ~12h30 (ou le soir, ≥ 4 h d'écart) un clip en plus.
  - Instagram : jusqu'à 2 Reels/jour tant que le compte est petit (quelques heures d'écart). Pas de pénalité connue ; le seul risque est que deux Reels se partagent le petit public de test (les abonnés). À resserrer si un Reel semble prendre des vues à l'autre.
  - TikTok seulement : un 3e post les jours où la réserve de clips est d'avance (c'est là que le volume rapporte le plus).
  - Données (10/12) : Buffer, 11,4 M posts TikTok : par rapport à 1/semaine, +17 % de vues par post à 2–5/sem., +29 % à 6–10, +34 % à 11+ ; le gain est surtout sur les meilleurs posts, la médiane (~500) ne bouge pas. Buffer, 2,1 M posts Instagram : 10+/sem. = +24 % de portée par post vs 1–2. YouTube : ni limite ni pénalité annoncée ; ce qui est puni, ce sont les reposts et les vidéos trop semblables. Corrélations, pas expériences.
  - À 2/jour on est déjà dans la tranche haute (14/sem.) : au-delà, le gain est faible et le vrai risque est de vider la réserve ou de baisser la qualité.
- **Juger un clip** : sur la part de spectateurs restés et le % regardé (YouTube Studio, TikTok « visionnage complet »), pas sur les vues. Une suite ne se fait que pour un clip nettement au-dessus des autres (×3–5 les vues habituelles ou des « restés » bien meilleurs) ; 2 vidéos ne suffisent pas pour conclure.
- **Son** : le son du jeu, pas de musique tendance par-dessus. Exception : quand le jeu ne fait que de petits bruits espacés (blancs audibles), un fond musical **écrit en code** par nous, bien en dessous et qui s'efface quand le jeu fait un son (`"duck"` dans le montage).
- **Ouverture** : 2 s du moment le plus fort, accroche affichée d'un coup (`"instant": true`), puis le prompt (clips A).
- **Carte de fin** : gardée sur les clips V (elle pousse vers la démo gratuite). Sur les clips A : test sans carte, avec une fin qui boucle.
- **Pas d'accélération** du prompt ni du jeu : préférence de l'auteur : le rythme normal, le prompt doit rester lisible (essayé en v3 du trou noir, refusé).
- **Spoilers** : ne JAMAIS montrer la fin du chapitre 1 (capsule 07, transfert final, carte des orbites) ni Azura.
- **Noms de marques** : pas de « Pong » ni d'autre nom de jeu existant dans les textes.

## Ce que disent les études (recherche du 10/12)

Peu d'études sérieuses : surtout des blogs d'outils qui se citent entre eux. Le plus solide :
- **Ce que les plateformes mesurent (déclaré par elles)** : YouTube Shorts = part de spectateurs qui choisissent de regarder vs balaient, durée moyenne, % regardé, j'aime, sondages ; Instagram (Mosseri, janv. 2025) = temps de visionnage, j'aime par compte touché, partages en message par compte touché (ces derniers comptent un peu plus auprès des non-abonnés).
- **Les premières secondes pèsent le plus** : étude MediaScience pour TikTok (343 personnes, suivi du regard) : 50 % de l'impact d'une pub dans les 2 premières secondes, 90 % de la mémorisation dans les 6 premières. Ce sont des pubs, pas des posts. Mais un gagnant typique n'« explique » son accroche qu'en ~4 s (analyse de 1 111 TikToks gagnants, Riffkit) : il faut capter tout de suite, pas tout dire en 1 s.
- **La durée compte peu** : 176 367 TikToks à 1 000+ j'aime : vues médianes de 58 k à 76 k quelle que soit la durée (Revid). Aucun chiffre sérieux d'une durée idéale pour les Shorts.
- **Le son** : TikTok est pensé avec le son (88 % des utilisateurs le disent important, sondage Nielsen 2020) ; Facebook disait 85 % de vidéos vues sans le son. Viser un clip qui se comprend sans le son ET qui est meilleur avec.
- **Le contenu prime** : dans une étude académique (Ling et al., WebSci 2022, 400 vidéos tendance), les traits du contenu prédisent mieux la viralité que l'algorithme ou la notoriété du compte.
- **Accroche / montée / récompense** : aucune étude trouvée ; c'est une règle d'écriture de créateurs, à prendre comme idée, pas comme preuve.

## Tests en cours

| Test | Comment on juge | Depuis | Résultat |
|---|---|---|---|
| Ouverture directe vs lente | « Restés » YouTube : 50 % avec l'ouverture lente (clip pixel, 9/12) | 9/12 | Musique (ouverture directe) : 27,6 % restés à +8 h, moins bien que le pixel : l'ouverture directe ne suffit pas, la 1re image doit se comprendre **sans le son** (à confirmer sur les clips suivants) |
| Clips A sans carte de fin (boucle) | % regardé > 100 % ; alterner ~5 clips avec / ~5 sans, comparer les moyennes | 9/12 (trou noir v4) | — |

## Historique

- **14/12 (18h30)** — Fait : **extra-26-T-triches-2**, la partie 2 de « Games secretly cheat » (demandée par l'auteur) : le premier tir qui rate exprès, la barre de vie qui ment, la gravité divisée par 2 au sommet du saut, le mode facile secret. Même format et même son que la partie 1 pour que les spectateurs la reconnaissent (pastille PART 2 dès l'image 0). Conseil de publication : la passer **ce soir à la place d'extra-25**, tant que la partie 1 monte encore sur Instagram (une suite marche mieux quand la première est fraîche : règle de créateurs, pas une étude) ; extra-25 et extra-24 glissent à demain. À juger comme la partie 1 : restés, % regardé, et surtout les partages Instagram.
- **15/12 (10h15)** — Repost TikTok des 4 vidéos bloquées depuis le 12/12 (tweet 48, vallée 70, 50 years 87, triches 82) : cas différent de la règle du 10/12, car elles n'ont jamais eu de premier lot sur TikTok. Conseil : oui, mais seulement « 50 years » d'abord (4,7 k YouTube, 55 % regardé sur TikTok) et les triches (27,5 k Instagram) ; une à la fois, pas le même jour qu'un clip neuf, jamais le fichier identique (nouvelle ouverture ou nouveau 1er plan + nouvelle légende), sans supprimer l'original. TikTok écarte du fil Pour toi le contenu « réutilisé » sans changement notable (règles d'éligibilité « Pour toi ») ; que le repost d'un clip à soi marche est un retour de créateurs, pas une étude. Tweet et vallée : non (moins bons partout, la place vaut mieux pour un clip neuf).
- **14/12 (17h45)** — Prochain clip à créer, proposé : **« Games secretly cheat » partie 2** (série T, même format : écran partagé CHEAT OFF / ON, la vraie ligne de code qui change, 4 nouvelles astuces). Raison : la règle « une suite seulement pour un clip ×3–5 au-dessus » est remplie (27,5 k sur Instagram, ~100× un Reel habituel), même si l'écart vient d'Instagram seul (1 909 YouTube, 82 TikTok). Piste n° 2 : un autre « l'IA apprend… » (extra-23 : meilleur départ YouTube et 1re vidéo TikTok > 100 depuis le 12/12). À publier d'abord : la réserve T déjà prête (extra-24 rayons, extra-25 un pixel).
- **14/12 (00h35)** — Instagram passé en compte **Creator** (catégorie liée au jeu vidéo ; plutôt que « Professionnel », pensé pour les boutiques et marques). Les 2 derniers Reels décollent (triches 5 499, 50 years 1 760, contre ~130–330 avant) : Instagram devient le réseau le plus porteur pour les clips beaux + techniques. TikTok : test des triches négatif (78 vues) → blocage du compte confirmé ; on continue de publier normalement, mais on ne juge plus un clip sur ses vues TikTok tant que ça dure.
- **13/12 (nuit)** — Fait : extra-25-T-un-pixel (« Zoom into 1 pixel », choisi par l'auteur dans la 2e liste du soir), construit pour les 5 premières secondes : mouvement dès l'image 0 (la plongée), une question dans l'accroche (« How deep does it go? »), le grossissement qui grimpe à l'écran et une jauge des niveaux, un 1er résultat à 2,6 s (le pixel remplit l'écran) et une nouvelle révélation toutes les ~3 s ensuite. À comparer à extra-21 et extra-24 sur les restés et le % regardé.
- **13/12 (soir)** — L'auteur : le facteur n° 1, c'est la rétention, surtout les 5 premières secondes. Proposé : chaque clip ouvre sur du mouvement dès l'image 0, une question à parier (« lequel gagne ? ») ou un contraste avant/après, une progression visible (compteur, barre) et un 1er petit résultat avant 3 s. Clips prêts qui suivent déjà ce modèle, à tester : extra-11 (« Which one survives? ») et extra-12 (« Same map. 3 algorithms. »). Idées nouvelles : course d'algorithmes de tri qui reconstituent un coucher de soleil, zoom fractal infini en boucle.
- **13/12** — Ce qui marche dans « 50 years » (extra-21), selon l'auteur : un beau visuel dès la 1re image, puis une évolution à observer qui garde le spectateur. Il veut d'autres idées sur ce modèle, plus tech et très belles (la 1re liste ne l'a pas convaincu). Fait : extra-24-T-rayons (un vrai rendu par lancer de rayons qui passe du bruit à l'image propre pendant qu'un compteur monte). À comparer à extra-21 sur les restés et le % regardé : si les deux tiennent, ce modèle (beau + évolution visible) devient la base des clips T.

- **12/12 (14h44)** — Bilan à 3 jours : 7 vidéos YouTube, 4 683 vues, 7 abonnés. Chaque Short plafonne en 24 h entre ~300 et ~1 300 vues (le pixel ne bouge plus depuis +27 h, le trou noir depuis +48 h) : YouTube les montre à un premier lot de spectateurs puis s'arrête, aucun n'est encore sorti de ce lot. Ce qui décide d'aller plus loin, c'est la part de spectateurs qui regardent au lieu de balayer : il faut les captures YouTube Studio (« restés », % regardé) pour savoir lequel s'en approche. Meilleur signal : la vallée ASCII (3,8 % de j'aime par vue, le triple des autres). Plus faibles : le réveil (0 j'aime) et les 3 modèles (0,2 %). Pas de changement de règle : 2/jour, priorité aux clips visuellement beaux et compréhensibles sans le son.

- **12/12** — Nouvelle série **T** (technique) : l'auteur veut des clips « plus informatifs… plus ingénierie, pas juste l'IA m'a fait ça ». Premier : extra-22-T-triches (4 astuces de jouabilité en écran partagé, avec la vraie ligne de code). Ton impersonnel (« you »), pas de « I asked AI » ; l'aide de Claude reste signalée dans la description. À juger sur les restés comme les autres ; si la série tient, d'autres sujets du même genre (caméra, accélération, animation…).

- **10/12 (22h48)** — L'auteur voit les vues stagner et demande s'il faut poster davantage (« reposter » = un nouveau clip de la réserve, précisé ensuite). Réponse : oui, la réserve ; ci-dessous, l'analyse (le repost d'un clip déjà publié n'était pas la question). Repost d'un clip déjà en ligne : non. La chaîne a 32 h, 4 vidéos en ligne sur ~25 clips prêts ; un Short fait l'essentiel de ses vues en 24–48 h puis plafonne (pixel +107 en 3 h à +30 h, musique bloquée à 738 depuis +7 h 45, cohérent avec ses 27,6 % de restés). Le compteur public de l'API avance par paliers (442 → 495, 717 → 738) : un relevé plat sur 1–2 h ne veut rien dire. Ce qui fait monter la chaîne : publier la réserve (2/jour) ; le repost ne se justifie que pour un clip refait (nouvelle ouverture), au plus tôt 1–2 semaines après, jamais à l'identique.

- **10/12** — Clip « un seul bouton » : l'auteur trouve qu'il manque de musique par moments (les 3 jeux font peu de son). Fond musical en code ajouté (`one-button/musique/compose.mjs`, ~7 dB sous le jeu, accents aux changements de jeu) : règle « Son » assouplie pour ce cas. Noms des modèles Claude autorisés à l'écran (usage descriptif, pas de logo).

- **10/12** — Rythme : 2/jour sur les 3 réseaux, 3e TikTok possible (voir données ci-dessus). Le trou noir (716 vues contre 495) ne prouve pas que le format est le meilleur : sa partie 2 est faite mais gardée en réserve.
- **10/12** — Jeu de la vie plein écran (zoom) jugé ennuyeux par l'auteur : sans contexte on ne comprend pas, avec on s'ennuie → refait en « Which drawing survives? ».

- **9/12** — Le clip pixel perd 50 % des spectateurs au début (≈ 4 s regardées en moyenne) → ouverture directe sur l'action pour les 7 clips A.
- **9/12** — Trou noir : v3 (13,5 s, prompt accéléré) refusée, prompt illisible. v4 = v2 sans carte de fin, choisie pour le soir.
- **9/12** — Instagram plafonne vite → un 2e Reel le même jour coûte peu. Règle « 1 Reel/jour » jugée trop prudente pour un petit compte : passée à 2 au plus.
- **9/12** — Hypothèse : un nouveau post relance les vues des anciens (vu sur TikTok et YouTube après le trou noir). À vérifier avec les relevés quotidiens et le Reel du 10/12.
- **9/12** — Nested validé (nom, vote maison / jardin / robot, épisode 1 sans bug visuel). Projet dans le dépôt `Nested`.
