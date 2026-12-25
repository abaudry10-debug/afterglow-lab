#!/bin/bash
# Photographie l'éditeur Godot pour chaque consigne de captures.py.   bash captures.sh CAPTURES [consignes]        (3 à 10 min chacune sans carte graphique)
export POLICE=18; C=$1; D=$(dirname "$0")
size() { case $1 in A|D) echo 2600x2000 3 420;; R) echo 2600x2400 3 560;; B) echo 3500x2200 3 520;; H) echo 3500x2200 3 200;; C*) echo 1500x2667 2 360;; esac; }
for n in ${2:-A D R B H C0 C1 C2}; do bash $D/editor.sh $C/$n.json $C/$n $(size $n) & while [ $(jobs -rp | wc -l) -ge ${JOBS:-3} ]; do sleep 1; done; done; wait
