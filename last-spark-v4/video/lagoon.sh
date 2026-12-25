#!/bin/bash
# Le lagon ligne après ligne : la même prise avec 0, 1, 2 puis 3 lignes du shader de l'eau actives, seulement les images utiles au montage.
#   bash lagoon.sh SORTIE [LxH] ["lignes:première:dernière" …]
G=$(cd "$(dirname "$0")/../game" && pwd); T=$1; S=${2:-1080x1080}; shift 2; mkdir -p $T
for x in "$@"; do IFS=: read n a b <<< "$x"
  (mkdir -p $T/$n; xvfb-run -a -s "-screen 0 ${S}x24" godot --path $G --audio-driver Dummy --rendering-driver vulkan --resolution $S --fixed-fps 30 res://scenes/main.tscn -- --take=lagoon --lines=$n --from=$a --to=$b --out=$T/$n --track=$T/$n-$a.json > $T/$n-$a.log 2>&1
  echo "$n lignes, $a à $b : $(ls $T/$n | wc -l) images  $(grep -E 'SCRIPT|SHADER' $T/$n-$a.log | sort | uniq -c | head -2)") &
done; wait
