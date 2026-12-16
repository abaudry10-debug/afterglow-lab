# extra-31-T-fallout-train — « This train isn't a train. » (Fallout 3 : Broken Steel)

Série **T** (comment les jeux marchent). 22,0 s, 1080 × 1920, 30 i/s, H.264 (High, yuv420p), AAC 256 kb/s.
MP4 final : `export/extra-31-T-fallout-train.mp4` (−14,1 LUFS, crête vraie −1,3 dBTP). Textes de publication : `PUBLICATION.md`.

| Pilier | Méthode | Forme d'accroche | Gabarit |
|---|---|---|---|
| 1. Secrets des jeux auxquels on joue (jeu nommé) | **M2** : illustration animée originale, sans code à l'écran | affirmation paradoxale (« This train isn't a train. ») puis rumeur démentie | **R** « rumeur → démenti → révélation » (nouveau) |

Ce qui change par rapport à rubber-band et elevator : pas de Pixel, pas de décor crépusculaire, pas de simulation,
pas de ligne de code tapée, pas de OFF/ON, pas de rembobinage, pas de lo-fi 96 BPM. Le son est celui d'un métro.

## Le déroulé

**v2 (16/12)** : d'après l'analyse de rétention (`journal/analyse-structure-2026-12-16.md`, la falaise de 4–7 s), plus d'arrêt sur image pendant la rumeur, texte raccourci, tampon FALSE à 4,4 s (5,6 s avant) et révélation à 6,2 s (7,4 s avant ; ses temps forts avancent de 1,2 s). Ancienne version : `export/extra-31-T-fallout-train-v1.mp4`.

| Temps | Scène | Ce qu'on voit |
|---|---|---|
| 0–3,2 s | Accroche | Un métro file dans un tunnel (phare, étincelles, lampes qui défilent), klaxon. Bandeau « FALLOUT 3 · BROKEN STEEL » dès l'image 0. « This train / isn't a **train**. » affiché d'un coup. |
| 3,2–6,2 s | La rumeur | **v2** : le train continue de rouler, la caméra recule et montre le sous-sol : un PNJ court sous la carte, le wagon sur la tête. Badge « THE 2015 RUMOR » : « A hidden NPC, / wearing it as a hat? ». À 4,4 s, tampon **FALSE**. |
| 6,2–13 s | La révélation | Plan bleu (balayage). Badge « WHAT IT REALLY IS » : « It's not a vehicle. It's **ARMOR**. » Carte de l'objet : `DLC03MetroCarArmor` · Armor · arm piece. Le wagon arrive et se verrouille sur la main droite du personnage ; l'avant-bras disparaît (« arm: hidden »). « Equipped on **YOUR** right arm. » |
| 13–17,6 s | Le trajet | « The ride? **A camera animation.** » 3 étapes : 1 You board the train. 2 The game equips it on your arm. 3 A camera animation plays the ride. Une caméra glisse sur son rail ; l'écran « WHAT YOU SEE » montre le trajet. |
| 17,6–22 s | Fin | Retour au tunnel : « You're not riding the train. » puis « You're **WEARING** it. » La dernière image (le métro dans le tunnel) raccorde visuellement à la première. |

## Ce qui est vérifié (et comment c'est dit)

**Fait documenté** (source primaire de l'histoire : PC Gamer, après examen du jeu dans l'éditeur officiel GECK) :
- Phil Savage, « Here's what's really powering Fallout 3's metro train », PC Gamer, 22 juillet 2015 :
  https://www.pcgamer.com/heres-whats-happening-inside-fallout-3s-metro-train/
  (l'adresse donnée par l'auteur, `…/heres-whats-really-powering-fallout-3s-metro-train/`, renvoie une erreur ; la page a cette adresse).
  - l'objet s'appelle `DLC03MetroCarArmor` (contenu Broken Steel) ; c'est « an arm piece », pas un chapeau ;
  - dans l'éditeur, il est porté par Abraham Washington (Rivet City), dont la main droite manque, « because the Metro cab *is* his right hand » ;
  - « it's not an NPC that powers the train. It's the player » : en montant, un script équipe l'objet et lance le paquet
    `DLC03MetroCameraPackage`, qui joue l'animation `LooseDLC03MetroCamera`.
