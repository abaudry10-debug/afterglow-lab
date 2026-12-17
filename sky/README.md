# extra-42-T-sky — « Fly up until the sky turns BLACK. »

Fichier : `export/extra-42-T-sky.mp4` (25,0 s, 1080×1920, 30 i/s, boucle parfaite). Produit le 17/12 (nuit).

Demande de l'auteur (17/12) : « Fais encore plus beau cette fois-ci, éducatif et wow ». Sujet, concept, textes et montage choisis par Claude.

- **Pilier** 3 (expérience visuelle qui évolue : une seule prise de la mer jusqu'à l'orbite) + vraie leçon de physique · **méthode** M1
  (tout est calculé en code, aucune image extérieure, aucun code à l'écran)
- **Accroche** : forme « progression / défi » (« Fly up until / the sky turns **BLACK.** »), mouvement dès l'image 0 (la caméra monte
  au-dessus de la mer au coucher du soleil), destination annoncée et visible sur l'échelle d'altitude (SPACE en or) ; deux compteurs
  qui montent tout le clip : l'altitude (0,22 → 440 km) et « AIR BELOW YOU » (3 % → 99,99+ %).
- **Gabarit** : E « escalade » sans coupe vers une destination annoncée (C2, C4, C5), mais sans jauge de « techniques » : la progression
  est l'altitude. Trio différent du clip précédent (pop-in : pilier 2 / M1 / question → ici pilier 3 / M1 / progression).

## Pourquoi ce sujet

