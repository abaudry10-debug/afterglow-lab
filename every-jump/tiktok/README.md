# extra-54-A-every-jump-tiktok — « Every jump » remonté pour TikTok

19,5 s (24 s à l'origine), 1080×1920, 30 i/s, boucle sans couture (image et son). Fichier : `export/extra-54-A-every-jump-tiktok.mp4`.
Même course, mêmes 20 versions, mêmes textes en anglais que `../` ; seul le montage change. Rien n'est publié sans l'accord de l'auteur.

## Pourquoi
Le même fichier a fait 403 183 vues sur Instagram et 566 sur TikTok. Captures TikTok de l'auteur (26/12, 18h18) : la moitié du public est partie
à 4 s, la courbe tient jusqu'à ~20 s, puis tombe de ~33 % à ~8 % sur les 4 dernières secondes. On corrige ces deux endroits, et on ne touche pas au milieu.

| Moment | Avant | Maintenant |
|---|---|---|
| 0 → 1 s | rectangles gris | le monde fini, Pixel en plein bond vers le château, compteur 20 / 20 |
| 1 → 1,5 s | — | tout se défait, une version par image, le compteur redescend à 1 |
| version 5 (un monde) | 3,5 s | 3,5 s |
| version 8 (ombres) | 6,5 s | 5 s (les 7 premières transformations vont deux fois plus vite) |
| versions 9 à 20 | une par seconde | une par seconde |
| de la version 20 à la fin | 5,5 s | 2,5 s, dont 1,5 s de texte ; Pixel ne s'assoit plus, il bondit |
| boucle | le bond, puis les rectangles | le bond de la fin continue dans la première image |

Textes remontés dans la zone que TikTok laisse libre (la jauge était à la limite de la légende) ; ceux de la fin prennent la place de l'accroche.

## Fichiers
`plan.js` (temps du clip T ↔ temps de la course g, nouvelle fin, caméra) · `ui.js` (textes, tous dans `TEXTS` : une langue = une entrée) ·
`index.html` (`?t=12.3`, `?noui`, `?uionly`, `?lang=en`) · `clip/`. Le moteur est celui de `../` (deux réglages facultatifs ajoutés à `engine.js`, sans effet sur l'original).

## Refaire le clip
    node every-jump/tiktok/clip/render.cjs 4 1.5       # le jeu, sans textes, ~20 min, reprend où il s'est arrêté
    node every-jump/tiktok/clip/render.cjs textes en   # les textes seuls, ~2 min
    node every-jump/tiktok/clip/make-clip.mjs en       # son + montage → export/
Changer un mot ou une langue : seulement les deux dernières lignes. Son écrit en code, vérifié par mesures, pas écouté par Claude.
