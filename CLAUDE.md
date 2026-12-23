# afterglow-lab

Chaîne Afterglow Studio (@afterglowstudiodev) : YouTube Shorts, TikTok, Instagram. L'auteur de la chaîne parle français ; les textes des clips sont en anglais.

**Avant tout conseil de publication ou nouveau clip, lire `journal/`** :
- `journal/publications.md` : ce qui a été posté, quand, avec quel texte, et les chiffres relevés
- `journal/decisions.md` : les règles en vigueur, les tests en cours et pourquoi
- `journal/clips.md` : tous les clips produits et leur statut

**Tenir le journal à jour** dès que l'auteur dit avoir publié ou envoie des chiffres (captures) :
ajouter le post ou le relevé, puis noter dans `decisions.md` ce qui a été décidé. Committer et pousser aussitôt.
Les idées et souhaits du moment de l'auteur ne sont pas des règles : n'ajouter une règle que s'il le décide explicitement.

**Chiffres YouTube automatiques** : `node tools/yt-stats.mjs` relève vues, j'aime et commentaires de chaque vidéo
et les ajoute à `journal/youtube.csv` (la clé API est ajoutée par l'environnement cloud, jamais écrite dans le dépôt).
Après un relevé, reporter les nouveaux chiffres dans `journal/publications.md` (repérer les vidéos par titre et date).
**Statistiques YouTube Studio** (rétention, % regardé, partages, abonnés, sources de trafic, public) : relevées 2 fois par jour par GitHub Actions
(`tools/yt-analytics.mjs`, secrets GitHub YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN) dans `journal/analytics/` (`latest.md`, `latest.json`, `videos.csv`) : faire `git pull` avant de les lire.
**Statistiques Instagram** (vues, partages, enregistrements, « balayés 3 s », visionnage moyen) : relevées par le même workflow
(`tools/ig-insights.mjs`, secret IG_TOKEN, connexion unifiée de Meta, branchée le 23/12) dans `journal/analytics/instagram-latest.md` et la section Instagram de `hooks.md` ;
connexion et réparation : `journal/instagram-connexion.md` (décidé le 16/12). TikTok : uniquement par captures.

**Boucle d'amélioration continue** (décidée par l'auteur le 16/12, fait partie du processus) : suivre `journal/amelioration-continue.md`.
Avant un clip, lire `journal/analytics/hooks.md` et `journal/enseignements.md` et choisir une hypothèse à tester ;
à la publication, enregistrer la vidéo dans `journal/hooks.csv` ; quand un clip devient jugeable, mettre à jour `journal/enseignements.md`.
Connexion à YouTube Studio et réparation : `journal/youtube-connexion.md`. Relevé immédiat :
`gh api -X POST repos/abaudry10-debug/afterglow-lab/actions/workflows/yt-analytics.yml/dispatches -f ref=main`, puis `git pull`.
