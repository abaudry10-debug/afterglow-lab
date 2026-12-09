# afterglow-lab

Chaîne Afterglow Studio (@afterglowstudiodev) : YouTube Shorts, TikTok, Instagram. L'auteur de la chaîne parle français ; les textes des clips sont en anglais.

**Avant tout conseil de publication ou nouveau clip, lire `journal/`** :
- `journal/publications.md` : ce qui a été posté, quand, avec quel texte, et les chiffres relevés
- `journal/decisions.md` : les règles en vigueur, les tests en cours et pourquoi
- `journal/clips.md` : tous les clips produits et leur statut

**Tenir le journal à jour** dès que l'auteur dit avoir publié ou envoie des chiffres (captures) :
ajouter le post ou le relevé, puis noter toute décision nouvelle dans `decisions.md`. Committer et pousser aussitôt.

**Chiffres YouTube automatiques** : `node tools/yt-stats.mjs` relève vues, j'aime et commentaires de chaque vidéo
et les ajoute à `journal/youtube.csv` (la clé API est ajoutée par l'environnement cloud, jamais écrite dans le dépôt).
Après un relevé, reporter les nouveaux chiffres dans `journal/publications.md` (repérer les vidéos par titre et date).
TikTok et Instagram : uniquement par captures.
