"""Musique et effets, entièrement synthétisés.   python3 sound.py DOSSIER  ->  mix.wav (-14 LUFS, crête vraie ≤ -1 dBTP), music.wav, fx.wav
Chaque curseur est un instrument : la hauteur du son suit la valeur réellement lue dans Blender pendant le geste, et chaque réglage terminé ajoute une note de verre à la gamme. 120 bpm, si mineur, 50 temps = 25 s : la fin rejoint le début."""
import os
from synth import *
import flow
from flow import STEP, PULLS, LINK, FPS
out = sys.argv[1] if len(sys.argv) > 1 else '.'; os.makedirs(out, exist_ok=True)
NOTE = [71, 74, 76, 78, 81, 83, 86, 88, 90]   # une note par curseur
CH = [(0, 2.5, 35, (62, 66, 69, 73)), (2.5, 3.75, 31, (62, 66, 67, 71)), (3.75, 5.25, 35, (62, 66, 71)), (5.25, 7.25, 40, (59, 64, 67, 71)), (7.25, 9, 43, (59, 62, 67, 71)), (9, 10.75, 45, (57, 61, 64, 69)), (10.75, 12, 35, (59, 62, 66, 69)), (12, 13.5, 43, (59, 62, 67, 74)),
      (13.5, 15, 40, (59, 64, 67, 71)), (15, 17, 42, (58, 61, 66, 69)), (17, 19, 35, (59, 62, 66, 71)), (19, 20.75, 43, (59, 62, 67, 69)), (20.75, 22.5, 38, (62, 66, 69, 74)), (22.5, 24, 43, (62, 67, 71, 74)), (24, 25, 45, (61, 64, 69, 73))]
chord = lambda t: next(c for c in CH if c[0] <= t < c[1]); pads, arp, bass, drums, lead, big, fx = [bus() for _ in range(7)]; lin = lambda x: np.linspace(0, 1, len(x))
for a, b, r, c in CH:
    lv, cut = (1., [1800, 3400]) if a < 2.5 else (.6, [1600, 420]) if a < 3.7 else (.42, [420, 800]) if a < 7.2 else (.62, [800, 1700]) if a < 10.7 else (.80, [1200, 2400]) if a < 13.4 else (.85, [1700, 3000]) if a < 16.9 else (.55, [500, 2600]) if a < 18.9 else (.9, [2200, 3400]) if a < 20.7 else (1.1, [2600, 4200]) if a < 24 else (.95, [3400, 1800])
    d = b - a + .5; x = saws(c, d, cut); t = T_(d)[:x.shape[1]]; put(pads, a, x * np.minimum(1, t / (.05 if a in (0, 20.75) else .22)) * np.clip((d - t) / .5, 0, 1), .30 * lv)
def note(t, n, d, g, br=1.): n = n if n >= 34 else n + 12; tt = T_(d); x = saws((n, n + 12), d, np.array([1900, 700, 320]) * br, det=.05, voices=2, maxp=20).mean(axis=0) * .8 + np.sin(TAU * hz(n) * tt) * .5; put(bass, t, x * np.minimum(1, tt / .005) * np.exp(-tt / (d * .6)) * np.clip((d - tt) / .04, 0, 1), .32 * g)
for k in range(100):
    t = k / 4; a, b, r, c = chord(t)
    if 2.5 <= t < 5.25 or 16.75 <= t < 17.25 or 20.25 <= t < 20.75: continue
    if t < 2.5 or 20.75 <= t < 24.6: note(t, r, .28, .95 if k % 2 == 0 else .62, 1.5)
    elif k % 2 == 0: note(t, r, .5, .45 + .4 * min(1., max(0., (t - 5) / 11)) if t < 16.8 else .55)
PAT = [0, 2, 1, 3, 2, 4, 3, 5, 1, 3, 2, 5, 4, 3, 2, 1]
for k in range(200):   # boîte à musique de verre
    t = k / 8; a, b, r, c = chord(t); c = list(c) + [c[0] + 12, c[1] + 12, c[2] + 12]
    if 2.5 <= t < 3.75 or 16.75 <= t < 17.25 or (3.75 <= t < 7.25 and k % 2) or (17.25 <= t < 18.5 and k % 2): continue
    g = .44 if t < 2.5 else .20 if t < 7.25 else .24 + .014 * (t - 7.25) if t < 16.8 else .22 + .06 * (t - 17.2) if t < 20.7 else .50 if t < 24 else .40; put(arp, t, bell(c[PAT[k % 16] % len(c)] + 12, .7, .75 if t > 2.5 else 1.), .42 * g * [1, .6, .78, .62][k % 4], math.sin(k * 1.7) * .6)
