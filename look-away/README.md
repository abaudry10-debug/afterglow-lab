# extra-59-T-look-away — « Don't look away from the dog. »

23,0 s, 1080×1920, 30 i/s, boucle. Fichier : `export/extra-59-T-look-away.mp4`.
Idée proposée par le coordinateur, validée par l'auteur le 22/12 (« Lance la 1 »).

## Le clip
Pixel court et saute, on doit compter ses sauts (10). Pendant ce temps, le monde se dégrade des bords vers lui : le décor devient des cubes,
les couleurs s'en vont, et le château devient un chat géant. Puis on montre tout, le chat ouvre les yeux, un disque net se promène
(« No Man's Sky in VR does this on purpose »), et le clip entier repasse à l'envers en 2 s jusqu'à l'image 0.
Ajouts de Claude à l'idée validée : compter les sauts (une vraie raison de ne pas quitter Pixel des yeux), le chat, le rembobinage.

## Comment ça marche
- Chaque image est calculée deux fois (belle, grossière) et assemblée selon la distance à Pixel : le principe du rendu fovéal.
- Réglage (`decay` dans `plan.js`) : le bord du fondu avance d'environ 85 pixels par seconde, chaque endroit met environ 6 s à changer. Les cubes ont la
  couleur moyenne de ce qu'ils remplacent. Les textes de la course restent collés à Pixel pour ne pas déplacer le regard.
- **Limite** : sur un téléphone, l'écran n'occupe qu'une petite partie du champ de vision ; beaucoup de gens verront quelque chose changer. Le clip reste
  juste dans ce cas (« Did you notice everything else? » est une question). L'effet n'a pas été testé sur de vrais spectateurs.

## Ce que le clip affirme, et d'où ça vient (vérifié le 22/12)
- **No Man's Sky en VR le fait.** Mise à jour Echoes (25/08/2023) sur PS VR2 : seule la zone regardée est calculée en pleine résolution (UploadVR,
  uploadvr.com/no-mans-sky-foveated-rendering-psvr2-echoes-update ; aussi Road to VR). « Does this » = moins de détail hors du regard ; pas de cubes ni de chat,
  c'est précisé dans la description YouTube.
- **Gain** (non affiché) : « up to 3.6x faster » avec suivi du regard, cas idéal d'une démo Unity (unity.com, The next generation of VR gaming on PS5).
- **Ne pas voir partir les couleurs** (description YouTube) : Cohen, Botch et Robertson, PNAS 2020 (PMC7306755), en VR : près d'un tiers des participants
  n'ont rien remarqué quand moins de 5 % du champ visuel restait en couleur. Regard libre, sans consigne : pas la même expérience que notre clip.

## Pourquoi cette forme
- L'image de l'accroche continue sans coupe (C4), une réponse est promise dès la 1re seconde et n'arrive qu'à 13,5 s (S5), la boucle donne une raison de revoir.
- **Hypothèse testée** : une consigne au spectateur (« compte ») dont la réponse arrive tard garde ≥ 80 % à mi-vidéo et dépasse 100 % regardé grâce aux revisionnages.
- Veille : sujet absent de `journal/veille/niches.md`, pas de verdict.

## Fichiers
`plan.js` (course, sauts, caméra, dégradation, regard, rembobinage) · `world.js` (les deux mondes) · `engine.js` (WebGL2 ; `FS_MIX` = l'assemblage, `FS_LOOK` = les couleurs)
· `ui.js` (textes) · `clip/` (tournage, son, montage).

## Refaire le clip
    node look-away/clip/render.cjs 4 1.5     # ~15 min, reprend là où il s'est arrêté (vider film/look-away/frames après un changement)
    node look-away/clip/make-clip.mjs        # son + montage → export/
Son écrit en code (120 BPM, do majeur) : l'orchestre devient des bips en même temps que l'image. Pas écouté par Claude (vérifié par mesures).
