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
**Statistiques YouTube Studio** (rétention, % regardé, partages, abonnés, sources de trafic, public) : relevées chaque jour par GitHub Actions
(`tools/yt-analytics.mjs`, secrets GitHub YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN) dans `journal/analytics/` (`latest.md`, `latest.json`, `videos.csv`) : faire `git pull` avant de les lire.
TikTok et Instagram : uniquement par captures.