kicks = [0, .5, 1, 1.5, 2] + [7.25 + .5 * k for k in range(7)] + [10.75 + .5 * k for k in range(12)] + [17.25, 17.6, 18.25, 18.6] + [19, 19.5, 20] + [20.75 + .5 * k for k in range(8)]
for t in kicks: put(drums, t, kick(), .50 if t < 2.5 else .34 if t < 10.7 else .40 if t < 16.8 else .34 if t < 18.9 else .42 if t < 20.7 else .56)
for t in [.5, 1.5] + [11.25 + k for k in range(6)] + [21.25 + k for k in range(4)]: put(drums, t, clap(), .26 if t < 20 else .42)
for k in range(200):
    t = k / 8
    if 2.5 <= t < 7.25 or 16.75 <= t < 19 or 20.25 <= t < 20.75 or t >= 24.6: continue
    put(drums, t, hat(.03 if k % 4 != 2 else .09), (.22 if t < 2.5 else .10 if t < 10.7 else .16 if t < 16.8 else .18 if t < 20.7 else .30) * (1 if k % 2 == 0 else .55), .3 if k % 2 else -.2)
def voice(m, d, g, t0):
    n = int((d + .4) * SR); t = np.arange(n) / SR; o = []
    for ch in range(2):
        f = hz(m) * (1 + .0035 * np.sin(TAU * 5.1 * t + ch) * np.clip((t - .25) / .4, 0, 1)); x = 0
        for v in (-.08, .0, .09): p = TAU * np.cumsum(f * 2 ** (v * (1 + .3 * ch) / 12)) / SR + rng.uniform(0, 6); x = x + sum(np.sin(h * p) / h ** 1.35 * (1 / (1 + (h * hz(m) / 4600) ** 3)) for h in range(1, 12))
        o.append(x)
    put(lead, t0, np.array(o) * np.minimum(1, t / .06) * np.clip((d + .4 - t) / .4, 0, 1), .115 * g)
for t0, m, d in [(0, 78, .75), (.75, 81, .25), (1, 85, .75), (1.75, 83, .75)]: voice(m, d, .8, t0)
for t0, m, d in [(11, 74, .75), (11.75, 78, .5), (12.25, 81, 1.), (13.5, 79, .75), (14.25, 78, .75), (15, 82, 1.), (16, 85, .75)]: voice(m, d, .42, t0)
for t0, m, d in [(20.75, 78, .75), (21.5, 81, .25), (21.75, 86, 1.), (22.75, 90, .75), (23.5, 88, .5), (24, 85, .5), (24.5, 81, .5)]: voice(m, d, 1., t0); voice(m - 12, d, .6, t0)
# ── effets : chaque geste joue la valeur lue dans Blender ──
def whoosh(t, d, f0, f1, g, pan=0., peak=.5): x = sweep(d, f0, f1, .5); u = lin(x); put(fx, t, x * np.where(u < peak, (u / peak) ** 1.6, np.clip((1 - u) / (1 - peak), 0, 1) ** 1.2), g, pan)
def glide(key, a, b, lo, hi, g, tilt=1.):
    """verre frotté : la hauteur suit le réglage image par image"""
    f = np.arange(round(a * FPS), round(b * FPS) + 1); v = np.array([float(flow.params(q / FPS)[key]) for q in f]); v = (v - v.min()) / max(np.ptp(v), 1e-9); n = int((b - a + .25) * SR); t = np.arange(n) / SR; m = np.interp(t, (f - f[0]) / FPS, lo + (hi - lo) * v); s = np.clip(np.interp(t, (f - f[0]) / FPS, np.gradient(v)) / .03, .15, 1.); p = TAU * np.cumsum(440 * 2 ** ((m - 69) / 12)) / SR
    x = (np.sin(p) + .5 * np.sin(2.76 * p) * tilt + .22 * np.sin(5.4 * p) * tilt) * s * np.minimum(1, t / .03) * np.clip((b - a + .25 - t) / .25, 0, 1); put(fx, a, x, g, -.1); k = 0.
    for q, w in zip(f, v):   # crans du curseur
        if w - k > .06: k = w; put(fx, q / FPS, filt(noise(.03), 'band', [2200, 7000]) * np.exp(-T_(.03) * 220), .10, .1)
