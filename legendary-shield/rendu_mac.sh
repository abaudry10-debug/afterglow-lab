#!/bin/sh
# Calcule des versions sur le Mac : une image sur deux d'abord, puis les autres. Reprend où il s'est arrêté.   ./rendu_mac.sh BLENDER SORTIE "1 2 3 4 5" [échantillons]
B="$1"; O="$2"; H="$(cd "$(dirname "$0")" && pwd)"; S="${4:-24}"; mkdir -p "$O"
for p in 0 1; do for L in $3; do
  PART=$p/2 caffeinate -i "$B" --factory-startup -b -P "$H/render.py" -- "$L" "$O" 1080 "$S" 2>&1 | grep --line-buffered -E "^IMG|^GPU|^version|rien|rror" >> "$O/journal.txt"; echo "FAIT version $L moitié $p" >> "$O/journal.txt"
done; done
echo "FINI $3" >> "$O/journal.txt"
