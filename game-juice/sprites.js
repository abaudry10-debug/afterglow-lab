// Pixel, le chien robot de Vesper, en lettres (une lettre = une couleur, « . » = transparent) : son sprite tel que le
// calcule le code du jeu (vesper/src/engine/sprites.ts, repris de game-cheats/), pattes redessinées pour la course et le saut.
(function (root) {
  const SP = {};
  SP.DOG_PAL = { a: '#14101c', b: '#7d8799', c: '#dde4ef', d: '#a9b3c4', e: '#e8ffff', f: '#5ef0ff', g: '#ffcf4a', h: '#c9912a', i: '#c0423b' };
  const DOG = [
    '..........aa.aa.',
    '..........ba.ba.',
    '.........aaaaaa.',
    '.........acccca.',
    '.........addedaa',
    '.........addfdca',
    '....agghgabbbbaa',
    'ca.aahhhhiiiiaa.',
    '..aacccccccga...',
    '...adddddddda...',
    '...abbbbbbbba...',
    '...aaaaaaaaaab..',
    '....abab..abab..',
    '....aaaa..aaaa..',
    '................',
    '................',
  ];
  function legs(list) {
    const rows = DOG.map((r) => [...r]);
    rows[12] = [...'................']; rows[13] = [...'................'];
    for (const [lx, up] of list) {
      rows[12 - up][lx] = 'a'; rows[12 - up][lx + 1] = 'b';
      rows[13 - up][lx] = 'a'; rows[13 - up][lx + 1] = 'a';
    }
    return rows.map((r) => r.join(''));
  }
  SP.DOG = {
    stand: DOG,
    run0: legs([[4, 0], [6, 0], [10, 0], [12, 0]]),
    run1: legs([[3, 0], [7, 0], [9, 0], [13, 0]]),
    jump: legs([[2, 1], [5, 1], [11, 1], [13, 1]]),
  };
  root.JUICE_SPRITES = SP;
  if (typeof module !== 'undefined') module.exports = SP;
})(typeof window !== 'undefined' ? window : globalThis);
