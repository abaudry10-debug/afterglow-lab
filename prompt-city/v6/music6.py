# Musique et effets de la version « outils », entièrement synthétisés.   python3 music6.py DOSSIER  ->  music.wav, fx.wav, mix.wav (-14 LUFS, crête vraie ≤ -1 dBTP)
# 120 bpm, ré mineur, 12 mesures de 2 s : la boucle tombe juste. Instruments de ../v5/music5.py ; ici, ce sont les réglages qui jouent : une note par modèle de la liste, un grain par immeuble quand le curseur monte,
# un son qui suit la courbe, un coup par île, une descente pour le soleil, un souffle quand le trait de lumière passe d'une vue à l'autre.
import os, sys, math, json
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H] + [os.path.join(H, '..', q) for q in ('v4', 'v3', 'v2')]
import flow, flow4 as F4, flow6 as F6; F4.DUR = F6.DUR
from synth import *
out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True)
SCALE = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89, 91, 93]
CH = [(0, 2, 38, (62, 65, 69, 76)), (2, 4, 34, (62, 65, 70, 74)), (4, 5.5, 36, (60, 64, 67, 76)), (5.5, 7, 43, (58, 62, 67, 69)), (7, 8, 45, (57, 61, 64, 69)), (8, 9.5, 38, (57, 62, 65, 69)), (9.5, 10.5, 41, (60, 65, 69, 72)), (10.5, 11.5, 34, (58, 62, 65, 74)),
      (11.5, 12.5, 36, (60, 64, 67, 76)), (12.5, 14, 43, (58, 62, 67, 74)), (14, 15, 45, (57, 61, 64, 76)), (15, 17, 38, (62, 65, 69, 77)), (17, 19, 34, (62, 65, 70, 77)), (19, 20.5, 41, (60, 65, 69, 77)), (20.5, 21.5, 36, (60, 64, 67, 76)), (21.5, 23, 43, (58, 62, 67, 74)), (23, 24, 45, (57, 61, 64, 76))]
chord = lambda t: next(c for c in CH if c[0] <= t < c[1]); lv = lambda t, K: float(np.interp(t, [k[0] for k in K], [k[1] for k in K]))
pads, arp, bass, drums, lead, big, fx = [bus() for _ in range(7)]
ENERGY = [(0, .84), (2.4, .84), (2.5, .58), (3.9, .72), (4.4, .90), (5.4, .84), (5.6, .62), (7.9, .92), (8.1, .78), (10.4, .90), (10.6, .84), (12.4, 1.), (12.6, .58), (14.2, .62), (14.9, .92), (15, 1.), (20.4, 1.), (21.4, .92), (21.6, .74), (23.9, .84)]
for a, b, r, c in CH:   # nappe, avec des attaques longues : la musique porte la caméra au lieu de la ponctuer
    e = lv(a, ENERGY); d = b - a + .7; x = saws(c, d, [900 + 2200 * e ** 2, 1500 + 3000 * lv(min(b, 23.9), ENERGY) ** 2]); t = np.arange(x.shape[1]) / SR; put(pads, a - .05 if a else 0, x * np.minimum(1, t / (.08 if a in (0, 15) else .35)) * np.clip((d - t) / .7, 0, 1), .30 * (.62 + .42 * e))
    s = (c[0] - 12, c[2] - 12); x = saws(s, d, [600, 1400 * e + 300], det=.05); t = np.arange(x.shape[1]) / SR; put(pads, a, x * np.minimum(1, t / .3) * np.clip((d - t) / .6, 0, 1), .15 * e)
def note(t, n, d, g, br=1.):
    n = n if n >= 34 else n + 12; tt = T_(d); x = saws((n, n + 12), d, np.array([1900, 700, 360]) * br, det=.05, voices=2, maxp=24).mean(axis=0) * .9 + np.sin(TAU * hz(n) * tt) * .46; put(bass, t, x * np.minimum(1, tt / .006) * np.exp(-tt / (d * .6)) * np.clip((d - tt) / .04, 0, 1), .34 * g)
CALM = lambda t: 2.5 <= t < 3.75 or 12.5 <= t < 14
for k in range(int(DUR * 4)):
    t = k / 4; a, b, r, c = chord(t); e = lv(t, ENERGY)
    if CALM(t) and k % 4 or 14 <= t < 14.75 and k % 2 or 14.75 <= t < 15 or t >= 23.5: continue
    note(t, r, .6 if CALM(t) else .28, e * (1 if k % 2 == 0 else .62), .8 + .6 * e)
