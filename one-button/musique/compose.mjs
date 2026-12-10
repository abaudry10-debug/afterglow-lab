// Fond musical du clip « un seul bouton », écrit en code (aucun fichier audio) :
// nappe synthé douce + arpège + basse, 100 BPM, la mineur ; un accent (cloche + souffle) à chaque changement de jeu.
// La fin retombe sur l'accord du début : la vidéo boucle sans couture.
//   node compose.mjs <sortie.wav> [durée] [accents séparés par des virgules]
import { writeFileSync } from 'node:fs';
const out = process.argv[2] ?? 'music.wav';
const DUR = Number(process.argv[3] ?? 28.3);
const ACC = (process.argv[4] ?? '2.2,5.5,10.7,15.9,22.9').split(',').map(Number);
const SR = 48000, N = Math.round(DUR * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const BEAT = 0.6, BAR = 4 * BEAT;
// Am7, Fmaj7, Cmaj7, G6 (notes MIDI)
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]];
const chordAt = (t) => CHORDS[Math.floor(t / BAR) % 4];
const add = (i, l, r) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } };

// 1. la nappe : scies légèrement désaccordées, filtrées, enveloppe lente à chaque mesure (fondu enchaîné)
for (let b = -1; b * BAR < DUR; b++) {
  const t0 = b * BAR, ch = CHORDS[((b % 4) + 4) % 4];
  for (const m of ch) for (const det of [-0.08, 0.08]) {
    const f = hz(m) * (1 + det / 100 * 12);
    let lp = 0, ph = Math.random();
    const pan = det < 0 ? 0.35 : 0.65;
    for (let i = Math.max(0, Math.round(t0 * SR)); i < Math.min(N, Math.round((t0 + BAR + 1.2) * SR)); i++) {
      const t = i / SR - t0;
      const env = Math.min(1, t / 0.9) * (t > BAR ? Math.max(0, 1 - (t - BAR) / 1.2) : 1);
      ph = (ph + f / SR) % 1;
      lp += (2 * ph - 1 - lp) * 0.035;
      const s = lp * env * 0.022;
      add(i, s * (1 - pan) * 2, s * pan * 2);
    }
  }
}
// 2. la basse : sinus sur la fondamentale, à chaque temps fort
for (let b = 0; b * BAR < DUR; b++) for (const k of [0, 2.5]) {
  const t0 = b * BAR + k * BEAT, f = hz(chordAt(t0)[0] - 12);
  for (let i = Math.round(t0 * SR), j = 0; j < 1.3 * SR; i++, j++) {
    const t = j / SR, env = Math.min(1, t / 0.01) * Math.exp(-t * 2.2);
    const s = Math.sin(2 * Math.PI * f * t) * env * 0.16;
    add(i, s, s);
  }
}
// 3. l'arpège : croches, notes de l'accord une octave au-dessus, petit écho
const pluck = (t0, f, v, pan) => {
  for (let i = Math.round(t0 * SR), j = 0; j < 0.9 * SR; i++, j++) {
    const t = j / SR, env = Math.min(1, t / 0.004) * Math.exp(-t * 7);
    const s = (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * env * v;
    add(i, s * (1 - pan), s * pan);
  }
};
const ORDER = [0, 1, 2, 3, 2, 1, 3, 2];
for (let k = 0; k * BEAT / 2 < DUR; k++) {
  const t0 = k * BEAT / 2, ch = chordAt(t0), m = ch[ORDER[k % 8]] + 12;
  const v = k % 2 ? 0.035 : 0.05;
  pluck(t0, hz(m), v, 0.3 + 0.4 * ((k % 4) / 3));
  pluck(t0 + 0.45, hz(m), v * 0.35, 0.8 - 0.4 * ((k % 4) / 3));
}
// 4. un souffle très doux sur les contretemps
for (let k = 0; k * BEAT < DUR; k++) {
  const t0 = k * BEAT + BEAT / 2;
  let hp = 0, prev = 0;
  for (let i = Math.round(t0 * SR), j = 0; j < 0.08 * SR; i++, j++) {
    const n = Math.random() * 2 - 1; hp = 0.9 * (hp + n - prev); prev = n;
    const s = hp * Math.exp(-j / SR * 60) * 0.018;
    add(i, s * 0.8, s);
  }
}
// 5. les accents aux changements de jeu : souffle qui monte puis cloche
for (const a of ACC) {
  for (let i = Math.round((a - 0.5) * SR), j = 0; j < 0.5 * SR; i++, j++) {
    const s = (Math.random() * 2 - 1) * (j / (0.5 * SR)) ** 2 * 0.05;
    add(i, s, s);
  }
  const ch = chordAt(a);
  for (const [m, d] of [[ch[0] + 24, 0], [ch[2] + 24, 0.012], [ch[1] + 36, 0.024]]) pluck(a + d, hz(m), 0.06, 0.5);
}
// mise à niveau, sans clic aux bords (la boucle : début et fin sur le même accord)
let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const g = 0.8 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), 46 + i * 4);
}
writeFileSync(out, buf);
console.log(`→ ${out} (${DUR} s, accents ${ACC.join(', ')})`);
