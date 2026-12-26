#!/bin/bash
# plusieurs planches d'essai en même temps : scenes.sh "nom|instants|réglages en plus" …
for q in "$@"; do IFS='|' read -r n t x <<< "$q"; node outils/page.mjs "essais/scene.html?t=$t&w=300&cols=6&tag=$n&n=160&$x" "FIN $n" 85 "$n" > "sortie/essais/$n.txt" & done; wait
for q in "$@"; do n="${q%%|*}"; echo "== $n"; grep -h "ERREUR\|durée\|dépassé" "sortie/essais/$n.txt" | head -5; done
