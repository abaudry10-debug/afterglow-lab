#!/bin/sh
# Tous les plans plein écran, à la suite, un seul Blender à la fois. Reprend où il s'est arrêté.   ./render_final.sh /chemin/blender DOSSIER
# Les quatre premiers font le clip ; scale et fly ne servent qu'à comparer les accroches (hooks.py).
B="$1"; O="$2"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"
go() { d=$1; n=$2; shift 2; "$B" --factory-startup -b -P "$H/flight.py" -- "$n" "$O/$d" "$@" 2>&1 | grep --line-buffered -E "^>>|GPU|rror" | sed "s/^/$d /" >> "$O/journal.txt"; echo "FAIT $d" >> "$O/journal.txt"; }
go reveal reveal 0 2 30 100 28
go finale finale@clip 100 28      # 150 images, dans le rythme exact du clip
go hook hook@clip 100 28          # 114 images
go wave wave 0 2.5 30 100 28
go scale scale 0 3 30 100 28      # accroche B
go fly fly 27 30 30 50 12         # aperçu de l'accroche A
echo FINI >> "$O/journal.txt"
