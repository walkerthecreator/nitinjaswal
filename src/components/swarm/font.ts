// A 5x7 dot matrix alphabet, with only the letters the page uses.
const GLYPHS: Record<string, string> = {
  A: "01110 10001 10001 11111 10001 10001 10001",
  C: "01110 10001 10000 10000 10000 10001 01110",
  E: "11111 10000 10000 11110 10000 10000 11111",
  I: "11111 00100 00100 00100 00100 00100 11111",
  J: "00111 00010 00010 00010 00010 10010 01100",
  K: "10001 10010 10100 11000 10100 10010 10001",
  L: "10000 10000 10000 10000 10000 10000 11111",
  N: "10001 11001 10101 10101 10011 10001 10001",
  O: "01110 10001 10001 10001 10001 10001 01110",
  P: "11110 10001 10001 11110 10000 10000 10000",
  R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110",
  T: "11111 00100 00100 00100 00100 00100 00100",
  W: "10001 10001 10001 10101 10101 11011 10001",
  X: "10001 10001 01010 00100 01010 10001 10001",
};

export const GLYPH_ROWS = 7;

export type Pixel = { col: number; row: number; letter: number };

// Every lit dot in `text`, with letters one column apart.
export function textPixels(text: string): Pixel[] {
  return [...text.toUpperCase()].flatMap((char, letter) =>
    (GLYPHS[char]?.split(" ") ?? []).flatMap((line, row) =>
      [...line].flatMap((bit, col) => (bit === "1" ? [{ col: letter * 6 + col, row, letter }] : [])),
    ),
  );
}

export const textCols = (text: string) => text.length * 6 - 1;
