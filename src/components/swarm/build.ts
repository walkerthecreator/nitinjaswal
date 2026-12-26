import { SIZE, cells, type Rgb } from "./avatar";
import { textBlocks } from "./pixels";

// The opening: Claude, Codex and Figma arrive as cursors and put the first screen together, dot by
// dot. Everything is planned up front as a function of time, so skipping is just jumping to the end.

export const AGENTS = ["claude", "codex", "figma"] as const;
export type Agent = (typeof AGENTS)[number];

const FRAME = 300;
const FRAME_DRAG = 380;
const DISC = 820;
const DISC_DRAG = 300;
const SCAN_START = 900;
const SCAN_PASS = 380;
const PASSES = 3;
const STEP_DOWN = 70;
const SCAN_END = SCAN_START + SCAN_PASS * PASSES;
const NAME_START = SCAN_END + 200;
const LETTER = 110;
const ROLE_DROP = NAME_START + 360;
const ROLE_DRAG = ROLE_DROP + 180;
const ROLE_SET = ROLE_DRAG + 400;
const SUMMARY_START = NAME_START + 900;
const WORD = 30;
const LINKS_START = SUMMARY_START + 420;
const LINK_GAP = 110;
const BLOCK_GAP = 95;
const FADE = 700;
const COLOR_MS = 600;

// The avatar is always light dots on a dark disc, in either theme.
const LIGHT: Rgb = [242, 242, 242];

type Point = { x: number; y: number };
type Ease = (u: number) => number;
type Key = Point & { t: number; ease: Ease };
type Dot = Point & {
  r: number;
  square: boolean;
  color: Rgb; // under the pointer, for the avatar
  agent: number;
  start: number;
  flight: number;
  from: Point;
  curl: number;
};

const linear: Ease = (u) => u;
const glide: Ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
const settle: Ease = (u) => 1 - (1 - u) ** 3;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

// Seeded, so every visit plays the same take.
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

class Path {
  private keys: Key[];
  constructor(start: Point) {
    this.keys = [{ t: 0, ...start, ease: linear }];
  }
  to(t: number, x: number, y: number, ease: Ease = glide) {
    this.keys.push({ t, x, y, ease });
    return this;
  }
  // Wait in place until `t`.
  hold(t: number) {
    const { x, y } = this.keys[this.keys.length - 1];
    return this.to(t, x, y, linear);
  }
  at(t: number): Point {
    const next = this.keys.findIndex((key) => key.t > t);
    if (next === -1) return this.keys[this.keys.length - 1];
    const a = this.keys[Math.max(0, next - 1)];
    const b = this.keys[next];
    const u = b.ease(clamp((t - a.t) / Math.max(1, b.t - a.t)));
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  }
}

export type Stage = {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  lockup: HTMLElement;
  avatar: HTMLElement;
  name: HTMLElement;
  role: HTMLElement;
  words: HTMLElement[];
  links: HTMLElement[];
  blocks: HTMLElement[]; // everything below the header
  frame: HTMLElement;
  guide: HTMLElement;
  cursors: HTMLElement[];
};

function parseColor(value: string): Rgb {
  const [r, g, b] = value.match(/[\d.]+/g)!.map(Number);
  return [r, g, b];
}

