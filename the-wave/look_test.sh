#!/bin/sh
# The same frame in the three art directions, full size.   ./look_test.sh BLENDER OUTPUT [samples] ["A B C"]
B="$1"; O="$2"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"
for L in ${4:-A B C}; do caffeinate -i "$B" --factory-startup -b -P "$H/scene.py" -- $L "$O/look-$L.png" 1080 "${3:-32}" 1 2>&1 | grep --line-buffered -E "^coast|^scene|^render [0-9]|^GPU|rror|line [0-9]" | tee -a "$O/journal.txt"; done; echo "FINI looks" >> "$O/journal.txt"
