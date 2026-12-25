#!/bin/bash
# Filme les prises du jeu, une par une ou toutes : chaque plan est indépendant et peut être refait seul.
#   bash film.sh RUSHES [prises] [LxH] [pas]        exemple : bash film.sh ~/rushes "tide" 1080x1920
# Le lagon (lagoon) a son propre script, lagoon.sh ; prise.sh filme seulement une partie d'une prise. Ne pas commencer une partie après un contact : les particules n'avancent pas hors image.
# Pour chaque prise (réglée dans ../game/tools/takes.gd) : l'image du jeu + track.json (rayon des ondes, caméra, repères à l'écran),
# la même prise dans la vue fil de fer de Godot (…_wire) et le masque du bord des ondes (…_mask), ces deux-là en demi-définition.
# Sans carte graphique : 6 à 15 s par image en 1080x1920. PAS=2 filme une image sur deux (brouillon). PASSES="beauty" pour ne refaire que l'image.
OUT=$1; TAKES=${2:-"bloom tide ember heart dawn"}; SIZE=${3:-1080x1920}; STEP=${4:-1}; PASSES=${PASSES:-"beauty wire mask"}; JOBS=${JOBS:-3}
G=$(cd "$(dirname "$0")/../game" && pwd); HALF=$(( ${SIZE%x*} / 2 ))x$(( ${SIZE#*x} / 2 )); [ ${SIZE%x*} -le 540 ] && HALF=$SIZE
one() { # prise passe
  local d=$OUT/$1 s=$SIZE x; if [ $2 = beauty ]; then x="--track=$OUT/$1/track.json"; else d=$OUT/$1_$2; s=$HALF; x="--pass=$2"; fi
  [ $1 = tide ] && x="$x --lines=0"      # le puits : les trois lignes du shader de l'eau sont encore en commentaire
  mkdir -p $d; rm -f $d/*.jpg
  xvfb-run -a -s "-screen 0 ${s}x24" godot --path $G --audio-driver Dummy --rendering-driver vulkan --resolution $s --fixed-fps 30 res://scenes/main.tscn -- --take=$1 --out=$d --step=$STEP $x > $d.log 2>&1
  echo "$1 $2 : $(ls $d/*.jpg | wc -l) images  $(grep -E 'awake|SCRIPT' $d.log | tr -s ' \n' ' ')"; }
for t in $TAKES; do for p in $PASSES; do one $t $p & while [ $(jobs -rp | wc -l) -ge $JOBS ]; do sleep 1; done; done; done; wait
