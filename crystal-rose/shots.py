"""Ce que montre la fenêtre de Blender à chaque plan : arbre, cadrage des nœuds, vue 3D. Chargé dans Blender par studio.py."""
import bpy, scene, flow
G = {}; S = None
def attach():
    """retrouve la scène dans le fichier .blend ouvert"""
    global S; D = bpy.data; S = scene.Scene(); S.crystal, S.vein, S.core_m = D.materials['Crystal'], D.materials['Vein gold'], D.materials['Core']; t = D.node_groups['CRYSTAL ROSE']; S.rose, S.dust, S.cam, S.root = D.objects['Rose'], D.objects['Dust'], D.objects['Camera'], D.objects['Mechanics']
    S.nodes = dict(outline=t.nodes['Petal outline'], petal=t.nodes['PETAL'], veins=t.nodes['VEINS'], spiral=t.nodes['SPIRAL'], dust=S.dust.modifiers[0].node_group.nodes['DUST']); S.mech = [o for o in D.objects if o.type == 'MESH' and o not in (S.rose, S.dust)] + [D.objects['CoreLight']]; S.studio = {D.objects[k]: D.objects[k].data.energy for k in ('Key', 'Rim L', 'Rim R', 'Top', 'Strip')}; S.set = lambda **k: scene.apply(S, **k)
def init():
    attach(); a = G['top'].spaces.active; a.region_3d.view_perspective = 'CAMERA'; a.show_gizmo = False; o = a.overlay; o.show_floor = o.show_axis_x = o.show_axis_y = o.show_cursor = o.show_extras = o.show_relationship_lines = o.show_outline_selected = o.show_object_origins = o.show_text = o.show_bones = False; a.shading.type = 'SOLID'; a.shading.light = 'STUDIO'; a.shading.color_type = 'MATERIAL'; a.shading.show_cavity = True; a.shading.cavity_type = 'BOTH'; side(G['top'])
    n = G['low'].spaces.active; n.overlay.show_wire_color = True; side(G['low']); tree('rose')
def side(ar):
    w = G['win']()
    with bpy.context.temp_override(window=w, screen=w.screen, area=ar, region=G['region'](ar)): sp = ar.spaces.active; sp.show_region_ui = False; sp.show_region_toolbar = False
def tree(k):
    n = G['low'].spaces.active; vl = bpy.context.view_layer
    if k in ('rose', 'dust'):
        G['low'].ui_type = 'GeometryNodeTree'; o = S.rose if k == 'rose' else S.dust; vl.objects.active = o; o.select_set(True); n = G['low'].spaces.active; n.pin = True; n.node_tree = o.modifiers[0].node_group
    else:
        m = S.crystal if k == 'crystal' else S.core_m; o = S.rose if k == 'crystal' else bpy.data.objects['Core']; o.hide_viewport = False; vl.objects.active = o; G['low'].ui_type = 'ShaderNodeTree'; n = G['low'].spaces.active; o.active_material = m; n.pin = True; n.node_tree = m.node_tree
def view(): r = G['region'](G['low']); v = r.view2d; a, b = v.region_to_view(0, 0), v.region_to_view(r.width, r.height); return a, b, r
def px(x, y):
    """point de l'éditeur → pixel de l'écran (origine en haut à gauche)"""
    k = bpy.context.preferences.system.ui_scale; r = G['region'](G['low']); u = v2r(r, x * k, y * k); return r.x + u[0], 1920 - (r.y + u[1])
def unit(X, Y):
    r = G['region'](G['low']); k = bpy.context.preferences.system.ui_scale; p = r.view2d.region_to_view(X - r.x, 1920 - Y - r.y); return p[0] / k, p[1] / k
