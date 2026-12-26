// Square letters, five rows high. Each is its rows one after the other, 1 is a square.
const FONT = {
  A: '111101111101101', B: '110101110101110', C: '111100100100111', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '111100101101111', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '1000111011101011000110001', N: '10011101101110011001', O: '111101101101111', P: '110101110100100', Q: '01101001100110110111', R: '110101110101101',
  S: '111100111001111', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '1000110001101011101110001', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
  '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111',
  ' ': '0000000000', '-': '000000111000000', '.': '00001', '!': '11101', '&': '010101010101011', '+': '000010111010000',
};
// the squares of a text as [column, row], and how many columns it takes; accents are taken off, a sign that is not here is left out
export function letters(text) {
  const cells = []; let wide = 0;
  for (const ch of String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()) {
    const f = FONT[ch]; if (!f) { console.warn(`No letter for "${ch}" in src/font.js`); continue; }
    const w = f.length / 5; [...f].forEach((on, i) => { if (on === '1') cells.push([wide + (i % w), Math.floor(i / w)]); }); wide += w + 1;
  }
  return { cells, wide: Math.max(1, wide - 1) };
}
