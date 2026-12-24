# Contrôles de la vidéo montée.   python3 verifier6.py video.mp4 RUSHES
# format, images noires ou figées, vitesse de l'image, coupes, boucle, et les nombres affichés comparés à ceux que Blender a comptés.
import sys, os, json, subprocess
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H] + [os.path.join(H, '..', q) for q in ('v4', 'v3', 'v2')]
import numpy as np, cv2, flow6 as F6, flow4 as F4, flow
v, R = sys.argv[1:3]; w, h = 270, 480
print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt', '-of', 'compact=p=0', v], capture_output=True, text=True).stdout)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-vf', f'scale={w}:{h}:flags=area,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout; I = np.frombuffer(raw, np.uint8).reshape(-1, h, w); N = len(I); print('images', N, '; la plus sombre', round(min(float(i.mean()) for i in I), 1))
D = [float(np.abs(I[k].astype(int) - I[k - 1]).mean()) for k in range(1, N)]; print('presque figées (écart < 0,15) :', [round((k + 1) / 30, 2) for k, d in enumerate(D) if d < .15]); print('grands écarts (> 18) :', [(round((k + 1) / 30, 2), round(d, 1)) for k, d in enumerate(D) if d > 18])
print('boucle : dernière -> première', round(float(np.abs(I[-1].astype(int) - I[0]).mean()), 2), '; entre deux images voisines de l\'accroche', round(D[0], 2), '; de la fin', round(D[-1], 2))
d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); S = [0.]
for k in range(1, N): f = d.calc(I[k - 1], I[k], None); S.append(float(np.median(np.hypot(f[..., 0], f[..., 1]))) / w * 3000)
for n, (a, b) in F6.SEG.items(): s = S[round(a * 30) + 1:round(b * 30)]; print(f'vitesse {n:8s} médiane {np.median(s):5.1f} %/s, maximum {max(s):5.1f}, au-dessus de 25 : {sum(x > 25 for x in s) / 30:.2f} s')
C = {int(k): n for k, n in json.load(open(f'{H}/../v3/compte.json')).items()}; F = json.load(open(f'{H}/../v4/chiffres.json')); print('modèles', len(F['par_modele']), '; copies', sum(F['par_modele'].values()), '; au bout du curseur', C[round((F6.systeme(7.99) - 6) * 30)], '; à la dernière île', C[max(C)], '; îles', flow.params(15.)['islands'], '; modèles sortis à 4,1 s', sum(F6.modele(4.1) >= F4.POP(k) for k in range(14)))
