#!/bin/sh
# ./monter6.sh IMAGES MIX.wav SORTIE.mp4 : les 720 images et le son -> la vidéo
exec ffmpeg -v error -y -framerate 30 -i "$1/%04d.jpg" -i "$2" -frames:v 720 -c:v libx264 -preset medium -crf 16 -maxrate 34M -bufsize 60M -vf 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p' -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -t 24 -movflags +faststart "$3"
