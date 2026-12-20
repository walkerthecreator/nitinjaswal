// Desktop patterns: 8 x 8 one-bit tiles, as the old control panels offered. Each row is a
// byte, left pixel in the high bit, and a set bit is ink. Shared by the live desktop (as a
// CSS background) and the drawing on the 3D screen, so the two always match.

export type Pattern = { name: string; rows: number[] };

export const PATTERNS: Pattern[] = [
  { name: "Dots", rows: [0x88, 0x00, 0x22, 0x00, 0x88, 0x00, 0x22, 0x00] },
  { name: "Grey", rows: [0xaa, 0x55, 0xaa, 0x55, 0xaa, 0x55, 0xaa, 0x55] },
  { name: "Stars", rows: [0x80, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00, 0x00] },
  { name: "Diagonal", rows: [0x80, 0x40, 0x20, 0x10, 0x08, 0x04, 0x02, 0x01] },
  { name: "Bricks", rows: [0xff, 0x80, 0x80, 0x80, 0xff, 0x08, 0x08, 0x08] },
  { name: "Weave", rows: [0xf8, 0x74, 0x22, 0x47, 0x8f, 0x17, 0x22, 0x71] },
  { name: "Dark", rows: [0xdd, 0xff, 0x77, 0xff, 0xdd, 0xff, 0x77, 0xff] },
  { name: "Plain", rows: [0, 0, 0, 0, 0, 0, 0, 0] },
];

// The 50% grey the screen shows while it starts up.
export const STARTUP_GREY = PATTERNS[1].rows;

const bit = (rows: number[], x: number, y: number) => (rows[y & 7] >> (7 - (x & 7))) & 1;

export function patternUrl(rows: number[], ink = "#141615", paper = "#e9ece8") {
  let rects = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (bit(rows, x, y)) rects += `<rect x='${x}' y='${y}' width='1' height='1'/>`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8' shape-rendering='crispEdges'><rect width='8' height='8' fill='${paper}'/><g fill='${ink}'>${rects}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function fillPattern(ctx: CanvasRenderingContext2D, rows: number[], w: number, h: number, ink: string, paper: string) {
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  for (let y = 0; y < h; y++) {
    if (!rows[y & 7]) continue;
    for (let x = 0; x < w; x++) if (bit(rows, x, y)) ctx.fillRect(x, y, 1, 1);
  }
}
