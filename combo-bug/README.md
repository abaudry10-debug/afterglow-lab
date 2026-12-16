# extra-35-T-combo-bug — « Combos were never supposed to exist. » (Street Fighter II, 1991)

Fichier : `export/extra-35-T-combo-bug.mp4` (22,0 s, 1080×1920, 30 i/s, boucle : la dernière image mène au coup de poing de l'image 0). Produit le 16/12.
Préproduction validée par l'auteur le 16/12 (accroche A) : document « Préproduction : The bug that invented combos » (Claude Docs).

- **Pilier** 4 (histoires et coulisses, jeu nommé) · **méthode** M2 (illustration animée : combattants, décor et son originaux, aucun code à l'écran)
- **Accroche** : affirmation paradoxale + destination visible (8 pastilles vides dès l'image 0)
- **Gabarit** : **E « escalade »** (`journal/analyse-structure-2026-12-16.md`) appliqué à un récit : 2 → 3 → 4 → 8 coups

## Hypothèse testée

Un clip « histoire » (pilier 4, jamais tenté hors Vesper) retient-il comme nos sujets de jeux quand il est raconté comme une
escalade chiffrée (compteur 1 → 8) ? À comparer avec map-scale (même gabarit, pilier 3). Aussi C4 : aucune coupe entre 0 et 7 s
(l'image de l'accroche est rembobinée puis rejouée au ralenti ×1/8, sur le même plan).

**Veille** : l'anecdote est très racontée depuis 10 ans (Game Theory 2016, listes « bugs devenus des fonctionnalités »), jamais montrée
image par image. Shorts « bug that became a feature » : faible demande (relevé du 16/12). Les sujets « Street Fighter » de la veille
n'ont pas pu être relevés le 16/12 (quota de recherche atteint) : à lire au prochain relevé.

## Le déroulé

| Temps | Ce qu'on voit | Texte |
|---|---|---|
| 0 s | Vue « debug » d'un combat dans une ruelle : le coup de poing touche déjà, 1re pastille, « 1 HIT » | Combos were **never** / supposed to exist. (d'un coup) |
| 0,27 s | Le coup spécial (charge d'épaule) part avant que le bras ne revienne : « 2 HITS », l'adversaire s'envole | |
| 2,5–2,95 s | Rembobinage sur le même plan | |
| 3,15–6,75 s | Ralenti ×1/8 + frise des images (1 case = 1/60 s) : la récupération du coup de poing est barrée « SKIPPED », l'adversaire est encore sonné quand le spécial touche : « CAN'T BLOCK » | The punch / **never finished.** |
| 7,05–10,55 s | Palier 1 : 3 coups ; sur la frise, « BUG? » clignote puis le tampon « KEEP » tombe | Found **by accident,** / during a bug check. |
| 10,55–13,95 s | Palier 2 : 4 coups ; un trait rouge « MAX? » se pose après la 4e pastille | They thought / **4 hits** was the max. |
| 13,95–18,6 s | Palier 3, plus rapide : le trait se brise au 5e coup, la caméra recule, 8e coup au ralenti, « 8 HITS » en or | Then they / found **8.** |
| 18,6–20,5 s | L'adversaire au sol, les 8 pastilles brillent | So they / **kept it.** |
| 20,5–22 s | Les pastilles s'éteignent une à une, chacun revient à sa place, le coup de poing de l'image 0 repart | Every combo since / **started here.** |

Mention permanente : « Original illustration · not game footage · frame counts: illustration / Source: Noritaka Funamizu (Capcom), Edge #108, 2002 ».

## Ce qui est vérifié (et comment c'est dit)

- **Découvert pendant une vérification de bugs, gardé, « up to 4 … then we managed to place eight »** : Noritaka Funamizu (producteur),
  « The Making Of… Street Fighter II », *Edge* n° 108, mars 2002, cité par [Wikipedia](https://en.wikipedia.org/wiki/Street_Fighter_II)
  et [Game Informer, 2022](https://www.gameinformer.com/feature/2022/12/16/returning-to-round-one). Le numéro d'Edge lui-même n'a pas été lu.
- **Cause** : un système de tolérance qui rendait les coups spéciaux plus faciles à sortir ; « pas anticipé », gardé pendant le développement
  (Akira Nishitani, [Game Developer, 2013](https://gamedeveloper.com/business/-i-street-fighter-ii-i-designer-opens-up-about-the-cancelling-bug-)) ;
  mécanisme du « cancel timer » décrit par Capcom ([SF Seminar](https://game.capcom.com/cfn/sfv/column/132437?lang=en)).
- **Ce que le clip ne dit pas** : « premier combo de l'histoire » (des enchaînements existaient avant), « Capcom voulait le corriger » (sans source).
  Le mot « bug » n'est qu'à l'écran dans « bug check » (vrai) et « BUG? » (question). Nishitani refuse le mot « bug » : d'où « never supposed to exist ».
- **Durées en images** (démarrage 4, actives 4, récupération 12…) : les nôtres, signalées « illustration » à l'écran.

## Droits

Rien de Capcom : deux combattants inventés (boxeuse en sweat à capuche, lutteur en combinaison orange), une charge d'épaule (pas de boule
de feu ni d'uppercut), une ruelle inventée, pas de stage bonus avec voiture, notre police, pas de voix d'annonceur. Le nom du jeu n'apparaît
que dans le bandeau et la source.

## Son (écrit en code, `clip/sound.mjs`)

Une note par coup qui monte d'une octave du 1er au 8e (la mineur), choc + craquement, plus graves au ralenti ; souffle avant chaque coup ;
rembobinages ; tics d'horloge pendant le ralenti ; trait de feutre « SKIPPED » ; double bip « BUG? » ; tampon + cloche « KEEP » ;
barre de métal « MAX? » ; verre qui se brise au 5e coup ; montée puis accord sur le 8e ; la gamme redescend quand les pastilles s'éteignent.
Fond arcade en la mineur (Am F C G), 12 mesures = 22 s pile, qui se construit palier par palier (nappe seule et cœur qui bat pendant le ralenti).
Volume par partie entre −16,6 et −12,4 LUFS ; limiteur au plus −4,9 dB (sur le 8e coup) ; **−14,0 LUFS, crête vraie −1,8 dBTP** ;
pré-roulage AAC de map-scale (décalage 0 échantillon). **Son pas écouté par Claude** (mesures seulement) → à écouter avant de poster.

## Refaire le clip

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs combo-bug --out film/combo-bug --seconds 22 --size 1080x1920 --frames
node combo-bug/clip/make-clip.mjs           # → combo-bug/export/extra-35-T-combo-bug.mp4
node combo-bug/clip/make-clip.mjs --audio   # son seul + volume par partie + liste des bruitages
```
Le combat est une petite simulation en images de jeu (`plan.js` : coups, enchaînements, horloge avec ralentis et rembobinages),
partagée par l'image et le son : chaque bruit de coup tombe sur l'image du contact.
