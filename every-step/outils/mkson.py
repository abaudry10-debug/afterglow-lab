L=open('../every-shot/son.js',encoding='utf-8').read().split('\n')
tete='\n'.join(L[:33]); 
i0=next(i for i,l in enumerate(L) if 'les bruits de l' in l); i1=next(i for i,l in enumerate(L) if 'const at = (bar' in l); i2=next(i for i,l in enumerate(L) if l.startswith('  function master('))
head='\n'.join(L[:i0]); head=head.replace('Every shot makes this space battle more real.','Every step makes this T-Rex more real.').replace('Chaque explosion tombe sur un temps (120 BPM, une par seconde) et le son gagne en ampleur avec l\'image : bips de console, puis cuivres, chœurs, lasers et grands coups sourds.','Chaque pas tombe sur un temps (120 BPM, un par seconde) et le son gagne en ampleur avec l\'image : bips de console, puis tambours, cuivres, chœurs, jungle, pluie, tonnerre et rugissement.').replace('Outils et instruments repris de every-drift/son.js.','Outils et instruments repris de every-shot/son.js.')
extra='\n'.join(l for l in L[i0:i1] if l.strip().startswith(('function boom','function brass','function tom')))
tail='\n'.join(L[i2:])
corps=open('son_corps.js',encoding='utf-8').read()
open('son.js','w',encoding='utf-8').write(head+'\n'+extra+'\n\n'+corps+'\n'+tail)