def done(i, t, g=.26):
    for j, m in enumerate((NOTE[i - 1], NOTE[i - 1] + 12, NOTE[i - 1] + 19)): put(fx, t + .012 * j, bell(m, 1.4, .8), g / (1 + j), (-.3, .3, 0)[j])
put(fx, 0, impact(1.8, 42), .55); glide('bloom', .25, 1.75, 59, 78, .15); done(9, 1.78)
x = sweep(1.15, 4200, 180, .5, .9); u = lin(x); put(fx, 2.5, x * np.minimum(1, u * 14) * (1 - u) ** .4 * (.6 + .4 * np.sin(TAU * 15 * u * u * 1.8)), .34)   # tout se démonte
for k in range(9): put(fx, 2.7 + .65 * k / 9, bell(NOTE[8 - k], .5, .9), .15, .7 - 1.4 * k / 8)
put(fx, 3.62, impact(.9, 50), .35); whoosh(3.5, .5, 500, 2600, .16)
for i, (a, b) in enumerate(PULLS): x = T_(b - a + .1); put(fx, a, np.sin(TAU * np.cumsum(hz(62 + 4 * i) * 2 ** (np.minimum(1, x / (b - a)) * .42)) / SR) * np.sin(np.pi * x / x[-1]) ** .7, .15, -.2 + .2 * i); put(fx, b, bell((74, 78, 83)[i], .6, .6), .14)
for k, (lo, hi, g) in dict(cup=(59, 71, .14), curl=(62, 74, .14), angle=(55, 81, .16), grow=(64, 83, .13), trans=(66, 90, .12), core=(43, 67, .26), bloom=(59, 86, .17)).items(): glide(k, *STEP[k][1:], lo, hi, g)
for k, s in STEP.items(): done(s[0], s[2], .24 + .012 * s[0])
last = 1
for f in range(round(STEP['petals'][1] * FPS), round(STEP['petals'][2] * FPS) + 1):   # un petit choc de porcelaine par pétale
    n = flow.params(f / FPS)['petals']
    for q in range(last, n): put(fx, f / FPS + (q - last) / FPS / max(1, n - last), bell([71, 74, 78, 81, 83, 86, 90][q % 7] + 12 * (q > 20), .16, .5), .12, math.sin(q * 2.4) * .8); put(fx, f / FPS, filt(noise(.05), 'band', [900, 3600]) * np.exp(-T_(.05) * 70), .12, math.sin(q * 2.4) * .8)
    last = max(last, n)
