#!/bin/sh
# Attend que le Mac soit libre, puis lance rendu_mac.sh. Un seul long calcul à la fois sur la machine.
#   nohup ./rendu_mac_nuit.sh BLENDER IMAGES "5 6 7 8" ÉCHANTILLONS JOURNAL_PRÉCÉDENT &
# Départ quand le calcul précédent a écrit trois fois TERMINÉ dans son journal et qu'aucun Blender ne calcule depuis deux minutes ; ou, si ce calcul n'a pas abouti, après 45 minutes sans aucun calcul.
B="$1"; O="$2"; V="$3"; S="$4"; J="$5"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"; caffeinate -i -w $$ &
note() { echo "$1 $(date '+%H:%M')" >> "$O/journal.txt"; }
note "ATTENTE"; c=0
while :; do
  if pgrep -f 'Blender.* (-b|--background) ' >/dev/null; then c=0; else c=$((c + 1)); fi
  n=$(grep -c '^TERMIN' "$J" 2>/dev/null); [ "${n:-0}" -ge 3 ] && [ $c -ge 4 ] && break
  [ $c -ge 90 ] && { note "le calcul précédent n'a pas fini, la machine est libre depuis 45 minutes"; break; }
  sleep 30
done
note "DÉPART"; for i in 1 2; do "$H/rendu_mac.sh" "$B" "$O" "$V" "$S"; done   # le second passage ne calcule que les images manquantes
note "TERMINÉ"
