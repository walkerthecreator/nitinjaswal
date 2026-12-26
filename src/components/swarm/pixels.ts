// Geist Pixel sits on a grid of 38 units to a 1000 unit em, so drawing a letter with one screen
// pixel to each grid step gives back the exact blocks it is made of.

export const GRID = 0.038;
const ASCENT = 1.005;

export type Block = { x: number; y: number; size: number; letter: number };

// Every block of the text in `element`, in viewport coordinates.
export function textBlocks(element: HTMLElement): Block[] {
  const node = element.firstChild;
  const style = getComputedStyle(element);
  const size = parseFloat(style.fontSize) * GRID;
  const width = 32;
  const height = 32;
  const baseline = 24;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!node || !ctx) return [];
  ctx.font = `${style.fontWeight} ${1 / GRID}px ${style.fontFamily}`;

  const range = document.createRange();
  return [...(node.textContent ?? "")].flatMap((char, letter) => {
    if (char === " ") return [];
    range.setStart(node, letter);
    range.setEnd(node, letter + 1);
    const box = range.getBoundingClientRect();
    const top = box.top + ASCENT * parseFloat(style.fontSize);
    ctx.clearRect(0, 0, width, height);
    ctx.fillText(char, 0, baseline);
    const { data } = ctx.getImageData(0, 0, width, height);
    const blocks: Block[] = [];
    for (let i = 0; i < width * height; i++) {
      if (data[i * 4 + 3] < 128) continue;
      blocks.push({
        x: box.left + ((i % width) + 0.5) * size,
        y: top + (Math.floor(i / width) - baseline + 0.5) * size,
        size,
        letter,
      });
    }
    return blocks;
  });
}
