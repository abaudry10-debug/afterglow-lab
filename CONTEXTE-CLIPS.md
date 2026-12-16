# Contexte pour créer un clip Afterglow Studio

À donner tel quel à une nouvelle session (Claude ou autre IA). Ensuite, il suffit de dire par exemple : « Génère la prochaine vidéo sur tel sujet, avec telles consignes ».

---

## 1. Qui et quoi

- **Chaîne :** Afterglow Studio. YouTube Shorts @afterglowstudiodev, TikTok @afterglow.studio.dev, Instagram (compte Créateur).
- **L'auteur :** développeur solo, francophone. Lui répondre **en français, en le tutoyant**. Les **textes des clips sont en anglais**.
- **Son jeu :** **Vesper**, un jeu d'exploration et d'énigmes. Mascotte : **Pixel**, un chien robot en pixel art.
  - Démo gratuite : https://abaudry10-debug.github.io/vesper-app/ (dans les bios, non cliquable dans les légendes).
- **Format :** vidéo verticale 1080×1920, 30 i/s, 20 à 30 s, qui boucle de préférence : la dernière image raccorde à la première.
- **Séries** (lettre dans le nom du fichier) :
  - **V** : Vesper, le jeu ;
  - **A** : IA et code génératif ;
  - **N** : Nested ;
  - **T** : technique, « comment les jeux marchent ». Ton impersonnel, jamais « I asked AI ».
- **Nom des fichiers :** `extra-NN-S-titre-court.mp4`. Dernier en date : `extra-31-T-fallout-train`.

## 2. Ce qui marche (chiffres réels, décembre 2026)

| Clip | YouTube | Instagram | Pourquoi ça a marché |
|---|---|---|---|
| « Same game, 50 years of graphics » | ≈ 5 200 vues (meilleur YouTube) | – | Un beau visuel dès la 1re image, puis une évolution à regarder (1976 → 2026). |
| « Games secretly cheat in your favor » | ≈ 2 600 | 27 500 | Écran partagé CHEAT OFF / CHEAT ON, avec la vraie ligne de code entre les deux. Parle de ce que **le joueur vit**. |
| « Part 2 » des triches | 1 334 vues en 4 h 40 (meilleur départ) | – | La suite d'un succès. |
| « AI learns to jump » | ≈ 1 800 | – | Un vrai entraînement, génération 1 → 1000. |

- Les clips d'ingénierie pure (lancer de rayons, zoom dans un pixel) plafonnent vers 1 000 vues.
- Sur TikTok, le compte a été freiné quelques jours vers le 12/12 ; il repart vers 250 vues par vidéo.
- **Juger un clip** sur la part de spectateurs restés et le % regardé, pas sur les vues. Deux vidéos ne suffisent pas pour conclure.

## 3. Règles en vigueur (décidées par l'auteur)

- **Accroche :**
  - du mouvement et du sens dès l'image 0 ;
  - le texte s'affiche d'un coup et se comprend **sans le son** ;
  - un 1er « résultat » avant 1 s ;
  - de préférence, l'accroche fait se poser une question au spectateur, et la fin y répond.
- **Structure :** accroche → progression visible (compteur, étapes, générations…) → récompense → fin qui raccorde au début (boucle, pas de carte de fin sur A et T ; carte de fin gardée sur les clips V).
- **Son :**
  - le son du jeu, **pas de musique tendance** ;
  - fond musical autorisé seulement s'il est **écrit en code** par nous, bien en dessous des bruitages (≈ −5 dB), et qu'il s'efface quand le jeu fait un gros son ;
  - jamais la voix ni le visage de l'auteur.
- **Honnêteté :**
  - les entraînements d'IA, les rendus et les simulations sont **réels**, rien n'est truqué ;
  - les chiffres à l'écran viennent du vrai calcul ;
  - on peut citer des jeux existants, mais sans copier logos, éléments ni style, et sans affirmer comment un jeu commercial est codé.
- **Spoilers :** ne JAMAIS montrer la fin du chapitre 1 de Vesper (capsule 07, transfert final, carte des orbites) ni Azura. Ne pas montrer la plaque de mission ni la solution de l'énigme.
- **Rythme de publication :** 2 posts par jour au plus par plateforme : ~12h30 et 19h, heure de Paris.
- **Sources :** baser les conseils sur des études sérieuses, et dire quand c'est seulement une règle de créateurs.
- Les idées du moment de l'auteur **ne sont pas des règles** : n'en ajouter une que s'il le décide explicitement.

## 4. Fabrication (dans le dépôt `afterglow-lab`)

