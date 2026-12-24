"""Pixel, le chien robot : pièces rigides en métal et vernis (géométrie reprise de every-door/toy.py), assis ou debout."""
import math
import numpy as np
from kit import *
T_ = [('body', (-.06, 0, .40), (.40, .205, .175), .13, 'coat', 'body'), ('belly', (.10, 0, .345), (.27, .175, .155), .12, 'grey', 'body'), ('band', (-.16, 0, .405), (.045, .212, .182), .04, 'grey', 'body'),
      ('head', (.27, 0, .79), (.225, .275, .215), .10, 'coat', 'head'), ('screen', (.455, 0, .80), (.055, .215, .145), .05, 'screen', 'head'), ('muzzle', (.525, 0, .672), (.05, .075, .040), .035, 'grey', 'head'), ('nose', (.578, 0, .697), (.02, .034, .024), .018, 'black', 'head'), ('seam', (.20, 0, .79), (.010, .280, .220), .01, 'grey', 'head'),
      ('tail', (-.50, 0, .62), (.034, .034, .15), .03, 'grey', 'tail'), ('tailtip', (-.50, 0, .77), (.052, .052, .052), .05, 'coat', 'tail')]
for sd in (1, -1):
    T_ += [(f'ear{sd}', (.20, sd * .185, 1.045), (.045, .070, .125), .035, 'coat', f'ear{sd}'), (f'inear{sd}', (.236, sd * .185, 1.04), (.02, .042, .085), .018, 'grey', f'ear{sd}'), (f'bolt{sd}', (.27, sd * .278, .80), (.05, .016, .05), .015, 'grey', 'head')]
    for q, x in (('f', .21), ('b', -.33)): T_ += [(f'leg{q}{sd}', (x, sd * .135, .18), (.070, .068, .15), .05, 'coat', f'{q}{sd}'), (f'paw{q}{sd}', (x + .015, sd * .135, .046), (.10, .085, .046), .04, 'grey', f'{q}{sd}')]
class Pixel:
    def __init__(s, scale=.42):
        M = dict(coat=mat('px blanc', (.74, .77, .82), .22, False, Metallic=.35, Coat_Weight=.8, Coat_Roughness=.08), grey=mat('px gris', (.20, .22, .26), .30, False, Metallic=.9), screen=mat('px ecran', (.010, .014, .024), .06, False, Coat_Weight=1., Coat_Roughness=.03), black=mat('px truffe', (.015, .014, .018), .2, False), eye=mat('px oeil', (.10, .75, 1.), .5, False, emit=6.), scarf=mat('px echarpe', (.95, .52, .06), .75, False, bump=(160., .5, 3.)))
        s.k = scale; s.root = obj('pixel', None); s.q = [(obj(n_, mkmesh(n_, *rbox(c, h, r, 5), M[m])), g) for n_, c, h, r, m, g in T_]
        for sd in (1, -1): s.q.append((obj('oeil', mkmesh('o', *rbox((.512, sd * .085, .815), (.004, .030, .052), .004, 4), M['eye'])), f'eye{sd}'))
        a = np.arange(64) / 64 * TAU; q = [SWt(.185, .052, .62), SWt(.178, .040, .575)]; s.q.append((obj('echarpe', add_('e', q, M['scarf'])), 'body')); u, v = np.meshgrid(np.linspace(0, 1, 24), np.linspace(-1, 1, 9), indexing='ij'); Z = .60 - .30 * u; Y = .10 + v * (.055 + .03 * u) + .02 * np.sin(u * 6); X = .05 - .06 * u + .018 * np.sin(v * 4 + u * 7) - .20; s.q.append((obj('pan', add_('p', [gridm(X, Y + .12, Z)], M['scarf'])), 'body')); void = a
        for o, g in s.q: o.parent = None
    def pose(s, x, y, z, yaw, sit=1., nod=0., look=0., wag=0., ears=0., blink=0., hop=0.):
        R = tr(x, y, z + hop) @ rot('z', yaw) @ sc(s.k); B = R @ tr(-.10 * sit, 0, 0) @ tr(-.33, 0, .20) @ rot('y', -.62 * sit) @ tr(.33, 0, -.20) @ tr(0, 0, -.02 * sit); Gp = {'body': B}
        c = np.array([.20, 0, .60, 1]); w = (np.linalg.inv(R) @ B @ c); H = R @ tr(*w[:3]) @ rot('z', look) @ rot('y', -nod) @ tr(-.20, 0, -.60); Gp['head'] = H
        for sd in (1, -1):
            Gp[f'ear{sd}'] = H @ tr(.2, sd * .185, .93) @ rot('x', -sd * .16) @ rot('y', -ears) @ tr(-.2, -sd * .185, -.93); Gp[f'eye{sd}'] = H @ tr(0, 0, .815) @ sc(1, 1, max(.08, 1 - blink)) @ tr(0, 0, -.815)
            f = np.linalg.inv(R) @ B @ np.array([.21, 0, .30, 1]); Gp[f'f{sd}'] = R @ tr(f[0] - .19, 0, 0) @ tr(.21, 0, 0) @ sc(1, 1, 1 + .62 * sit) @ tr(-.21, 0, 0); Gp[f'b{sd}'] = R @ tr(.10 * sit, sd * .055 * sit, 0) @ tr(-.33, 0, .05) @ rot('y', -1.15 * sit) @ sc(1 + .15 * sit) @ tr(.33, 0, -.05) if sit > .01 else R
        Gp['tail'] = B @ tr(-.44, 0, .46) @ rot('x', wag) @ rot('y', -.5 + .35 * sit) @ tr(.44, 0, -.46)
        for o, g in s.q: setm(o, Gp[g])
def SWt(R, r, z): import sword; V, F = sword.torus(R, r, 64, 12, 'z', (.17, 0, z), (.92, 1.12)); return V + np.c_[0 * V[:, 0], 0 * V[:, 0], .012 * np.sin(np.arctan2(V[:, 1], V[:, 0] - .17) * 9)], F
def add_(name, parts, m): V, F, C, _ = join([(a, b, (1, 1, 1)) for a, b in parts]); return mkmesh(name, V, F, m)
