# Les clips produits

Les réglages de montage sont dans `vesper/tools/clips/clips/calendrier/*.json` (branche `claude/langues-et-clips`) ;
les vidéos se refont avec `node tools/clips/edit.mjs <réglage>.json`. Les prises des clips A et N sont dans ce dépôt (`tools/film-all.sh`).

Statut : **prêt** (exporté, pas publié) · **publié** (voir publications.md) · **remplacé** (une version plus récente existe)

| Fichier | Série | Durée | Ouverture | Carte de fin | Statut |
|---|---|---|---|---|---|
| 01 Pixel le chien robot (format pixel par pixel) | V | ? | lente | oui | publié 9/12 (« I draw every pixel of my game in code ») |
| 02-V-reveil (`calendrier/02-V-reveil.json`) | V | 18,8 s | directe (dehors figé dans la chaleur, puis « Earlier… » au labo) | oui (posée sur la fin) | prêt — accroche « You wake up. No memory. No name. » |
| 03 Day 1 vs today (`clips/avant-apres.json`) | V | 19,2 s | ? | ? | prêt |
| 04-N-nested-ep1 | N | 18,9 s | lente (zoom sur l'écran) | oui | prêt |
| 05-V-sonde | V | 15,7 s | lente | oui | prêt |
| 06-A-snake | A | 19,5 s | directe | oui | prêt |
| 08-V-chaleur | V | 16,7 s | lente | oui | prêt |
| 09-A-musique | A | 23,2 s | directe | oui | remplacé |
| 09-A-musique-v2 | A | 20,7 s | directe (2 s de jeu + « My game's music is 100% code. Listen. », puis le prompt) | non (boucle) | prêt |
| 11-V-enigme | V | 27,4 s | lente | oui | prêt — réponse à épingler le 21/12 : AURORA → 2207 |
| 12-V-metro | V | 19,5 s | lente | oui | prêt |
| 14-A-zero-image | A | 20,1 s | directe | oui | prêt |
| extra-01-A-trou-noir (v1, v2, v3) | A | 22–24 s | — | — | remplacé |
| extra-01-A-trou-noir-v4 | A | 22,3 s | directe | non (boucle) | publié 9/12 (TikTok, YouTube) |
| extra-02-A-pixel-chanson | A | 26,0 s | directe | oui | prêt |
| extra-03-A-casse-briques | A | 19,0 s | directe | oui | prêt |
| extra-04-A-synthwave | A | 25,5 s | directe | oui | prêt |
| extra-05-A-game-of-life (v1 code, v2 zoom plein écran) | A | — | — | — | remplacé — jugé ennuyeux (sans contexte on ne comprend pas, avec on s'ennuie) → extra-11 |
| extra-06-A-planetes | A | 23,8 s | directe | non | prêt — panneau de code, chaque ligne s'allume avec sa planète |
| extra-07-A-pluie | A | 26,9 s | directe | oui | prêt — une ligne de code qui clignote à chaque goutte |
| extra-08-A-vie | A | 23,4 s | directe | non | prêt |
| extra-09-A-boule-a-neige | A | 25,9 s | directe | oui | prêt — à garder pour le 24/12 |
| extra-10-A-feux-artifice | A | 23,0 s | directe | non | prêt — à garder pour le 31/12 |
| extra-11-A-survivant | A | 21,0 s | directe (« Which one survives? ») | non | prêt — plein écran : 4 dessins dans le jeu de la vie, Smiley meurt (gén. 38), Cœur (83), Fusée (93), Pixel survit ; finit sur « Comment your number » |
| extra-12-A-labyrinthe | A | 21,0 s | directe (« Same map. 3 algorithms. ») | non | prêt — plein écran : BFS / Greedy / A*, manche 1 trouver la sortie (Greedy 1er), manche 2 courir le chemin (Greedy trop long) |
| extra-13-A-cerveaux | A | 25,5 s | directe (« 4 brains. 1 race. Pick one. ») | non | prêt — plein écran : IA entraînée 400 générations (algorithme génétique réel) contre A* (1968), glouton coincé, hasard perdu ; A* gagne |
| extra-14-A-trou-noir-2 | A | 23,9 s | directe (la fusion) | non (boucle) | réserve — suite du trou noir : deux trous noirs en spirale qui fusionnent ; à ne poster que si la partie 1 sort du lot |
| extra-15-A-coffre-ia | A | 48,3 s | directe (« I let 2 AIs fight over a password. ») | non | refusé par l'auteur (v1) — VAULT vs GHOST : vraie partie entre deux sous-agents Claude (partie 3 sur 3, journal brut dans `vault-duel/runs/raw/game-3.jsonl`). On montre les essais 6, 9 et 10 ; les essais 1 à 5 et 7-8 sont signalés « NOT SHOWN » et résumés en indices. GHOST trouve SAPPHIRE au dernier essai en déduisant la réponse du refus de VAULT. Parties 1 et 2 : le coffre a tenu. |
| extra-16-A-un-bouton | A | 28,3 s | directe (« Opus, Haiku or Sonnet? », les 3 jeux côte à côte) | non (boucle sur les 3 jeux) | prêt — même prompt « Make a game playable with ONE button. » à 3 sous-agents Claude (petit / moyen / gros), un seul essai chacun, aucune retouche (`one-button/`). Jeux joués par un joueur automatique qui ne lit que l'écran (`one-button/bots/`). Ouverture : titre lumineux « Opus, Haiku or Sonnet? » + « Same prompt. Who made which game? » au-dessus des 3 jeux (`one-button/titre/`), gardé à la fin avec « Your guess? 1, 2 or 3? ». Réponse à épingler quelques heures après : 1 = Haiku 5.5 · 2 = Sonnet 5.5 · 3 = Opus 5.5 (vérifié dans les journaux des sous-agents). |
| extra-17-A-lanternes | A | 23,9 s | directe (le lac couvert de lanternes + « I asked AI to make the most beautiful game it could. ») | non (la fin = le début, boucle parfaite) | prêt — jeu `lanterns/` (lac de nuit en shader, lanternes, reflets, son en code) ; filmé image par image, pilote automatique ; textes serif dorés au style du jeu ; panneau de code sous le jeu (le vrai code, lignes allumées selon l'action : allumage à chaque lanterne, reflets du lac, envol, final) (`lanterns/clip/make-clip.mjs`) ; v2 : jeu agrandi (1340 px), panneau de code descendu en bas ; musique du jeu réécrite en ré majeur (Dmaj7 → Bm7 → Gmaj7 → A, harpe en arpège, boîte à musique, basse, réverbération, cloches dans l’accord) ; beau sans le son |
| extra-18-A-vallee-ascii | A | 26,9 s | directe (vallée au coucher du soleil en caractères + « I asked AI to paint a landscape using only letters. ») | non (finit à la nuit) | prêt — scène `ascii-valley/` : grille de 50×80 caractères colorés (ciel, soleil, nuages, 3 chaînes de montagnes, lac qui reflète, sapins, maison et fumée, herbe au vent, oiseaux, étoiles, lune, lucioles), heure dorée → nuit ; sans le prompt (retiré à la demande de l’auteur) ; zoom sur les lettres juste après l’accroche ; musique du jeu en code (fa majeur, arpège, flûte, vent, oiseaux, grillons) ; textes en monospace sur voile sombre (`ascii-valley/clip/make-clip.mjs`) |
| extra-19-V-vitrine | V | 23,6 s | directe (sommet de la tour radio sur le désert rouge + titre « I’m making this game ALONE. » au style du jeu) | oui (bandeau sur l’image) | prêt — plein écran, sans le cadre « écran » ; coupes rapides avec flash : colline, centrale, ruines (paysages), sonde, pelle, lampe du métro (outils), clavier à code et plaque (énigmes), alerte de chaleur et course ; musique du jeu (thème extérieur) en continu ; rien de la fin du chapitre 1 (`vesper/tools/clips/clips/calendrier/extra-19-V-vitrine.json`) |
| extra-20-A-un-tweet | A | 24,0 s | directe (vol au-dessus des montagnes au coucher du soleil + « I asked AI for something beautiful. / It fit a whole world in one tweet. », affiché d'un coup) | non (boucle parfaite : la vidéo dure 3 tours exacts de la musique) | prêt — carte blanche de l'auteur (« un truc très beau et viral, dans l'ADN de la chaîne ») ; scène `tweet-world/` : tout le paysage = 270 caractères de GLSL (relief fractal en raymarching, brume, soleil qui descend, caméra qui avance), toute la musique = 263 caractères de JavaScript (arpège Am7 → Fmaj7 → Cmaj7 → G avec échos, basse), les deux dans `tweet-world/code.js` ; le code se tape en direct (« This is the entire code. », compteur 270 / 280), puis la construction en 3 étapes avec le vrai code amputé : ① ciel + soleil, ② une vague sinus → collines, ③ ×2 … ×7 couches → montagnes (la partie du code concernée s'allume) ; « Every pixel. Every frame. / Just those 270 characters. » ; « And the music? / Also one tweet. » avec chaque note qui s'allume dans le code quand elle sonne ; filmé image par image (`tweet-world/clip/make-clip.mjs`) |
| extra-21-A-50-ans | A | 24,6 s | directe (Pixel saute devant le soleil couchant de 2026 + « Same game. / 50 years of graphics. », affiché d'un coup) | non (boucle parfaite : la fin raccorde au début, image et son) | prêt — carte blanche de l'auteur (« plus axé jeu vidéo ») ; scène `fifty-years/` : Pixel (le vrai sprite de Vesper) court le même niveau à travers 5 époques : ouverture sur 2026 (le grand saut), rembobinage façon cassette, puis 1976 1 bit → 1985 8 bits → 1991 16 bits → 1996 3D (la caméra pivote de côté à derrière) → 2026 « TODAY » (voxels au crépuscule, reflets dans l'eau, pétales, lucioles) ; chaque porte d'année change d'époque dans une onde qui part du chien ; tout est dessiné en code (2D : `pixel.js`, 3D : petit moteur maison en Canvas 2D `r3d.js`) ; « Drawn entirely in code. / 0 image files. » avant la boucle ; musique en code : le même thème de 2 mesures réorchestré à chaque époque (buzzer 1 bit, 8 bits, FM, piano/cordes/breakbeat, orchestre + harpe + montée + grand saut), bruitages calés sur la course (sauts, os, portes), le rembobinage rejoue chaque époque à l'envers ; −14 LUFS ; musique pas écoutée par Claude (vérifiée par mesures : volume de chaque partie, hauteur des notes, raccord, clics) → à écouter avant de poster (`fifty-years/clip/make-clip.mjs`) |

Calendrier d'origine : 1 Pixel, 2 Réveil, 3 Day 1 vs today, 4 N ép. 1, 5 Sonde, 6 Snake, 7 N ép. 2, 8 Chaleur, 9 Musique,
10 N ép. 3 (1er glitch), 11 Énigme, 12 Métro, 13 N ép. 4 (+ réponse de l'énigme épinglée), 14 Zéro image, 15 Noël…
Le n° 1 est sorti le 9/12 au lieu du 10/12 : tout le calendrier avance d'un jour (n° 2 le 10/12, etc.).
