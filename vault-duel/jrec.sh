#!/bin/sh
# jrec.sh <partie> <côté> : enregistre une réponse JSON lue sur l'entrée standard (retire d'éventuels ``` autour)
node -e 'let s=require("fs").readFileSync(0,"utf8").trim().replace(/^```(json)?\s*/,"").replace(/```$/,"").trim();JSON.parse(s);process.stdout.write(s)' | "$(dirname "$0")/rec.sh" "$1" "$2"