PAT = [0, 2, 1, 3, 2, 4, 3, 5, 1, 3, 2, 5, 4, 3, 2, 1]
for k in range(int(DUR * 8)):   # arpège : le fil qui relie toute la vidéo ; il laisse la place aux notes des modèles
    t = k / 8; a, b, r, c = chord(t); e = lv(t, ENERGY)
    if 2.5 <= t < 4 or CALM(t) and k % 2: continue
    m = (list(c) + [c[0] + 12, c[1] + 12])[PAT[k % 16]] + (12 if t < 2.5 or t >= 10.5 else 0); put(arp, t, bell(m, .55, .6 + .5 * e), .44 * (.18 + .24 * e) * [1, .6, .75, .6][k % 4], math.sin(k * 1.7) * .55)
kicks = [t for t in (.5 * k for k in range(48)) if not (CALM(t) and t % 1 or 14 <= t < 15 and t % 1 or t in (23.5,))]
for t in kicks: put(drums, t, kick(), .50 * lv(t, ENERGY) * (.6 if CALM(t) else 1))
for t in [.5, 1.5, 4.5, 5.0, 6.5, 7.5, 8.5, 9.5, 11, 12] + [15.5 + k for k in range(6)] + [22, 23]: put(drums, t, clap(), .34 * lv(t, ENERGY))
for k in range(int(DUR * 8)):
    t = k / 8; e = lv(t, ENERGY)
    if CALM(t) or 14.5 <= t < 15 or t >= 23.5: continue
    put(drums, t, hat(.03 if k % 4 != 2 else .08), .26 * e ** 1.5 * (1 if k % 2 == 0 else .5), .3 if k % 2 else -.2)
for a, b in ((7, 8), (14, 15)):
    for k in range(12): t = a + (b - a) * k / 12; put(big, t, taiko(58 + 2.4 * k, .5), .05 + .30 * (k / 12) ** 1.5, .25 * (-1) ** k)
for t, f, g in [(0, 50, .8), (2.5, 54, .4), (4.5, 48, .7), (5.5, 54, .4), (8, 50, .7), (10.5, 50, .7), (12.5, 46, .7), (15, 46, 1.), (17, 50, .7), (19, 48, .7), (21.5, 50, .7), (23, 60, .35), (23.5, 66, .4)]: put(big, t, taiko(f), .55 * g)
for t0, n, d, g in [(0, 26, 1.9, .6), (4.5, 24, 1.0, .5), (8, 26, 1.4, .45), (10.5, 34, 1.8, .6), (15, 26, 2.2, .95), (17, 34, 2.0, .75), (19, 29, 1.6, .5), (21.5, 31, 1.4, .5)]:   # cuivres graves
    x = saws((n, n + 12, n + 19), d, [500, 3400, 2000, 700], det=.09, voices=3, maxp=50); t = np.arange(x.shape[1]) / SR; put(big, t0, np.tanh(1.8 * x) * np.minimum(1, t / .09) * np.exp(-t / (d * .6)) * np.clip((d - t) / .2, 0, 1), .28 * g)
def voice(m, d, g, t0):
    n = int((d + .45) * SR); t = np.arange(n) / SR; o = []
    for ch in range(2):
        f = hz(m) * (1 + .0035 * np.sin(TAU * 4.8 * t + ch) * np.clip((t - .25) / .4, 0, 1)); x = 0
        for v in (-.09, .0, .10): p = TAU * np.cumsum(f * 2 ** (v * (1 + .3 * ch) / 12)) / SR + rng.uniform(0, 6); x = x + sum(np.sin(h * p) / h ** 1.35 * (1 / (1 + (h * hz(m) / 4800) ** 3)) for h in range(1, 13))
        o.append(x)
    put(lead, t0, np.array(o) * np.minimum(1, t / .08) * np.clip((d + .45 - t) / .45, 0, 1), .125 * g)
