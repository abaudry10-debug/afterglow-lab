# remplacements exacts dans un fichier : sub.py fichier < paires (ancien ⇒ nouveau, une par bloc, séparées par une ligne « ---- »)
import sys, io
p = sys.argv[1]; s = open(p, encoding='utf8').read(); t = io.TextIOWrapper(sys.stdin.buffer, encoding='utf8').read()
for b in t.split('\n----\n'):
    b = b.strip('\n')
    if not b: continue
    a, c = b.split(' ⇒ ') if ' ⇒ ' in b else b.split('\n⇒\n')
    if a not in s: print('ABSENT :', a[:90]); continue
    s = s.replace(a, c)
open(p, 'w', encoding='utf8', newline='\n').write(s)
