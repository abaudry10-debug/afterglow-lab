# Enregistre une vraie session de Claude Code dans un pseudo-terminal étroit (lisible sur un téléphone).
#   python3 record.py SORTIE.jsonl COLONNES LIGNES "PROMPT" -- commande arguments…
# Chaque ligne du fichier : [secondes, octets reçus en base64] ; replay.html les rejoue tels quels. Le prompt est vraiment envoyé, lettre par lettre.
# Le script n'accepte que la confiance du dossier de tournage, s'il est vide ; il ne répond à aucune autre demande d'autorisation.
import sys, os, pty, time, select, json, base64, struct, fcntl, termios, random, re, signal
out, cols, rows, prompt = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; cmd = sys.argv[sys.argv.index('--') + 1:]
pid, fd = pty.fork()
if pid == 0:
    os.environ.update(TERM='xterm-256color', COLORTERM='truecolor', LANG='en_US.UTF-8', DISABLE_AUTOUPDATER='1'); os.execvp(cmd[0], cmd)
fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', rows, cols, 0, 0)); os.kill(pid, signal.SIGWINCH)
t0 = time.time(); f = open(out, 'w'); buf = b''; last = t0; random.seed(4)
plain = lambda: re.sub(rb'\x1b\[[0-9;?<>=]*[ -/]*[@-~]|\x1b\][^\x07]*\x07|\s', b'', buf)
def pump(sec):
    global buf, last
    end = time.time() + sec
    while time.time() < end:
        if select.select([fd], [], [], max(0, end - time.time()))[0]:
            try: d = os.read(fd, 65536)
            except OSError: return False
            if not d: return False
            buf += d; last = time.time(); f.write(json.dumps([round(last - t0, 4), base64.b64encode(d).decode()]) + '\n'); f.flush()
    return True
def stop(why): print(why, f'{time.time() - t0:.1f} s', flush=True); f.close(); os.kill(pid, signal.SIGTERM); time.sleep(1); sys.exit(0)
pump(9); p = plain().lower()
if b'trustthisfolder' in p and not os.listdir('.'):   # le dossier de tournage est vide et créé pour l'occasion
    os.write(fd, b'\x1b[B'); pump(.5); os.write(fd, b'\r'); pump(6); buf = buf[-3000:]; p = b''
if any(w in p for w in (b'trustthisfolder', b'doyoutrust', b'texts' b'tyle')): print(p[-1500:].decode(errors='replace')); stop('ARRÊT : Claude Code demande une confiance, une connexion ou un réglage. Rien n’a été accepté.')
f.write(json.dumps([round(time.time() - t0, 4), 'PROMPT']) + '\n'); mark = len(buf)
for c in prompt: os.write(fd, c.encode()); pump(random.uniform(.02, .04))
pump(.5); f.write(json.dumps([round(time.time() - t0, 4), 'ENVOI']) + '\n'); os.write(fd, b'\r')
while time.time() - t0 < 420:
    if not pump(.5): stop('la session s’est fermée')
    p = plain()
    if re.search(rb'Doyouwantto(create|makethisedit)', p[-6000:]): pump(2.5); stop('Claude Code propose le fichier')
    if time.time() - last > 25: stop('plus aucune sortie')
stop('temps écoulé')
