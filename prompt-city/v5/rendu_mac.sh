#!/bin/sh
# Calcule des plans entiers sur le Mac ; reprend où il s'est arrêté.   sh rendu_mac.sh BLENDER SORTIE ÉCHANTILLONS "0-16 16-18.5 18.5-20.5 20.5-24" [--ids]
# À lancer détaché : nohup caffeinate -is sh rendu_mac.sh … > /dev/null 2>&1 &   (Mac branché, capot ouvert)
B=$1; O=$2; S=$3; P=$4; X=$5; H=$(cd "$(dirname "$0")" && pwd); mkdir -p "$O"
for p in $P; do
  "$B" --factory-startup -b -P "$H/shots5.py" -- "$O" "${p%-*}" "${p#*-}" 100 "$S" 1 0 $X 2>&1 | grep --line-buffered -E '^>>|GPU|Error' >> "$O/journal.txt"
  echo "FAIT plan $p" >> "$O/journal.txt"
done
echo "FINI $P" >> "$O/journal.txt"
