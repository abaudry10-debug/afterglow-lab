#!/bin/bash
# Photographie le vrai éditeur Godot, sur une COPIE du projet : rien n'est modifié dans le projet.
#   bash editor.sh SPEC.json SORTIE [LxH] [échelle] [hauteur du panneau du bas]   (POLICE=18 grossit les textes, réglage de Godot)        SPEC.json : voir ../game/addons/film/plugin.gd (écrit par editor.py)
SPEC=$(realpath $1); mkdir -p $2; OUT=$(cd $2 && pwd); S=${3:-1080x1920}; Z=${4:-2.5}; B=${5:-300}; G=$(cd "$(dirname "$0")/../game" && pwd); T=$(mktemp -d); D=$T/game; C=$T/config; W=${S%x*}; H=${S#*x}
mkdir -p $D $C/godot; rsync -a --exclude .godot/editor $G/ $D/; mkdir -p $D/.godot/editor; rm -f $OUT/*.jpg $OUT/rects.json
cat > $C/godot/editor_settings-4.8.tres <<L
[gd_resource type="EditorSettings" format=3]

[resource]
interface/editor/display_scale = 7
interface/editor/custom_display_scale = $Z
interface/editor/single_window_mode = true
interface/editor/show_update_spinner = 0
network/connection/network_mode = 0
docks/property_editor/auto_refresh_interval = 0.02
interface/editor/main_font_size = ${POLICE:-14}
interface/editor/code_font_size = ${POLICE:-14}
text_editor/appearance/minimap/show_minimap = false
text_editor/appearance/caret/highlight_current_line = true
L
cp ${LAYOUT:-$(dirname "$0")/layout-godot.cfg} $D/.godot/editor/editor_layout.cfg; sed -i "s/__BAS__/$B/g; s/__TAILLE__/${W}, ${H}/" $D/.godot/editor/editor_layout.cfg
for essai in 1 2 3; do   # l'éditeur plante parfois au lancement (« system_error ») : on le relance
    XDG_CONFIG_HOME=$C FILM=$SPEC FILM_OUT=$OUT xvfb-run -a -s "-screen 0 ${S}x24" godot -e --path $D --fixed-fps 60 --audio-driver Dummy --rendering-driver vulkan --resolution $S --position 0,0 res://scenes/main.tscn > $OUT/log.txt 2>&1
    grep -q 'FILM OK' $OUT/log.txt && break
done
echo "$(basename $OUT) : $(ls $OUT/*.jpg 2>/dev/null | wc -l) images  $(grep -E 'SCRIPT|FILM OK|terminate' $OUT/log.txt | head -3)"
[ -n "$KEEP" ] && cp $D/.godot/editor/editor_layout.cfg $KEEP; rm -rf $T
