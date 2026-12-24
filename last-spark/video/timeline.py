# Le minutage du clip, partagé par le montage (edit.py) et le son (music.py). 120 bpm : une noire = 0,5 s.
FPS, DUR = 30, 27.0
SEG = dict(hook=(0, 3), prompt=(3, 6), build=(6, 11), shader=(11, 13), particles=(13, 15), tide=(15, 18.5), ember=(18.5, 20.5), heart=(20.5, 27))
# temps du clip -> temps de la prise ; prises de jeu et éditeur filmés à 30 i/s
MAP = dict(hook=(0, 3, 0, 3), prompt=(3, 6, 3.05, .06), build=(6, 11, 0, 5.18), shader=(11, 13, .12, 2.45), particles=(13, 15, 0, 2),
           tide=(15, 18.5, .17, 3.67), ember=(18.5, 20.5, .17, 2.17), heart=(20.5, 27, 0, 6.5))
HIT = dict(hook=.47, tide=16.5, ember=19.5, heart=22.0)          # l'étincelle touche la source (ou le Cœur s'ouvre)
# ce que l'éditeur ajoute, en secondes de la prise `build` (les mêmes instants que dans addons/film/plugin.gd)
STEPS = [(0.0, 'TERRAIN'), (.9, 'WATER'), (1.05, 'CLIFFS'), (1.3, 'RUINS'), (2.25, 'TREES'), (2.85, 'GARDEN'), (3.7, 'ENERGY SOURCES'), (3.95, 'THE HEART'), (4.45, 'YOU')]
CODE = [-.62, -.55, -.48, -.42, -.37, -.30, 0.0]                 # instants des lignes de robot.gd autour du contact (E est pressée à -0,62 s)
def seg(t): return next((k for k, (a, b) in SEG.items() if a <= t < b), 'heart')
def src(n, t): a, b, p, q = MAP[n]; return p + (q - p) * (t - a) / (b - a)
def when(n, T): a, b, p, q = MAP[n]; return a + (b - a) * (T - p) / (q - p)
