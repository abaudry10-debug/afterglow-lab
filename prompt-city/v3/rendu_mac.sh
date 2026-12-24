#!/bin/sh
# Le plan « system » (345 images) : une image sur deux d'abord (un aperçu complet dès la moitié), puis les autres. Reprend où il s'est arrêté.   ./rendu_mac.sh /chemin/blender DOSSIER
B="$1"; O="$2"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"
for d in 0 1; do "$B" --factory-startup -b -P "$H/system.py" -- "$O/system" 100 20 2 $d 2>&1 | grep --line-buffered -E "^>>|GPU|rror" >> "$O/journal.txt"; echo "FAIT system $d" >> "$O/journal.txt"; done
echo FINI >> "$O/journal.txt"
