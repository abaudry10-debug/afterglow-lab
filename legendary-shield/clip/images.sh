#!/bin/sh
# Remet en images numérotées une vidéo de transport (une version, HEVC 10 bits).   clip/images.sh VIDEO VERSION PREMIERE_IMAGE PAS SORTIE
T=$(mktemp -d); mkdir -p "$5"; ffmpeg -v error -i "$1" -fps_mode passthrough -vf "scale=in_color_matrix=bt601:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int,format=rgb24" "$T/%04d.png"
k=0; for f in "$T"/*.png; do mv "$f" "$5/$(printf '%02d_%04d.png' "$2" $(($3 + k * $4)))"; k=$((k + 1)); done; rmdir "$T"; echo "$k images"
