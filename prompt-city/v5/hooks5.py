# Les deux autres accroches comparées (0 à 4 s) ; la troisième, « panorama », est le début de la grande prise de flow5.py.
#   quartier : on commence entre les façades, au ras du canal, et la caméra monte d'un seul geste jusqu'à voir toute la ville et les autres îles
#   lumieres : quelques immeubles au crépuscule s'allument l'un après l'autre (couleurs au montage), puis la caméra s'éloigne et les copies s'allument partout
import flow5 as F5
Q = F5.Spline([(-.5, .15, -6.9, 1.35, -1.9, -1.2, 2.5, 21), (.9, .15, -7.1, 1.75, -1.5, -.6, 2.8, 21), (2.4, .1, -8.0, 4.4, -.4, 2.0, 3.5, 20.5), (4.5, 0, -9.6, 8.6, 0, 6.0, 4.2, 20)])
L = F5.Spline([(-.5, 4.2, 7.9, 2.7, 3.7, -.2, 3.2, 26), (1.2, 4.0, 8.6, 2.9, 3.3, -.1, 3.2, 26), (2.6, 3.4, 11.4, 4.3, 2.2, 0, 2.9, 25), (4.5, 2.6, 16.6, 7.2, .8, 0, 2.4, 24.5)])
def w(S): return lambda t: (lambda v: (tuple(v[:3]), tuple(v[3:6]), float(v[6])))(S(t))
CAMS = dict(quartier=w(Q), lumieres=w(L))
def settings(S, name, t):
    import bpy, system, world, tree5
    dark = name == 'lumieres'; system.OVER.update(sun=.62 if dark else 1., power=.05 + 1. * F5.ramp(t, 2.4, 3.8) if dark else 1.); tree5.progress(S.W, [1.] * 14); system.settings(2.); world.set_time(t); bpy.context.scene.view_settings.exposure = .3 if dark else .42
    bpy.data.node_groups['City'].update_tag(); bpy.data.objects['City'].update_tag()
    for i in range(14): bpy.data.objects[f'Design {i + 1:02d}'].hide_render = True
    for q in ('light', 'rim'): bpy.data.objects[f'Showroom {q}'].data.energy = 0