- **Nos chiffres** (`journal/enseignements.md`) : nos succès sont une évolution continue, comptée, vers une destination (50 years, C2/C5),
  sans coupe après l'accroche (C4), avec un émerveillement jusqu'au bout (S2). Ici : une seule prise, deux compteurs, et la plus belle
  image (le coucher de soleil vu de l'orbite) arrive à la fin.
- **Public large** : « pourquoi le ciel est bleu / pourquoi les couchers de soleil sont orange » est une question que tout le monde s'est
  posée ; l'angle jeu vidéo est la fin (les moteurs de jeu calculent ce ciel ainsi, à chaque image) et le rendu lui-même.
- **Variété** : les 4 vitrines précédentes allumaient des techniques une à une (ps1, ocean, pop-in) ; celle-ci est un voyage.

## Ce que le moteur calcule vraiment (`engine.js`, WebGL2, écrit de zéro)

La couleur du ciel n'est pas peinte : elle sort de la diffusion de la lumière du soleil par l'air, selon la méthode d'Unreal Engine
(Sébastien Hillaire, « A Scalable and Production Ready Sky and Atmosphere Rendering Technique », EGSR 2020) :

| Élément | Ce que fait le moteur | Référence |
|---|---|---|
| Ciel | marche le long de chaque rayon de vue : diffusion de Rayleigh (molécules, ∝ 1/λ⁴ : coefficients bleu/rouge = 33,1/5,8 ≈ 5,7), de Mie (poussières, toutes couleurs), absorption de l'ozone ; air réparti en exponentielle (8 km pour les molécules, 1,2 km pour les poussières) | Bruneton & Neyret 2008, Hillaire 2020 (coefficients de la Terre) |
| Lumière du soleil | table de transmittance (ce qui reste du soleil après la traversée de l'air, selon l'altitude et l'angle) + ombre de la planète | Bruneton 2017 (paramétrage) |
| Diffusion multiple | table 32×32 calculée au démarrage (lumière rebondie plusieurs fois) | Hillaire 2020, §5.5 |
| Nuages | couche de cumulus volumétrique (1,5–4,6 km) : densité par bruit, marche de rayon, ombre propre, phase à deux lobes (liseré doré à contre-jour) ; une trouée sur la trajectoire de la caméra | méthode courante dans les jeux (Schneider, Horizon Zero Dawn, 2015), simplifiée |
| Relief, mer | carte des hauteurs en bruit « érodé » (fjords), marche de rayon ; mer avec Fresnel, reflet du ciel calculé, reflet du soleil | — |
| Couleurs du soir | **aucune couleur ajoutée** : le soleil bas traverse plus d'air, le bleu est diffusé en route, il reste l'orange | conséquence directe du calcul |
| Espace | au-dessus de ~100 km il n'y a presque plus d'air : le ciel devient noir de lui-même ; étoiles ajoutées (voir honnêteté) | — |

Tourne en ~5 s par image en 1080×1920 dans le cloud (SwiftShader, sans carte graphique) ; un jeu fait le même calcul avec des tables précalculées, 60 fois par seconde.

## Les faits à l'écran (vérifiés)

| Texte | Vérification |
|---|---|
| Air bounces blue light ~6× more than red | coefficients de Rayleigh de la Terre 33,1 / 5,8 = 5,7 (bleu 440 nm / rouge 680 nm) ; (680/440)⁴ = 5,7 |
| short waves scatter more (1/λ⁴) | loi de Rayleigh |
| a cloud drop is ~20× wider than a light wave | gouttes de nuage ~10–20 µm, lumière visible 0,4–0,7 µm |
| HALF THE AIR IS BELOW YOU (5,5 km) | pression à 5,5 km ≈ 50 % de celle du niveau de la mer (atmosphère type) |
| AIR BELOW YOU (compteur) | 1 − pression relative de l'atmosphère type (US 1976), interpolée |
| Low sun: its light crosses ~40× more air | masse d'air à l'horizon ≈ 38 fois celle au zénith |
| from 35 km, you see 670 km | distance à l'horizon √(2Rh) = √(2 × 6 371 × 35) ≈ 668 km |
| 99% of the air is below you now (35 km) | pression à 35 km ≈ 0,56 % |
| SPACE STARTS HERE (100 km) | ligne de Kármán (convention de la FAI) |
| 100 km of air around a 12,742 km planet | diamètre de la Terre 12 742 km |
| shrink Earth to a basketball: the whole sky is 2 mm thick | ballon de 24 cm : 24 cm × 100 / 12 742 ≈ 1,9 mm |
| SPACE STATION (≈ 400 km) | orbite de l'ISS ~400–420 km |

## Honnêteté

- Le soleil se couche derrière la Terre en ~4 s : en orbite c'est réel (16 couchers par jour, NASA), mais pas aussi vite ; la plongée
  finale (440 km → 220 m en 2,5 s) est un raccourci pour boucler.
- Les étoiles sont ajoutées à la main et plus visibles qu'une caméra ne les montrerait de jour ; les lumières des villes aussi.
- La trouée dans les nuages est placée exprès sur la trajectoire ; l'exposition s'adapte à l'altitude comme l'œil.
- La planète (relief, côtes, nuages) est inventée ; seules l'atmosphère et ses chiffres sont ceux de la Terre.
- « Game engines compute this sky for every pixel, every frame » : vrai pour les moteurs qui utilisent ce modèle (Unreal Engine, Frostbite) ;
  ils passent par des tables précalculées pour aller vite.

## Le déroulé (25 s, 96 BPM, une mesure de 2,5 s par étape)

| Temps | Altitude | Texte |
|---|---|---|
| 0–2,5 s | 0,22 → 0,6 km, mer au coucher du soleil, banc de nuages devant | Fly up until / the sky turns BLACK. |
| 2,5 s | 0,6 km | WHY IS IT BLUE? (schéma : le bleu rebondit partout, le rouge passe) |
| 5 s | 2,5 km, dans la trouée des nuages | WHY ARE CLOUDS WHITE? (schéma : la goutte renvoie toutes les couleurs) |
| 7,5 s | 5,5 km, au-dessus de la mer de nuages | HALF THE AIR IS BELOW YOU (schéma : colonne de molécules) |
| 10 s | 12 km | WHY ARE SUNSETS ORANGE? (schéma : trajet court à midi, long au coucher) |
| 12,5 s | 35 km | THE HORIZON CURVES (schéma : 670 km d'horizon) |
| 15 s | 100 km, ciel noir | SPACE STARTS HERE (schéma : plus de molécules, plus de lumière vers l'œil) |
| 17,5 s | 400 km, le soleil descend vers le bord de la Terre | THE WHOLE SKY IS THIS LINE (schéma : la Terre et son air à l'échelle) |
| 20–22,5 s | orbite, nuit, liseré orange et bleu, villes | Not one color here / is painted. · Sunlight + air. · Game engines compute this sky / for every pixel, every frame. |
| 22,5–25 s | plongée jusqu'à la mer, le soleil revient | l'accroche revient à 24,2 s (raccord de boucle) |

## Le son (`clip/sound.mjs`)

96 BPM, Emaj9 – C#m9 – Amaj9 – Bsus. Accroche : nappe, arpège qui monte, basse. Une couche de plus par étape, le filtre s'ouvre avec l'altitude.
Le **vent** suit la densité de l'air et la vitesse de montée : fort au ras de la mer, plus fort dans les nuages, il s'éteint en montant ; à 100 km
la batterie et la basse s'arrêtent (« pas d'air, pas de son ») : grand coup grave, piano lointain, chœur. Coucher de soleil orbital : un accord qui
s'ouvre ; « Sunlight + air. » : coup et pluie de notes ; plongée : le vent revient en souffle descendant. −14 LUFS, crête vraie ≤ −1,5 dBTP.
Son pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.

## Tournage

```
node sky/clip/render.cjs 2 1      # 750 images (deux navigateurs, reprend là où il s'est arrêté) → film/sky/video.mp4, ~1 h
node sky/clip/make-clip.mjs       # son + montage → sky/export/extra-42-T-sky.mp4
```
Réglages de la page : `index.html?t=12` (un instant), `?scale=0.35` (essai rapide), `?noui` (sans textes).
