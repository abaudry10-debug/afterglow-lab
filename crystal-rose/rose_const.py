"""Le contour du pétale : départ, arrivée, ordre des points tirés à la souris."""
OUTLINE = [(0., .075), (.36, .395), (.74, .555), (.95, .33), (1., 0.)]   # demi-largeur le long du pétale (Float Curve « Petal outline »)
BLADE = (.075, .13, .135, .10, 0.)   # au départ : une simple lame
PULL = (2, 1, 3)   # ordre dans lequel la souris tire les points
def outline_at(k):
    """k de 0 à 3 : nombre de points déjà tirés"""
    P = [[x, BLADE[i]] for i, (x, _) in enumerate(OUTLINE)]
    for n, i in enumerate(PULL): f = min(max(k - n, 0.), 1.); P[i][1] += (OUTLINE[i][1] - BLADE[i]) * f
    return [tuple(p) for p in P]
