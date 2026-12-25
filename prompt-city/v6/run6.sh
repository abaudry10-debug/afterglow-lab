#!/bin/bash
# run6.sh N [vue] | N "" liste : lance l'instance N de Blender (écran :80+N, port 7788+N, mémoire d'écran /tmp/fbN)
N=$1; export DISPLAY=:$((80+N)) PORT=$((7788+N)) VUE=$2 LISTE=$3; mkdir -p /tmp/fb$N
pgrep -f "Xvfb :$((80+N)) " >/dev/null || { Xvfb :$((80+N)) -screen 0 1080x1920x24 -fbdir /tmp/fb$N +extension GLX >/dev/null 2>&1 & sleep 1; }
[ -f /tmp/blender$N.pid ] && { P=$(cat /tmp/blender$N.pid); kill $P 2>/dev/null; while kill -0 $P 2>/dev/null; do sleep .2; done; }
export XCURSOR_THEME=Adwaita XCURSOR_SIZE=72
blender --window-geometry 0 0 1080 1920 -P "$(dirname "$0")/studio6.py" > /tmp/blender$N.log 2>&1 & echo $! > /tmp/blender$N.pid
for i in $(seq 80); do python3 -c "import socket;socket.create_connection(('127.0.0.1',$PORT))" 2>/dev/null && exit 0; sleep .5; done; tail /tmp/blender$N.log; exit 1