for t0, m, d in [(0, 74, .75), (.75, 77, .25), (1, 81, 1.0), (2, 82, .45), (4.5, 84, .5), (5, 79, .45)]: voice(m, d, .75, t0)
for t0, m, d in [(8, 69, .75), (8.75, 74, .75), (9.5, 77, .5), (10, 81, .5), (10.5, 82, .75), (11.25, 86, .75), (12, 88, .5)]: voice(m, d, .55 + .06 * (t0 - 8), t0)
for t0, m, d in [(15, 86, 1.0), (16, 89, .5), (16.5, 86, .5), (17, 89, 1.0), (18, 88, .5), (18.5, 86, .5), (19, 84, 1.0), (20, 81, .5), (20.5, 79, 1.0), (21.5, 82, .75), (22.25, 79, .75), (23, 76, .9)]: voice(m, d, .95 if t0 < 21 else .65, t0); voice(m - 12, d, .65 if t0 < 21 else .42, t0)
# ── effets, chacun lié à une image ──
lin = lambda x: np.linspace(0, 1, len(x))
def whoosh(t, d, f0, f1, g, pan=0., peak=.5): x = sweep(d, f0, f1, .5); u = lin(x); put(fx, t, x * np.where(u < peak, (u / peak) ** 1.6, np.clip((1 - u) / (1 - peak), 0, 1) ** 1.2), g, pan)
def trait(t, d, g, s=1):   # le trait de lumière passe d'une vue à l'autre : un souffle et une traînée de notes, d'un côté à l'autre
    whoosh(t, d, 500, 4200, g, 0.)
    for q in range(12): put(fx, t + d * (.12 + .06 * q), bell((86, 89, 93, 98)[q % 4] + 12 * (q % 3 == 2), .5, .4), .05 * g / .3, s * (.8 - 1.6 * q / 11))
def au(name, T): a, b = F6.SYS[name]; return b + (T - a) / (F6.VSOL if name == 'soleil' else 1)   # instant du « système » (v3) -> instant du clip
clic = lambda: filt(noise(.03), 'band', [1800, 6000]) * np.exp(-T_(.03) * 190)
put(fx, 0, impact(2.4, 40), .60); trait(1.0, 1.1, .30)
pop = lambda k: next(t for t in np.arange(2.5, 5.5, 1 / 240) if F6.modele(t) >= F4.POP(k))
for q, k in enumerate(F4.ORDER): t = pop(k); p = F4.SPOT[k][0] / 4; put(fx, t, bell(SCALE[q] + 12, .7, .6), .22, p); put(fx, t, filt(noise(.14), 'band', [180, 1300]) * np.exp(-T_(.14) * 28), .28, p); put(fx, t, clic(), .20, p)   # chaque modèle : un clic dans la liste, sa note, il sort du sol
trait(3.75, .8, .34); put(fx, 4.5, impact(1.8, 42), .50)
for k in range(14): put(fx, 5.12 + .022 * k, bell(SCALE[13 - k] + 12, .4, .5), .07, (k % 7 - 3) / 4)   # ils partent vers leurs copies
CNT = {int(k): v for k, v in json.load(open(f'{H}/../v3/compte.json')).items()}
def cnt(T): return CNT.get(round((T - 6) * 30), 0)
put(fx, au('curseur', 8.9), clic(), .35)
for f in range(round(5.6 * 30), 8 * 30):   # le curseur : un grain par image où des immeubles naissent, de plus en plus aigu
    T = F6.systeme(f / 30); d = cnt(T) - cnt(T - 1 / 30)
    if d > 0: put(fx, f / 30, filt(noise(.05), 'band', [500, 3800]) * np.exp(-T_(.05) * 70), min(.17, .05 + .004 * d), rng.uniform(-.6, .6)); f % 2 or put(fx, f / 30, bell(SCALE[min(13, int(14 * flow.params(T)['density']))] + 12, .3, .5), .08, rng.uniform(-.6, .6))
