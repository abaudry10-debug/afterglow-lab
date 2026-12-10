#!/bin/sh
# Enregistre la réponse texte d'un VAULT (lue sur l'entrée standard) dans runs/raw/game-<id>.jsonl
node -e 'console.log(JSON.stringify({message:require("fs").readFileSync(0,"utf8").trim()}))' | "$(dirname "$0")/rec.sh" "$1" vault
