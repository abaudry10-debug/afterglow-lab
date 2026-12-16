# extra-33-T-gta6-fps — « Why can't GTA 6 run at 60 FPS? »

Série **T** (comment les jeux marchent). 22,0 s, 1080 × 1920, 30 i/s, H.264 (High, yuv420p), AAC 48 kHz 256 kb/s.
MP4 final : `export/extra-33-T-gta6-fps.mp4` (−14,1 LUFS, crête vraie −2,1 dBTP). Textes de publication : `PUBLICATION.md`.

| Pilier | Méthode | Forme d'accroche | Gabarit |
|---|---|---|---|
| 1. Secrets des jeux auxquels on joue (GTA 6, jeu nommé dès l'image 0, débat du moment) | **M2** : illustration animée + schéma, sans code à l'écran, sans image du jeu | **question** (« Why can't GTA 6 run at 60 FPS? ») avec une image qui répond déjà à moitié (la barre rouge qui dépasse 16,7 ms) | **B** « budget » : une limite chiffrée → on remplit → ça déborde → la vraie raison citée (nouveau) |

Clip précédent : gacha-pity (pilier 2 / M3 / progression), avant lui fallout-train (pilier 1 / M2 / affirmation) : le trio change.
Ce qui change par rapport à rubber-band / elevator : plein jour (pas de crépuscule), pas de Pixel, pas de code, pas de OFF/ON,
pas de rembobinage, pas de boucle, pas de lo-fi (pouls de synthé à 112 BPM + ambiance de ville qui n'existe que quand la ville est simulée).

**Hypothèse testée** (boucle d'amélioration continue, enseignement A2, colonne « Prochain test ») : une accroche **question**
dont l'image donne déjà la moitié de la réponse (la barre rouge, « 60 FPS ✗ ») retient mieux que notre question-quiz
« Opus, Haiku or Sonnet? » (23 % de restés) ; à juger sur les restés et la perf. relative à 3 s contre la médiane (31 %, 0,39).
Second point à regarder : un jeu en pleine vague nommé dès l'image 0 (comparer aux vues J0–J2 de la chaîne, 830).

**Veille** (`journal/veille/niches.md`) : « GTA 6 details » et « GTA 6 map » sont **ouverts** (19 M et 8,4 M de vues sur 60 jours,
des petites chaînes qui percent : Leakzz 15 k abonnés → 17,3 M ; VicePulse 7 k → 6,4 M). Le débat 30/60 i/s a ses percées
(« GTA VI vs DLSS 5 », 7,9 M). Un plus pour le sujet.

## Le déroulé

**v2 (16/12)** : d'après l'analyse de rétention (`journal/analyse-structure-2026-12-16.md`, la falaise de 4–7 s), la ville reste pleine et animée pendant le budget (3–7 s) et ne se vide, couche par couche, qu'entre 6,2 et 6,85 s, juste avant de se reremplir. Ancienne version : `export/extra-33-T-gta6-fps-v1.mp4`.

| Temps | Image | Texte |
|---|---|---|
| 0–3 s | Ville pleine, compteur « 30 FPS », barre déjà rouge au-delà de 16,7 ms, « 60 FPS ✗ » | Why can't GTA 6 / run at **60 FPS?** · 1,35 s : *Not even on PS5 Pro.* |
| 3–7 s | (v2) La ville reste pleine, la tête de lecture balaie une image (ralentie ×36) | 60 FPS = a new frame every **16.7 ms** · In those 16.7 ms, the CPU runs the **WHOLE** city. |
| 7–13,6 s | Les couches arrivent une à une (circulation, foule, physique, monde lointain), chacune ajoute un bloc | Every frame, it has to update ALL of this · Too much city for **16.7 ms.** · It fits in 33.3 ms… so: **30 FPS.** |
| 13,6–17,6 s | PS5 Pro : jauge GPU qui grimpe (+ ombres en lancer de rayons), jauge CPU qui bouge à peine ; la barre raccourcit un peu | The PS5 Pro upgrade: GPU MUCH STRONGER / CPU SLIGHTLY FASTER · STILL OVER 16.7 ms |
| 17,6–22 s | La phrase de Rockstar sur la ville | Rockstar's own answer: the CPU is the limit. · **60 FPS** or a living city? · Pick one in the comments |

## Ce qui est vérifié (et comment c'est dit)

**Faits documentés** (montrés comme tels) :
- GTA 6 tourne à 30 i/s sur toutes les consoles, PS5 Pro comprise, sans mode 60 ni 40 i/s : confirmé par Rockstar (à Kotaku),
  repris par Engadget le 18/11/2026 ; Digital Foundry : 30 i/s verrouillés sur PS5 Pro, la PS5 standard descend parfois vers 25 dans les explosions.
- La raison donnée par Rockstar (Marc Chambers, directeur de production technologique, à Kotaku, cité par PC Gamer le 18/11/2026) :
  « While the PS5 Pro's central processor is slightly better than the PS5 base console, it is not powerful enough to run the game's
  complex simulation at higher frame rates. » À l'écran : « [The PS5 Pro's CPU] is not powerful enough to run the game's complex simulation
  at higher frame rates. » (le sujet entre crochets résume le début de la phrase).
- PS5 Pro : GPU amélioré, PSSR, **ombres en lancer de rayons** en plus (Rockstar, même source).
- Digital Foundry (Richard Leadbetter, DF Direct Weekly, rapporté par TweakTown le 17/11/2026) : « The problem is the CPU, not the GPU » ;
  60 i/s = 16,7 ms par image, « not viable » ; le processeur de la Pro n'est que « modestly faster ».
- 16,7 ms et 33,3 ms : simple calcul (1000/60, 1000/30).

**Illustration** (signalée à l'écran : « ILLUSTRATION · block sizes are not measured data ») : le découpage en TRAFFIC / CROWDS /
PHYSICS / WORLD et la taille des blocs (7 + 6 + 6 + 6,5 ms), et le gain de la Pro (−7 %). Rockstar ne publie pas ce découpage :
il dit seulement « complex simulation ». Les jauges GPU/CPU de la Pro sont qualitatives (« much stronger », « slightly faster »).
La ville est un décor générique de bord de mer, pas une reproduction du jeu.

**Écarté** : l'histoire d'une version 60 i/s « sans voitures » (entretien publié trop tôt puis retiré, probablement une blague) : invérifiable.

Sources :
- PC Gamer, 18/11/2026 : https://www.pcgamer.com/games/grand-theft-auto/rockstar-says-a-ps5-pro-is-simply-not-powerful-enough-for-60-fps-gta-6-as-i-crack-a-smile-at-my-5090/
- Engadget, 18/11/2026 : https://engadget.com/2321134/rockstar-just-settled-a-major-question-about-gta-6s-controversial-fps-decision
- TweakTown (Digital Foundry), 17/11/2026 : https://www.tweaktown.com/news/114744/digital-foundry-says-gta-vis-cpu-demands-make-a-40-fps-mode-on-ps5-pro-too-difficult/index.html

## Droits des médias

Aucune image, vidéo, musique, logo ni police du jeu. Ville, voitures, passants, palmiers et schéma dessinés en code par nous (`index.html`).
Son entièrement synthétisé en code (`clip/sound.mjs`). Police : Inter (licence OFL). Le nom « GTA 6 » et « PS5 Pro » ne servent qu'à
désigner le sujet (usage descriptif), sans logo. La citation de Rockstar est courte, attribuée et sert le commentaire.

## Fichiers

- `plan.js` : le déroulé et les chiffres (partagé par l'image et le son) ; `index.html` : l'image (window.__render(t)) ;
  `clip/sound.mjs` : la bande-son ; `clip/make-clip.mjs` : mastering, montage, vérifications ; `export/` : le MP4.

## Refaire le clip

```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs gta6-fps --out film/gta6-fps --seconds 22 --size 1080x1920 --frames
node gta6-fps/clip/make-clip.mjs            # → gta6-fps/export/extra-33-T-gta6-fps.mp4
node gta6-fps/clip/make-clip.mjs --audio    # son seul + volume par scène + spectrogramme
```

## Vérifications faites

- 660 images, 1080 × 1920, 30 i/s, H.264 ; AAC 256 kb/s 48 kHz ; −14,1 LUFS, crête vraie −2,1 dBTP ; son décodé du MP4 : 0 échantillon de décalage.
- 12 images clés relues dans le MP4 (0 ; 1,5 ; 3,4 ; 5,5 ; 7,6 ; 10,45 ; 12,6 ; 14,6 ; 16,9 ; 17,2 ; 18,6 ; 20,7 ; 21,9 s) : textes lisibles,
  rien ne se chevauche (corrigé : « Not even on PS5 Pro » et « STILL OVER » couvraient le titre de la barre), texte fini avant y ≈ 1570.
- Son : volume par scène (accroche −15,3, budget −18,6 exprès, la ville est vide ; remplissage −13,1 ; Pro −13,1 ; fin −15,9 LUFS) ;
  par bus à gain fixe : bruitages ≈ −12 LUFS, ambiance ≈ −23, musique ≈ −21 (les fonds restent ~8 dB sous les bruitages) ;
  limiteur au plus −5 dB, plus de 1 dB pendant 1,3 s.
- **Son pas écouté par Claude** (vérifié seulement par mesures) : à écouter avant de poster.
