import * as THREE from "three";

// Procedural textures, drawn on 2D canvases so the scene needs no image assets.
// A seeded generator keeps them identical on every load.

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx };
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function repeating(texture: THREE.Texture) {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Painted plaster: broad soft blotches over fine grit, near white so it only tints the wall
// colour it multiplies. Repeats every half metre or so.
export function plasterTexture() {
  const size = 512;
  const rand = seeded(17);
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = "#f4f4f4";
  ctx.fillRect(0, 0, size, size);
  ctx.filter = "blur(18px)";
  for (let i = 0; i < 60; i++) {
    const shade = 225 + Math.floor(rand() * 30);
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.5)`;
    const [x, y, r] = [rand() * size, rand() * size, 30 + rand() * 60];
    // Drawn in all nine neighbouring tiles so the texture still wraps seamlessly.
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        ctx.beginPath();
        ctx.arc(x + dx * size, y + dy * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  ctx.filter = "none";
  const image = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) {
    const n = (rand() - 0.5) * 22;
    image.data[i * 4] += n;
    image.data[i * 4 + 1] += n;
    image.data[i * 4 + 2] += n;
  }
  ctx.putImageData(image, 0, 0);
  const texture = repeating(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(5, 5);
  return texture;
}

// Fine, soft noise: the orange-peel surface of injection-moulded ABS, used as a bump map.
export function plasticTexture() {
  const size = 256;
  const rand = seeded(7);
  const { canvas, ctx } = makeCanvas(size, size);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 110 + rand() * 36;
    image.data.set([v, v, v, 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);

  const soft = makeCanvas(size, size);
  soft.ctx.filter = "blur(1.2px)";
  // Tile 3 x 3 before blurring so the edges still wrap seamlessly.
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) soft.ctx.drawImage(canvas, dx * size, dy * size);
  return repeating(new THREE.CanvasTexture(soft.canvas));
}

const WOODS = {
  walnut: { base: "#3b2a1e", dark: "18,10,5", light: "96,68,46", grainLight: "128,96,66" },
  oak: { base: "#c79462", dark: "112,66,30", light: "232,196,150", grainLight: "240,212,170" },
};

// Wood with long, gently wavy grain: dark walnut or light honey oak. Every wave is periodic
// across the width so the texture tiles.
export function woodTexture(tone: keyof typeof WOODS = "walnut") {
  const wood = WOODS[tone];
  const w = 2048;
  const h = 1024;
  const rand = seeded(11);
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = wood.base;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 46; i++) {
    const dark = rand() < 0.55;
    ctx.fillStyle = dark ? `rgba(${wood.dark},${0.08 + rand() * 0.14})` : `rgba(${wood.light},${0.06 + rand() * 0.12})`;
    ctx.fillRect(0, rand() * h, w, 16 + rand() * 110);
  }

  const tau = Math.PI * 2;
  for (let i = 0; i < 1100; i++) {
    const y0 = rand() * h;
    const amp = 1.5 + rand() * 7;
    const freq = ((1 + Math.floor(rand() * 3)) * tau) / w;
    const phase = rand() * tau;
    const soft = tone === "oak" ? 0.45 : 1;
    ctx.strokeStyle = rand() < 0.62 ? `rgba(${tone === "oak" ? "92,52,22" : "14,8,4"},${(0.1 + rand() * 0.28) * soft})` : `rgba(${wood.grainLight},${0.05 + rand() * 0.14})`;
    ctx.lineWidth = 0.5 + rand() * 1.8;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const y = y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3 + phase * 2) * amp * 0.3;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const texture = repeating(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const LEGEND_FONT = `"Helvetica Neue", Helvetica, Arial, sans-serif`;

// One atlas holding every key legend, printed top-left as on vintage keyboards.
export function legendAtlas(labels: string[]) {
  const cols = 8;
  const cellW = 256;
  const cellH = 128;
  const rows = Math.ceil(labels.length / cols);
  const { canvas, ctx } = makeCanvas(cols * cellW, rows * cellH);
  ctx.fillStyle = "#3a352c";
  ctx.textBaseline = "top";

  labels.forEach((label, i) => {
    const x = (i % cols) * cellW;
    const y = Math.floor(i / cols) * cellH;
    const single = [...label].length === 1;
    ctx.font = `400 ${single ? 62 : 32}px ${LEGEND_FONT}`;
    ctx.fillText(label, x + 26, y + (single ? 16 : 22));
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const uv = (index: number) => {
    const u0 = (index % cols) / cols;
    const v1 = 1 - Math.floor(index / cols) / rows;
    return { u0, u1: u0 + 1 / cols, v0: v1 - 1 / rows, v1 };
  };
  return { texture, uv };
}

export const HAND = `"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive`;

// A summer sky seen through the window, painted flat like an anime background: a deep blue
// overhead fading to pale at the horizon, a towering cumulus with crisp two-tone shading,
// a line of trees and a utility pole with sagging wires. Only the middle of it shows
// through the window, so that is where everything is.
export function skyTexture() {
  const w = 1024;
  const h = 1024;
  // The painting fills the middle of a larger canvas; the margin is more sky and trees, so
  // the edge never shows as the camera sways.
  const margin = 0.5;
  const rand = seeded(23);
  const { canvas, ctx } = makeCanvas(w / margin, h / margin);
  const sky = ctx.createLinearGradient(0, 0, 0, h / margin);
  const at = (y: number) => (1 - margin) / 2 + y * margin;
  sky.addColorStop(0, "#0f4ab4");
  sky.addColorStop(at(0), "#1556c4");
  sky.addColorStop(at(0.32), "#2a7be2");
  sky.addColorStop(at(0.55), "#5aa8f0");
  sky.addColorStop(at(0.66), "#a9d8fb");
  sky.addColorStop(at(0.72), "#d6eeff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w / margin, h / margin);
  ctx.translate((w / margin - w) / 2, (h / margin - h) / 2);

  // A cloud is a pile of circles: a blue-grey silhouette, then the sunlit part in white,
  // nudged up and to the left towards the sun.
  const cloud = (cx: number, cy: number, width: number, height: number, puffs: number) => {
    const blobs: [number, number, number][] = [];
    for (let i = 0; i < puffs; i++) {
      const t = rand() ** 0.8;
      // Wide at the base, narrowing towards the top: a cumulus tower.
      const spread = width * (1 - t * 0.6) * 0.5;
      const x = cx + (rand() * 2 - 1) * spread;
      const y = cy - t * height;
      const r = (0.1 + rand() * 0.07) * width * (1 - t * 0.4);
      blobs.push([x, y, r]);
    }
    blobs.sort((a, b) => b[1] - a[1]);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, cy + 4);
    ctx.clip();
    ctx.fillStyle = "#a8bfe2";
    for (const [x, y, r] of blobs) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    for (const [x, y, r] of blobs) {
      ctx.beginPath();
      ctx.arc(x - r * 0.18, y - r * 0.24, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  cloud(w * 0.58, h * 0.7, w * 0.4, h * 0.3, 60);
  cloud(w * 0.2, h * 0.5, w * 0.16, h * 0.05, 14);
  cloud(w * 0.86, h * 0.44, w * 0.14, h * 0.04, 12);
  cloud(w * 0.7, h * 0.24, w * 0.1, h * 0.02, 8);

  // Trees along the bottom: bumpy silhouettes in two layers of green.
  const treeLine = (base: number, size: number, color: string, light: string) => {
    for (let x = -w / 2 - size; x < w * 1.5 + size; x += size * (0.55 + rand() * 0.4)) {
      const r = size * (0.7 + rand() * 0.6);
      const y = base - rand() * size * 0.8;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - r, y, r * 2, h * 2 - y);
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  treeLine(h * 0.78, 26, "#2f8a4c", "#62b85a");
  treeLine(h * 0.82, 34, "#1d6338", "#3a9548");

  // A utility pole and its wires.
  const poleX = w * 0.73;
  ctx.fillStyle = "#4a4f5c";
  ctx.fillRect(poleX, h * 0.18, 9, h * 2);
  ctx.fillRect(poleX - 40, h * 0.21, 89, 6);
  ctx.fillRect(poleX - 28, h * 0.26, 65, 5);
  ctx.strokeStyle = "rgba(40,46,60,0.8)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const y0 = h * (i < 2 ? 0.21 : 0.26) + 3;
    const x0 = poleX + (i % 2 === 0 ? -34 : 42);
    ctx.beginPath();
    ctx.moveTo(-w / 2, y0 + 220 + i * 18);
    ctx.quadraticCurveTo(x0 * 0.5, y0 + 170 + i * 18, x0, y0);
    ctx.quadraticCurveTo(x0 + (w - x0) * 0.6, y0 + 70, w * 1.5, y0 + 10 + i * 10);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A classroom chalkboard: green slate, old eraser swipes, faint ruled lines and chalk
// doodles placed where the computer doesn't hide them.
export function chalkboardTexture() {
  // 1576 px per metre: a 1.08 x 0.5 m board.
  const w = 1702;
  const h = 788;
  const rand = seeded(31);
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = "#2c5f4a";
  ctx.fillRect(0, 0, w, h);

  // Mottled slate and the ghosts of rubbed-out chalk, swept side to side.
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() < 0.5 ? `rgba(16,40,30,${rand() * 0.08})` : `rgba(120,170,145,${rand() * 0.05})`;
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 30, 2 + rand() * 30);
  }
  ctx.filter = "blur(14px)";
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = `rgba(220,240,228,${0.03 + rand() * 0.05})`;
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 120 + rand() * 260, 22 + rand() * 40, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = "none";

  // Ruled lines, like a board used for handwriting practice.
  ctx.fillStyle = "rgba(226,240,230,0.2)";
  for (let y = 70; y < h - 30; y += 78) ctx.fillRect(0, y, w, 3);
  ctx.fillStyle = "rgba(226,240,230,0.1)";
  for (let x = 0; x < w; x += 256) ctx.fillRect(x, 0, 2, h);

  // Chalk: a rocket climbing over the computer on a dotted trail, and a greeting with a sun,
  // placed for the straight-on view so the computer doesn't hide them.
  ctx.strokeStyle = "rgba(246,248,240,0.82)";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 6;
  ctx.setLineDash([2, 22]);
  ctx.beginPath();
  ctx.moveTo(615, 362);
  ctx.bezierCurveTo(772, 252, 930, 347, 1040, 284);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(1095, 268);
  ctx.rotate(1.25);
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.quadraticCurveTo(22, -16, 18, 30);
  ctx.lineTo(-18, 30);
  ctx.quadraticCurveTo(-22, -16, 0, -46);
  ctx.moveTo(-18, 18);
  ctx.lineTo(-32, 40);
  ctx.lineTo(-16, 34);
  ctx.moveTo(18, 18);
  ctx.lineTo(32, 40);
  ctx.lineTo(16, 34);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -10, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "rgba(246,248,240,0.86)";
  ctx.font = `400 74px ${HAND}`;
  ctx.fillText("hello, summer", 1195, 646);
  ctx.strokeStyle = "rgba(255,214,120,0.85)";
  ctx.beginPath();
  ctx.arc(1213, 457, 34, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(1213 + Math.cos(a) * 48, 457 + Math.sin(a) * 48);
    ctx.lineTo(1213 + Math.cos(a) * 68, 457 + Math.sin(a) * 68);
    ctx.stroke();
  }

  // Chalk is grainy: knock small holes out of everything drawn, then lay the slate back under.
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.15 + rand() * 0.25})`;
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 2 + rand() * 3);
  }
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#2c5f4a";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// IKEA SKÅDIS white pegboard: 5 x 15 mm vertical stadium slots on a staggered grid
// (40 mm horizontal pitch, 20 mm vertical row spacing, 20 mm offset on alternate rows).
export function pegboardTexture(widthM = 1.08, heightM = 0.54) {
  const ppm = 1800; // pixels per metre
  const w = Math.round(widthM * ppm);
  const h = Math.round(heightM * ppm);
  const rand = seeded(41);
  const { canvas, ctx } = makeCanvas(w, h);
  const bump = makeCanvas(w, h);

  // Satin-matte painted fiberboard base in warm IKEA white.
  ctx.fillStyle = "#f2f1ed";
  ctx.fillRect(0, 0, w, h);
  bump.ctx.fillStyle = "#e8e8e8";
  bump.ctx.fillRect(0, 0, w, h);

  // Very subtle surface mottling so sunlit white reads as real painted fiberboard.
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < w * h; i++) {
    const n = (rand() - 0.5) * 6;
    img.data[i * 4] += n;
    img.data[i * 4 + 1] += n;
    img.data[i * 4 + 2] += n;
  }
  ctx.putImageData(img, 0, 0);

  const pitchX = 0.04 * ppm; // 40 mm
  const pitchY = 0.02 * ppm; // 20 mm
  const slotW = 0.005 * ppm; // 5 mm
  const slotH = 0.015 * ppm; // 15 mm
  const r = slotW / 2;
  const marginX = 0.032 * ppm;
  const marginY = 0.032 * ppm;

  const stadium = (c: CanvasRenderingContext2D, cx: number, cy: number, sw: number, sh: number, sr: number) => {
    const x = cx - sw / 2;
    const y = cy - sh / 2;
    c.beginPath();
    c.moveTo(x + sr, y);
    c.lineTo(x + sw - sr, y);
    c.quadraticCurveTo(x + sw, y, x + sw, y + sr);
    c.lineTo(x + sw, y + sh - sr);
    c.quadraticCurveTo(x + sw, y + sh, x + sw - sr, y + sh);
    c.lineTo(x + sr, y + sh);
    c.quadraticCurveTo(x, y + sh, x, y + sh - sr);
    c.lineTo(x, y + sr);
    c.quadraticCurveTo(x, y, x + sr, y);
    c.closePath();
  };

  let row = 0;
  for (let cy = marginY; cy <= h - marginY; cy += pitchY) {
    const offset = row % 2 === 1 ? pitchX / 2 : 0;
    for (let cx = marginX + offset; cx <= w - marginX; cx += pitchX) {
      // Soft lower-right white bevel highlight (sun enters from the left window).
      stadium(ctx, cx + 1.2, cy + 1.2, slotW + 1.6, slotH + 1.6, r + 0.8);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fill();

      // Deep recessed cavity gradient showing shadowed cream wall behind the 2 cm standoff.
      const cavity = ctx.createLinearGradient(cx - slotW / 2, cy - slotH / 2, cx + slotW / 2, cy + slotH / 2);
      cavity.addColorStop(0, "#4b453e");
      cavity.addColorStop(0.55, "#787066");
      cavity.addColorStop(1, "#a79d8f");
      stadium(ctx, cx, cy, slotW, slotH, r);
      ctx.fillStyle = cavity;
      ctx.fill();

      // Inner crisp edge shadow along top-left inside the slot cutout.
      stadium(ctx, cx, cy, slotW, slotH, r);
      ctx.strokeStyle = "rgba(42,38,32,0.55)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Bump recess for real light grazing.
      stadium(bump.ctx, cx, cy, slotW, slotH, r);
      bump.ctx.fillStyle = "#202020";
      bump.ctx.fill();
    }
    row += 1;
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  bumpMap.anisotropy = 8;
  return { map, bumpMap };
}

export type SpineStyle = { title: string; author: string; paper: string; ink: string; accent: string };

// A printed book spine: title and author running along it, as a book lying flat shows them.
export function spineTexture(style: SpineStyle, length: number, thickness: number) {
  const w = 1024;
  const h = Math.max(48, Math.round((w * thickness) / length / 8) * 8);
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = style.paper;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = style.accent;
  ctx.fillRect(0, 0, 18, h);
  ctx.fillRect(w - 18, 0, 18, h);
  ctx.textBaseline = "middle";
  const face = `"Helvetica Neue", Helvetica, Arial, sans-serif`;
  let size = Math.min(h * 0.5, 44);
  // Shrink the type until title and author fit with a clear gap between them.
  const fits = () => {
    ctx.font = `500 ${size}px ${face}`;
    const title = ctx.measureText(style.title.toUpperCase()).width;
    ctx.font = `400 ${size * 0.72}px ${face}`;
    return title + ctx.measureText(style.author.toUpperCase()).width + 200 < w;
  };
  while (!fits() && size > 12) size -= 1;
  ctx.font = `500 ${size}px ${face}`;
  ctx.fillStyle = style.ink;
  ctx.fillText(style.title.toUpperCase(), 64, h / 2 + 1);
  ctx.font = `400 ${size * 0.72}px ${face}`;
  ctx.fillStyle = style.accent;
  const author = style.author.toUpperCase();
  ctx.fillText(author, w - 64 - ctx.measureText(author).width, h / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Fine lines along the page edges of a closed book.
export function pageEdgeTexture() {
  const rand = seeded(5);
  const { canvas, ctx } = makeCanvas(64, 256);
  ctx.fillStyle = "#f4ecd8";
  ctx.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = `rgba(150,130,100,${0.08 + rand() * 0.18})`;
    ctx.fillRect(0, y, 64, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The race car's paint, laid out along the car (u = x over its length) and round each section
// (v from the waist on the +z side, over the top at 0.25 and down to the other waist at 0.5,
// then underneath): silver at the front fading through a halftone to black from the sidepods
// back, a teal pinstripe along each waist and a teal swoosh up each flank, a teal nose tip, a
// fine line down the spine and the race number on the nose. Symmetric about the top, so the
// parts on the -z side, which run the other way round, read the same.
export function liveryTexture() {
  const W = 1024;
  const H = 512;
  const { canvas, ctx } = makeCanvas(W, H);
  const y = (v: number) => (1 - v) * H;
  ctx.fillStyle = "#121316";
  ctx.fillRect(0, 0, W, H);
  const silver = ctx.createLinearGradient(0, y(0), 0, y(0.5));
  silver.addColorStop(0, "#aeb4bc");
  silver.addColorStop(0.5, "#f2f4f6");
  silver.addColorStop(1, "#aeb4bc");
  ctx.fillStyle = silver;
  ctx.fillRect(0, y(0.5), W, H / 2);
  // The fade: dots growing from nothing to solid between half and seven tenths of the length.
  const from = 0.48 * W;
  const to = 0.68 * W;
  const step = 8;
  ctx.fillStyle = "#16181c";
  ctx.fillRect(to, y(0.5), W - to, H / 2);
  for (let x = from; x <= to; x += step) {
    const t = (x - from) / (to - from);
    for (let row = 0; row * step <= H / 2; row++) {
      ctx.beginPath();
      ctx.arc(x + (row % 2) * (step / 2), y(0.5) + row * step, t * step * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#11c8b8";
  for (const v of [0.035, 0.465]) ctx.fillRect(0, y(v) - 3, W, 6);
  for (const flip of [false, true]) {
    const at = (v: number) => y(flip ? 0.5 - v : v);
    ctx.beginPath();
    ctx.moveTo(0.05 * W, at(0.045));
    ctx.bezierCurveTo(0.28 * W, at(0.05), 0.46 * W, at(0.085), 0.6 * W, at(0.17));
    ctx.lineTo(0.645 * W, at(0.2));
    ctx.bezierCurveTo(0.47 * W, at(0.11), 0.29 * W, at(0.075), 0.05 * W, at(0.068));
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(0, 0, 0.022 * W, H);
  ctx.fillRect(0.53 * W, y(0.25) - 2, 0.36 * W, 4);
  // The number on the nose, upright to someone looking at the car head on.
  ctx.save();
  ctx.translate(0.15 * W, y(0.25));
  ctx.rotate(Math.PI / 2);
  ctx.scale(1, 0.62);
  ctx.font = '900 64px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#16181c";
  ctx.strokeText("7", 0, 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("7", 0, 2);
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A wheel cover of a modern grand prix car: carbon, with five spokes moulded in, a silver line
// round the rim and a teal ring round the centre lock. Maps onto a CircleGeometry.
export function wheelCoverTexture() {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  const c = S / 2;
  const disc = ctx.createRadialGradient(c, c, 10, c, c, c);
  disc.addColorStop(0, "#2a2c31");
  disc.addColorStop(1, "#15161a");
  ctx.fillStyle = disc;
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = "#30333a";
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate((i / 5) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(-9, -30);
    ctx.lineTo(-20, -112);
    ctx.lineTo(20, -112);
    ctx.lineTo(9, -30);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#c9ced6";
  ctx.beginPath();
  ctx.arc(c, c, 119, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#11c8b8";
  ctx.beginPath();
  ctx.arc(c, c, 34, 0, Math.PI * 2);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
