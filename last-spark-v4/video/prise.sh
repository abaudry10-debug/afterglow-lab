#!/bin/bash
# Filme une partie d'une prise.   bash prise.sh SORTIE PRISE première dernière [LxH] [options]      exemple : bash prise.sh ~/rushes ember 39 133
# options : --lines=N (nombre de lignes actives du shader de l'eau), --step=3 (brouillon)
G=$(cd "$(dirname "$0")/../game" && pwd); O=$1/$2; S=${5:-1080x1920}; mkdir -p $O
xvfb-run -a -s "-screen 0 ${S}x24" godot --path $G --audio-driver Dummy --rendering-driver vulkan --resolution $S --fixed-fps 30 res://scenes/main.tscn -- --take=$2 --from=$3 --to=$4 --out=$O --track=$O/track.json "${@:6}" > $O.log 2>&1
echo "$2 $3-$4 : $(ls $O/*.jpg | wc -l) images  $(grep -E 'awake|arriv|AWAKE' $O.log | tr -s ' \n' ' ') $(grep -E 'SCRIPT|SHADER' $O.log | sort | uniq -c | head -3)"
