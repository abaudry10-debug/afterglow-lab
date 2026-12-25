# Consignes de tournage de l'éditeur Godot (lues par ../game/addons/film/plugin.gd), aux valeurs exactes des prises du jeu.
#   python3 captures.py PRISES CAPTURES        puis captures.sh, qui lance l'éditeur pour chaque consigne
import sys, os, json
takes, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); track = lambda n: json.load(open(f'{takes}/{n}/track.json')); save = lambda n, d: json.dump(d, open(f'{out}/{n}.json', 'w'))
ease = lambda u: u * u * (3 - 2 * u); tr = track('bloom'); wave = lambda q: dict(waves=[round(v, 2) for v in q['waves']])

# A : l'inspecteur de WavePreview, image par image de la prise « bloom » (la forêt)
save('A', dict(screen='Script', edit='node:WavePreview', frames=[dict(waves=tr[i]['waves']) for i in range(55, 150)]))
# D : le même, pour la prise « dawn » (l'aube, puis le monde qui se rendort)
save('D', dict(screen='Script', edit='node:WavePreview', frames=[wave(q) for q in track('dawn')[15:172]]))
# B : le shader de l'eau, avec 0, 1, 2 puis 3 lignes actives
L = ['color = mix', 'swell = mix', 'light = glow']
save('B', dict(screen='Script', edit='res://materials/water.tres', code='res://shaders/water.gdshader', frames=[dict(mute=L[k:], line='\tfloat life' if k == 0 else '\t' + L[k - 1], first='\tvec3 color = ash_grey') for k in range(4)]))
# H : le script du Cœur, le curseur sur chaque ligne à son tour
save('H', dict(screen='Script', edit='node:Heart', code='res://scripts/heart.gd', frames=[dict(line='\t' + l, first='func _on_energy') for l in ('light_ring(sparks)', 'sparks += 1', 'if sparks == 3', '\tawaken()')]))
# R : la matière des ruines, aux couleurs de la prise « ember » ; monde réveillé, pour que la sphère d'aperçu de Godot montre la même lueur
K = 'res://materials/stone.tres|shader_parameter/inlay_color'
save('R', dict(screen='Script', edit='res://materials/stone.tres', filter='inlay', frames=[dict(waves=[110, 110, 110, 0], set={K: q[K]}) for q in track('ember')]))
# C : la vue 3D, avec la caméra de la prise « bloom » ; le curseur redescend à zéro puis remonte
F, top = [], tr[153]['waves'][0]
for i in range(105):
    t = 4 + i / 30; q = tr[min(135 + i, 153)]
    w = q['waves'][0] if t < 4.95 else top * (1 - ease((t - 4.95) / .75)) if t < 5.7 else 0 if t < 5.95 else top * 1.25 * ease(min(1, (t - 5.95) / .95))
    F.append(dict(waves=[round(w, 2), 0, 0, 0], cam=q['cam'], fov=q['fov']))
for p in range(3): save(f'C{p}', dict(screen='3D', edit='node:WavePreview', robot=[.25, .75, 15.75, 3.1416], frames=F[p * 35:(p + 1) * 35]))
