"""Sky: Blender's physical atmosphere, plus the cloud picture made by clouds.py."""
import bpy, math, os
import numpy as np
from gn import Tree
import wave as WV
HERE = os.path.dirname(os.path.abspath(__file__))
def world(p, sun, look):
    L = p['light']; w = bpy.data.worlds.new('Sky'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); s = Tree(t); n = s.node('ShaderNodeTexSky', sky_type='MULTIPLE_SCATTERING' if bpy.app.version >= (5, 0) else 'NISHITA'); n.sun_disc = False; n.sun_elevation = math.radians(L['sun_height']); n.sun_rotation = math.radians(L['sun_azimuth']); setattr(n, 'aerosol_density' if hasattr(n, 'aerosol_density') else 'dust_density', L['sky_haze']); n.ozone_density = L.get('ozone', 1.)
    hold = []
    def tint(c): m = s.mix(1., c, (1., 1., 1.), 'MULTIPLY'); hold.append(m.s.node); return m
    d = s.o(s.node('ShaderNodeTexCoord'), 'Generated'); x, y, z = s.sep(d); col = s.vscale(s.mix(1., s.o(n), L.get('sky_tint', [1, 1, 1]), 'MULTIPLY'), L['sky'])
    if 'sky_low' in L: col = s.mix(s.exp(-(s.max(z, 0.) / L['sky_low'][3])) * L['sky_low'][4], col, L['sky_low'][:3])  # hand-picked colour near the horizon
    f = f'{HERE}/cache/sky-{look}.npz'
    if os.path.exists(f):
        q = np.load(f); I = (q['img'].astype(np.float32) / 1023) ** 2 * 8; a0, a1, e0, e1 = q['view']; c = WV.image('clouds', I[..., :3]); a = WV.image('cloud cover', np.repeat(I[..., 3:], 3, 2)); u = s.lin(s.math('ARCTAN2', x, y), a0, a1); v = s.lin(s.math('ARCSINE', z), e0, e1); uv = s.xyz(u, v, 0.); tex = lambda i: s.o(s.node('ShaderNodeTexImage', uv, image=i, extension='EXTEND', interpolation='Cubic')); edge = s.sm(u, 0., .06) * s.sm(u, 1., .94) * s.sm(v, 1., .88); cov = s.sep(tex(a))[0] * edge; col = s.vec('ADD', s.vscale(col, 1. - cov), tint(s.vscale(tex(c), edge * L['cloud_gain'])))
    bg = s.node('ShaderNodeBackground', col, 1.); s.node('ShaderNodeOutputWorld', s.o(bg)); return n, hold[0] if hold else None, bg
