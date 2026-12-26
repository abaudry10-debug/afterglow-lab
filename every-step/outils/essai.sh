#!/bin/bash
# plusieurs images d'essai en parallèle : outils/essai.sh dossier largeur spp v:i[,i] v:i …
d=$1; l=$2; s=$3; shift 3; for x in "$@"; do outils/bl.sh rendu.py v=${x%%:*} i=${x##*:} l=$l spp=$s dir=$d refaire=1 > $TEMP/es_${x%%:*}.log 2>&1 & done; wait
for x in "$@"; do grep -E "Error|error|FIN|line" $TEMP/es_${x%%:*}.log | grep -v HIP | cut -c1-260; done; python developpe.py $d ${d}p