trait(7.4, .6, .16); put(fx, 8.0, impact(1.4, 44), .38)
n = int(2.5 * SR); tt = np.arange(n) / SR; q = np.interp(tt, np.arange(76) / 30, [flow.params(F6.systeme(8 + k / 30 - 1e-3))['skyline'] for k in range(76)]); vit = np.gradient(q, 1 / SR); f = 146.8 * 2 ** (1.5 * q); x = sum(np.sin(TAU * np.cumsum(f * r) / SR) * g for r, g in ((1, 1), (2, .4), (3, .22), (1.5, .3)))   # la courbe : un son qui monte exactement avec elle
put(fx, 8.0, x * np.clip(vit / .5, 0, 1) ** .6 * np.clip((2.5 - tt) * 8, 0, 1), .10)
nais = [f / 30 for f in range(round(10.5 * 30), round(12.5 * 30)) if cnt(F6.systeme(f / 30)) > cnt(F6.systeme(f / 30) - 1 / 30)]; print('îles :', [round(t, 2) for t in nais]); put(fx, 10.72, clic(), .35)
for q, t in enumerate(nais): p = .55 * (-1) ** q; put(fx, t, impact(1.0, 46 + 2 * q), .24, p); put(fx, t, bell(SCALE[min(13, 3 + q)] + 12, .9, .7), .18, p)   # une île, un coup
trait(11.85, .55, .30); put(fx, 12.5, impact(1.6, 40), .42)
x = sweep(1.3, 2600, 240, .5, .8); u = lin(x); put(fx, au('soleil', 15.2), x * np.sin(np.pi * u) ** 1.2, .16); LIT = [86, 81, 88, 93, 89, 84, 91, 96, 98, 93, 101, 96]   # le soleil descend…
for k in range(56): u = (k / 56) ** .8; put(fx, 14.35 + 1.6 * u, bell(LIT[(k * 5) % 12] - 12 * (k % 3 == 0) + (12 if u > .7 and k % 2 else 0), .4, .5), (.05 + .05 * u), rng.uniform(-.9, .9))   # …les fenêtres s'allument
x = sweep(1.4, 140, 5200, .5, 1.3); u = lin(x); put(fx, 13.6, x * u ** 1.6 * np.clip((1 - u) * 30, 0, 1), .36); put(fx, 15.0, impact(3.0, 36), .72)
wind = np.stack([filt(noise(6.), 'band', [180, 1500]) for _ in range(2)]); q = np.arange(wind.shape[1]) / SR; put(fx, 15.4, wind * np.minimum(1, q / 1.2) * np.clip((5.9 - q) / 1.2, 0, 1), .08)   # l'air, en hauteur
q = T_(5.5); w = np.stack([filt(noise(5.5), 'band', [260, 6500]) for _ in range(2)]); near = np.exp(-((16 + q - 19.0) / .9) ** 2); put(fx, 16.0, w * (.05 + .20 * near) * np.minimum(1, q / .5) * np.clip((5.4 - q) / 1.0, 0, 1), .50)   # la cascade, au plus fort quand on passe devant
for a, b, d in F6.BANDES: trait(a + .1, b - a - .2, .26, d)
put(fx, 16.0, impact(1.8, 44), .40); put(fx, 21.5, impact(2.0, 40), .50); trait(22.9, 1.1, .26, -1)
# ── mélange ──
duck = np.ones(TOT)
for t in kicks: i = int(t * SR); n = int(.4 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .30 * np.exp(-np.arange(n) / SR / .12))
hall, room = ir(3.4, 170, 3800), ir(1.1, 250, 7000); arpd = arp + .55 * pingpong(arp, .375, .5)
mus = (pads * duck + .40 * verb(pads, hall)) + bass * duck + arpd * duck + .45 * verb(arpd, hall) + drums + .12 * verb(drums, room) + big + .30 * verb(big, hall) + lead + .60 * verb(lead, hall); fxs = fx + .28 * verb(fx, hall)
mus, fxs = [tone(wrap(b)).astype(np.float64) for b in (mus, fxs)]; tt = np.arange(N) / SR
SEG = [(0, 2.5, -.9), (2.5, 4, -2.4), (4, 5.5, -.8), (5.5, 7, -2.2), (7, 8, -.9), (8, 10.5, -1.2), (10.5, 12.5, -.2), (12.5, 14, -2.2), (14, 15, -.4), (15, 17, 1.4), (17, 19, 1.4), (19, 21.5, .9), (21.5, 24, -.6)]
m = mus + 1.5 * fxs; lvl = [db(np.sqrt((m[:, int(a * SR):int(b * SR)] ** 2).mean())) for a, b, _ in SEG]; ref = np.mean([l - c for l, (_, _, c) in zip(lvl, SEG)]); G = [max(-5, min(6, c + ref - l)) for l, (_, _, c) in zip(lvl, SEG)]
P = [(x, g) for (a, b, _), g in zip(SEG, G) for x in (a + .15, b - .15)]; g0 = (G[0] + G[-1]) / 2; P = [(0, g0)] + P + [(DUR, g0)]; ride = 10 ** (np.interp(tt, [p[0] for p in P], [p[1] for p in P]) / 20); mus = mus * ride; fxs = fxs * 1.5 * ride; print('corrections (dB)', [round(g, 1) for g in G])
mus = np.tanh(mus * 1.05) / 1.05; g = 1.; m = mus + fxs
for _ in range(5): y = limit(m * g, 10 ** (-1.6 / 20)); g *= 10 ** ((-14.0 - loud(y)) / 20)
y = limit(m * g, 10 ** (-1.6 / 20)); k = np.divide(np.abs(y).sum(0), np.maximum(np.abs(m).sum(0), 1e-9))
write(f'{out}/mix.wav', y); write(f'{out}/music.wav', mus * k); write(f'{out}/fx.wav', fxs * k)
print(f'mélange {loud(y):.1f} LUFS, crête vraie {db(tp(y)):.2f} dBTP ; musique {loud(mus * k):.1f}, effets {loud(fxs * k):.1f}'); print('niveau par seconde', [round(db(np.sqrt((y[:, i * SR:(i + 1) * SR] ** 2).mean())), 1) for i in range(int(DUR))])
