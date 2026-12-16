# Connexion durable à YouTube Studio

Comment le dépôt lit les statistiques privées de la chaîne (YouTube Analytics), et comment la garder branchée.

## Ce qui est en place

- Une appli Google à toi, « Afterglow stats » (Google Cloud, projet de l'auteur), avec un identifiant OAuth.
  Elle demande seulement la lecture : `yt-analytics.readonly` et `youtube.readonly`. Elle ne peut rien publier ni modifier.
- Trois secrets GitHub du dépôt (Settings → Secrets and variables → Actions) : `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`.
  Ils ne sont jamais écrits dans le dépôt ni collés dans une conversation.
- GitHub Actions lance `tools/yt-analytics.mjs` puis `tools/hook-report.mjs` deux fois par jour
  (`.github/workflows/yt-analytics.yml`) et committe `journal/analytics/`.
- N'importe quelle session Claude peut demander un relevé tout de suite :
  `gh api -X POST repos/abaudry10-debug/afterglow-lab/actions/workflows/yt-analytics.yml/dispatches -f ref=main`,
  attendre ~1 min, puis `git pull`.

La clé API publique (`tools/yt-stats.mjs`, via l'environnement cloud) répond 403 « Permission denied on the service » depuis le 16/12.
Elle n'est plus nécessaire : le relevé OAuth donne aussi les compteurs publics en direct (colonne « Vues (direct) » de `latest.md`).

## Pourquoi il faut « publier » l'appli

Tant que l'appli Google est en mode **Test**, Google limite le jeton de renouvellement à **7 jours**.
Ensuite le relevé échoue (`invalid_grant`). **Fait le 16/12** : appli publiée, nouveau code secret et nouveau jeton
dans les secrets GitHub ; le relevé de 10h31 (UTC) indique « jeton permanent ». Preuve définitive : le relevé marche encore après le 23/12.
En mode **En production**, le jeton n'expire plus tant que tu ne le révoques pas
(Google le désactive seulement s'il n'est pas utilisé pendant 6 mois, ce qui n'arrive pas avec un relevé quotidien).

« Publier » ne rend rien public : l'appli reste à ton seul usage. Google ne l'a pas vérifiée, donc il affiche un
avertissement « Google n'a pas validé cette application » quand tu te connectes. C'est normal pour un outil personnel ;
la vérification Google n'est pas nécessaire (elle sert aux applis proposées au public).

Chaque relevé écrit l'état du jeton en haut de `journal/analytics/latest.md` et `hooks.md` :
« jeton LIMITÉ, il expire dans X jours » ou « jeton permanent ».

## Les étapes (environ 15 minutes, faites le 16/12 ; à refaire seulement si le jeton est révoqué)

Note : Google ne montre un code secret client qu'à sa création (2 au plus par client). S'il est masqué, en créer un nouveau
(supprimer le plus ancien si besoin) et mettre aussi à jour le secret GitHub `YT_CLIENT_SECRET`.
Dans le Playground, le compte à rebours d'environ 3 600 s est celui du jeton d'accès (1 h) : normal.

### 1. Vérifier les pages de l'appli

Ouvre https://abaudry10-debug.github.io/afterglow-lab/ et https://abaudry10-debug.github.io/afterglow-lab/privacy.html .
Si elles affichent une erreur 404 : sur GitHub, dépôt afterglow-lab → **Settings** → **Pages** →
« Deploy from a branch », branche **main**, dossier **/docs** → **Save**. Attendre 2 minutes.

### 2. Publier l'appli Google

1. Va sur https://console.cloud.google.com/auth/overview (connecte-toi avec le compte de la chaîne et choisis le projet de l'appli en haut).
2. Menu de gauche **Branding** (« Image de marque ») : vérifie que sont remplis le nom de l'appli, l'adresse d'assistance,
   la page d'accueil (`https://abaudry10-debug.github.io/afterglow-lab/`), les règles de confidentialité
   (`https://abaudry10-debug.github.io/afterglow-lab/privacy.html`) et, dans « Domaines autorisés », `abaudry10-debug.github.io`. **Save**.
3. Menu **Audience** : bouton **Publish app** (« Publier l'application ») → **Confirm**. Le statut passe à **In production**.
   - Si Google propose de « préparer la vérification », ne pas le faire : inutile pour un usage personnel.
   - Si le bouton est grisé, c'est presque toujours un champ de Branding manquant (étape 2).

### 3. Créer un nouveau jeton (celui du mode Test garde sa limite de 7 jours)

1. Ouvre https://developers.google.com/oauthplayground
2. Clique sur la roue dentée en haut à droite → coche **Use your own OAuth credentials** →
   colle l'identifiant client et le code secret de l'appli (Google Cloud → **Clients** → ton client ; c'est dans ton navigateur, pas dans le chat).
3. À gauche, dans le champ « Input your own scopes », colle :
   `https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/youtube.readonly`
   → **Authorize APIs**.
4. Choisis le compte de la chaîne Afterglow Studio. À l'écran « Google n'a pas validé cette application » :
   **Paramètres avancés** → **Accéder à Afterglow stats** → coche les autorisations → **Continuer**.
   - Si Google affiche `redirect_uri_mismatch` : dans Google Cloud → **Clients** → ton client →
     « URI de redirection autorisés », ajoute `https://developers.google.com/oauthplayground`, enregistre, recommence.
5. **Exchange authorization code for tokens**. Dans la réponse à droite :
   - s'il n'y a **pas** de ligne `refresh_token_expires_in` : c'est gagné, le jeton est permanent ;
   - s'il y en a une (≈ 604799) : le changement de statut n'est pas encore pris en compte, attendre quelques heures et refaire l'étape 3.
6. Copie la valeur **Refresh token**.

### 4. Remplacer le secret GitHub

Dépôt afterglow-lab → **Settings** → **Secrets and variables** → **Actions** → `YT_REFRESH_TOKEN` → crayon (**Update**) →
colle le nouveau jeton → **Update secret**.

### 5. Vérifier

Onglet **Actions** du dépôt → « Stats YouTube Analytics » → **Run workflow**. Au bout d'une minute, `journal/analytics/latest.md`
doit dire « jeton permanent ». (Ou demande simplement à Claude de lancer un relevé et de vérifier.)

## Si le relevé échoue un jour

- `invalid_grant` : jeton expiré ou révoqué (mot de passe Google changé, accès retiré dans https://myaccount.google.com/permissions) → refaire les étapes 3 et 4.
- `500 Internal error` sur un rapport : erreur passagère de Google, le script réessaie ; sinon le relevé suivant comble le trou.
- GitHub envoie un e-mail quand un relevé échoue.
