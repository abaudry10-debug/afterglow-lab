#!/bin/sh
# Le vrai rendu progressif du clip : 1 → 10 000 échantillons par pixel, en 540×960 (affiché ×2 au plus proche en 1080×1920).
# Une image est enregistrée à chaque palier : 1, 2, 3 … 100, puis tous les +1 % jusqu'à 10 000 (563 images).
# Les échantillons s'ajoutent : l'image à 200 contient les 100 de l'image à 100, plus 100 nouveaux.
#   sh rays/render.sh          → film/rays/f32/sNNNNN.f32 (moyennes en float), stats.tsv, aov.bin, puis rgba/sNNNNN.rgba
# Reprend où il s'est arrêté (film/rays/f32/ckpt.bin). Environ 15 à 20 min sur 4 cœurs.
set -e
cd "$(dirname "$0")/.."
OUT=film/rays
EXPO=${EXPO:-0.75}
mkdir -p $OUT/f32 $OUT/rgba
gcc -O3 -march=native -pthread -Wall -Wno-unused-result -o $OUT/tracer rays/tracer.c -lm
python3 - > $OUT/spp.txt <<'EOF'
s = list(range(1, 101)); x = 100.0
while True:
    x *= 1.01; v = round(x)
    if v >= 10000: break
    if v > s[-1]: s.append(v)
s.append(10000)
print("\n".join(map(str, s)))
EOF
$OUT/tracer render 540 960 $OUT/spp.txt $OUT/f32 4
$OUT/tracer aov 540 960 $OUT/aov.bin
for f in $OUT/f32/s*.f32; do
  b=$(basename $f .f32)
  [ -f $OUT/rgba/$b.rgba ] || $OUT/tracer tm $EXPO $f 540 960 $OUT/rgba/$b.rgba
done
echo "→ $OUT : $(ls $OUT/rgba | wc -l) images"
