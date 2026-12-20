# extra-50-T-chests — « Always SWITCH chests. »

Clip de 24 s (1080×1920, 30 i/s, boucle), demandé par l'auteur le 20/12 : « une touche éducatif, mais tout l'effort centré sur
le hook et maintenir le viewer, quitte à produire un contenu brainrot ». Sujet choisi par Claude : le problème de Monty Hall,
habillé en coffres de jeu vidéo.

## Pourquoi ce sujet (analyse du 20/12, `journal/analyse-hooks-2026-12-20.md`)

- **Affirmation paradoxale** (la forme d'accroche qui fait le plus rester : 47–49 %) : « Always SWITCH chests. / It DOUBLES your loot. »
  Presque tout le monde pense 50/50 : l'accroche contredit l'intuition, et le sujet est connu pour faire débattre en commentaires.
- **Pas de coupe entre 4 et 7 s** : les mêmes deux rangées de coffres jouent partie après partie, l'image ne change pas de scène.
- **Retournement** au moment de la falaise : STAY gagne les 4 premières parties (« Wait… STAY is winning? » à 5 s),
  SWITCH repasse devant à 8,4 s.
- **Escalade comptée vers une destination** (C2, C5) : 1 → 10 → 100 → 1 000 parties, les barres convergent vers les repères 1/3 et 2/3.
- **Résultat dans les 2 dernières secondes** (S5, C6) : 333 contre 667 et « SWITCH wins 2× more. » à 22 s, puis la boucle.
- Style « brainrot » assumé : sous-titres épais, couleurs saturées, fond qui défile, tremblements, pièces qui volent, beat phonk.

## Déroulé

| Temps | Image | Texte |
|---|---|---|
| 0–5 s | Partie 1, 2, 3 au ralenti : deux rangées (STAY en haut, SWITCH en bas), même choix, l'hôte ouvre un coffre vide, la flèche du bas saute, on ouvre | « Always SWITCH chests. / It DOUBLES your loot. » (affiché d'un coup) |
| 5–8,4 s | Les parties accélèrent ; STAY mène 4–0 puis SWITCH gagne 8 de suite | « Wait… / STAY is winning? » |
| 8,4–15 s | SWITCH passe devant (coup sourd), accélération exponentielle jusqu'à la 100e partie | « SWITCH takes the lead. » puis « Luck fades. / The math doesn't. » |
| 15–19 s | L'explication sur 3 grands coffres (les parties continuent au compteur, 100 → 400) : 1/3 sur notre choix, accolade 2/3 sur les deux autres, l'hôte ouvre un vide, l'accolade glisse sur le dernier qui s'ouvre plein d'or | « Your pick: 1 in 3. » / « The other two: 2 in 3. » / « The host ALWAYS opens an empty one. » / « So the last chest gets the whole 2 in 3. » + « THE MONTY HALL PROBLEM » |
| 19–22 s | 400 → 1 000 parties, montée sonore | « 1,000 games. » |
| 22–24 s | Résultat : 333 / 667, 33 % / 67 %, « 2× THE LOOT », gros impact | « SWITCH wins 2× more. / Your gut says 50/50. It's wrong. » |

## Honnêteté

- **Les 1 000 parties sont de vrais tirages** (`plan.js`, `P.games`) : butin et choix au hasard, l'hôte ouvre toujours un coffre vide qui n'est pas le nôtre
  (au hasard entre les deux si notre choix est le bon). Les deux joueurs jouent exactement les mêmes parties : à chaque partie, un seul des deux gagne.
- **La graine est choisie** (`P.findSeed`) : la première condition est que STAY gagne les 3 premières parties (pour le doute du début), la deuxième que SWITCH
  mène après 10 parties, puis le total le plus proche des 2/3 parmi les graines 1 à 4 000 qui remplissent les deux conditions : graine 638, 333 / 667.
  C'est dit dans la description YouTube. Les totaux ne sont pas retouchés ; avec n'importe quelle graine, 1 000 parties donnent 2/3 à ±3 points.
- La mention à l'écran est « 1,000 random games · real results ».
- Source : Steve Selvin, lettre à *The American Statistician* (1975), qui pose et nomme le problème ; rendu célèbre par Marilyn vos Savant (*Parade*, 1990).

## Son

Écrit en code (`clip/music.mjs`) : beat phonk à 120 BPM en fa mineur (808, grosse caisse trap, clap, charleston, mélodie à la cloche), coupé sur « Wait… »
(disque rayé), relancé par un coup sourd quand SWITCH passe devant, nappe douce pendant l'explication, montée vers les 1 000 parties, impact et cascade de pièces au résultat.
Bruitages de chaque partie lente : clic du choix, grincement du coffre vide, souffle du saut de flèche, « ka-ching » (plus aigu pour SWITCH) ; en accéléré, un tic par partie
(au plus un toutes les 40 ms). −14,1 LUFS, crête vraie −2,4 dBTP. Son pas écouté par Claude (mesures seulement) → à écouter avant de poster.

## Refaire le clip

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs chests --out film/chests --seconds 24 --size 1080x1920 --frames
node chests/clip/make-clip.mjs           # → chests/export/extra-50-T-chests.mp4
node chests/clip/make-clip.mjs --audio   # son seul + volume de chaque partie
```
