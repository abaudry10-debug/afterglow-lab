# extra-34-T-map-scale — « Every GTA map. To scale. » (2001 → GTA 6)

Fichier : `export/extra-34-T-map-scale.mp4` (24,0 s, 1080×1920, 30 i/s, boucle parfaite). Produit le 16/12.

- **Pilier** 3 (expérience visuelle, jeux nommés) · **méthode** M3 (données animées, aucune image des jeux, aucun code à l'écran)
- **Accroche** : progression avec destination (« Every GTA map. / To scale. » + « 2001 → 2026 », la plus grande carte visible dès l'image 0)
- **Gabarit** : **E « escalade »**, le premier construit d'après `journal/analyse-structure-2026-12-16.md`

## Hypothèse testée

C5 (`journal/enseignements.md`) : une escalade vers une destination annoncée retient-elle **hors du sujet « graphismes »** ?
Si la courbe de ce clip s'aplatit vers la fin comme celle de « 50 years », c'est la structure qui compte, pas le sujet.
Aussi C4 : aucune coupe entre 0 et 7 s (une seule caméra, une plongée puis un dézoom continu).

**Veille** (`journal/veille/niches.md`) : « game map size comparison » **ouvert** (5,3 M de recherche, 15 % pour les grosses chaînes,
petites chaînes à 5–6 M de vues), « GTA 6 map » **ouvert** mais très fréquenté (VicePulse, Tendies : GTA 5 contre GTA 6).
Notre angle : la chronologie de toute la série, une carte après l'autre, avec le retournement de GTA 4.

## Le déroulé

| Temps | Ce qu'on voit | Texte |
|---|---|---|
| 0–0,45 s | Toutes les cartes emboîtées, GTA 6 autour ; jauge 2001 → 2026 pleine | Every GTA map. / To **scale.** · 2001 → 2026 |
| 0,45–1,9 s | Plongée : les cartes disparaissent de GTA 6 à Vice City, la jauge recule jusqu'à 2001 | (l'accroche reste) |
| 2,0 s | GTA 3 (2001) : 8.1 km² | — |
| 4,0 s | Vice City (2002) se trace autour : 9.1 km² | — |
| 5,5 s | San Andreas (2004) dépasse l'écran, la caméra recule : 38.2 km² | **×4** in 2 years. |
| 8,3 s | GTA 4 (2008) se trace **dans** San Andreas, on ne recule pas : 16.1 km² | **Smaller?!** |
| 10,7 s | GTA 5 (2013) : 75.8 km² | **×2** San Andreas. |
| 13,35 s | montée | And GTA 6? |
| 13,9 s | GTA 6 (2026) entoure tout | **≈ 2× GTA 5.** (Rockstar, 2026) |
| 17,4–21,9 s | GTA 6 glisse à gauche ; GTA 4, GTA 5 et RDR2 arrivent à droite, à la même échelle, signe ≈ | Nearly these 3 / **combined.** |
| 21,9–23,35 s | Retour à l'emboîtement de l'image 0 | 25 years: / **≈ ×19** |
| 23,35–24 s | L'accroche revient : la dernière image raccorde à la première (PSNR 34,8 dB, seules les lumières scintillent) | Every GTA map. / To scale. |

Mention permanente : « Shapes: illustration, not game maps · Areas: Insider Gaming 2023, ScreenRant (RDR2, approx.) · GTA 6: Rockstar via Edge, 2026 (approx.) ».

## Ce qui est vérifié (et comment c'est dit)

- **GTA 3 à GTA 5** (surfaces affichées en km²) : Bryson Maddock, « A list of every GTA map and its size », Insider Gaming, 8/11/2023
  (https://insider-gaming.com/a-list-of-every-gta-map-and-its-size/) : Liberty City (GTA 3) 8.12, Vice City 9.11, San Andreas 38.2,
  Liberty City (GTA 4) 16.14, Los Santos (GTA 5) 75.84. Une seule source pour toute la série, pour que les tailles soient comparables entre elles.
  Les surfaces des cartes de GTA **varient beaucoup selon les sources** (GTA 5 : 31 mi² chez ScreenRant, 49 mi² chez TheGamer, qui comptent la mer
  ou non) ; d'où une seule source et la mention à l'écran.
- **GTA 6** : Rockstar à Edge (rapporté par TweakTown le 29/10/2026 et IBTimes UK le 30/10/2026) : « roughly twice the size » de GTA 5,
  et une surface totale « nearly as large as the playable maps of GTA 4, GTA 5 and Red Dead Redemption 2 combined ». Aucune surface en km² n'est
  publiée : le clip n'en affiche pas, seulement « ≈ 2× GTA 5 » ; la forme est dessinée à 2 × 75.84 km².
  Une autre version (le youtubeur TGG, Vice, 28/08/2026 : « environ 3 fois RDR2 ») est plus ancienne et indirecte : pas retenue.
- **RDR2** : ~29 mi² (ScreenRant, « The 25 Biggest Open-World Video Games, Ranked By Size », estimation de l'auteur) ≈ 75 km², marqué « approx. ».
- **≈ ×19** : 2 × 75.84 / 8.12 = 18,7 (calcul).
- **×4 in 2 years** : 38.2 / 9.11 = 4,2 (Vice City 2002 → San Andreas 2004). **×2 San Andreas** : 75.84 / 38.2 = 1,99.
- Les **formes** des îles sont inventées (générées par le code, une graine par jeu) : seule leur surface est celle du jeu. Aucune carte, image,
  logo ou capture des jeux. Les noms des jeux sont cités pour ce qu'ils sont (usage descriptif).

## Technique

- `plan.js` : surfaces, temps forts, partagés par la page et le son. `index.html` : la page se dessine à l'instant t (`window.__render`).
  Les îles : contour en coordonnées polaires (harmoniques), ramené à la surface exacte (formule du lacet), lumières tirées au hasard dans l'île.
  Caméra : px/km interpolé en log entre des cadrages qui font tenir chaque île dans 840 × 720 px ; grille de km qui suit le zoom et barre d'échelle.
- `clip/sound.mjs` : son en code, une note par carte (ré majeur, de plus en plus aiguë ; GTA 4 descend), compteur qui roule, souffles,
  montée avant GTA 6 ; fond à 100 BPM, 10 mesures = 24 s (la boucle raccorde), une couche de plus à chaque carte ; mer très basse.
  −14,0 LUFS, crête vraie −1,7 dBTP. **Son pas écouté par Claude** (mesures seulement) → à écouter avant de poster.
- Tournage : `CLIPS_TOOLS=/opt/node-tools/package.json node tools/film.mjs map-scale --out film/map-scale --seconds 24 --size 1080x1920 --frames`
  puis `node map-scale/clip/make-clip.mjs`.
