"""All the timing of the 25 s film, in one place: the 3D render, the captures of Blender, the overlays and the sound read the same values.
The film is one continuous shot that starts at 5.6 s and ends 25 s later: seconds 0 to 3.3 are its end. The jump back to the start is hidden while Blender's own view fills the picture (3.1 to 5.6 s)."""
import numpy as np
from plan import key, sm
FPS, END = 30, 25.0; N = int(FPS * END)
def tau(t): return t if t >= 4.4 else t + END  # time along the continuous shot
# ── the sliders ──
WAVE = [(0, 0), (9.7, 0), (10.2, .08), (10.9, .22), (12.0, .40), (13.2, .57), (14.5, .75), (15.7, .91), (16.6, 1.), (22.5, 1.), (23.1, .82), (23.8, .42), (24.5, .08), (24.9, 0), (25.3, 0), (27.5, .10), (28.4, .14), (30, .14)]
CHOP = [(0, 0), (8.95, 0), (9.7, .45), (11, .5), (15, 1.), (22.5, 1.), (24.6, .45), (30, .45)]
FOAM = [(0, 0), (16.9, 0), (18.2, 1.), (22.8, 1.), (25.2, .12), (30, .12)]
SUN = [(0, -4.), (5.75, -4.), (6.7, -.5), (7.6, 3.5), (8.3, 9.), (9., 22.), (22.5, 22.), (23.5, 9.), (24.7, 1.5), (30, 1.5)]   # degrees; it sets while the wave falls: the film opens on lines that glow at dusk
RELIEF = [(0, 0), (3.6, 0), (5.1, 1.), (30, 1.)]       # only seen in Blender's view
def wave(t): return key(tau(t), WAVE) if not 3.1 < t < 5.6 else .137 * float(1 - sm(t, 3.1, 4.1))  # in Blender's view the sea goes back to flat
def chop(t): return key(tau(t), CHOP) if not 3.1 < t < 5.6 else .45 * float(1 - sm(t, 3.1, 4.1))
def foam(t): return key(tau(t), FOAM)
def sun(t): return key(tau(t), SUN)
def relief(t): return key(t, RELIEF) if 3.4 <= t < 5.6 else float(1 - sm(t, 2.95, 3.4)) if t < 3.4 else 1.
def house(t): return float(1 - sm(t, 2.9, 3.2)) if t < 4 else float(sm(t, 4.75, 5.15)) if t < 7 else 1.  # the lighthouse, in Blender's view only
def _flow():
    x = np.arange(4.4, 29.6, 1 / 240); w = np.array([key(v, WAVE) for v in x]); return x, np.cumsum(.5 + 6.5 * sm(w, .15, .95)) / 240
FX, FY = _flow()
def flow(t): return float(np.interp(tau(t), FX, FY))  # metres of water drawn towards the wave
def peel(t): T = tau(t); return -10. * float(sm(T, 15.8, 22.4) * (1 - sm(T, 23.4, 25.2)))  # the breaking part moves along the crest, towards the camera
def ring(t): T = tau(t); return (.17 * float(sm(T, 9.35, 9.6) * (1 - sm(T, 10.6, 12.0))), max(T - 9.35, 0.)) if T < 13 else (0., 0.)  # the first push on the flat sea
def force(t): T = tau(t); return float(sm(T, 17.2, 18.4) * .45 + sm(T, 19.0, 20.4) * .55) * float(1 - sm(T, 22.5, 23.5))  # splashes on the rocks
def ribs(t, n):
    """brightness of each line of the skeleton: out one by one once filled, back one by one when the sea is flat again"""
    T = tau(t); k = np.arange(n) / max(n - 1, 1); return np.where(T < 20, 1 - sm(T, 15.75 + .55 * (1 - k), 16.15 + .55 * (1 - k)), sm(T, 23.7 + .7 * k, 24.1 + .7 * k))
def cut(n): return np.where(np.arange(n) < 4, .925, 1.)  # the nearest lines stop before the water in front of the camera
# ── the camera: one move, back to its start after 25 s ──
CAM = [(0, (13.4, -35.0, 2.2), (7.2, 20, 8.7), 64), (2.3, (13.5, -35.0, 2.35), (7.3, 20, 8.8), 64), (4.4, (15.2, -36.2, 4.6), (8.6, 20, 9.9), 63), (8.4, (14.2, -35.6, 3.0), (8.0, 20, 9.2), 64), (12.4, (12.9, -33.6, 2.3), (6.1, 20, 8.7), 65), (16.4, (12.2, -30.8, 2.7), (5.0, 19, 9.3), 66.5), (20.4, (11.5, -28.6, 3.2), (4.3, 17.4, 10.4), 69), (22.6, (11.5, -28.4, 3.3), (4.3, 17.4, 10.4), 69), (25, (13.4, -35.0, 2.2), (7.2, 20, 8.7), 64)]
def camera(t): f = lambda get: key(t % END, [(k[0], get(k)) for k in CAM]); return tuple(f(lambda k, i=i: k[1][i]) for i in range(3)), tuple(f(lambda k, i=i: k[2][i]) for i in range(3)), f(lambda k: k[3])
# ── what covers the picture: how far Blender's own view reaches, 0 = nothing, 1 = everything ──
def view(t):
    if t < 5.0: return float(sm(t, 2.45, 3.15))
    if t < 6.4: return float(1 - sm(t, 5.45, 6.1))
    return .54 * float(sm(t, 11.3, 12.0) * (1 - sm(t, 13.5, 14.3)))  # then the real water fills the lines in full view
def edge(t): return -240 + 1560 * (view(t) if not 5. < t < 7. else 1 - view(t))  # where the slanted line between the two pictures crosses mid-height, in pixels out of 1080
def seen(t):
    """part of the width not covered by Blender's view, 0..1 (with a margin): only that part is computed"""
    if view(t) <= 0: return 0., 1.
    return (0., max(.04, min(1., (edge(t) + 240) / 1080))) if 5. < t < 7. else (min(.96, max(0., (edge(t) - 240) / 1080)), 1.)
def hidden(t): return 3.15 <= t < 5.45  # pictures that need no 3D render
# ── the real settings shown: (name of the capture, start, end, value) ──
NODES = [('wave', 0., 2.75, wave), ('relief', 3.3, 5.75, relief), ('sun', 5.8, 8.95, sun), ('chop', 8.95, 9.85, chop), ('wave', 9.85, 16.85, wave), ('foam', 16.85, 18.65, foam), ('wave', 22.35, 25., wave)]
TITLE = (0, 2.45); WORDS = [('Rocky coast.', 3.5), ('Morning light.', 6.1), ('Living water.', 8.95), ('One giant wave.', 9.85)]; WORDS_ON = (2.95, 14.6)
