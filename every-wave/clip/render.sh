#!/bin/bash
# Calcule les 840 images du clip en 1080×1920 → film/every-wave/images/f%04d.ppm (reprend là où il s'est arrêté ; vider le dossier après un changement).
# Il faut Embree 4 : apt-get install libembree-dev. Environ 2 h sur 4 cœurs.
#   bash every-wave/clip/render.sh [rayons par pixel, 3 par défaut]
cd "$(dirname "$0")/../.." && D=film/every-wave && mkdir -p $D/images
g++ -O3 -march=native -ffast-math -fopenmp every-wave/water/render.cpp -lembree4 -o $D/wave || exit 1
node every-wave/clip/frames.cjs $D/frames.bin
RESUME=1 $D/wave $D/frames.bin $D/images 0 840 1 1080 ${1:-3}
