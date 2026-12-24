# Tout ce qui se règle sans refilmer : minutage, textes, couleurs. Partagé par le montage (edit.py) et la musique (music.py).
# 120 bpm : un temps = 0,5 s, une mesure = 2 s ; le clip fait 45 temps et boucle.
FPS, DUR, BEAT = 30, 22.5, .5

# plan : (début, fin, seconde de la prise au début du plan). Les prises sont dans ../game/tools/takes.gd
SHOTS = dict(bloom=(0, 5.5, 0), tide=(5.5, 9.5, .83), ember=(9.5, 13, .87), heart=(13, 16.5, 0), dawn=(16.5, 22.5, 0))
# raccord : à cet instant du clip, on saute ce nombre de secondes de la prise (fondu de 0,2 s) ; ici, le monde rendormi où rien ne bouge
CUT = dict(dawn=(22.1, .5))
# l'instant du clip où l'étincelle touche chaque source, puis où le Cœur s'ouvre, puis où la touche R est pressée
HIT = dict(bloom=2.0, tide=6.5, ember=10.5, heart=14.97, sleep=20.6)

# couleurs (rouge, vert, bleu) de 0 à 1
TURQUOISE, VIOLET, GOLD, SPARK, WHITE = (.36, 1.0, .92), (.74, .56, 1.0), (1.0, .76, .38), (1.0, .62, .20), (1.0, 1.0, 1.0)

# la technique : une ligne du vrai inspecteur de Godot par étincelle, reliée à la source ; l'onde montre la vue fil de fer du moteur
TOOLS = dict(bloom=dict(row='forest', wave=0, anchor='crystal', color=TURQUOISE, census=True),
             tide=dict(row='water', wave=1, anchor='well', color=VIOLET),
             ember=dict(row='stone', wave=2, anchor='disc', color=GOLD))
WIRE = dict(bloom=.92, tide=.92, ember=.92, heart=.0, dawn=.85)      # force du fil de fer dans l'onde, par plan (0 = aucun)

# textes : (texte, taille, hauteur, début, fin, couleur)
TEXTS = [('3 SPARKS', 150, 372, -1, 1.95, SPARK), ('TO WAKE THIS WORLD.', 82, 490, -1, 1.95, WHITE)]
CENSUS = 'PLANTS AWAKE'
AGAIN = 'PLAY AGAIN'

shot = lambda t: next((n for n, (a, b, s) in SHOTS.items() if a <= t < b), 'dawn')
take_time = lambda n, t: t - SHOTS[n][0] + SHOTS[n][2] + (CUT[n][1] if n in CUT and t >= CUT[n][0] else 0)
