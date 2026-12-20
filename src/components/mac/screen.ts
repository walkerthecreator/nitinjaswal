// What the computer's screen shows: a 640 x 400 widescreen one-bit desktop. Everything here is in
// screen pixels, and the same drawing feeds both the texture on the 3D screen and the
// full-viewport canvas that takes over once the camera arrives, so the two line up.

import { fillPattern, STARTUP_GREY } from "./os/patterns";

export const SCREEN_W = 640;
export const SCREEN_H = 400;

export const INK = "#141615";
export const PAPER = "#e9ece8";
const CRT = "#0a0b0b";

// The texture: the desktop at 2x, centred in a dark CRT border that the bezel crops.
export const TEXTURE_SCALE = 2;
export const TEXTURE_W = 1408;
export const TEXTURE_H = 928;

// World size of the visible desktop on the 3D screen, in metres.
export const CONTENT_WORLD_W = 0.304;
export const CONTENT_WORLD_H = (CONTENT_WORLD_W * SCREEN_H) / SCREEN_W;
export const PLANE_W = (CONTENT_WORLD_W * TEXTURE_W) / (SCREEN_W * TEXTURE_SCALE);
export const PLANE_H = (PLANE_W * TEXTURE_H) / TEXTURE_W;

// The system font: Lucida Grande, from the Mac itself (it ships with macOS, so nothing is
// bundled), or its twin Lucida Sans Unicode on Windows. Regular weight only.
export const SYSTEM_FONT = '"Lucida Grande", "Lucida Sans Unicode", "Lucida Sans", Geneva, Verdana, sans-serif';

export const MENU = { h: 20, size: 13, items: ["File", "Edit", "View", "Special"] };

// Text widths in the system font, at a size in screen pixels.
export function measurer(size: number, ctx = document.createElement("canvas").getContext("2d")) {
  return (value: string) => {
    if (!ctx) return value.length * size * 0.6;
    ctx.font = `400 ${size}px ${SYSTEM_FONT}`;
    return ctx.measureText(value).width;
  };
}

// Where each menu title's text starts: 14 pixels after the previous one ends. Measured, so
// the menu bar is spaced right for whichever Lucida the visitor has.
export function menuPositions(measure: (value: string) => number) {
  let x = 34;
  return MENU.items.map((label) => {
    const at = x;
    x += Math.round(measure(label)) + 14;
    return at;
  });
}

export const WIN = { x: 16, y: 32, w: 274, h: 232, bar: 19, title: "Nitin Jaswal" };
export const BROWSER_WIN = { x: 170, y: 66, w: 386, h: 308, bar: 19, title: "Voyager" };

export const ICONS = [
  { id: "work", label: "Work", y: 28, kind: "folder" },
  { id: "experience", label: "Experience", y: 90, kind: "folder" },
  { id: "contact", label: "Contact", y: 152, kind: "folder" },
  { id: "voyager", label: "Voyager", y: 214, kind: "globe" },
  { id: "tape", label: "Tape Deck", y: 276, kind: "cassette" },
  { id: "trash", label: "Trash", y: 344, kind: "trash" },
] as const;
export const ICON_X = 594;

export const COPY = {
  name: "Nitin Jaswal",
  role: "Product Engineer",
  lines: ["I design and ship durable software", "products: web platforms, apps and", "applied AI."],
  hint: "Double-click a folder",
};

export type ScreenState = {
  cursor: boolean;
  clock: string;
  // Off (a dark tube), starting up (grey, with the start-up icon), or the desktop.
  mode: "off" | "boot" | "desktop";
  pattern: number[];
};

type Ctx = CanvasRenderingContext2D;

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function frame(ctx: Ctx, x: number, y: number, w: number, h: number) {
  rect(ctx, x, y, w, h, INK);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, PAPER);
}

