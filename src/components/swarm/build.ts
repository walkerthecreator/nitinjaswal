import { GLYPH_ROWS, textCols, textPixels } from "./font";
import { COLS, ROWS, toneAt } from "./portrait";

// The opening: Claude, Codex and Figma arrive as cursors and put the first screen together, dot by
// dot. Everything is planned up front as a function of time, so skipping is just jumping to the end.

export const AGENTS = ["claude", "codex", "figma"] as const;
export type Agent = (typeof AGENTS)[number];

const NAME = "NITIN JASWAL";
// Each pixel of the name is four square blocks on the portrait's grid.
const NAME_COLS = textCols(NAME) * 2;
const NAME_TOP = ROWS + 8;
export const SCREEN_ROWS = NAME_TOP + GLYPH_ROWS * 2;
export const SCREEN_COLS = NAME_COLS;

const SCAN_START = 760;
const SCAN_PASS = 560;
const PASSES = 3;
const STEP_DOWN = 90;
const SCAN_END = SCAN_START + SCAN_PASS * PASSES;
const NAME_START = SCAN_END + 160;
const LETTER = 105;
const ROLE_DROP = NAME_START + 420;
const ROLE_DRAG = ROLE_DROP + 180;
const ROLE_SET = ROLE_DRAG + 420;
const LINKS_START = ROLE_SET + 160;
const LINK_GAP = 140;
const FADE = 700;

type Point = { x: number; y: number };
type Ease = (u: number) => number;
type Key = Point & { t: number; ease: Ease };
type Dot = Point & {
  tone: number; // 0 to 1, or 2 for the square blocks of the name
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
  hero: HTMLElement;
  canvas: HTMLCanvasElement;
  screen: HTMLElement;
  frame: HTMLElement;
  guide: HTMLElement;
  role: HTMLElement;
  links: HTMLElement[];
  cursors: HTMLElement[];
};

type Rgb = [number, number, number];

function parseColor(value: string): Rgb {
  const [r, g, b] = value.match(/[\d.]+/g)!.map(Number);
  return [r, g, b];
}

