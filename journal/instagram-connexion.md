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

## Ce qui est en place (côté dépôt)

- Une appli Meta à toi, en **mode développement** (jamais publiée, aucune validation Meta : elle ne sert qu'à ton compte).
  Elle a seulement la lecture : `instagram_business_basic` et `instagram_business_manage_insights`. Elle ne peut rien publier.
- Deux secrets GitHub du dépôt (Settings → Secrets and variables → Actions), jamais écrits dans le dépôt ni collés dans une conversation :
  - `IG_TOKEN` : le jeton Instagram (valable 60 jours) ;
  - `GH_SECRETS_TOKEN` : un jeton GitHub qui a seulement le droit de modifier les secrets de ce dépôt. Il sert à ranger le nouveau
    jeton Instagram que le relevé demande chaque jour : ainsi le jeton n'expire jamais. Sans lui, tout marche quand même 60 jours.
- L'état du jeton est écrit en haut de `instagram-latest.md` : « renouvelé automatiquement le … » (tout va bien) ou
  « ⚠️ … expire vers le … » (refaire l'étape 3).

## Les étapes pour l'auteur (20 à 30 minutes, une seule fois)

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

### 3. Donner l'accès aux statistiques et créer le jeton (5 à 10 min)

1. Dans le tableau de bord de l'appli : **Use cases** (menu de gauche) → **Customize** (« Personnaliser ») à côté de « Manage messaging & content on Instagram ».
2. Onglet **Permissions and features** : à la ligne `instagram_business_manage_insights`, clique **Add** (« Ajouter »).
   Vérifie que `instagram_business_basic` est aussi ajoutée. Les autres (messages, commentaires, publication) ne servent à rien : laisse-les.
3. Menu **API setup with Instagram login** (« Configuration de l'API avec la connexion Instagram ») → section **2. Generate access tokens** → **Add account**.
4. Connecte-toi avec le compte Instagram de la chaîne (@afterglowstudiodev) et accepte les autorisations.
   - Si Meta dit que le compte doit être testeur : menu **App roles** → **Roles** → **Add people** → **Instagram Tester** → le nom du compte ;
     puis dans l'appli Instagram : Paramètres → **Sites web et applis** (ou « Apps and websites ») → **Invitations de testeur** → **Accepter**. Recommence le point 3.
5. Le compte apparaît dans la liste : clique **Generate token** à côté, coche la case qui confirme, et **copie le jeton**
   (une longue suite de lettres, il n'est montré qu'une fois). Ne le colle nulle part ailleurs qu'à l'étape 4.

### 4. Ranger le jeton dans GitHub (2 min)

1. Sur GitHub, dépôt **afterglow-lab** → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Name : `IG_TOKEN`, Secret : le jeton copié → **Add secret**.

### 5. Le jeton GitHub qui renouvelle tout seul (5 min, conseillé)

1. Ouvre https://github.com/settings/personal-access-tokens/new (jeton « fine-grained »).
2. Nom : `afterglow ig token`, **Expiration** : *No expiration* (ou 1 an, à refaire alors dans un an).
3. **Repository access** : *Only select repositories* → `afterglow-lab`.
4. **Permissions** → **Repository permissions** → **Secrets** : *Read and write* (rien d'autre ; GitHub ajoute « Metadata : Read » tout seul).
5. **Generate token**, copie-le, puis comme à l'étape 4 : nouveau secret nommé `GH_SECRETS_TOKEN`.

### 6. Premier relevé

Dis-le à Claude : il lance le relevé et vérifie le résultat. Ou toi-même : dépôt → **Actions** → « Stats YouTube Analytics (et Instagram) » →
**Run workflow**. Tant que la PR qui ajoute Instagram n'est pas fusionnée dans main, choisir sa branche dans la liste « Use workflow from ».
Après ~1 min, `journal/analytics/instagram-latest.md` apparaît.

## Pour les sessions Claude

- Relevé immédiat : `gh api -X POST repos/abaudry10-debug/afterglow-lab/actions/workflows/yt-analytics.yml/dispatches -f ref=main`, ~1 min, `git pull`.
- À la publication d'un Reel : mettre son identifiant (colonne `media_id` de `instagram.csv`, ou liste « Reels à relier » de `hooks.md`)
  dans la colonne `ig_media_id` de `journal/hooks.csv`, sur la ligne du clip.
- Erreur « jeton expiré » (code 190) dans le journal du workflow : refaire les étapes 3.5 et 4.
- « Mesures refusées par Instagram » : Meta retire ou renomme parfois une mesure ; le script continue avec les autres et le note.
- TikTok reste par captures (son API ne donne pas la rétention pour un compte personnel ou créateur).
