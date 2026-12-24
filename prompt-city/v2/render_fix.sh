#!/bin/sh
# Ajoute le départ du vol final (reveal), puis refait le vol final, l'accroche et la vague de lumière avec les quartiers creusés dans la falaise, les petites navettes et les nuages à base brumeuse ; les anciennes images sont gardées dans avant/.   ./render_fix.sh /chemin/blender DOSSIER
B="$1"; O="$2"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O/avant/hook" "$O/avant/finale" "$O/avant/wave" "$O/avant/scale"
for i in $(seq 0 149); do f=$(printf %04d "$i").png; [ -f "$O/avant/hook/$f" ] || mv "$O/hook/$f" "$O/avant/hook/$f"; done
for i in $(seq 30 209); do f=$(printf %04d "$i").png; [ -f "$O/avant/finale/$f" ] || mv "$O/finale/$f" "$O/avant/finale/$f"; done
for i in $(seq 0 74); do f=$(printf %04d "$i").png; [ -f "$O/avant/wave/$f" ] || mv "$O/wave/$f" "$O/avant/wave/$f"; done
for f in $(cd "$O/scale" 2>/dev/null && ls *.png 2>/dev/null); do [ -f "$O/avant/fait-scale" ] || mv "$O/scale/$f" "$O/avant/scale/$f"; done; touch "$O/avant/fait-scale"
for a in "reveal 0 2" "finale 0 7" "hook 0 5" "wave 0 2.5" "scale 0 3" "fly 27 30 30 50 12"; do set -- $a; "$B" --factory-startup -b -P "$H/flight.py" -- $1 "$O/$1" $2 $3 30 ${5:-100} ${6:-28} >> "$O/journal-fix.txt" 2>&1; echo "FAIT $1" >> "$O/journal-fix.txt"; done
echo FINI >> "$O/journal-fix.txt"
