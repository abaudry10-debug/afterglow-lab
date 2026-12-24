# Consignes de tournage de l'éditeur pour la prévisualisation (lues par ../game/addons/film/plugin.gd).
#   python3 apercu_captures.py PRISES CAPTURES        puis editor.sh pour chaque fichier : voir ../README.md
import sys, os, json
takes, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); tr = json.load(open(f'{takes}/bloom/track.json')); save = lambda n, d: json.dump(d, open(f'{out}/{n}.json', 'w'))
ease = lambda u: u * u * (3 - 2 * u)
# A : l'inspecteur, aux valeurs de chaque image de la prise
save('A', dict(screen='Script', edit='node:WavePreview', frames=[dict(waves=tr[i]['waves']) for i in range(55, 150)]))
# B : le shader de l'eau, avec 0, 1, 2 puis 3 lignes actives
L = ['color = mix', 'swell = mix', 'light = glow']
save('B', dict(screen='Script', edit='res://materials/water.tres', code='res://shaders/water.gdshader', frames=[dict(mute=L[k:], line='\tfloat life' if k == 0 else '\t' + L[k - 1], first='\tvec3 color = ash_grey') for k in range(4)]))
# C : la vue 3D, avec la caméra de la prise ; le curseur redescend à zéro puis remonte
F, top = [], tr[153]['waves'][0]
for i in range(105):
    t = 4 + i / 30; q = tr[min(135 + i, 153)]
    w = q['waves'][0] if t < 4.95 else top * (1 - ease((t - 4.95) / .75)) if t < 5.7 else 0 if t < 5.95 else top * 1.25 * ease(min(1, (t - 5.95) / .95))
    F.append(dict(waves=[round(w, 2), 0, 0, 0], cam=q['cam'], fov=q['fov']))
for p in range(3): save(f'C{p}', dict(screen='3D', edit='node:WavePreview', robot=[.25, .75, 15.75, 3.1416], frames=F[p * 35:(p + 1) * 35]))