- **Une scène = un dossier**, avec une page HTML (canvas) qui sait se dessiner à l'instant t : `window.__render(T)`. Le dernier modèle complet est `ai-cheat/` :
  - `sim.js` : simulation déterministe ;
  - `train.mjs` → `trained.json` : le vrai entraînement ;
  - `plan.js` : chronologie partagée par la page et le son, avec les temps forts sur une grille de tempo (96 BPM) ;
  - `art.js` : le décor en pixel art ;
  - `index.html` : la page du clip ;
  - `clip/music.mjs` : le son en code ;
  - `clip/levels.mjs` : mesure du niveau des bruitages ;
  - `clip/check.mjs --page` : vérifications automatiques ;
  - `clip/make-clip.mjs` : assemblage.
- **Filmer :** `node tools/film.mjs <dossier> --out film/<nom> --seconds <durée> --size 1080x1920 --frames`.
  - Dans une session cloud sans le dépôt Vesper, ajouter `CLIPS_TOOLS=/opt/node-tools/package.json` devant (c'est là qu'est Playwright).
- **Assembler :** volume −14 LUFS, crête ≤ −1 dBTP, AAC 256k.
  - Pour un clip en boucle qui s'ouvre sur un choc, utiliser le « pré-roulage AAC » de `game-juice/clip/make-clip.mjs`.
  - L'export final va dans `/home/user/vesper/tools/clips/out/export/`. Le dossier `film/` n'est pas versionné.
- **Zones sûres :** tout le contenu se termine vers y ≈ 1570, et on laisse ~100 px libres à droite pour les boutons des applis.
- **Polices :** Inter et JetBrains Mono. Palette : crépuscule (violets, oranges), accents or.
- **Vérifier par mesures**, puisque l'IA n'entend pas le son : volume de chaque partie, raccord de boucle, planches d'images. Rappeler à l'auteur d'**écouter avant de poster**.

## 5. Ce qu'il faut livrer avec chaque clip

1. La vidéo exportée.
2. **Titre YouTube** court, avec un emoji.
3. **Description YouTube** : ce qu'on voit, en 2 à 4 lignes, plus `Built with Claude (AI) as a coding partner.`, plus 4 ou 5 hashtags.
4. **Légende TikTok / Instagram** : une phrase d'accroche, l'essentiel, une question au spectateur, des hashtags.
5. **Commentaire épinglé** : une question facile à laquelle répondre (« Which one…? 👇 »).

Tout est en anglais ; les explications à l'auteur sont en français.

## 6. Journal (si la session a accès au dépôt)

- Avant tout nouveau clip : lire `journal/publications.md`, `journal/decisions.md` et `journal/clips.md`.
- Après un clip :
  - ajouter une ligne dans `clips.md` ;
  - ajouter une ligne « Fait » factuelle dans `decisions.md` ;
  - committer en français et pousser.
- Chiffres YouTube : `node tools/yt-stats.mjs`. TikTok et Instagram : seulement par captures de l'auteur.
- Ne jamais écrire de clé d'API dans le dépôt ni la demander dans la conversation.

## 7. Pistes non encore faites (proposées le 15/12)

- **« Why does he jump into the wall? »** : des gestes absurdes, puis il traverse le mur grâce à l'arrondi des positions.
- **« This image is a game »** : une image de bruit coloré dont les pixels sont le code d'un jeu, décodé et lancé à la fin.
- **« Which one is the AI? »** : un humain et une IA jouent, réponse à la fin. Il faut une vraie partie jouée par l'auteur.
- **« 13 years of waiting »** : la même rue la nuit sous la pluie, rendue avec la technique de 2013 puis celle de 2026.
- ~~**Triches partie 3** : la poursuite qui rattrape toujours (rubber banding).~~ Fait le 16/12 : `extra-29-T-rubber-band` (dossier `rubber-band/`).
- **« Lag »** : le même saut à 0, 50, 150 et 300 ms de ping, puis l'astuce qui le cache.

## 8. Stratégie du 16/12 (décidée par l'auteur ; complète ce qui précède)

Lire d'abord `journal/decisions.md`, section « Stratégie éditoriale » : 4 piliers (secrets de jeux connus ~40 %, phénomènes vécus ~25 %,
expériences visuelles ~20 %, histoires et coulisses ~15 %), 6 méthodes (M1 simulation … M6 médias autorisés), variété obligatoire
(jamais le même trio pilier + méthode + accroche deux fois de suite, code à l'écran dans ~1/3 des clips au plus). Pixel, le crépuscule,
le rembobinage, OFF/ON, la boucle et le lo-fi 96 BPM sont désormais des options. Les jeux commerciaux peuvent être nommés dès la 1re
image, avec des faits sourcés seulement. Exemple de clip M2 sans code : `fallout-train/`.
