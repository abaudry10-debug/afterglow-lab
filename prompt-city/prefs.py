# blender -b -P prefs.py : interface lisible sur téléphone, sans écran d'accueil
import bpy
p = bpy.context.preferences; v = p.view
v.ui_scale = 1.55; v.show_splash = False; v.show_tooltips = False; v.ui_line_width = 'THICK'; v.smooth_view = 0; v.show_developer_ui = False
t = p.themes[0]; t.node_editor.noodle_curving = 6
bpy.ops.wm.save_userpref()