export function createBuild(stage: Stage) {
  const { hero, canvas, screen, frame, guide, role, links, cursors } = stage;
  const ctx = canvas.getContext("2d")!;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  let dots: Dot[] = [];
  let paths: Path[] = [];
  let events: { t: number; run: () => void }[] = [];
  let end = 0;
  let pitch = 0;
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let size = { w: 0, h: 0 };
  let dark = false;
  let ink: Rgb = [0, 0, 0];
  let tints: string[][] = [];

  let playing = false;
  let time = 0;
  let last = 0;
  let raf = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, pull: 0, over: false };

  const inHero = (el: HTMLElement) => {
    const a = el.getBoundingClientRect();
    const b = hero.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  };

  const measure = () => {
    size = { w: hero.clientWidth, h: hero.clientHeight };
    box = inHero(screen);
    pitch = box.w / SCREEN_COLS;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size.w * ratio);
    canvas.height = Math.round(size.h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const readColors = () => {
    dark = document.documentElement.classList.contains("dark");
    ink = parseColor(getComputedStyle(hero).color);
    tints = cursors.map((cursor) => {
      const tint = parseColor(getComputedStyle(cursor).color);
      return Array.from({ length: 9 }, (_, i) => {
        const mix = tint.map((v, c) => Math.round(v + (ink[c] - v) * (i / 8)));
        return `rgb(${mix.join(",")})`;
      });
    });
  };

  const plan = () => {
    const rand = random(26);
    const centre = box.x + box.w / 2;
    const portraitX = centre - (COLS * pitch) / 2;
    const roleBox = inHero(role);
    const linkBoxes = links.map(inHero);
    // The role is dropped off centre, then dragged into line.
    const drift = Math.min(84, size.w * 0.16);

    const claude = new Path({ x: -90, y: size.h * 0.62 });
    const codex = new Path({ x: size.w + 40, y: size.h * 0.3 });
    const figma = new Path({ x: size.w * 0.3, y: -40 });
    paths = [claude, codex, figma];
    dots = [];

    figma.to(330, box.x, box.y).to(700, box.x + box.w, box.y + box.h);

    // Each agent takes a third of the portrait and sweeps it in three passes.
    const bandOf = [0, 1, 2];
    const rowsPerPass = ROWS / (AGENTS.length * PASSES);
    AGENTS.forEach((_, agent) => {
      for (let pass = 0; pass < PASSES; pass++) {
        const top = Math.round((bandOf[agent] * PASSES + pass) * rowsPerPass);
        const bottom = Math.round((bandOf[agent] * PASSES + pass + 1) * rowsPerPass);
        const cells: { col: number; row: number; tone: number }[] = [];
        for (let row = top; row < bottom; row++) {
          for (let col = 0; col < COLS; col++) {
            const tone = toneAt(col, row);
            if (tone >= 0) cells.push({ col, row, tone });
          }
        }
        if (!cells.length) continue;
        const left = Math.min(...cells.map((cell) => cell.col));
        const right = Math.max(...cells.map((cell) => cell.col));
        const forward = (pass + agent) % 2 === 0;
        const start = SCAN_START + pass * SCAN_PASS;
        const y = box.y + ((top + bottom) / 2) * pitch;
        const xAt = (u: number) => portraitX + (left + (right - left) * (forward ? u : 1 - u)) * pitch;
        paths[agent].to(start + (pass ? STEP_DOWN : 0), xAt(0), y).to(start + SCAN_PASS, xAt(1), y, linear);

        cells.forEach(({ col, row, tone }) => {
          const along = (col - left) / Math.max(1, right - left);
          const sweep = forward ? along : 1 - along;
          dots.push({
            x: portraitX + (col + 0.5) * pitch,
            y: box.y + (row + 0.5) * pitch,
            tone,
            agent,
            start: start + STEP_DOWN + sweep * (SCAN_PASS - STEP_DOWN) - 60 + rand() * 120,
            flight: 320 + rand() * 340,
            from: { x: 0, y: 0 },
            curl: (rand() - 0.5) * 70,
          });
        });
      }
    });

    // Claude writes the first name while Codex writes the last.
    const nameY = box.y + NAME_TOP * pitch;
    const letterX = (letter: number) => box.x + (letter * 6 + 2.5) * 2 * pitch;
    const surname = NAME.indexOf(" ") + 1;
    [...NAME].forEach((char, letter) => {
      if (char === " ") return;
      const first = letter < surname;
      const t = NAME_START + (first ? letter : letter - surname) * LETTER;
      paths[first ? 0 : 1].to(t, letterX(letter), nameY + 15 * pitch);
    });
    textPixels(NAME).forEach(({ col, row, letter }) => {
      const first = letter < surname;
      for (let block = 0; block < 4; block++) {
        dots.push({
          x: box.x + (col * 2 + (block % 2) + 0.5) * pitch,
          y: nameY + (row * 2 + (block >> 1) + 0.5) * pitch,
          tone: 2,
          agent: first ? 0 : 1,
          start: NAME_START + (first ? letter : letter - surname) * LETTER + rand() * 60,
          flight: 240 + rand() * 160,
          from: { x: 0, y: 0 },
          curl: (rand() - 0.5) * 30,
        });
      }
    });

    claude.to(NAME_START + surname * LETTER + 160, box.x - 10, nameY + 24 * pitch);

    // Figma lines the role up on the centre.
    const roleX = roleBox.x + roleBox.w + 6;
    const roleY = roleBox.y + roleBox.h * 0.6;
    figma
      .to(ROLE_DROP, roleX + drift, roleY)
      .hold(ROLE_DRAG)
      .to(ROLE_SET, roleX, roleY)
      .hold(ROLE_SET + 120);

    // The links go to whoever is free.
    const owners = [0, 2, 1, 0];
    claude.hold(LINKS_START - 200);
    codex.hold(LINKS_START - 160);
    linkBoxes.forEach((link, i) => {
      const t = LINKS_START + i * LINK_GAP;
      paths[owners[i % 4]].to(t, link.x + link.w * 0.6, link.y + link.h * 0.6).hold(t + 60);
    });
    const leave = LINKS_START + links.length * LINK_GAP + 60;
    claude.hold(leave).to(leave + 620, -140, size.h * 0.4);
    codex.hold(leave).to(leave + 620, size.w + 60, size.h * 0.55);
    figma.hold(leave).to(leave + 620, size.w * 0.72, -60);
    end = leave + 720;

    dots.forEach((dot) => {
      const at = paths[dot.agent].at(dot.start);
      dot.from = { x: at.x + (rand() - 0.5) * 30, y: at.y + (rand() - 0.5) * 30 };
    });

    const show = (el: HTMLElement, agent: number) => () => {
      el.dataset.on = "";
      el.dataset.by = AGENTS[agent];
    };
    events = [
      { t: 330, run: () => (frame.dataset.on = "") },
      { t: ROLE_DROP, run: show(role, 2) },
      { t: ROLE_SET - 60, run: () => (guide.dataset.on = "") },
      { t: ROLE_SET + 420, run: () => delete guide.dataset.on },
      { t: ROLE_SET + 420, run: () => delete role.dataset.by },
      ...links.flatMap((link, i) => [
        { t: LINKS_START + i * LINK_GAP, run: show(link, owners[i % 4]) },
        { t: LINKS_START + i * LINK_GAP + 380, run: () => delete link.dataset.by },
      ]),
      { t: leave, run: () => delete frame.dataset.on },
    ].sort((a, b) => a.t - b.t);

    return { drift };
  };

  const radius = (tone: number) => {
    if (tone > 1) return pitch * 0.4;
    const area = dark ? Math.max(0.16, tone ** 1.15) : (1 - tone) ** 0.85;
    return area < 0.07 ? 0 : pitch * 0.5 * Math.sqrt(area);
  };

  const dotTo = (x: number, y: number, r: number, square: boolean) => {
    if (square) return ctx.rect(x - r, y - r, r * 2, r * 2);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };

  const drawFinished = () => {
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.fillStyle = `rgb(${ink.join(",")})`;
    ctx.beginPath();
    const reach = 110;
    for (const dot of dots) {
      let r = radius(dot.tone);
      if (!r) continue;
      let { x, y } = dot;
      if (pointer.pull > 0.01) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance < reach) {
          const swell = (1 - distance / reach) ** 2 * 0.45 * pointer.pull;
          x += dx * swell;
          y += dy * swell;
          r *= 1 + swell;
        }
      }
      dotTo(x, y, r, dot.tone > 1);
    }
    ctx.fill();
  };

  const drawBuilding = () => {
    ctx.clearRect(0, 0, size.w, size.h);
    // One path per colour, so thousands of dots stay cheap to fill. The second half holds the squares.
    const shades = AGENTS.length * 9;
    const buckets: number[][] = Array.from({ length: shades * 2 }, () => []);
    for (const dot of dots) {
      if (time < dot.start) continue;
      const u = clamp((time - dot.start) / dot.flight);
      const landed = clamp((time - dot.start - dot.flight) / FADE);
      const full = radius(dot.tone);
      // Dots that end up blank still fly in, then shrink away.
      const r = u < 1 ? pitch * 0.42 + (full - pitch * 0.42) * u : full;
      if (r <= 0.05) continue;
      const e = settle(u);
      const dx = dot.x - dot.from.x;
      const dy = dot.y - dot.from.y;
      const length = Math.hypot(dx, dy) || 1;
      const bend = (Math.sin(Math.PI * e) * dot.curl) / length;
      buckets[(dot.tone > 1 ? shades : 0) + dot.agent * 9 + Math.round(landed * 8)].push(
        dot.from.x + dx * e - dy * bend,
        dot.from.y + dy * e + dx * bend,
        r,
      );
    }
    buckets.forEach((bucket, i) => {
      if (!bucket.length) return;
      ctx.fillStyle = tints[Math.floor((i % shades) / 9)][i % 9];
      ctx.beginPath();
      for (let j = 0; j < bucket.length; j += 3) dotTo(bucket[j], bucket[j + 1], bucket[j + 2], i >= shades);
      ctx.fill();
    });
  };

  const finish = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    playing = false;
    hero.dataset.state = "done";
    role.style.transform = "";
    [frame, guide, role, ...links].forEach((el) => {
      delete el.dataset.on;
      delete el.dataset.by;
    });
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
    const drag = glide(clamp((time - 330) / 370));
    frame.style.width = `${box.w * drag}px`;
    frame.style.height = `${box.h * drag}px`;
    role.style.transform = `translateX(${drift * (1 - glide(clamp((time - ROLE_DRAG) / (ROLE_SET - ROLE_DRAG))))}px)`;
    drawBuilding();
    raf = requestAnimationFrame(tick);
  };

  let drift = 0;

  const play = () => {
    cancelAnimationFrame(raf);
    pointer.pull = 0;
    measure();
    readColors();
    drift = plan().drift;
    if (calm.matches) return finish();
    [frame, guide, role, ...links].forEach((el) => delete el.dataset.on);
    hero.dataset.state = "build";
    playing = true;
    time = 0;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  // Once built, the dots swell under the pointer like a lens.
  const follow = () => {
    raf = 0;
    if (playing) return;
    pointer.x += (pointer.tx - pointer.x) * 0.22;
    pointer.y += (pointer.ty - pointer.y) * 0.22;
    pointer.pull += ((pointer.over ? 1 : 0) - pointer.pull) * 0.12;
    drawFinished();
    const moving = Math.hypot(pointer.tx - pointer.x, pointer.ty - pointer.y) > 0.3;
    if (moving || Math.abs((pointer.over ? 1 : 0) - pointer.pull) > 0.01) raf = requestAnimationFrame(follow);
    else if (!pointer.over) pointer.pull = 0;
  };
  const onMove = (event: PointerEvent) => {
    if (playing || calm.matches || event.pointerType !== "mouse") return;
    const rect = hero.getBoundingClientRect();
    pointer.tx = event.clientX - rect.left;
    pointer.ty = event.clientY - rect.top;
    if (!pointer.over && pointer.pull < 0.02) {
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
    }
    pointer.over = true;
    if (!raf) raf = requestAnimationFrame(follow);
  };
  const onLeave = () => {
    pointer.over = false;
    if (!playing && !raf && pointer.pull) raf = requestAnimationFrame(follow);
  };

  const skip = () => playing && finish();
  const relayout = () => {
    if (hero.clientWidth === size.w && hero.clientHeight === size.h) return;
    measure();
    if (hero.dataset.state === "build") finish();
    plan();
    drawFinished();
  };
  const recolor = () => {
    readColors();
    if (!playing) drawFinished();
  };

  const resizes = new ResizeObserver(relayout);
  const themes = new MutationObserver(recolor);
  const skipOn = ["pointerdown", "keydown", "wheel", "touchmove"] as const;

  play();
  resizes.observe(hero);
  themes.observe(document.documentElement, { attributeFilter: ["class"] });
  hero.addEventListener("pointermove", onMove);
  hero.addEventListener("pointerleave", onLeave);
  skipOn.forEach((type) => window.addEventListener(type, skip, { passive: true }));

  return {
    play,
    destroy() {
      cancelAnimationFrame(raf);
      resizes.disconnect();
      themes.disconnect();
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      skipOn.forEach((type) => window.removeEventListener(type, skip));
    },
  };
}
