# Un seul changement dans l'arbre « City » de la v2 : la carte des rues entre par « Selection » et « Density Factor » devient un curseur libre sur le nœud Scatter.
# Même résultat à 1 (mêmes 660 immeubles, aux mêmes places), mais la ville se remplit sans que les immeubles déjà posés changent de place.
import bpy
def rewire():
    t = bpy.data.node_groups['City']; s, m = t.nodes['Scatter'], next(l.from_node for l in t.links if l.to_node.name == 'Scatter' and l.to_socket.name == 'Density Factor')
    [t.links.remove(l) for l in list(t.links) if l.to_node == s and l.to_socket.name == 'Density Factor']; t.links.new(m.outputs['Buildable'], s.inputs['Selection']); s.inputs['Density Factor'].default_value = 1.0; return t
