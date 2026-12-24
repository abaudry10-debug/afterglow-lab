#!/bin/sh
# Assemble les images montées et le son.   ./montage.sh DOSSIER_IMAGES SON.wav SORTIE.mp4 [crf]
ffmpeg -v error -y -framerate 30 -i "$1/%04d.jpg" -i "$2" -vf "scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+lanczos,format=yuv420p" -c:v libx264 -preset medium -crf "${4:-18}" -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 256k -ar 48000 -t 25 -movflags +faststart "$3"
