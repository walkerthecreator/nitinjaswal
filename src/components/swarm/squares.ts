// Numbers built from square blocks in low, wide type, sized so there is a block for every day.

// Which strokes each digit uses: top, middle, bottom, then the upper and lower half of each side.
const STROKES: Record<string, string> = {
  "0": "T B UL UR LL LR",
  "2": "T M B UR LL",
  "3": "T M B UR LR",
  "4": "M UL UR LR",
  "5": "T M B UL LR",
  "6": "T M B UL LL LR",
  "7": "T UR LR",
  "8": "T M B UL UR LL LR",
  "9": "T M B UL UR LR",
};
const ASPECT = 6.4; // of the whole number, width to height

type Block = { x: number; y: number };

// The upright strokes are a block thicker than the flat ones, which suits type this wide.
function digit(char: string, width: number, height: number, flat: number) {
  const blocks: Block[] = [];
  const upright = flat + 1;
  if (char === "1") {
    const wide = Math.max(upright * 3, Math.round(width * 0.6));
    const stem = Math.floor((wide - upright) / 2);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < wide; x++) {
        if ((x >= stem && x < stem + upright) || (y < flat && x < stem) || y >= height - flat) blocks.push({ x, y });
      }
    }
    return { blocks, width: wide };
  }
  const on = new Set((STROKES[char] ?? "").split(" "));
  const middle = Math.floor((height - flat) / 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const upper = y < middle + flat;
      const lower = y >= middle;
      const filled =
        (on.has("T") && y < flat) ||
        (on.has("M") && upper && lower) ||
        (on.has("B") && y >= height - flat) ||
        (x < upright && ((on.has("UL") && upper) || (on.has("LL") && lower))) ||
        (x >= width - upright && ((on.has("UR") && upper) || (on.has("LR") && lower)));
      if (filled) blocks.push({ x, y });
    }
  }
  return { blocks, width };
}

function set(text: string, width: number, height: number, flat: number) {
  const blocks: Block[] = [];
  let left = 0;
  for (const char of text) {
    const next = digit(char, width, height, flat);
    next.blocks.forEach(({ x, y }) => blocks.push({ x: x + left, y }));
    left += next.width + 2;
  }
  return { blocks, width: left - 2, height };
}

// Tries the sensible proportions and keeps the best mix of the right shape and few spare blocks.
// The spares are shared out, so a few days get two.
export function squares(text: string, days: number) {
  let best: ReturnType<typeof set> | undefined;
  let lowest = Infinity;
  for (let flat = 1; flat <= 6; flat++) {
    // At least this tall, or the holes in an 8 close up.
    for (let height = flat * 5; height <= flat * 7; height++) {
      for (let width = flat * 4; width <= 60; width++) {
        const next = set(text, width, height, flat);
        if (next.blocks.length < days) continue;
        const cost = (next.blocks.length / days - 1) * 3 + Math.abs(Math.log(next.width / height / ASPECT));
        if (cost < lowest) [best, lowest] = [next, cost];
        break;
      }
    }
  }
  if (!best) return { width: 0, height: 0, blocks: [] };
  const { blocks, width, height } = best;
  blocks.sort((a, b) => a.x - b.x || a.y - b.y);
  return { width, height, blocks: blocks.map((block, i) => ({ ...block, day: Math.floor((i * days) / blocks.length) })) };
}
