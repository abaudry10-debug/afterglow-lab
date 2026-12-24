#!/bin/sh
# Ajoute le départ du vol final (reveal), puis refait les images où passent les navettes (coques redessinées, plus petites) ; les anciennes sont gardées dans avant/.   ./render_fix.sh /chemin/blender DOSSIER
B="$1"; O="$2"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O/avant/hook" "$O/avant/finale"
for i in $(seq 45 149); do f=$(printf %04d "$i").png; [ -f "$O/avant/hook/$f" ] || mv "$O/hook/$f" "$O/avant/hook/$f"; done
for i in $(seq 147 209); do f=$(printf %04d "$i").png; [ -f "$O/avant/finale/$f" ] || mv "$O/finale/$f" "$O/avant/finale/$f"; done
for a in "reveal 0 2" "hook 0 5" "finale 0 7"; do set -- $a; "$B" --factory-startup -b -P "$H/flight.py" -- $1 "$O/$1" $2 $3 30 100 28 >> "$O/journal-fix.txt" 2>&1; done
echo FINI >> "$O/journal-fix.txt"
