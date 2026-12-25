# Tout ce qui se règle sans refilmer : minutage, textes, couleurs. Partagé par le montage (edit.py) et le son (music.py).
# 120 bpm : un temps = 0,5 s. Le clip fait 49 temps et boucle.
FPS, DUR = 30, 24.5

# début de chaque partie du clip
FOREST, EDITOR, WELL, LAGOON, RUINS, HEART, DAWN, LOOP = 0, 4.0, 7.0, 8.25, 12.0, 15.0, 19.0, 24.0
# seconde de la prise au début de la partie (les prises sont dans ../game/tools/takes.gd)
OFFSET = dict(bloom=.5, tide=4 / 3, lagoon=.25, ember=1.37, heart=0., dawn=.6)
# les instants forts : l'étincelle touche une source, une ligne de code se réactive, la couleur change…
HIT = dict(bloom=1.5, tide=7.5, ember=12.5, ring=15.3, awaken=16.0, heart=17.5, sleep=22.5)
SLEEPS, WAKES = (4.95, 5.7), (5.95, 6.55)     # dans l'éditeur, le curseur redescend puis remonte
LINES = [9.0, 10.0, 11.0]                     # les trois lignes du shader de l'eau
COLORS = [13.5, 14.0, 14.5]                   # la matière des ruines change de couleur
CODE = [15.3, 15.5, 15.75, 16.0]              # les lignes du script du Cœur, dans l'ordre où elles s'exécutent
PANEL_OUT = 16.95                             # le code s'efface devant le Cœur
UNFOLD = 20.6                                 # à l'aube, l'inspecteur s'ouvre : d'abord Dawn seul (la colline reste visible), puis les quatre curseurs

# couleurs (rouge, vert, bleu) de 0 à 1
TURQUOISE, VIOLET, LILAC, GOLD, PINK, CYAN, SPARK, WHITE = (.36, 1.0, .92), (.74, .56, 1.0), (.89, .80, 1.0), (1.0, .76, .38), (1.0, .42, .66), (.45, .92, 1.0), (1.0, .62, .20), (1.0, 1.0, 1.0)

# titres : (grande ligne, petite ligne, début, fin, hauteur, couleur)
TITLES = [('ONE NUMBER', 'WAKES THIS FOREST.', -1, 1.95, 1336, TURQUOISE), ('3 LINES', 'WAKE THE WATER.', 7.15, 9.0, 1330, LILAC), ('ONE COLOR', 'LIGHTS THE RUINS.', 12.1, 13.45, 1440, GOLD),
          ('3 SPARKS', 'OPEN THE HEART.', 15.15, 17.0, 1300, GOLD), ('4 NUMBERS.', 'ONE LIVING WORLD.', 20.75, 22.35, 1440, GOLD), ('ONE NUMBER', 'WAKES THIS FOREST.', 24.1, 99, 1336, TURQUOISE)]
AGAIN = 'PLAY AGAIN'
