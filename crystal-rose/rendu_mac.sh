#!/bin/sh
# Version finale sur le Mac, carte graphique, rien à installer : images paires d'abord (déjà montables), puis impaires. Reprend où il s'est arrêté.
#   ./rendu_mac.sh /Applications/Blender.app/Contents/MacOS/Blender IMAGES [échantillons]        ESSAI=150,330,470,590,700 : seulement ces images
B="$1"; O="$2"; H="$(cd "$(dirname "$0")" && pwd)"; S="${3:-32}"; mkdir -p "$O"
run() { caffeinate -i "$B" --factory-startup -b -P "$H/render.py" -- "$O" 1080 "$S" 2>&1 | grep --line-buffered -E "^IMG|^GPU|^FINI|rror" >> "$O/journal.txt"; }
if [ -n "$ESSAI" ]; then ONLY="$ESSAI" run; else STEP=2 run; STEP=1 run; fi
echo "TERMINÉ $(date)" >> "$O/journal.txt"