// Text placed the way CSS places it: `top` is the top of a line box `lineHeight` tall, with
// the baseline where the browser would put it, so the drawing matches the live desktop.
function text(ctx: Ctx, value: string, x: number, top: number, size: number, lineHeight = size, align: CanvasTextAlign = "left") {
  ctx.font = `400 ${size}px ${SYSTEM_FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  const m = ctx.measureText(value);
  const ascent = m.fontBoundingBoxAscent;
  const descent = m.fontBoundingBoxDescent;
  ctx.fillStyle = INK;
  ctx.fillText(value, x, top + (lineHeight - (ascent + descent)) / 2 + ascent);
}

function label(ctx: Ctx, value: string, cx: number, y: number) {
  const w = Math.ceil(measurer(10, ctx)(value)) + 4;
  rect(ctx, Math.round(cx - w / 2), y - 1, w, 11, PAPER);
  text(ctx, value, cx, y - 1, 10, 11, "center");
}

function folder(ctx: Ctx, cx: number, y: number) {
  frame(ctx, cx - 15, y + 1, 12, 5);
  frame(ctx, cx - 15, y + 4, 30, 20);
  rect(ctx, cx - 14, y + 4, 10, 1, PAPER);
}

function globe(ctx: Ctx, cx: number, y: number) {
  const cy = y + 13;
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 4.5, 10.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  rect(ctx, cx - 10, cy, 21, 1, INK);
  rect(ctx, cx - 8, cy - 6, 17, 1, INK);
  rect(ctx, cx - 8, cy + 6, 17, 1, INK);
  rect(ctx, cx, cy - 10, 1, 21, INK);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 15, 4.5, -0.42, 0, Math.PI * 2);
  ctx.stroke();
}

function cassette(ctx: Ctx, cx: number, y: number) {
  frame(ctx, cx - 13, y + 6, 27, 19);
  frame(ctx, cx - 8, y + 10, 17, 7);
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  for (const rx of [cx - 3.5, cx + 4.5]) {
    ctx.beginPath();
    ctx.arc(rx, y + 13.5, 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - 6.5, y + 25);
  ctx.lineTo(cx - 4.5, y + 21.5);
  ctx.lineTo(cx + 5.5, y + 21.5);
  ctx.lineTo(cx + 7.5, y + 25);
  ctx.stroke();
}

function trash(ctx: Ctx, cx: number, y: number) {
  frame(ctx, cx - 3, y, 6, 3);
  frame(ctx, cx - 11, y + 2, 22, 4);
  frame(ctx, cx - 9, y + 5, 18, 21);
  for (const dx of [-4, 0, 4]) rect(ctx, cx + dx, y + 9, 1, 13, INK);
}

// The start-up icon, as drawn on the live screen (power.tsx): a small computer with a star.
function startupIcon(ctx: Ctx, x: number, y: number) {
  frame(ctx, x + 7, y + 2, 18, 23);
  frame(ctx, x + 10, y + 5, 12, 11);
  rect(ctx, x + 16, y + 7, 1, 7, INK);
  rect(ctx, x + 13, y + 10, 7, 1, INK);
  rect(ctx, x + 15, y + 9, 3, 3, INK);
  rect(ctx, x + 17, y + 19, 5, 1, INK);
  frame(ctx, x + 8, y + 24, 16, 4);
}

function menuBar(ctx: Ctx, state: ScreenState) {
  const xs = menuPositions(measurer(MENU.size, ctx));
  rect(ctx, 0, 0, SCREEN_W, MENU.h, PAPER);
  rect(ctx, 0, MENU.h, SCREEN_W, 1, INK);
  // A plain diamond where a system menu would sit.
  ctx.save();
  ctx.translate(16, 10);
  ctx.rotate(Math.PI / 4);
  rect(ctx, -3.5, -3.5, 7, 7, INK);
  ctx.restore();
  MENU.items.forEach((label, i) => text(ctx, label, xs[i], 2, MENU.size, 16));
  text(ctx, state.clock, SCREEN_W - 12, 2, MENU.size, 16, "right");
}

function welcomeWindow(ctx: Ctx, state: ScreenState, active = false) {
  const measure = measurer(MENU.size, ctx);
  const { x, y, w, h, bar } = WIN;
  if (active) rect(ctx, x + 2, y + 2, w, h, INK); // hard drop shadow
  frame(ctx, x, y, w, h);
  rect(ctx, x, y + bar, w, 1, INK);

  // Striped title bar when active, plain when behind Voyager.
  if (active) for (let i = 0; i < 6; i++) rect(ctx, x + 2, y + 4 + i * 2, w - 4, 1, INK);
  const titleW = Math.ceil(measure(WIN.title)) + 14;
  rect(ctx, Math.round(x + w / 2 - titleW / 2), y + 2, titleW, bar - 3, PAPER);
  text(ctx, WIN.title, x + w / 2, y + 2, MENU.size, 16, "center");
  if (active) {
    rect(ctx, x + 7, y + 3, 15, 13, PAPER);
    frame(ctx, x + 9, y + 4, 11, 11);
  }

  text(ctx, COPY.name, x + 22, y + 40, 30, 32);
  text(ctx, COPY.role, x + 23, y + 82, 14, 16);
  rect(ctx, x + 23, y + 106, w - 46, 1, INK);
  COPY.lines.forEach((line, i) => text(ctx, line, x + 23, y + 122 + i * 16, 12, 16));

  text(ctx, COPY.hint, x + 23, y + h - 29, 11, 12);
  const hintW = measurer(11, ctx)(COPY.hint);
  if (state.cursor) rect(ctx, Math.round(x + 27 + hintW), y + h - 29, 6, 12, INK);
}

function browserWindow(ctx: Ctx) {
  const measure = measurer(MENU.size, ctx);
  const { x, y, w, h, bar } = BROWSER_WIN;
  rect(ctx, x + 2, y + 2, w, h, INK); // hard drop shadow
  frame(ctx, x, y, w, h);
  rect(ctx, x, y + bar, w, 1, INK);

  for (let i = 0; i < 6; i++) rect(ctx, x + 2, y + 4 + i * 2, w - 4, 1, INK);
  const titleW = Math.ceil(measure(BROWSER_WIN.title)) + 14;
  rect(ctx, Math.round(x + w / 2 - titleW / 2), y + 2, titleW, bar - 3, PAPER);
  text(ctx, BROWSER_WIN.title, x + w / 2, y + 2, MENU.size, 16, "center");
  rect(ctx, x + 7, y + 3, 15, 13, PAPER);
  frame(ctx, x + 9, y + 4, 11, 11);
  rect(ctx, x + w - 22, y + 3, 15, 13, PAPER);
  frame(ctx, x + w - 20, y + 4, 11, 11);

  // Toolbar divider, URL box, viewport and status bar.
  const barY = y + bar + 25;
  rect(ctx, x, barY, w, 1, INK);
  frame(ctx, x + 84, y + bar + 5, w - 92, 15);
  text(ctx, "http://nitinjaswal.space/space", x + 90, y + bar + 5, 10, 15);
  rect(ctx, x, y + h - 18, w, 1, INK);
  text(ctx, "Connecting to nitinjaswal.space…", x + w / 2, y + h / 2, 11, 14, "center");
}

function icons(ctx: Ctx) {
  for (const icon of ICONS) {
    if (icon.kind === "trash") trash(ctx, ICON_X, icon.y);
    else if (icon.kind === "globe") globe(ctx, ICON_X, icon.y);
    else if (icon.kind === "cassette") cassette(ctx, ICON_X, icon.y);
    else folder(ctx, ICON_X, icon.y);
    label(ctx, icon.label, ICON_X, icon.y + 29);
  }
}

// Snap every pixel to ink or paper, so text and shapes read as true one-bit.
function threshold(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const image = ctx.getImageData(x, y, w, h);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const on = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 > 128;
    data[i] = on ? 0xe9 : 0x14;
    data[i + 1] = on ? 0xec : 0x16;
    data[i + 2] = on ? 0xe8 : 0x15;
  }
  ctx.putImageData(image, x, y);
}

function drawDesktop(ctx: Ctx, state: ScreenState) {
  ctx.imageSmoothingEnabled = false;
  if (state.mode === "boot") {
    fillPattern(ctx, STARTUP_GREY, SCREEN_W, SCREEN_H, INK, PAPER);
    startupIcon(ctx, SCREEN_W / 2 - 16, SCREEN_H / 2 - 16);
    return;
  }
  fillPattern(ctx, state.pattern, SCREEN_W, SCREEN_H, INK, PAPER);
  icons(ctx);
  welcomeWindow(ctx, state, false);
  browserWindow(ctx);
  menuBar(ctx, state);
}

// The texture for the 3D screen: desktop, CRT border and a soft vignette.
export function paintTexture(canvas: HTMLCanvasElement, state: ScreenState) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const padX = (TEXTURE_W - SCREEN_W * TEXTURE_SCALE) / 2;
  const padY = (TEXTURE_H - SCREEN_H * TEXTURE_SCALE) / 2;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  rect(ctx, 0, 0, TEXTURE_W, TEXTURE_H, CRT);
  if (state.mode === "off") {
    // A switched-off tube in a sunny room: soft grey-green glass, lighter in the middle.
    const glass = ctx.createRadialGradient(TEXTURE_W / 2, TEXTURE_H / 2, 0, TEXTURE_W / 2, TEXTURE_H / 2, TEXTURE_W * 0.6);
    glass.addColorStop(0, "#8f9c97");
    glass.addColorStop(0.7, "#6f7b77");
    glass.addColorStop(1, "#4c5653");
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, TEXTURE_W, TEXTURE_H);
    return;
  }
  ctx.setTransform(TEXTURE_SCALE, 0, 0, TEXTURE_SCALE, padX, padY);
  drawDesktop(ctx, state);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  threshold(ctx, padX, padY, SCREEN_W * TEXTURE_SCALE, SCREEN_H * TEXTURE_SCALE);

  const glow = ctx.createRadialGradient(TEXTURE_W / 2, TEXTURE_H / 2, TEXTURE_W * 0.3, TEXTURE_W / 2, TEXTURE_H / 2, TEXTURE_W * 0.62);
  glow.addColorStop(0, "rgba(0,0,0,0)");
  glow.addColorStop(1, "rgba(0,0,0,0.3)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, TEXTURE_W, TEXTURE_H);
}
