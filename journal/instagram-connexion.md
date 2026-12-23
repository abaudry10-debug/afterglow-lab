# Connexion à Instagram (statistiques des Reels)

Comment le dépôt lit les statistiques privées du compte Instagram, et comment la garder branchée.
Décidé par l'auteur le 16/12 (« connectons Instagram »), sur le modèle de `journal/youtube-connexion.md`.

## Ce que ça donne

Pour chaque Reel, deux fois par jour, avec jusqu'à 48 h de retard selon Instagram :
vues, comptes touchés, j'aime, commentaires, **partages**, enregistrements, **« balayés 3 s »** (`reels_skip_rate` :
la part des vues passées dans les 3 premières secondes, plus bas = meilleure accroche) et **visionnage moyen**.
Pas de courbe de rétention complète (l'API ne la donne pas). Plus les abonnés gagnés par jour (30 derniers jours).

Fichiers : `journal/analytics/instagram-latest.md` (lisible), `instagram-latest.json` (détail), `instagram.csv` (historique),
et une section « Instagram » dans `journal/analytics/hooks.md` (bilan des accroches). Script : `tools/ig-insights.mjs`,
lancé par le même workflow que YouTube (`.github/workflows/yt-analytics.yml`). Un échec Instagram ne bloque jamais le relevé YouTube.

## Ce qui est en place (branché le 23/12, premier relevé réussi : 30 Reels)

Meta ne propose plus l'ancienne « connexion Instagram » : on passe par **API setup with Unified login**.

- Une appli Meta à l'auteur, en mode développement (elle ne sert qu'à son compte).
- Un seul secret GitHub du dépôt, `IG_TOKEN` : la clé d'un **utilisateur système**, à qui le compte @afterglowstudiodev est confié.
  L'écran de Meta l'annonce **sans date d'expiration** : il n'y a donc plus de renouvellement, et `GH_SECRETS_TOKEN` ne sert plus.
- Le script appelle `https://graph.facebook.com/v26.0` : `me/assigned_instagram_accounts` donne l'identifiant du compte, puis `<id>/media`
  et `<reel>/insights`. (`me` désigne l'utilisateur système, pas le compte Instagram.) Le script ne fait que lire.
- Le dépôt est public : la clé part dans un en-tête, jamais dans une adresse, et elle est retirée des messages d'erreur.

## Les étapes pour l'auteur (à refaire seulement si la clé est perdue ou révoquée)

Les menus de Meta changent souvent de nom : si un libellé ne correspond pas exactement, cherche le plus proche.

### 1. Compte développeur Meta (5 min)

Pas besoin d'un compte Meta « Afterglow » : le **compte Facebook personnel** de l'auteur suffit (en créer un sur facebook.com sinon).
L'appli n'est qu'un outil ; le compte Instagram de la chaîne s'y branche à l'étape 3, avec ses propres identifiants Instagram.

1. Ouvre https://developers.facebook.com/ → en haut à droite **Log in** (« Se connecter ») → compte Facebook personnel.
2. En haut à droite **Get Started** (« Commencer ») : accepter les conditions, confirmer le téléphone ou l'e-mail (code reçu),
   activité « Developer » (ou « Creator ») → **Complete registration**.
3. La page des applis est alors https://developers.facebook.com/apps (« My Apps ») : bouton **Create App**.

### 2. Créer l'appli (5 min)

1. **My Apps** (« Mes applis ») → **Create app**.
2. Nom : `Afterglow stats`, e-mail de contact : le tien → **Next**.
3. Cas d'usage (« Use cases ») : coche **Manage messaging & content on Instagram** (« Gérer les messages et le contenu sur Instagram ») → **Next**.
4. Portefeuille d'entreprise (« Business portfolio ») : **I don't want to connect a business portfolio yet** (« pas maintenant ») → **Next** → **Create app**
   (Meta peut redemander ton mot de passe).

### 3. Donner l'accès aux statistiques et créer la clé

1. Tableau de bord de l'appli : **Use cases** → **Customize** à côté du cas d'usage Instagram → **API setup with Unified login**.
2. Autorisations : `instagram_basic` et surtout **`instagram_manage_insights`** (sans elle, aucune statistique).
3. Le compte @afterglowstudiodev doit être testeur : **App roles** → **Roles** → **Add people** → **Instagram Tester**, puis accepter l'invitation
   dans l'appli Instagram (Paramètres → Sites web et applis → Invitations de testeur).
4. **Generate access tokens** → choisir le compte → copier la clé. Elle n'est montrée **qu'une fois** ; ne la coller qu'à l'étape 4.

### 4. Ranger le jeton dans GitHub (2 min)

1. Sur GitHub, dépôt **afterglow-lab** → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Name : `IG_TOKEN`, Secret : le jeton copié → **Add secret**.

### 5. Premier relevé

Dis-le à Claude : il lance le relevé et vérifie le résultat. Ou toi-même : dépôt → **Actions** → « Stats YouTube Analytics (et Instagram) » →
**Run workflow**. Après ~1 min, `journal/analytics/instagram-latest.md` apparaît.

## Pour les sessions Claude

- Relevé immédiat : `gh api -X POST repos/abaudry10-debug/afterglow-lab/actions/workflows/yt-analytics.yml/dispatches -f ref=main`, ~1 min, `git pull`.
- À la publication d'un Reel : mettre son identifiant (colonne `media_id` de `instagram.csv`, ou liste « Reels à relier » de `hooks.md`)
  dans la colonne `ig_media_id` de `journal/hooks.csv`, sur la ligne du clip.
- Erreur code 190 (clé révoquée ou expirée) dans le journal du workflow : refaire les étapes 3.4 et 4.
- Tester une modification du script : lancer le workflow avec `-f ref=<branche>`, il committe le relevé sur cette branche.
- L'API ne donne pas les abonnés gagnés par Reel (seulement par jour, avec environ 2 jours de retard) : pour un Reel précis, capture de l'auteur.
- « Mesures refusées par Instagram » : Meta retire ou renomme parfois une mesure ; le script continue avec les autres et le note.
- TikTok reste par captures (son API ne donne pas la rétention pour un compte personnel ou créateur).
