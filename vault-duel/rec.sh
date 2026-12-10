#!/bin/sh
# rec.sh <partie> <côté> : ajoute la réponse brute (stdin) d'un agent au journal de la partie, telle quelle.
f="$(dirname "$0")/runs/raw/game-$1.jsonl"; r="$(cat)"
node -e 'const [f,side,r]=process.argv.slice(1);JSON.parse(r);require("fs").appendFileSync(f,JSON.stringify({side,raw:r})+"\n")' "$f" "$2" "$r"