whoosh(8.95, 1.45, 260, 2200, .26, 0, .8); put(fx, 10.35, impact(1.4, 46), .45); whoosh(10.68, .5, 400, 3200, .24, 0, .7)   # la fenêtre remonte
for k in range(26): put(fx, 11.35 + 1.2 * (k / 26) ** .8, bell([83, 86, 90, 93, 95, 98][(k * 5) % 6], .12, .9), .05, rng.uniform(-.8, .8))   # les nervures
whoosh(12.55, .62, 900, 6500, .30, 0, .6); put(fx, 13.1, impact(1.2, 48), .35)
put(fx, LINK[0], filt(noise(.05), 'band', [600, 3000]) * np.exp(-T_(.05) * 90), .3); put(fx, LINK[1], impact(1.1, 52), .5); put(fx, LINK[1], filt(noise(.06), 'band', [900, 5200]) * np.exp(-T_(.06) * 70), .55); [put(fx, LINK[1] + .035 * k, bell(m, .9, .7), .12, (-.4, .4)[k % 2]) for k, m in enumerate((74, 79, 83, 86))]   # le câble se branche
for k in range(18): put(fx, 14.95 + 1.3 * k / 18, bell([90, 93, 95, 98, 102][(k * 3) % 5], .22, 1.2), .045 + .002 * k, rng.uniform(-.8, .8))
for t in (17.25, 17.6, 18.25, 18.6): put(big, t, taiko(48, .7), .30)
put(fx, 18.45, impact(2.0, 40), .65); x = sweep(1.25, 140, 3800, .5, 1.4); u = lin(x); put(fx, 17.22, x * u ** 1.6 * np.clip((1 - u) * 30, 0, 1), .30)
for k in range(46): put(fx, 19.08 + 1.35 * (k / 46) ** .85, bell([86, 90, 93, 95, 98, 102, 105][(k * 4) % 7], .2, .6), .06, rng.uniform(-.95, .95))
x = sweep(.7, 300, 5200, .5, 1.); u = lin(x); put(fx, 20.05, x * u ** 1.5 * np.clip((1 - u) * 30, 0, 1), .30)
put(fx, 20.75, impact(1.8, 44), .6); put(fx, 22.45, impact(2.6, 38), .8); whoosh(20.8, 1.7, 240, 3200, .28, 0, .92); [put(fx, 22.45 + .05 * k, bell(NOTE[k], 1.6, .7), .11, -.8 + 1.6 * k / 8) for k in range(9)]
whoosh(23.6, 1.4, 2800, 420, .20, 0, .4)
duck = np.ones(TOT)
for t in kicks: i = int(t * SR); n = int(.4 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .36 * np.exp(-np.arange(n) / SR / .11))
hall, room = ir(3.4, 180, 4600), ir(1.1, 250, 7000); arpd = arp + .55 * pingpong(arp, .375, .5)
mus = (pads * duck + .40 * verb(pads, hall)) + bass * duck + arpd * duck + .55 * verb(arpd, hall) + drums + .10 * verb(drums, room) + big + .3 * verb(big, hall) + lead + .55 * verb(lead, hall); fxs = fx + .32 * verb(fx, hall); mus, fxs = [tone(wrap(b)).astype(np.float64) for b in (mus, fxs)]; tt = np.arange(N) / SR
SEG = [(0, 2.5, 0.), (2.5, 3.75, -3.4), (3.75, 5.25, -4.), (5.25, 7.25, -3.2), (7.25, 9, -1.8), (9, 10.75, -1.), (10.75, 12.5, -.8), (12.5, 13.5, -.5), (13.5, 15, -.8), (15, 16.75, 0.), (16.75, 17.5, -3.), (17.5, 18.5, -1.2), (18.5, 20, .2), (20, 20.75, -.6), (20.75, 22.5, 1.), (22.5, 24, 1.3), (24, 25, .4)]
m = mus + 1.6 * fxs; lvl = [db(np.sqrt((m[:, int(a * SR):int(b * SR)] ** 2).mean())) for a, b, _ in SEG]; ref = np.mean([l - c for l, (_, _, c) in zip(lvl, SEG)]); G = [max(-6, min(7, c + ref - l)) for l, (_, _, c) in zip(lvl, SEG)]
P = [(x, g) for (a, b, _), g in zip(SEG, G) for x in (a + .08, b - .08)]; ride = 10 ** (np.interp(tt, [p[0] for p in P], [p[1] for p in P]) / 20); mus = mus * ride; fxs = fxs * 1.6 * ride; print('corrections (dB)', [round(g, 1) for g in G]); mus = np.tanh(mus * 1.1) / 1.1; g = 1.; m = mus + fxs
for _ in range(5): y = limit(m * g, 10 ** (-1.35 / 20)); g *= 10 ** ((-14.0 - loud(y)) / 20)
y = limit(m * g, 10 ** (-1.35 / 20)); k = np.divide(np.abs(y).sum(0), np.maximum(np.abs(m).sum(0), 1e-9)); write(f'{out}/mix.wav', y); write(f'{out}/music.wav', mus * k); write(f'{out}/fx.wav', fxs * k)
print(f'mélange {loud(y):.1f} LUFS, crête vraie {db(tp(y)):.2f} dBTP')
for a, b, _ in SEG: i, j = int(a * SR), int(b * SR); print(f'{a:5.2f}-{b:<5.2f} {db(np.sqrt((y[:, i:j] ** 2).mean())):6.1f} dB', end='  ')
