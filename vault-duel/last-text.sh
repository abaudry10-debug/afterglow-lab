#!/bin/sh
# last-text.sh <agentId> : la première réponse d'un sous-agent au dernier message relayé (quand il n'a pas renvoyé de rapport ;
# les relances automatiques du système qui suivent sont ignorées).
f=/tmp/claude-0/-home-user/cd248598-38e2-5377-99fc-498b2c00897b/tasks/$1.output
node -e 'let t="",wait=false;for(const l of require("fs").readFileSync(process.argv[1],"utf8").split("\n")){try{const o=JSON.parse(l);
if(o.type==="user"){const c=o.message.content;const s=typeof c==="string"?c:JSON.stringify(c);if(/GHOST:/.test(s)){wait=true;t=""}}
if(o.type==="assistant"&&wait)for(const b of o.message.content)if(b.type==="text"){t=b.text;wait=false}}catch{}}console.log(t)' "$f"
