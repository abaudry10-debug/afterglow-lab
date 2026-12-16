# La boucle d'amélioration continue

Décidé par l'auteur le 16/12 : chaque clip est un essai, ses chiffres sont relevés automatiquement, et ce qu'ils apprennent
nourrit le clip suivant. Cette boucle fait partie du processus de production, pour toutes les sessions.

```
  produire  ──►  publier  ──►  relever (auto)  ──►  analyser  ──►  apprendre
     ▲                                                               │
     └───────────────────────────────────────────────────────────────┘
```

## Les fichiers

| Fichier | Rôle | Qui l'écrit |
|---|---|---|
| `journal/hooks.csv` | Registre : chaque vidéo publiée, son clip, son pilier, sa méthode, sa **forme d'accroche**, son texte d'accroche et l'hypothèse qu'il teste | Claude, à la publication |
| `journal/analytics/latest.json`, `latest.md`, `videos.csv` | Statistiques YouTube Studio brutes (rétention, restés, abonnés, trafic, public) | GitHub Actions, 2 fois par jour |
| `journal/analytics/hooks.md`, `hooks.json` | Bilan des accroches : chaque clip comparé à la médiane de la chaîne, verdict, tendances par forme d'accroche | GitHub Actions (`tools/hook-report.mjs`) |
| `journal/analytics/instagram-latest.md`, `instagram-latest.json`, `instagram.csv` | Statistiques Instagram par Reel (vues, partages, enregistrements, balayés 3 s, visionnage moyen) ; section « Instagram » de `hooks.md` | GitHub Actions (`tools/ig-insights.mjs`), dès que le secret IG_TOKEN existe (`journal/instagram-connexion.md`) |
| `journal/enseignements.md` | Ce qu'on a appris, avec un statut (hypothèse, soutenu, contredit, proposé en règle) | Claude, à chaque bilan |
| `journal/decisions.md` | Les règles, seulement celles que l'auteur a décidées | Claude, sur décision de l'auteur |
| `journal/youtube-connexion.md` | Comment la connexion à YouTube Studio fonctionne et se répare | — |

## Les étapes, pour chaque session

### 1. Avant de produire un clip

1. `git pull`, puis lire `journal/analytics/hooks.md` (le haut : état de la connexion, repères) et `journal/enseignements.md`.
2. Choisir **une** hypothèse à tester avec ce clip (de préférence dans la colonne « Prochain test »), en plus du sujet.
   Une seule différence à la fois par rapport à un clip comparable, sinon on ne saura pas ce qui a marché.
3. Appliquer ce qui est « soutenu » sauf si le clip le teste exprès. Ne jamais traiter une « hypothèse » comme une règle.
4. Écrire l'hypothèse testée dans le README du clip.

### 2. À la publication (quand l'auteur dit avoir posté)

1. Ajouter une ligne à `journal/hooks.csv` : `video_id` (dans `journal/analytics/latest.json` ou l'URL YouTube), clip, date, série,
   pilier (1 secrets de jeux, 2 phénomènes de joueur, 3 expériences visuelles, 4 histoires-coulisses), méthode (M1 à M6),
   forme d'accroche, ouverture, texte d'accroche tel qu'affiché, hypothèse testée, et `ig_media_id` (identifiant du Reel, dans
   `journal/analytics/instagram.csv` ou la liste « Reels à relier » de `hooks.md` ; vide tant qu'il n'est pas relevé).
   Formes d'accroche utilisées : `affirmation`, `question`, `comparaison`, `progression`, `ia-demande`, `je-fabrique`, `mystere` (en ajouter si besoin, toujours en minuscules).
2. Le reste du journal comme d'habitude (`publications.md`, `clips.md`). Committer et pousser.

### 3. Relevé (automatique)

GitHub Actions relève YouTube Studio deux fois par jour et régénère `hooks.md`. Pour un relevé immédiat :
`gh api -X POST repos/abaudry10-debug/afterglow-lab/actions/workflows/yt-analytics.yml/dispatches -f ref=main`, ~1 min, `git pull`.
Analytics a 1 à 3 jours de retard : un clip est **jugé** quand ses 3 premiers jours et sa courbe de rétention sont arrivés (4 à 5 jours après).
Instagram : relevé automatique aussi (section « Instagram » de `hooks.md`). TikTok : seulement par les captures de l'auteur (à reporter dans `publications.md`).

### 4. Bilan (dès qu'un clip devient jugeable, et au moins une fois par semaine)

1. Lire son verdict dans `hooks.md` et sa courbe dans `latest.json` (où décroche-t-on ? après la révélation ?).
2. Mettre à jour `journal/enseignements.md` : la ligne de l'hypothèse testée (pour / contre), son statut, et une ligne dans « Journal des bilans ».
3. Un enseignement qui devient « soutenu » et qui changerait la façon de produire : le **proposer** à l'auteur.
   Il n'entre dans `decisions.md` que s'il le décide.
4. Mettre à jour la section « Prochain test » pour que la session suivante sache quoi essayer.

### 5. Chaque semaine (bilan large)

Relire tout `hooks.md` par forme d'accroche, pilier et méthode ; signaler à l'auteur les 2 ou 3 enseignements les plus nets
et le prochain test conseillé. Vérifier que la connexion est « jeton permanent ».

## Garde-fous

- Peu de vidéos, beaucoup de hasard : les vues varient du simple au quintuple sans raison visible. Juger sur restés,
  perf. relative et rétention à mi-vidéo plutôt que sur les vues, et sur au moins 3 clips avant de dire « soutenu ».
- Ne pas noyer : `hooks.md` est la page de lecture ; `latest.json` sert seulement à creuser un cas.
- Aucun secret dans le dépôt ni dans une conversation. Rien n'est publié sans l'accord de l'auteur.