- Confirmé par Kotaku (Nathan Grayson, 22/07/2015) : https://kotaku.com/turns-out-fallout-3s-trains-were-actually-equipped-to-1719572837
  et GameSkinny (« an armor piece that replaces the player character's right hand entirely », « a unique camera animation ») :
  https://www.gameskinny.com/news/the-truth-behind-fallout-3s-presidential-metro/

**La rumeur démentie** : PC Gamer, Shaun Prescott, 22/07/2015, « Fallout 3 metro trains were powered by running NPCs, apparently »
(d'après un message 4chan : « hats worn by highspeed running NPCs, embedded in the ground below »), article mis à jour le jour même
pour renvoyer vers l'explication ci-dessus : https://pcgamer.com/fallout-3-metro-trains-were-powered-by-running-npcs-apparently

**Illustratif (pas une reproduction du jeu)** : le wagon, le personnage, le tunnel, la place exacte du wagon par rapport au corps,
la caméra et son rail sont des dessins. Le clip ne dit pas comment la caméra se déplace exactement, seulement qu'une animation
de caméra joue le trajet. Il ne dit pas non plus que le personnage reste immobile (non vérifié). Mention permanente à l'écran :
« Original illustration · not game footage · Source: PC Gamer, 2015 ».

Formulations écartées car non vérifiées : « the player slides along the floor » (un blog, sans source primaire) ;
« the train sits on the head » (vu dans l'éditeur par Kotaku, mais ambigu).

## Droits des médias

- Aucune image, vidéo, son, logo ni police du jeu. Tout est dessiné et synthétisé en code dans ce dossier (méthode M2).
- Le wagon est un métro générique (gris, bande rouge) et non la reproduction du Presidential Metro ; pas de Vault Boy, pas de Pip-Boy, pas de typographie Fallout.
- Le nom « Fallout 3 : Broken Steel » est cité pour désigner le jeu (usage descriptif) ; les noms internes `DLC03MetroCarArmor`
  et `DLC03MetroCameraPackage` sont des faits publiés par PC Gamer.
- Polices : Inter / Inter Display et JetBrains Mono (licence SIL Open Font License).
- Aucune capture d'un autre créateur n'a été téléchargée.

## Fichiers

- `plan.js` : la chronologie (scènes et temps forts), partagée par l'image et le son.
- `index.html` : toute l'illustration, en Canvas 2D ; `window.__render(T)` dessine l'instant T. S'ouvre aussi tel quel dans un navigateur (lecture en boucle).
- `clip/sound.mjs` : tout le son en code. Roulement de métro et éclisses (« ta-dam » toutes les 0,5 s) quand le train roule,
  klaxon à deux tons, arrêt sur image, pizzicati moqueurs pendant la rumeur, tampon, souffle du plan bleu, accord de cuivres
  sur « ARMOR » et « WEARING », verrou métallique quand le wagon se fixe au bras, notes d'interface des 3 étapes, moteur de la caméra.
  Fond : pulsation de basse à 120 à la noire (ré mineur → ré majeur → si mineur, sol, la → ré majeur), ~11 dB sous le reste. Limiteur repris de `rubber-band/`.
- `clip/make-clip.mjs` : assemblage, repris de `rubber-band/` (−14 LUFS, limiteur, pré-roulage AAC, vérifications).

## Refaire le clip

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs fallout-train --out film/fallout-train --seconds 22 --size 1080x1920 --frames
node fallout-train/clip/make-clip.mjs            # → fallout-train/export/extra-31-T-fallout-train.mp4
node fallout-train/clip/make-clip.mjs --audio    # le son seul, avec le volume de chaque scène et la liste des bruitages
```
Filmer : ~1 min ; montage : ~30 s.

## Vérifications faites

- 660 images (22,0 s à 30 i/s), 1080 × 1920, H.264 High yuv420p ; AAC 48 kHz 256 kb/s ; −14,1 LUFS intégré ; crête vraie −1,3 dBTP ;
  son décodé calé sur l'original (décalage 0 échantillon) ; aucune image noire (blackdetect).
- Planche de 20 images (0,05 s → 21,9 s) et images clés relues en grand : textes lisibles, rien sous y ≈ 1570, titres dans la largeur.
- Volume de chaque scène (fenêtres de 400 ms) : accroche −12,2, rumeur −15,5, révélation −15,4, trajet −16,4, fin −12,8 LUFS.
- Le son n'a **pas été écouté** par Claude : vérifié seulement par mesures. **À écouter avant de poster.**
- Temps de production : ~1 h 30 (vérification des sources ~15 min, illustration ~45 min, son et montage ~20 min, textes et journal ~15 min).
