# extra-51-T-cartridge — « Blowing in the cartridge NEVER fixed it. » (Gaming Myths #1)

Premier épisode de la série **Gaming Myths** (guidelines « Strategic Growth Update » adoptées par l'auteur le 20/12).
22,0 s, 1080×1920, 30 i/s, boucle parfaite (image et son). Fichier : `export/extra-51-T-cartridge.mp4`.

## Pourquoi ce sujet
- L'auteur (20/12) trouve le stock non publié peu clair : il faut connaître le jeu (Fallout, gacha, GTA 6 FPS).
  Ici, rien à connaître : souffler dans une cartouche est un geste que tout le monde reconnaît, même sans avoir joué.
- Guidelines : prémisse visible dès la 1re image, 1er résultat avant 1,5 s, image continue de 4 à 7 s (C4),
  escalade vers une révélation finale (C5), phrase de fin dans la dernière 1,5 s puis boucle (C6).
- Série indépendante : chaque épisode de Gaming Myths tient seul ; la pastille « GAMING MYTHS #1 » donne une raison de suivre.

## Déroulé (un seul plan, aucune coupe)
| s | Image | Texte |
|---|---|---|
| 0 | On souffle dans la cartouche, la télé crache des parasites | Blowing in the cartridge / NEVER fixed it. |
| 0,8–1,35 | On l'enfonce, le jeu démarre | IT WORKED!? |
| 2,2–3,6 | La console devient transparente, la caméra plonge sur le connecteur | So what / REALLY fixed it? |
| 4,0–6,8 | ◀◀ le 1er essai : cartouche de travers de 2,4°, 12 broches sur 72 ne touchent pas, parasites | Slightly crooked: 12 pins miss. |
| 6,8–9,6 | On ressort, on souffle, on renfonce droit : 72/72, le jeu démarre | Pull it out… BLOW. Push it back in: 72/72. |
| 9,6–12,2 | On ressort et on renfonce **sans souffler** : 72/72 quand même | No blowing: Still 72/72. It was never the air. It was the re-insert. |
| 12,2–18,2 | 300 souffles (≈ 1 mois) : gouttelettes, vert-de-gris, taches ; renfoncée : 44/72 | But your breath is WET. BLOW ×300. 300 blows later: 44/72 pins work. |
| 18,2–20,4 | La caméra recule ; tampon | Nintendo literally said: DO NOT BLOW into your Game Paks or systems. |
| 20,4–22 | La cartouche remonte vers la bouche (= image 0) | Admit it. / You blew in it. |

## Faits et sources
- Connecteur NES à 72 broches, dit « zero insertion force » (chargement inspiré des magnétoscopes) ; les lames en nickel
  s'usent et se détendent ; sans frottement à l'insertion, les contacts s'encrassent et s'oxydent :
  [Today I Found Out](https://www.todayifoundout.com/index.php/2019/06/did-blowing-into-nintendo-cartridges-or-the-game-console-actually-do-anything/),
  [iFixit](https://www.ifixit.com/News/97647/ask-ifixit-does-blowing-into-gaming-cartridges-actually-fix-them).
- Ce qui réparait vraiment : ressortir et renfoncer la cartouche (nouveau point de contact). Le souffle n'y était pour rien (iFixit : biais de confirmation).
- Nintendo, page de dépannage NES : « Do not blow into your Game Paks or systems. The moisture in your breath can corrode
  and contaminate the pin connectors. » ; un avertissement semblable figurait au dos des cartouches N64 (mêmes sources).
- 300 souffles en un mois : test de Frankie Viturello (deux exemplaires du même jeu, l'un soufflé 10 fois par jour) → couche visible sur les broches (Today I Found Out).
- **Illustration** (signalée à l'écran) : la console, la cartouche « STAR QUEST » et le jeu sont inventés ; 2,4° de travers → 12 broches
  et 300 souffles → 44/72 sont des valeurs de la simulation (`plan.js` : un doigt qui remonte de plus de 14 px, ou trop corrodé, ne touche plus).
  Le compteur affiche exactement ce que calcule `PL.count()`.

## Son (`clip/music.mjs`)
Groove chiptune 120 BPM (Am F C G) qui s'efface pendant les rayons X et les 300 souffles, et se tait sous le tampon.
Bruitages calés sur `plan.js` : souffle continu dès l'image 0, glissement + « clac » à chaque mise en place, « clic » au retrait,
parasites de la télé (plus bas pendant le zoom), arpège de démarrage, balayage des contacts (bip aigu = touche, grave = rate),
bourdon d'erreur, rembobinage, un « pff » par souffle (au plus 1 toutes les 70 ms), impact du tampon, petite chute de notes à la fin.
−14,1 LUFS, crête vraie −2,5 dBTP, son décodé du MP4 calé à 0 échantillon. Son pas écouté par Claude (vérifié par mesures) → à écouter avant de poster.

## Refaire
```
CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs cartridge --out film/cartridge --seconds 22 --size 1080x1920 --frames
node cartridge/clip/make-clip.mjs          # → cartridge/export/extra-51-T-cartridge.mp4
node cartridge/clip/make-clip.mjs --audio  # le son seul, ses repères et son volume par partie
```
Tournage ~1 min, montage ~30 s.
