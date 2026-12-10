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
# --- les clips en plus (2e créneau) ---
node tools/film.mjs prompt --out film/x1-prompt --seconds 4.6 --query "cps=30&text=$(enc 'Make a paddle game… but put a black hole in the middle.')"
node tools/film.mjs gravity-pong --out film/x1-jeu --seconds 16
node tools/film.mjs prompt --out film/x2-prompt --seconds 4.6 --query "cps=30&text=$(enc 'Turn the robot dog from my game into a song.')"
node tools/film.mjs pixel-song --out film/x2-jeu --seconds 19
node tools/film.mjs prompt --out film/x3-prompt --seconds 4.6 --query "cps=30&text=$(enc 'A brick breaker where every brick plays a note.')"
node tools/film.mjs sunset-breaker --out film/x3-jeu --seconds 16
node tools/film.mjs prompt --out film/x4-prompt --seconds 4.6 --query "cps=30&text=$(enc 'Make a synthwave song. No audio files, only code.')"
node tools/film.mjs synthwave --out film/x4-jeu --seconds 18
node tools/film.mjs ../nested --out film/n1 --seconds 17 --query ep=1
# --- série 2 des clips A ---
node tools/film.mjs prompt --out film/l1-prompt --seconds 4.6 --query "cps=32&text=$(enc "Make Conway's Game of Life… but every cell that's born plays a note.")"
node tools/film.mjs life-synth --out film/l1-jeu --seconds 18
node tools/film.mjs prompt --out film/l2-prompt --seconds 4.6 --query "cps=30&text=$(enc 'Make a solar system where every planet is an instrument.')"
node tools/film.mjs planet-synth --out film/l2-jeu --seconds 19
node tools/film.mjs prompt --out film/l3-prompt --seconds 4.6 --query "cps=32&text=$(enc 'Make rain on a window. Every drop that hits the glass plays a note.')"
node tools/film.mjs rain-music --out film/l3-jeu --seconds 19
node tools/film.mjs prompt --out film/l4-prompt --seconds 4.6 --query "cps=30&text=$(enc 'Create life: tiny creatures that eat, reproduce and evolve.')"
node tools/film.mjs evolution --out film/l4-jeu --seconds 18
node tools/film.mjs prompt --out film/l5-prompt --seconds 4.6 --query "cps=30&text=$(enc 'Make a snow globe with a music box inside. No audio files.')"
node tools/film.mjs snow-globe --out film/l5-jeu --seconds 18
node tools/film.mjs prompt --out film/l6-prompt --seconds 4.6 --query "cps=30&text=$(enc 'Make fireworks that can write words in the sky.')"
node tools/film.mjs fireworks --out film/l6-jeu --seconds 18
node tools/film.mjs life-zoom --out film/l7-zoom --seconds 30 --size 1080x1920 --frames
node tools/film.mjs life-survive --out film/l8-survive --seconds 21 --size 1080x1920 --frames
node tools/film.mjs maze-race --out film/l9-maze --seconds 22.5 --size 1080x1920 --frames
node tools/film.mjs brain-race --out film/l10-brains --seconds 26 --size 1080x1920 --frames
node tools/film.mjs prompt --out film/x1b-prompt --seconds 4.6 --query "cps=30&text=$(enc 'Part 2: add a second black hole. Make them orbit… and merge.')"
node tools/film.mjs gravity-pong --out film/x1b-jeu --seconds 18 --query part=2
node tools/film.mjs vault-duel --out film/l11-vault --seconds 48.4 --size 1080x1920 --frames --query "run=runs/sub-3.json&turns=6,9,10&cps=50&read=30&noteread=55&intro=4.2&label=REAL%20AI%20CONVERSATION%20%C2%B7%20GAME%203%20OF%203"
