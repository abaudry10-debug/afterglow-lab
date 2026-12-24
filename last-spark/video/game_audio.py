# Fabrique les sons du jeu : ../game/audio/*.wav.  python3 game_audio.py
# Cinq couches d'ambiance de 16 s qui bouclent ensemble : la première joue dès le début, chaque source en ajoute une, le Cœur ajoute la dernière.
import os
from synth import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'audio'); os.makedirs(OUT, exist_ok=True)
def save(name, x, peak):
    x = np.asarray(x, np.float64); x = np.vstack([x, x]) if x.ndim == 1 else x; x = x * peak / np.abs(x).max(); f = np.minimum(1, (x.shape[1] - np.arange(x.shape[1])) / (.03 * SR)) if not name.startswith('layer') else 1
    d = (np.clip(x * f, -1, 1).T * 32767).astype('<i2'); w = wave.open(f'{OUT}/{name}.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes()); w.close()
    if name.startswith('layer'): subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{OUT}/{name}.wav', '-c:a', 'libvorbis', '-q:a', '5', f'{OUT}/{name}.ogg'], check=True); os.remove(f'{OUT}/{name}.wav')
room, hall = ir(1.0, 250, 7000), ir(3.2, 180, 4200)
def wet(x, I, k, extra): x = np.pad(np.vstack([x, x]) if np.ndim(x) == 1 else x, ((0, 0), (0, int(extra * SR)))).astype(np.float32); return x + k * verb(x, I)
u = T_(.10); save('step', wet(filt(noise(.10), 'band', [500, 2600]) * np.exp(-u * 60) + .5 * np.sin(TAU * 150 * u) * np.exp(-u * 50), room, .2, .2), .5)
u = T_(.35); save('splash', wet(filt(noise(.35), 'band', [700, 4200]) * np.exp(-u * 14) + .35 * np.sin(TAU * np.cumsum(500 + 900 * u / .35) / SR) * np.exp(-u * 12), room, .3, .3), .5)
u = T_(.30); save('jump', wet(np.sin(TAU * np.cumsum(260 * 2 ** (u / .3 * 1.2)) / SR) * np.exp(-u * 11) + .3 * filt(noise(.3), 'band', [900, 4000]) * np.exp(-u * 20), room, .25, .3), .5)
for n, f, p in (('charge', s_charge, .6), ('bloom', s_bloom, .9), ('tide', s_tide, .9), ('ember', s_ember, .9), ('ring', s_ring, .8), ('heart', s_heart, .95)): save(n, wet(f(), hall, .35, 2.), p)
L = 16; CH = [(38, (62, 65, 69, 76)), (34, (58, 62, 65, 69)), (41, (60, 65, 69, 72)), (36, (60, 64, 67, 74))]
def layer(i, fill, k, peak):
    b = np.zeros((2, (L + 8) * SR), np.float32); fill(b); b = b + k * verb(b, hall); o = b[:, :L * SR].copy(); o[:, :8 * SR] += b[:, L * SR:]; save(f'layer_{i}', o, peak)   # la fin déborde sur le début : boucle sans couture
def l0(b):
    for k, (r, c) in enumerate(CH): put(b, 4 * k, pad((r, r + 12, r + 19), 5.2, [260, 480, 260], 1.2, 1.4), .6); x = sweep(5., 260, 700, .6); put(b, 4 * k, x * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 2, .10, .5 * (-1) ** k)
def l1(b):
    for k, (r, c) in enumerate(CH):
        for j in range(8): put(b, 4 * k + j / 2, bell(((*c, c[1] + 12, c[2] + 12)[(j * 5 + k) % 6]) + 12, 1.4, .5), .30 if j % 2 == 0 else .18, math.sin(j * 1.7 + k) * .7)
def l2(b):
    for k, (r, c) in enumerate(CH):
        put(b, 4 * k, pad([m - 12 for m in c], 4.9, [500, 1300, 500], .9, .9), .5)
        for j in range(4): put(b, 4 * k + j + .25, bell(c[j % 4] + 24, 1.8, .2), .10, .8 * (-1) ** j)
def l3(b):
    for k in range(32): r = CH[k // 8][0]; t = T_(.46); put(b, k / 2, (saws((r, r + 12), .46, [1500, 500, 300], voices=2).mean(axis=0)[:len(t)] + .5 * np.sin(TAU * hz(r) * t)) * np.exp(-t * 6) * np.minimum(1, t / .005) * np.clip((.46 - t) / .04, 0, 1), .5 if k % 2 == 0 else .3)
    for k in range(8): put(b, 2 * k, taiko(56, .9), .35)
def l4(b):
    for k, (r, c) in enumerate(CH): put(b, 4 * k, pad((*c, c[0] + 12, c[2] + 12), 4.8, [1800, 3800, 1800], .7, .8), .5)
for a in ((0, l0, .5, .5), (1, l1, .6, .4), (2, l2, .5, .4), (3, l3, .2, .5), (4, l4, .5, .45)): layer(*a)
print('sons du jeu :', len(os.listdir(OUT)))
