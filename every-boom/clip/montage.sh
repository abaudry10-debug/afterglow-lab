#!/bin/bash
# Assemble le clip : images (3 calculs en parallèle, reprise possible), son, encodage. PY : le Python à utiliser.
set -e; cd "$(dirname "$0")/.."; PY=${PY:-python3}; F=../film/every-boom; O=export/extra-74-A-every-boom.mp4; mkdir -p export
for i in 0 1 2; do $PY compose.py film $i 3 & done; wait
$PY clip/sound.py $F/son.wav
ffmpeg -y -loglevel error -framerate 30 -i $F/images/%05d.png -i $F/son.wav -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -profile:v high -c:a aac -b:a 256k -movflags +faststart -shortest $O
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration -of csv=p=0 $O; ls -la $O
