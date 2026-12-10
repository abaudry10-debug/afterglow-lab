#!/bin/sh
# last-text.sh <agentId> : dernier texte écrit par un sous-agent (quand il n'a pas renvoyé de rapport).
f=/tmp/claude-0/-home-user/cd248598-38e2-5377-99fc-498b2c00897b/tasks/$1.output
node -e 'let t="";for(const l of require("fs").readFileSync(process.argv[1],"utf8").split("\n")){try{const o=JSON.parse(l);if(o.type==="assistant")for(const b of o.message.content)if(b.type==="text")t=b.text}catch{}}console.log(t)' "$f"
