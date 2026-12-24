# Fabriquer un clip sur un Mac

Le cloud reste le réglage par défaut : sans les variables ci-dessous, rien ne change.

## Installer (une fois)
Blender 5.3.1 dans `/Applications`, puis :

    brew install ffmpeg gh
    mkdir -p ~/Documents/Afterglow/outils/polices && cd ~/Documents/Afterglow/outils
    npm init -y && npm install playwright && npx playwright install chromium
    python3 -m venv python && python/bin/pip install numpy pillow scipy numba opencv-python-headless

Dans `polices/` : les `InterDisplay-*.otf` (dossier `extras/otf` de https://github.com/rsms/inter/releases, version 4.1) et `JetBrainsMono-Medium.ttf` (https://github.com/JetBrains/JetBrainsMono/releases, version 2.304).

## Avant un script
    OUTILS="$HOME/Documents/Afterglow/outils"
    export CLIPS_TOOLS="$OUTILS/package.json" CLIPS_FONTS="$OUTILS/polices"
    export PATH="$OUTILS/python/bin:/opt/homebrew/bin:/Applications/Blender.app/Contents/MacOS:$PATH"

- `CLIPS_TOOLS` : où trouver Playwright (`tools/film.mjs`, `clip/render.cjs`). `CLIPS_FONTS` : le dossier des polices.
- Un seul Blender à la fois ; lancer un long rendu avec `caffeinate -i`, Mac branché et écran ouvert.

## Ce qui reste dans le cloud
- Filmer la vraie fenêtre de Blender (`prompt-city/run*.sh`, `film*.py`) : Xvfb et xdotool n'existent que sous Linux.
- Les anciens clips dont `make-clip.mjs` contient `/home/user/...`, et `cloudsea`, dont les textes demandent un ffmpeg avec `drawtext` (`brew install ffmpeg-full`).
- `prompt-city/cut1_edit.py` (ancien brouillon) demande Python 3.12.
