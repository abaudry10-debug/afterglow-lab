# extra-52-T-two-shooters — « 8 enemies. Only 2 can shoot you. » (Games Are Cheating #1)

1er épisode de la série **Games Are Cheating** (guidelines « Strategic Growth Update » adoptées par l'auteur le 20/12).
22,0 s, 1080×1920, 30 i/s, boucle (image et son). Fichier : `export/extra-52-T-two-shooters.mp4`.

## Pourquoi ce sujet
- Retour de l'auteur (20/12) : il faut comprendre en 1 s sans connaître le jeu. Ici, un joueur entouré d'ennemis
  qui ne tirent pas tous : tout le monde l'a vécu dans un jeu de tir (et dans les films d'action).
- Thème qui marche chez nous : faille / triche (2 301 vues YouTube médianes, le meilleur thème, `journal/analyse-hooks-2026-12-20.md`),
  « Games secretly cheat in YOUR favor » (triches 1 et 2), « The car behind you is cheating ».
- Le jeu est nommé en grand à la révélation (HALF-LIFE, puis Half-Life 2 et DOOM), avec le vrai code.
- Structure (guidelines + C4, C5, C6) : prémisse visible à l'image 0 (8 ennemis, 2 badges dorés, 2 visées rouges),
  1er résultat à 0,6 s (le joueur abat un tireur, son jeton s'envole vers un autre), un seul plan sans coupe,
  escalade 8 → 20 → 50 « Still 2. », retournement (un jeton pour tous : mort en 0,15 s), révélation, phrase de fin dans la dernière 1,5 s, boucle.

## Déroulé (un seul plan vu de dessus, aucune coupe)
| s | Image | Texte |
|---|---|---|
| 0 | YOU au centre, 8 soldats ; 2 portent un jeton doré et tirent | 8 enemies. / Only 2 can shoot you. |
| 0,6–1,05 | Le joueur abat un tireur, le jeton vole vers un autre | (compteur ALLOWED TO SHOOT 2/8 → 1/7 → 2/7) |
| 1,6–4 | Les autres crient (« FLANKING! », « COVER ME! », « SUPPRESSING! ») sans tirer | The other 6? / Just ACTING. |
| 4–7 | Deux tireurs abattus, les jetons passent | Kill a shooter… / the token moves. |
| 7–13 | 12 puis 30 renforts, la caméra recule | 20 enemies? Still 2. · 50 enemies? STILL 2. |
| 13–15,6 | Un jeton pour tous (50/50), le déluge, YOU DIED | What if all 50 could shoot? · You'd last 0.15 seconds. |
| 15,6–16,3 | ◀◀ | |
| 16,3–19,8 | Tampon HALF-LIFE (1998), le code tapé, puis 2 tampons | This is real. · 2 "engage" slots per squad. · Half-Life 2: same, 2 slots. · DOOM: "attack tokens". |
| 20,4–22 | Dernier jeton qui passe, retour à l'image 0 | They're not bad shots. / They take TURNS. |

## Faits et sources
- Half-Life (1998), SDK publié par Valve, `dlls/squadmonster.h` : `#define bits_SLOT_HGRUNT_ENGAGE1 ( 1 << 0 )`,
  `#define bits_SLOT_HGRUNT_ENGAGE2 ( 1 << 1 )` (et deux places pour les grenades). Un soldat doit occuper une place « engage »
  pour attaquer ; **les places sont par escouade** (dit à l'écran : « per squad »). Copie lisible :
  https://workshop.perforce.com/files/guest/samwise/p4hl/src/dlls/squadmonster.h?v=1
- Tom Forsyth (rapporté par Kotaku, sept. 2017) : dans Half-Life, avec plus de deux ennemis, seuls deux attaquent ;
  les autres courent vers des points au hasard en criant des choses comme « flanking ».
  https://kotaku.com/game-developers-explain-some-of-their-favorite-ways-to-1798749279
- Half-Life 2, soldats du Combine : « only 2 squad slots for their range attacks » (Valve Developer Community).
  https://developer.valvesoftware.com/wiki/SquadSlot
- DOOM (2016) : système de jetons d'attaque, un démon doit obtenir un jeton pour attaquer, nombre de jetons selon la difficulté
  (Game Developer, « Cyber Demons: The AI of DOOM 2016 », source secondaire). https://www.gamedeveloper.com/design/cyber-demons-the-ai-of-doom-2016-
- **Illustration** (signalée à l'écran) : décor, soldats, bulles et tirs sont inventés (pas de reprise visuelle d'un jeu).
  Les 50 ennemis avec 2 tireurs en tout sont une simplification (dans Half-Life, 2 par escouade).
  « 0.15 seconds » est calculé par la simulation (`PL.survive()` : 50 soldats, 4 balles chacun, −6 PV par balle).

## Son (`clip/music.mjs`)
Groove 120 BPM (Dm B♭ C A) ; chaque tir de la simulation (panoramique selon le tireur), sifflement des balles ratées,
impacts, tirs du joueur, carillon quand un jeton part et « ding » quand il se pose, bulles, pas des renforts,
roulement avant le déluge, déluge, YOU DIED, rembobinage, tampon HALF-LIFE, frappe du code.
−14,1 LUFS, crête vraie −2,0 dBTP, son décodé du MP4 calé à 0 échantillon. Son pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.

## Refaire
```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs two-shooters --out film/two-shooters --seconds 22 --size 1080x1920 --frames
node two-shooters/clip/make-clip.mjs          # → two-shooters/export/extra-52-T-two-shooters.mp4
node two-shooters/clip/make-clip.mjs --audio  # le son seul, ses repères et son volume par partie
```
Tournage ~1 min, montage ~30 s.
