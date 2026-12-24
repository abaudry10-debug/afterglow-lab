#!/bin/bash
# Range les prises en MP4 (pour les garder), ou les redécoupe en images (pour remonter sans refilmer).
#   bash rushes.sh --ranger RUSHES MP4        bash rushes.sh MP4 RUSHES
if [ "$1" = --ranger ]; then
  mkdir -p "$3"; for d in "$2"/*/; do n=$(basename $d); [[ $n = *_ui ]] && continue
    q=12; [[ $n = *_* ]] && q=14; ffmpeg -v error -y -framerate 30 -i $d%04d.jpg -c:v libx264 -preset slow -crf $q -pix_fmt yuv444p "$3/$n.mp4"; [ -f $d/track.json ] && cp $d/track.json "$3/$n.track.json"; done
  (cd "$2" && zip -q -r - *_ui census.json) > "$3/inspecteur.zip"; exit; fi
for f in "$1"/*.mp4; do n=$(basename $f .mp4); mkdir -p "$2/$n"; ffmpeg -v error -y -i $f -start_number 0 -q:v 1 "$2/$n/%04d.jpg"; [ -f "$1/$n.track.json" ] && cp "$1/$n.track.json" "$2/$n/track.json"; done; unzip -q -o "$1/inspecteur.zip" -d "$2"
