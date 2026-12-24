#!/bin/sh
# Tous les plans plein écran, à la suite, un seul Blender à la fois. Reprend où il s'est arrêté.   ./render_final.sh /chemin/blender DOSSIER
B="$1"; O="$2"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"
go() { n=$1; shift; "$B" --factory-startup -b -P "$H/flight.py" -- $n "$O/$n" "$@" 2>&1 | grep --line-buffered -E "^>>|GPU|rror" | sed "s/^/$n /" >> "$O/journal.txt"; }
go hook 0 5 30 100 28
go reveal 0 2 30 100 28
go finale 0 7 30 100 28
go wave 0 2.5 30 100 28
go scale 0 3 30 100 28    # accroche B
go fly 27 30 30 50 12     # aperçu de l'accroche A
echo FINI >> "$O/journal.txt"