def val(node, name): n = S.nodes[node]; return n.inputs[[k.name for k in n.inputs].index(name)].default_value
def v2r(r, x, y): a, b = r.view2d.region_to_view(0, 0), r.view2d.region_to_view(1000, 1000); return (x - a[0]) / (b[0] - a[0]) * 1000, (y - a[1]) / (b[1] - a[1]) * 1000
def frame(cx, cy, w):
    """un pas vers le cadrage voulu (centre, largeur visible, en unités d'interface) ; rend l'écart restant. Le pilote recommence jusqu'à zéro"""
    u = bpy.context.preferences.system.ui_scale; cx, cy, w = cx * u, cy * u, w * u; ar = G['low']; r = G['region'](ar); wi = G['win'](); a, b, _r = view(); W = b[0] - a[0]; k = w / W; sc = r.width / W
    with bpy.context.temp_override(window=wi, screen=wi.screen, area=ar, region=r):
        if abs(k - 1) > .003:
            q = k if k < 1 else 1 / k; mx, my, hw, hh = r.width / 2, r.height / 2, r.width * q / 2, r.height * q / 2; bpy.ops.view2d.zoom_border(xmin=round(mx - hw), xmax=round(mx + hw), ymin=round(my - hh), ymax=round(my + hh), wait_for_input=False, zoom_out=k > 1)
        else: bpy.ops.view2d.pan(deltax=round((cx - (a[0] + b[0]) / 2) * sc), deltay=round((cy - (a[1] + b[1]) / 2) * sc))
    ar.tag_redraw(); return max(abs(k - 1) * 300, abs(cx - (a[0] + b[0]) / 2) * sc, abs(cy - (a[1] + b[1]) / 2) * sc)
def loc(n): return n.location_absolute
def info(): return {n.name: (tuple(loc(n)), n.width, tuple(n.dimensions)) for n in G['low'].spaces.active.edit_tree.nodes}

def back(c):
    """fond de l'éditeur : None = celui de Blender, 0 = noir, 1 = blanc (simple réglage du thème) ; deux prises suffisent pour détourer un nœud"""
    t = bpy.context.preferences.themes[0].node_editor
    if 'th' not in G: G['th'] = (tuple(t.space.back), tuple(t.grid))
    t.space.back = G['th'][0] if c is None else (c, c, c); t.grid = G['th'][1] if c is None else (c, c, c)
def pts(): return [tuple(round(x, 5) for x in p.location) for p in S.nodes['outline'].mapping.curves[0].points]
def linked(): return bool(S.crystal.node_tree.nodes['Crystal'].inputs['Base Color'].links)
def strength(): return S.core_m.node_tree.nodes['Core'].inputs[1].default_value
def trans(): return S.crystal.node_tree.nodes['Crystal'].inputs['Transmission Weight'].default_value
def hidemech(): [setattr(o, 'hide_viewport', True) for o in S.mech if o.name == 'Floor']
def match():
    """cale la vue caméra du viewport sur l'image finale : un pixel de la fenêtre = un pixel du clip"""
    from bpy_extras.object_utils import world_to_camera_view as w2c; from bpy_extras.view3d_utils import location_3d_to_region_2d as l2r; from mathutils import Vector
    ar = G['top']; r = G['region'](ar); rv = ar.spaces.active.region_3d; sc = bpy.context.scene; q = [Vector((0, 0, .3)), Vector((.5, 0, -.6))]; dg = bpy.context.evaluated_depsgraph_get(); err = []
    P = [w2c(sc, S.cam, p) for p in q]; W = [(p.x * 1080, (1 - p.y) * 1920) for p in P]; V = [l2r(r, rv, p) for p in q]; V = [(r.x + v.x, 1920 - (r.y + v.y)) for v in V]
    import math; k = math.dist(*W) / math.dist(*V); return k, W[0][0] - V[0][0], W[0][1] - V[0][1], rv, r
def calibrate():
    G['redraw']()
    for _ in range(12):
        k, dx, dy, rv, r = match(); s0 = (2 ** .5 + rv.view_camera_zoom / 50) ** 2
        if abs(k - 1) > .0015: rv.view_camera_zoom = ((s0 * k) ** .5 - 2 ** .5) * 50
        else: o = rv.view_camera_offset; f = (2 ** .5 + rv.view_camera_zoom / 50) ** 2 * .25 * 2; rv.view_camera_offset = (o[0] - dx / (r.width * f), o[1] + dy / (r.height * f))
        G['redraw']()
    print([round(x, 3) for x in match()[:3]], rv.view_camera_zoom, tuple(rv.view_camera_offset))
def inside():
    n = G['low'].spaces.active; n.node_tree = S.nodes['veins'].node_tree
def all():
    w = G['win']()
    with bpy.context.temp_override(window=w, screen=w.screen, area=G['low'], region=G['region'](G['low'])): bpy.ops.node.view_all()
def crumbs(on): G['low'].spaces.active.overlay.show_context_path = on
