#!/bin/sh
# Puts the composed pictures and the sound together.   clip/montage.sh PICTURES SOUND.wav OUTPUT.mp4 [duration]
ffmpeg -v error -y -framerate 30 -i "$1/%04d.jpg" -i "$2" -vf "scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+lanczos,format=yuv420p" -c:v libx264 -preset slow -crf 17 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 256k -ar 48000 -t "${4:-7}" -movflags +faststart "$3"
