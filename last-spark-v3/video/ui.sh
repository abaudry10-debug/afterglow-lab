#!/bin/bash
# Photographie le vrai inspecteur de Godot : ses quatre curseurs (nœud WavePreview) prennent les valeurs que le jeu avait dans chaque prise.
#   bash ui.sh RUSHES [prises]      à lancer après film.sh (lit <prise>/track.json, écrit <prise>_ui/)
# L'éditeur s'ouvre sur une COPIE du projet, avec ses propres réglages (affichage à 250 %) : rien n'est modifié dans le projet.
R=$(cd "$1" && pwd); TAKES=${2:-"bloom tide ember"}; G=$(cd "$(dirname "$0")/../game" && pwd); T=$(mktemp -d); D=$T/game; C=$T/config; S=1500x1160
mkdir -p $D $C/godot; rsync -a --exclude .godot/editor $G/ $D/; mkdir -p $D/.godot/editor
cat > $C/godot/editor_settings-4.8.tres <<L
[gd_resource type="EditorSettings" format=3]

[resource]
interface/editor/display_scale = 7
interface/editor/custom_display_scale = 2.5
docks/property_editor/auto_refresh_interval = 0.02
L
cat > $D/.godot/editor/editor_layout.cfg <<L
[docks]
dock_4="Inspector"
dock_4_selected_tab_idx=0
dock_3="Scene,Import,Signals,Groups,FileSystem,History"
dock_3_selected_tab_idx=0
dock_split_2=-240
dock_hsplit_1=0
dock_hsplit_2=900
dock_hsplit_3=-1
[EditorNode]
open_scenes=PackedStringArray("res://scenes/main.tscn")
current_scene="res://scenes/main.tscn"
[EditorWindow]
screen=0
mode="windowed"
size=Vector2i(1500, 1160)
position=Vector2i(0, 0)
L
for t in $TAKES; do
  mkdir -p $R/${t}_ui; rm -f $R/${t}_ui/*.png
  XDG_CONFIG_HOME=$C FILM=sliders FILM_DATA=$R/$t/track.json FILM_OUT=$R/${t}_ui xvfb-run -a -s "-screen 0 ${S}x24" godot -e --path $D --fixed-fps 60 --audio-driver Dummy --rendering-driver vulkan --resolution $S --position 0,0 res://scenes/main.tscn > $R/${t}_ui.log 2>&1
  echo "$t : $(ls $R/${t}_ui/0*.png | wc -l) images de l'inspecteur  $(grep -E 'SCRIPT|FILM OK' $R/${t}_ui.log | head -3)"
done; rm -rf $T
