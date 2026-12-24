#!/bin/bash
# run.sh N fichier.blend : lance la vraie fenêtre de Blender n° N (écran :80+N, port 7788+N, mémoire d'écran /tmp/fbN). BL : commande de Blender
N=$1; export DISPLAY=:$((80+N)) PORT=$((7788+N)); mkdir -p /tmp/fb$N; BL=${BL:-blender}
pgrep -f "Xvfb :$((80+N)) " >/dev/null || { Xvfb :$((80+N)) -screen 0 1080x1920x24 -fbdir /tmp/fb$N +extension GLX -nocursor >/dev/null 2>&1 & sleep 1; }
[ -f /tmp/blender$N.pid ] && { P=$(cat /tmp/blender$N.pid); pkill -P $P 2>/dev/null; kill $P 2>/dev/null; sleep .6; }
$BL --window-geometry 0 0 1080 1920 "$2" -P "${W:-$(cd "$(dirname "$0")"; pwd)}/studio.py" > /tmp/blender$N.log 2>&1 & echo $! > /tmp/blender$N.pid
for i in $(seq 90); do python3 -c "import socket;socket.create_connection(('127.0.0.1',$PORT))" 2>/dev/null && exit 0; sleep .5; done; tail /tmp/blender$N.log; exit 1