const blend = (a: Rgb, b: Rgb, u: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(",")})`;

export function createBuild(stage: Stage) {
  const { root, canvas, lockup, avatar, name, role, words, links, blocks, frame, guide, cursors } = stage;
  const ctx = canvas.getContext("2d")!;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  let dots: Dot[] = [];
  let paths: Path[] = [];
  let events: { t: number; run: () => void }[] = [];
  let end = 0;
  let drift = 0;
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let size = { w: 0, h: 0 };
  // Colours from an agent's own to the finished one, for the avatar and for the name.
  let tints: string[][] = [];

  let playing = false;
  let time = 0;
  let last = 0;
  let raf = 0;
  let color = 0;
  let over = false;

  const inRoot = (el: HTMLElement) => {
    const a = el.getBoundingClientRect();
    const b = root.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  };

  const measure = () => {
    size = { w: root.clientWidth, h: canvas.clientHeight };
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(size.w * ratio);
    canvas.height = Math.round(size.h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const readColors = () => {
    const ink = parseColor(getComputedStyle(root).color);
    tints = [LIGHT, ink].flatMap((to) =>
      cursors.map((cursor) => {
        const from = parseColor(getComputedStyle(cursor).color);
        return Array.from({ length: 9 }, (_, i) => blend(from, to, i / 8));
      }),
    );
  };

  const plan = () => {
    const rand = random(26);
    role.style.transform = "";
    const lock = inRoot(lockup);
    const disc = inRoot(avatar);
    const roleBox = inRoot(role);
    const wordBoxes = words.map(inRoot);
    const linkBoxes = links.map(inRoot);
    const pitch = disc.w / SIZE;
    const pad = Math.min(18, lock.x - 6);
    box = { x: lock.x - pad, y: lock.y - pad, w: lock.w + pad * 2, h: lock.h + pad * 2 };
    // The role is dropped to one side, then dragged into line with the name.
    drift = Math.min(72, size.w * 0.12);

    const claude = new Path({ x: -90, y: size.h * 0.7 });
    const codex = new Path({ x: size.w + 40, y: size.h * 0.22 });
    const figma = new Path({ x: size.w * 0.3, y: -40 });
    paths = [claude, codex, figma];
    dots = [];

    // Figma draws the frame, then the circle for the avatar.
    figma
      .to(FRAME, box.x, box.y)
      .to(FRAME + FRAME_DRAG, box.x + box.w, box.y + box.h)
      .to(DISC, disc.x, disc.y)
      .to(DISC + DISC_DRAG, disc.x + disc.w, disc.y + disc.h)
      .to(DISC + DISC_DRAG + 500, disc.x + disc.w * 0.8, box.y + box.h + 30);

    // Claude fills the top half of the avatar and Codex the bottom, in three passes each.
    const rows = SIZE / 2 / PASSES;
    [claude, codex].forEach((path, agent) => {
      for (let pass = 0; pass < PASSES; pass++) {
        const top = (agent * PASSES + pass) * rows;
        const band = cells.filter(({ row }) => row >= top && row < top + rows);
        if (!band.length) continue;
        const left = Math.min(...band.map((cell) => cell.col));
        const right = Math.max(...band.map((cell) => cell.col));
        const forward = (pass + agent) % 2 === 0;
        const start = SCAN_START + pass * SCAN_PASS;
        const y = disc.y + (top + rows / 2) * pitch;
        const xAt = (u: number) => disc.x + (left + (right - left) * (forward ? u : 1 - u)) * pitch;
        path.to(start + (pass ? STEP_DOWN : 0), xAt(0), y).to(start + SCAN_PASS, xAt(1), y, linear);

        band.forEach(({ col, row, tone, color }) => {
          const along = (col - left) / Math.max(1, right - left);
          dots.push({
            x: disc.x + (col + 0.5) * pitch,
            y: disc.y + (row + 0.5) * pitch,
            r: pitch * 0.5 * Math.sqrt(tone),
            square: false,
            color,
            agent,
            start: start + STEP_DOWN + (forward ? along : 1 - along) * (SCAN_PASS - STEP_DOWN) - 60 + rand() * 120,
            flight: 300 + rand() * 340,
            from: { x: 0, y: 0 },
            curl: (rand() - 0.5) * 60,
          });
        });
      }
    });

    // Claude writes the first name while Codex writes the last.
    const origin = root.getBoundingClientRect();
    const pixels = textBlocks(name);
    const surname = (name.textContent ?? "").indexOf(" ") + 1;
    const writtenAt = (letter: number) => NAME_START + (letter < surname ? letter : letter - surname) * LETTER;
    const letters = new Map<number, { x: number; y: number }>();
    pixels.forEach(({ x, y, size: side, letter }) => {
      const agent = letter < surname ? 0 : 1;
      const spot = letters.get(letter);
      letters.set(letter, { x: Math.max(spot?.x ?? 0, x - origin.left), y: Math.max(spot?.y ?? 0, y - origin.top) });
      dots.push({
        x: x - origin.left,
        y: y - origin.top,
        r: side / 2,
        square: true,
        color: LIGHT,
        agent,
        start: writtenAt(letter) + rand() * 70,
        flight: 240 + rand() * 180,
        from: { x: 0, y: 0 },
        curl: (rand() - 0.5) * 40,
      });
    });
    letters.forEach(({ x, y }, letter) => paths[letter < surname ? 0 : 1].to(writtenAt(letter), x + 4, y + 6));

    // Figma lines the role up with the name.
    const roleX = roleBox.x + roleBox.w + 6;
    const roleY = roleBox.y + roleBox.h * 0.6;
    figma
      .to(ROLE_DROP, roleX + drift, roleY)
      .hold(ROLE_DRAG)
      .to(ROLE_SET, roleX, roleY)
      .hold(ROLE_SET + 120);

    // Claude writes the summary a word at a time.
    const summaryEnd = SUMMARY_START + words.length * WORD;
    claude.hold(SUMMARY_START - 260);
    wordBoxes.forEach((word, i) => {
      claude.to(SUMMARY_START + i * WORD, word.x + word.w + 4, word.y + word.h * 0.7, linear);
    });

    // Codex and Figma share the links.
    codex.hold(LINKS_START - 420);
    linkBoxes.forEach((link, i) => {
      const t = LINKS_START + i * LINK_GAP;
      paths[i % 2 ? 2 : 1].to(t, link.x + link.w * 0.6, link.y + link.h * 0.6).hold(t + 60);
    });

    // Then all three drop in whatever else is on screen.
    const blocksStart = Math.max(summaryEnd, LINKS_START + links.length * LINK_GAP) + 60;
    const onScreen = blocks.map(inRoot).filter((block) => block.y < size.h - 40);
    onScreen.forEach((block, i) => {
      const t = blocksStart + i * BLOCK_GAP;
      paths[i % 3].to(t, block.x + block.w * [0.3, 0.9, 0.6][i % 3], block.y + Math.min(block.h * 0.7, 60)).hold(t + 60);
    });

    const leave = blocksStart + onScreen.length * BLOCK_GAP + 120;
    claude.hold(leave).to(leave + 620, -140, size.h * 0.4);
    codex.hold(leave).to(leave + 620, size.w + 60, size.h * 0.55);
    figma.hold(leave).to(leave + 620, size.w * 0.72, -60);
    end = leave + 700;

    dots.forEach((dot) => {
      const at = paths[dot.agent].at(dot.start);
      dot.from = { x: at.x + (rand() - 0.5) * 30, y: at.y + (rand() - 0.5) * 30 };
    });

    const show = (el: HTMLElement, agent?: number) => () => {
      el.dataset.on = "";
      if (agent !== undefined) el.dataset.by = AGENTS[agent];
    };
    events = [
      { t: FRAME, run: show(frame) },
      { t: DISC, run: show(avatar) },
      { t: ROLE_DROP, run: show(role, 2) },
      { t: ROLE_SET - 60, run: show(guide) },
      { t: ROLE_SET + 360, run: () => delete guide.dataset.on },
      { t: ROLE_SET + 360, run: () => delete role.dataset.by },
      ...words.map((word, i) => ({ t: SUMMARY_START + i * WORD, run: show(word) })),
      ...links.flatMap((link, i) => [
        { t: LINKS_START + i * LINK_GAP, run: show(link, i % 2 ? 2 : 1) },
        { t: LINKS_START + i * LINK_GAP + 360, run: () => delete link.dataset.by },
      ]),
      ...blocks.flatMap((block, i) =>
        i < onScreen.length
          ? [
              { t: blocksStart + i * BLOCK_GAP, run: show(block, i % 3) },
              { t: blocksStart + i * BLOCK_GAP + 300, run: () => delete block.dataset.by },
            ]
          : [{ t: leave, run: show(block) }],
      ),
      { t: leave, run: () => delete frame.dataset.on },
    ].sort((a, b) => a.t - b.t);
    guide.style.left = `${roleBox.x - 0.5}px`;
  };

  const trace = (x: number, y: number, r: number, square: boolean) => {
    if (square) return ctx.rect(x - r, y - r, r * 2, r * 2);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };

  // The name is real text by now, so only the avatar is left to draw.
  const drawFinished = () => {
    ctx.clearRect(0, 0, size.w, size.h);
    for (const dot of dots) {
      if (dot.square) continue;
      ctx.fillStyle = blend(LIGHT, dot.color, glide(color));
      ctx.beginPath();
      trace(dot.x, dot.y, dot.r, false);
      ctx.fill();
    }
  };

  const drawBuilding = () => {
    ctx.clearRect(0, 0, size.w, size.h);
    // One path per colour, so thousands of dots stay cheap to fill.
    const buckets: number[][] = tints.flatMap((shades) => shades.map(() => []));
    for (const dot of dots) {
      if (time < dot.start) continue;
      const u = clamp((time - dot.start) / dot.flight);
      const landed = clamp((time - dot.start - dot.flight) / FADE);
      const e = settle(u);
      const dx = dot.x - dot.from.x;
      const dy = dot.y - dot.from.y;
      const length = Math.hypot(dx, dy) || 1;
      const bend = (Math.sin(Math.PI * e) * dot.curl) / length;
      // Letters land as separate blocks, then close up into the type.
      const r = dot.square ? dot.r * (0.78 + 0.22 * landed) : dot.r + (1 - u) * 0.6;
      buckets[((dot.square ? AGENTS.length : 0) + dot.agent) * 9 + Math.round(landed * 8)].push(
        dot.from.x + dx * e - dy * bend,
        dot.from.y + dy * e + dx * bend,
        r,
      );
    }
    buckets.forEach((bucket, i) => {
      if (!bucket.length) return;
      ctx.fillStyle = tints[Math.floor(i / 9)][i % 9];
      ctx.beginPath();
      const square = i >= AGENTS.length * 9;
      for (let j = 0; j < bucket.length; j += 3) trace(bucket[j], bucket[j + 1], bucket[j + 2], square);
      ctx.fill();
    });
  };

  const clearMarks = () =>
    [frame, guide, avatar, role, ...words, ...links, ...blocks].forEach((el) => {
      delete el.dataset.on;
      delete el.dataset.by;
    });

  const finish = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    playing = false;
    root.dataset.state = "done";
    role.style.transform = "";
    avatar.style.transform = "";
    clearMarks();
    drawFinished();
  };

  const tick = (now: number) => {
    // Capped, so a tab left in the background picks up where it was.
    time += Math.min(50, now - last);
    last = now;
    while (events.length && events[0].t <= time) events.shift()!.run();
    if (time >= end) return finish();

    cursors.forEach((cursor, i) => {
      const { x, y } = paths[i].at(time);
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      // Near the right edge the label swings to the other side of the pointer.
      cursor.toggleAttribute("data-flip", x > size.w - 90);
    });
    const drag = glide(clamp((time - FRAME) / FRAME_DRAG));
    frame.style.transform = `translate(${box.x}px, ${box.y}px)`;
    frame.style.width = `${box.w * drag}px`;
    frame.style.height = `${box.h * drag}px`;
    avatar.style.transform = `scale(${glide(clamp((time - DISC) / DISC_DRAG))})`;
    role.style.transform = `translateX(${drift * (1 - glide(clamp((time - ROLE_DRAG) / (ROLE_SET - ROLE_DRAG))))}px)`;
    drawBuilding();
    raf = requestAnimationFrame(tick);
  };

  const play = () => {
    cancelAnimationFrame(raf);
    color = 0;
    avatar.style.transform = "";
    clearMarks();
    measure();
    readColors();
    plan();
    if (calm.matches) return finish();
    root.dataset.state = "build";
    playing = true;
    time = 0;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  // Under the pointer, the avatar eases into the photo's own colours.
  const tint = (now: number) => {
    raf = 0;
    if (playing) return;
    const step = Math.min(50, now - last) / COLOR_MS;
    last = now;
    color = clamp(color + (over ? step : -step));
    drawFinished();
    if (color !== (over ? 1 : 0)) raf = requestAnimationFrame(tint);
  };
  const hover = (event: PointerEvent) => {
    over = event.type === "pointerenter";
    if (playing || raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tint);
  };

  const skip = () => playing && finish();
  const relayout = () => {
    if (root.clientWidth === size.w && canvas.clientHeight === size.h) return;
    if (playing) finish();
    measure();
    plan();
    drawFinished();
  };

  const resizes = new ResizeObserver(relayout);
  const themes = new MutationObserver(readColors);
  const skipOn = ["pointerdown", "keydown", "wheel", "touchmove"] as const;

  play();
  resizes.observe(root);
  themes.observe(document.documentElement, { attributeFilter: ["class"] });
  avatar.addEventListener("pointerenter", hover);
  avatar.addEventListener("pointerleave", hover);
  skipOn.forEach((type) => window.addEventListener(type, skip, { passive: true }));

  return {
    play,
    destroy() {
      cancelAnimationFrame(raf);
      resizes.disconnect();
      themes.disconnect();
      avatar.removeEventListener("pointerenter", hover);
      avatar.removeEventListener("pointerleave", hover);
      skipOn.forEach((type) => window.removeEventListener(type, skip));
    },
  };
}
