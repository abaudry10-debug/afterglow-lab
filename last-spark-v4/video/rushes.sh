#!/bin/bash
# Range les prises et les captures en MP4 (pour les garder), ou les redécoupe en images (pour remonter sans refilmer).
#   bash rushes.sh --ranger DOSSIER MP4 [qualité]        bash rushes.sh MP4 DOSSIER
# DOSSIER contient des suites d'images numérotées (prises : bloom, tide… ; captures : A, B, lagoon/0…). Le numéro de la première image est dans le nom du MP4 : tide.38.mp4
if [ "$1" = --ranger ]; then
  R=$(cd "$2" && pwd); mkdir -p "$3"; O=$(cd "$3" && pwd)
  one() { local d=$1 n k q=${3:-12}; n=$(echo ${d#$2/} | tr / +); k=$(ls $d | grep '^[0-9]*.jpg$' | head -1); [ -z "$k" ] && return; k=${k%.jpg}; [[ $n = *_* ]] && q=14
    ffmpeg -v error -y -framerate 30 -start_number $((10#$k)) -i $d/%04d.jpg -vf 'pad=ceil(iw/2)*2:ceil(ih/2)*2' -c:v libx264 -preset medium -crf $q -pix_fmt yuv444p $O/$n.$((10#$k)).mp4; }
  for d in $(find -L $R -name '[0-9][0-9][0-9][0-9].jpg' -printf '%h\n' | sort -u); do one $d $R $4 & while [ $(jobs -rp | wc -l) -ge 2 ]; do sleep .2; done; done; wait
  cd $R && zip -q -r $O/donnees.zip $(find -L . -name '*.json'); exit; fi
for f in "$1"/*.mp4; do n=$(basename $f .mp4); k=${n##*.}; d="$2/$(echo ${n%.*} | tr + /)"; mkdir -p $d; ffmpeg -v error -y -i $f -start_number $k -q:v 1 $d/%04d.jpg; done; unzip -q -o "$1/donnees.zip" -d "$2"
