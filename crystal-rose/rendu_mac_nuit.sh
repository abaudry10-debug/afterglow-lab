#!/bin/sh
# Attend que le Mac soit libre, puis lance rendu_mac.sh. Un seul long calcul à la fois sur la machine.
#   nohup ./rendu_mac_nuit.sh BLENDER IMAGES ÉCHANTILLONS DOSSIER PREMIÈRE DERNIÈRE &     attend DOSSIER/05_PREMIÈRE.png … 05_DERNIÈRE.png, puis deux minutes sans aucun Blender en calcul (une fenêtre ouverte à la main ne compte pas)
B="$1"; O="$2"; S="$3"; D="$4"; A="$5"; Z="$6"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"; caffeinate -i -w $$ &
note() { echo "$1 $(date '+%H:%M')" >> "$O/journal.txt"; }
manque() { k="$A"; m=0; while [ "$k" -le "$Z" ]; do [ -s "$D/$(printf '05_%04d.png' "$k")" ] || m=$((m + 1)); k=$((k + 1)); done; echo $m; }
note "ATTENTE : $(manque) images du calcul précédent"
while [ "$(manque)" -gt 0 ]; do sleep 60; done
c=0; while [ $c -lt 4 ]; do if pgrep -f 'Blender.* (-b|--background) ' >/dev/null; then c=0; else c=$((c + 1)); fi; sleep 30; done
note "DÉPART"; for i in 1 2 3; do "$H/rendu_mac.sh" "$B" "$O" "$S"; done   # les passages suivants ne calculent que les images manquantes
