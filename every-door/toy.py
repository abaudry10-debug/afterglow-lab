"""Pixel, version jouet : les mêmes pièces du sprite rasterisé (mondes 0 à 4) au jouet verni de Blender (monde 5). Numpy seulement."""
import math
import numpy as np
def rot(ax, a):
    c, s = math.cos(a), math.sin(a); M = np.eye(4); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[ax]; M[i, i] = c; M[j, j] = c; M[i, j] = -s; M[j, i] = s; return M
def tr(x, y, z): M = np.eye(4); M[:3, 3] = (x, y, z); return M
def sc(x, y=None, z=None): return np.diag([x, x if y is None else y, x if z is None else z, 1.0])
# nom, centre, demi-tailles, rayon, matière, groupe
TOY = [('body', (-.06, 0, .40), (.42, .215, .185), .15, 'coat', 'body'), ('belly', (.10, 0, .345), (.27, .180, .165), .13, 'cream', 'body'), ('rump', (-.455, 0, .40), (.035, .10, .10), .03, 'cream', 'body'),
       ('harness', (-.02, 0, .41), (.055, .224, .194), .05, 'red', 'body'), ('collar', (.22, 0, .585), (.145, .195, .058), .05, 'gold', 'body'),
       ('head', (.27, 0, .79), (.225, .285, .225), .135, 'coat', 'head'), ('screen', (.455, 0, .80), (.055, .215, .145), .05, 'screen', 'head'),
       ('muzzle', (.525, 0, .672), (.05, .075, .040), .035, 'cream', 'head'), ('nose', (.578, 0, .697), (.02, .034, .024), .018, 'black', 'head'),
       ('tail', (-.52, 0, .66), (.052, .052, .17), .05, 'coat', 'tail'), ('tailtip', (-.52, 0, .80), (.056, .056, .062), .05, 'cream', 'tail')]
for sd in (1, -1):
    TOY.append((f'ear{sd}', (.20, sd * .185, 1.045), (.05, .072, .135), .045, 'coat', f'ear{sd}')); TOY.append((f'inear{sd}', (.236, sd * .185, 1.04), (.02, .042, .09), .018, 'cream', f'ear{sd}'))
    for q, x in (('f', .21), ('b', -.33)): TOY.append((f'leg{q}{sd}', (x, sd * .135, .18), (.08, .075, .15), .06, 'coat', f'{q}{sd}')); TOY.append((f'paw{q}{sd}', (x + .015, sd * .135, .046), (.10, .085, .046), .04, 'cream', f'{q}{sd}'))
COL = dict(coat='#f26a1b', cream='#fff0d6', red='#d8262b', gold='#ffc21f', screen='#101420', black='#15151c')
def groups(b, t):
    g, run, air = b['g'], b['run'], b['air']; root = tr(b['x'], b['y'], b['z']); G = {}
    B = root @ tr(0, 0, .38) @ rot('y', b['pitch']) @ tr(0, 0, -.38); G['body'] = B
    nod = -.55 * b['pitch'] + .05 * math.sin(2 * g + .8) * run; G['head'] = B @ tr(.18, 0, .62) @ rot('y', nod) @ tr(-.18, 0, -.62)
    flop = .28 * math.sin(2 * g - .7) * run + (.5 if air else 0)
    for sd in (1, -1): G[f'ear{sd}'] = G['head'] @ tr(.2, sd * .185, .93) @ rot('x', -sd * .2) @ rot('y', -flop * .8) @ tr(-.2, -sd * .185, -.93)
    G['tail'] = B @ tr(-.42, 0, .5) @ rot('x', .45 * math.sin(t * 17)) @ rot('y', -.45 + .15 * math.sin(2 * g)) @ tr(.46, 0, -.5)
    for sd in (1, -1):
        for k, x, ph in (('f', .21, 0), ('b', -.33, 2.5)):
            a = .95 * math.sin(g + ph + sd * .5) * run
            if air: a = (-1.05 if k == 'f' else 1.05) * math.cos(math.pi * .8 * (b['u'] - .15))
            up = .08 * max(0, math.cos(g + ph + sd * .5)) * run * (1 - air); G[f'{k}{sd}'] = B @ tr(x, 0, .33 + up) @ rot('y', -a) @ tr(-x, 0, -.33)
    return G
