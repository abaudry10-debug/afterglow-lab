# Deux ajouts dans l'arbre « City », sans toucher au résultat final (mêmes 2 506 immeubles, mêmes places) : chaque point retient le numéro de son modèle (« design »),
# et la pousse de la ville a un curseur par modèle : on peut faire sortir du sol toutes les copies d'un seul modèle à la fois.
import bpy
def rewire():
    t = bpy.data.node_groups['City']; N = t.nodes; b, g, d = N['Build'], N['Grow'], N['District']; l = next(l for l in t.links if l.to_node == b and l.to_socket.name == 'Points'); src = l.from_socket; t.links.remove(l)
    s = N.new('GeometryNodeStoreNamedAttribute'); s.name = s.label = 'Remember design'; s.data_type = 'INT'; s.domain = 'POINT'; s.inputs['Name'].default_value = 'design'; s.location = (-560, 340)
    t.links.new(src, s.inputs['Geometry']); t.links.new(d.outputs[0], s.inputs['Value']); t.links.new(s.outputs[0], b.inputs['Points'])
    a = N.new('GeometryNodeInputNamedAttribute'); a.data_type = 'INT'; a.inputs['Name'].default_value = 'design'; a.location = (-560, 560); w = N.new('GeometryNodeIndexSwitch'); w.name = w.label = 'Copies per design'; w.data_type = 'FLOAT'; w.location = (-320, 560)
    while len(w.index_switch_items) < 14: w.index_switch_items.new()
    t.links.new(next(o for o in a.outputs if o.enabled), w.inputs['Index']); t.links.new(w.outputs[0], g.inputs['Progress']); return w
def progress(w, P):
    q = [i for i in w.inputs if i.name != 'Index' and i.type == 'VALUE']
    for i, p in zip(q, P): i.default_value = p
