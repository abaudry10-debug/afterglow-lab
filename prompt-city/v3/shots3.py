# Ce que montre l'éditeur de nœuds à l'instant t du clip : les mêmes réglages que le rendu (flow.py), dans le vrai arbre « City », puis dans le vrai arbre du ciel.
import bpy, city, world, flow, stages as S
D = bpy.data; ST = {}; SK0 = [(x, .13) for x, y in world.SKYLINE]
def start():
    v = S.G['top'].spaces[0]; v.shading.type = 'SOLID'; D.objects['Cube'].hide_set(True); n = S.ng(); n['Skyline'].width = 240; n['Build'].location.x = -480   # les deux nœuds à relier, rapprochés : lisibles ensemble sur un téléphone
    for a in ('Clouds', 'Far World', 'Traffic'): bpy.context.view_layer.layer_collection.children[a].exclude = True
    S.unplug()
def back(c=None):   # fond de l'éditeur : c = 0 noir ou 1 blanc, sans grille, pour détourer les nœuds ; None = le thème de Blender
    t = bpy.context.preferences.themes[0].node_editor
    if 'back' not in ST: ST['back'] = (tuple(t.space.back), tuple(t.grid), t.grid_levels)
    b, g, l = ST['back']
    if c is None: t.space.back, t.grid, t.grid_levels = b, g, l
    else: t.space.back = (c,) * 3; t.grid = (c,) * 3; t.grid_levels = 0
def at(t, sky=None):
    p = flow.params(t); n = S.ng(); T = D.node_groups['City']; s = S.low('ShaderNodeTree' if sky else 'GeometryNodeTree'); s.pin = True
    S.val('Grow', 'Progress', p['grow']); S.val('Scatter', 'Density Factor', p['density'])
    if ST.get('sky') != p['skyline']: city.skyline(n['Skyline'], [(x, flow.lerp(f, y, p['skyline'])) for (x, f), (x, y) in zip(SK0, world.SKYLINE)]); ST['sky'] = p['skyline']; T.update_tag()
    n['Skyline'].mapping.curves[0].points[1].select = False
    for g in ('Islands', 'Bridges'): S.val(g, 'Islands', p['islands']); S.val(g, 'Rise', p['rise'])
    if sky: s.shader_type = 'WORLD'; s.node_tree = D.worlds['Sky'].node_tree; world.set_sun(p['sun']); S.only(['Sunset amount'], s.node_tree)
    else: bpy.context.view_layer.objects.active = D.objects['City']; s.node_tree = T; S.only(['Scatter'] if t < flow.SKY[0] - .3 else ['Skyline'] if t < flow.ISL[0] - .3 else ['Islands'], T)
def framed(cx, cy, w):
    a = S.G['low']; r = S.G['region'](a); v = r.view2d; sc = bpy.context.preferences.system.ui_scale; x, y = v.region_to_view(r.width / 2, r.height / 2); x0 = v.region_to_view(0, 0)[0]; x1 = v.region_to_view(r.width, 0)[0]
    return abs(x / sc - cx) < 2 and abs(y / sc - cy) < 2 and abs((x1 - x0) / sc / w - 1) < .012
