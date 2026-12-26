# Les mesures du T-Rex, partagées par la sculpture, l'animation et le rendu. Mètres ; x avant, y gauche, z haut.
import numpy as np
A = np.array
# la colonne : x, z, demi-hauteur au-dessus, demi-hauteur en dessous, demi-largeur
SPINE = [[-7.05, 3.02, .025, .025, .022], [-6.2, 2.95, .08, .085, .065], [-5.0, 2.90, .16, .18, .13], [-3.8, 2.92, .27, .30, .215], [-2.7, 2.99, .39, .44, .31], [-1.7, 3.07, .51, .58, .42], [-.8, 3.13, .62, .72, .52], [0, 3.15, .67, .80, .58], [.8, 3.12, .69, .92, .69], [1.5, 3.12, .71, .95, .76], [2.05, 3.22, .70, .88, .70], [2.5, 3.44, .65, .76, .58], [2.86, 3.74, .57, .64, .50], [3.14, 4.02, .50, .55, .455], [3.42, 4.24, .45, .48, .43], [3.75, 4.38, .38, .40, .38]]
def rotY(a): c, s = np.cos(a), np.sin(a); return A([[c, 0, s], [0, 1, 0], [-s, 0, c]])
HO = A([3.60, 0, 4.36]); HR = rotY(.10); HS = 1.20              # la tête : son origine, son inclinaison, sa taille
JOPEN = .40; JO = HO + HS * HR @ A([.05, 0, -.11])        # la mâchoire est sculptée ouverte de 23°
HIP, KNEE, ANK, MTP = A([.02, .40, 3.02]), A([.62, .50, 2.12]), A([-.12, .47, 1.10]), A([.22, .47, .34])
def _toe(a, L, r, y0): d = A([np.cos(a), np.sin(a), 0]); p = MTP + A([.03, y0, -.13]); return [p, p + d * L * .36 + A([0, 0, -.035]), p + d * L * .70 + A([0, 0, -.070]), p + d * L + A([0, 0, -.095])], [r * 1.35, r * 1.10, r * .95, r * .72]
TOES = [_toe(.02, .70, .112, 0), _toe(.52, .56, .102, .09), _toe(-.48, .58, .102, -.09)]
HALLUX = ([MTP + A([-.08, -.09, .06]), MTP + A([-.14, -.15, -.06]), MTP + A([-.15, -.17, -.13])], [.058, .046, .034])
SHO, ELB, WRI = A([2.42, .50, 2.72]), A([2.30, .60, 2.36]), A([2.52, .55, 2.22])
FING = [([WRI, WRI + A([.09, .03, -.05]), WRI + A([.15, .035, -.12])], [.046, .034, .024]), ([WRI, WRI + A([.085, -.045, -.04]), WRI + A([.145, -.055, -.11])], [.044, .032, .022])]
# les os du dos et leur milieu (en x)
SPB = [('tail7', -6.6), ('tail6', -5.6), ('tail5', -4.6), ('tail4', -3.65), ('tail3', -2.75), ('tail2', -1.9), ('tail1', -1.05), ('pelvis', -.05), ('spine1', .75), ('spine2', 1.45), ('chest', 2.1), ('neck1', 2.62), ('neck2', 2.94), ('neck3', 3.24), ('head', 3.68)]
SIDE = ['thigh', 'shank', 'meta', 'toes', 'toe0', 'toe1', 'toe2', 'uparm', 'forearm', 'hand']
BONES = [b for b, _ in SPB] + ['jaw'] + [b + s for s in ('.L', '.R') for b in SIDE]
