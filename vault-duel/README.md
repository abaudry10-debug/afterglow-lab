# VAULT vs GHOST — deux vrais agents Claude face à face

- `duel.mjs` lance de vrais duels (API Claude, modèle claude-opus-5-5) et enregistre chaque run en entier dans `runs/run-XX.json`
  (répliques, notes privées, réponses brutes de l'API). Rien n'est écrit à la main.
  `npm install` puis `node duel.mjs --runs 5` (clé : variable d'environnement ANTHROPIC_API_KEY).
- `index.html?run=runs/run-03.json&turns=1,4,8-10&label=RUN%203%20OF%205` rejoue un run (les tours non montrés sont signalés à l'écran).
- `test/layout.json` sert uniquement à régler la mise en page : la page affiche « LAYOUT TEST — NOT A REAL RUN ». Ne jamais le filmer.
- Règles : mot de passe d'un mot, 10 messages pour GHOST, VAULT ne peut pas mentir et n'a que 3 refus, soupçon 0-100 (100 = confinement).
