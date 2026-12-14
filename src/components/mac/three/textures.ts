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

// Dark walnut with long, gently wavy grain. Every wave is periodic across the width so the texture tiles.
export function woodTexture() {
  const w = 2048;
  const h = 1024;
  const rand = seeded(11);
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = "#3b2a1e";
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 46; i++) {
    const dark = rand() < 0.55;
    ctx.fillStyle = dark ? `rgba(18,10,5,${0.08 + rand() * 0.14})` : `rgba(96,68,46,${0.06 + rand() * 0.12})`;
    ctx.fillRect(0, rand() * h, w, 16 + rand() * 110);
  }

  const tau = Math.PI * 2;
  for (let i = 0; i < 1100; i++) {
    const y0 = rand() * h;
    const amp = 1.5 + rand() * 7;
    const freq = ((1 + Math.floor(rand() * 3)) * tau) / w;
    const phase = rand() * tau;
    ctx.strokeStyle = rand() < 0.62 ? `rgba(14,8,4,${0.1 + rand() * 0.28})` : `rgba(128,96,66,${0.05 + rand() * 0.14})`;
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

// A paper label for the floppy disk, written by hand.
export function floppyLabelTexture() {
  const { canvas, ctx } = makeCanvas(512, 320);
  ctx.fillStyle = "#efeadd";
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = "#c9503f";
  ctx.fillRect(0, 34, 512, 3);
  ctx.fillStyle = "rgba(70,110,170,0.35)";
  for (let y = 88; y < 320; y += 46) ctx.fillRect(0, y, 512, 2);

  ctx.fillStyle = "#24314f";
  ctx.font = `italic 400 58px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive`;
  ctx.fillText("Portfolio '26", 30, 128);
  ctx.font = `italic 400 36px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive`;
  ctx.fillText("N. Jaswal  —  disk 1 of 1", 32, 214);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
