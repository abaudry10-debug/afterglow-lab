#!/bin/sh
# Computes the pictures on the Mac (Metal), without installing anything.   ./rendu_mac.sh B OUTPUT WIDTH SAMPLES QUALITY
# Stops and resumes: pictures already there are kept. One long calculation at a time on this Mac: check before launching.
cd "$(dirname "$0")"; L=${1:-B}; OUT=${2:-../images/prototype-$L}; W=${3:-1080}; SPP=${4:-16}; Q=${5:-1}
BL=/Applications/Blender.app/Contents/MacOS/Blender
pgrep -fl "Blender.* -b" && { echo "Un calcul Blender tourne déjà, je ne lance rien."; exit 1; }
for PART in 0/4 2/4 1/4 3/4; do  # one picture in four first: a full preview exists early; a fresh Blender for each part frees the memory
  PART=$PART caffeinate -i "$BL" --factory-startup -b -P render.py -- "$L" "$OUT" "$W" "$SPP" "$Q" 2>&1 | grep -E "^IMG|images|rror|rien"
done
