#!/bin/sh
# Filme toutes les prises des clips A (avant : le prompt ; après : le résultat) dans film/.
set -e
cd "$(dirname "$0")/.."
enc() { node -e 'console.log(encodeURIComponent(process.argv[1]))' "$1"; }
node tools/film.mjs prompt --out film/06-prompt --seconds 4.6 --query "text=$(enc 'Make Snake… but it wraps around a planet in orbit.')"
node tools/film.mjs snake-orbit --out film/06-snake --seconds 15
node tools/film.mjs prompt --out film/09-prompt --seconds 4.6 --query "cps=32&text=$(enc 'Write the music for my game. Rule: zero audio files, only code.')"
node tools/film.mjs music-code --out film/09-music --seconds 18
node tools/film.mjs prompt --out film/14-prompt --seconds 4.6 --query "cps=32&text=$(enc 'Draw every sprite of my game in code. No image files.')"
node tools/film.mjs zero-images --out film/14-zero --seconds 14
