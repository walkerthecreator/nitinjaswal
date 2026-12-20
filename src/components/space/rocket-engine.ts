import { animate, createTimeline, onScroll, stagger, svg, type JSAnimation } from "animejs";

// Line-drawn liquid rocket engine. Geometry is laid out along the x axis (injector at 0,
// nozzle exit at NOZZLE_EXIT_X) and every ring is drawn as an ellipse squashed by RING_RATIO.

type Orientation = "h" | "v";
type Rotor = { id: string; update: (el: Element, angle: number) => void };

export type EngineTelemetry = { progress: number; pressure: number; thrust: number };
export type EngineCallbacks = {
  onStage?: (stage: number) => void;
  onTelemetry?: (telemetry: EngineTelemetry) => void;
};

const RING_RATIO = 0.3;
const NOZZLE_EXIT_X = 722;
const ENGINE_CENTER_X = NOZZLE_EXIT_X / 2;
const NOZZLE_SPLIT_X = 434;
const VEHICLE_RADIUS = 214;
const VEHICLE_TOP_X = -1500;
const ORIENTATION_ANGLE: Record<Orientation, number> = { h: -9, v: 90 };
const STAGE_THRESHOLDS = [0, 0.04, 0.5];

const round = (n: number) => +n.toFixed(1);
const toRad = (deg: number) => (deg * Math.PI) / 180;
const cosDeg = (deg: number) => Math.cos(toRad(deg));
const sinDeg = (deg: number) => Math.sin(toRad(deg));

const ringPoint = (x: number, r: number, deg: number, ox = 0, oy = 0): [number, number] => [
  round(x + ox + r * RING_RATIO * cosDeg(deg)),
  round(oy - r * sinDeg(deg)),
];
const ringOffset = (r: number, deg: number): [number, number] => [
  round(r * RING_RATIO * cosDeg(deg)),
  round(-r * sinDeg(deg)),
];

let rotors: Rotor[] = [];
let rotorCount = 0;

function rotor(tag: string, className: string, update: Rotor["update"]) {
  const id = `re-r${rotorCount++}`;
  rotors.push({ id, update });
  return `<${tag} id="${id}" class="${className}"/>`;
}

function cylinderPath(x0: number, x1: number, r: number) {
  const rx = round(r * RING_RATIO);
  return `M${round(x0)} ${round(-r)} H${round(x1)} A${rx} ${round(r)} 0 0 1 ${round(x1)} ${round(r)} H${round(x0)} A${rx} ${round(r)} 0 0 1 ${round(x0)} ${round(-r)} Z`;
}

function frontArc(x: number, r: number, className = "re-s") {
  return `<path class="${className}" d="M${round(x)} ${round(-r)} A${round(r * RING_RATIO)} ${round(r)} 0 0 0 ${round(x)} ${round(r)}"/>`;
}

function cylinder(x0: number, x1: number, r: number, className = "re-s") {
  return `<path class="${className} re-fill" d="${cylinderPath(x0, x1, r)}"/>` + frontArc(x1, r, className);
}

function ellipse(x: number, r: number, className = "re-s", filled = false, ox = 0, oy = 0) {
  return `<ellipse class="${className}${filled ? " re-fill" : ""}" cx="${round(x + ox)}" cy="${round(oy)}" rx="${round(r * RING_RATIO)}" ry="${round(r)}"/>`;
}

function band(x: number, r: number, className = "re-d") {
  return `<path class="${className}" d="M${round(x)} ${round(-r)} A${round(r * RING_RATIO)} ${round(r)} 0 0 1 ${round(x)} ${round(r)}"/>`;
}

function seam(x0: number, x1: number, r: number, deg: number, className = "re-d") {
  const [ax, ay] = ringPoint(x0, r, deg);
  const [bx, by] = ringPoint(x1, r, deg);
  return `<path class="${className}" d="M${ax} ${ay} L${bx} ${by}"/>`;
}

function seams(x0: number, x1: number, r: number, from: number, to: number, step: number, className = "re-d") {
  let out = "";
  for (let deg = from; deg <= to + 1e-6; deg += step) {
    if (cosDeg(deg) > 0.04) out += seam(x0, x1, r, deg, className);
  }
  return out;
}

function frustum(x0: number, r0: number, x1: number, r1: number, className = "re-s") {
  const d = `M${round(x0)} ${round(-r0)} L${round(x1)} ${round(-r1)} A${round(r1 * RING_RATIO)} ${round(r1)} 0 0 1 ${round(x1)} ${round(r1)} L${round(x0)} ${round(r0)} A${round(r0 * RING_RATIO)} ${round(r0)} 0 0 1 ${round(x0)} ${round(-r0)} Z`;
  return `<path class="${className} re-fill" d="${d}"/>`;
}

// Convex hull (monotone chain) as a closed path; used for smooth solids of revolution.
function hullPath(points: [number, number][]) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (pts: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of pts) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  const hull = [...half(sorted), ...half([...sorted].reverse())];
  return "M" + hull.map(([x, y]) => `${x} ${y}`).join(" L") + " Z";
}

function bolts(x: number, r: number, count: number, size = 3) {
  let out = "";
  for (let i = 0; i < count; i++) {
    const [cx, cy] = ringPoint(x, r, (i * 360) / count);
    out += `<ellipse class="re-s re-fill" cx="${cx}" cy="${cy}" rx="${round(size * RING_RATIO + 0.6)}" ry="${size}"/>`;
  }
  return out;
}

function block(x0: number, x1: number, r: number, deg: number, spread: number, height: number) {
  const a = deg - spread / 2;
  const b = deg + spread / 2;
  const outer = r + height;
  const top = (x: number, d: number) => ringPoint(x, outer, d).join(" ");
  const base = (x: number, d: number) => ringPoint(x, r, d).join(" ");
  const side = cosDeg(a) > cosDeg(b) ? a : b;
  return (
    `<path class="re-s re-fill" d="M${base(x0, side)} L${base(x1, side)} L${top(x1, side)} L${top(x0, side)} Z"/>` +
    `<path class="re-s re-fill" d="M${base(x1, a)} L${base(x1, b)} L${top(x1, b)} L${top(x1, a)} Z"/>` +
    `<path class="re-s re-fill" d="M${top(x0, a)} L${top(x1, a)} L${top(x1, b)} L${top(x0, b)} Z"/>`
  );
}

function mount(r: number, deg: number, content: string) {
  const [x, y] = ringOffset(r, deg);
  return `<g transform="translate(${x} ${y})">${content}</g>`;
}

function impellerPath(x: number, ox: number, oy: number, count: number, outer: number, inner: number, offset: number, blade = 0.13) {
  const pitch = 360 / count;
  let d = "";
  for (let i = 0; i < count; i++) {
    const base = offset + i * pitch;
    for (const [r, f] of [
      [outer, -0.27],
      [inner, -blade],
      [inner, blade],
      [outer, 0.27],
    ]) {
      const [px, py] = ringPoint(x, r, base + f * pitch, ox, oy);
      d += `${d ? "L" : "M"}${px} ${py}`;
    }
  }
  return d + "Z";
}

function impeller(
  x: number,
  count: number,
  outer: number,
  inner: number,
  speed: number,
  options: { ox?: number; oy?: number; hub?: number; offset?: number; blade?: number } = {},
) {
  const { ox = 0, oy = 0, hub = outer * 0.32, offset = 0, blade } = options;
  let out = rotor("path", "re-s re-fill", (el, angle) =>
    el.setAttribute("d", impellerPath(x, ox, oy, count, outer, inner, offset + angle * speed, blade)),
  );
  out += ellipse(x, outer * 0.84, "re-d", false, ox, oy);
  out += ellipse(x, hub, "re-s", true, ox, oy);
  out += rotor("path", "re-s", (el, angle) => {
    const [ax, ay] = ringPoint(x, hub * 0.3, offset + angle * speed, ox, oy);
    const [bx, by] = ringPoint(x, outer * 0.8, offset + angle * speed, ox, oy);
    el.setAttribute("d", `M${ax} ${ay} L${bx} ${by}`);
  });
  return out;
}

const NOZZLE_STATIONS = [352, 372, 398, 434, 474, 518, 566, 616, 668, NOZZLE_EXIT_X];
const nozzleRadius = (x: number) => {
  const t = (x - 352) / (NOZZLE_EXIT_X - 352);
  return 60 + 110 * (1 - Math.pow(1 - t, 2.1));
};

function drawEngine(): [string, string] {
  let front = "";
  let back = "";

  front += cylinder(0, 22, 34) + band(11, 34);
  front += block(-6, 22, 34, 90, 30, 8);
  front += frustum(22, 40, 76, 100);
  for (let deg = -75; deg <= 75; deg += 30) {
    const [ax, ay] = ringPoint(24, 40, deg);
    const [bx, by] = ringPoint(74, 98, deg + 15);
    const [cx, cy] = ringPoint(74, 98, deg - 15);
    front += `<path class="re-d" d="M${bx} ${by} L${ax} ${ay} L${cx} ${cy}"/>`;
  }
  for (const deg of [74, -80]) {
    front += mount(108, deg, cylinder(30, 150, 8) + band(44, 8) + cylinder(150, 196, 3.6) + ellipse(196, 6, "re-s", true));
  }
  front += frustum(76, 64, 112, 118) + band(94, 92);
  front += cylinder(112, 140, 120) + band(120, 120) + bolts(140, 115, 22, 2.6);
  front += cylinder(140, 302, 110);
  front += band(156, 110) + band(286, 110);
  front += seams(160, 284, 110, -84, 84, 12);
  front += cylinder(292, 306, 116) + bolts(306, 112, 18, 2.2);
  front += block(180, 214, 110, -12, 10, 8);
  front += frustum(306, 110, 352, 60) + band(352, 60, "re-s");

  let turbopump = cylinder(96, 252, 34);
  turbopump += band(108, 34) + band(160, 34) + band(236, 34);
  turbopump += block(118, 152, 34, 60, 50, 10);
  turbopump += cylinder(160, 176, 38) + bolts(176, 36, 10, 1.6);
  turbopump += ellipse(252, 30, "re-d");
  turbopump += ellipse(252, 27, "re-cutline");
  turbopump += impeller(252, 30, 12, 25, 3.2, { hub: 5, blade: 0.06 });
  front += mount(166, 34, turbopump);

  let gearbox = cylinder(112, 214, 54) + band(124, 54) + band(202, 54) + bolts(214, 51, 14, 1.6);
  gearbox += ellipse(214, 48, "re-cutline");
  const [driveX, driveY] = ringOffset(15.5, 90);
  const [idlerX, idlerY] = ringOffset(28, 270);
  gearbox += impeller(214, 16, 24, 30.5, 1.6, { ox: driveX, oy: driveY, hub: 6 });
  gearbox += impeller(214, 10, 13.5, 20, (-1.6 * 16) / 10, { ox: idlerX, oy: idlerY, hub: 4.5, offset: 18 });
  front += mount(150, -32, gearbox);

  front += mount(126, -74, frustum(146, 8, 160, 16) + cylinder(160, 232, 16) + band(176, 16) + frustum(232, 16, 246, 9));

  for (let i = 0; i < NOZZLE_STATIONS.length - 1; i++) {
    const x0 = NOZZLE_STATIONS[i];
    const x1 = NOZZLE_STATIONS[i + 1];
    let section = frustum(x0, nozzleRadius(x0), x1, nozzleRadius(x1));
    for (let deg = -84; deg <= 84; deg += 7) {
      const [ax, ay] = ringPoint(x0, nozzleRadius(x0), deg);
      const [bx, by] = ringPoint(x1, nozzleRadius(x1), deg);
      section += `<path class="re-d" d="M${ax} ${ay} L${bx} ${by}"/>`;
    }
    if (x1 <= NOZZLE_SPLIT_X) front += section;
    else back += section;
  }
  front += cylinder(398, 410, nozzleRadius(404) + 8) + band(404, nozzleRadius(404) + 8);
  for (const x of [480, 566, 650]) back += cylinder(x, x + 6, nozzleRadius(x + 3) + 3);
  back += cylinder(NOZZLE_EXIT_X - 6, NOZZLE_EXIT_X, nozzleRadius(NOZZLE_EXIT_X) + 3);
  back += ellipse(NOZZLE_EXIT_X, nozzleRadius(NOZZLE_EXIT_X) - 4, "re-s", true);
  for (let deg = 112; deg <= 248; deg += 12) {
    const [ax, ay] = ringPoint(372, 60, deg);
    const [bx, by] = ringPoint(NOZZLE_EXIT_X, nozzleRadius(NOZZLE_EXIT_X) - 6, deg);
    back += `<path class="re-d" d="M${ax} ${ay} L${bx} ${by}"/>`;
  }
  back += ellipse(372, 60) + ellipse(372, 46, "re-d");

  front += mount(192, 30, cylinder(244, NOZZLE_SPLIT_X, 13) + band(270, 13));
  back += mount(
    192,
    30,
    cylinder(NOZZLE_SPLIT_X - 2, 680, 13) + band(520, 13) + frustum(680, 13, 706, 21) + ellipse(706, 17, "re-d"),
  );

  return [front, back];
}

function fairing(x0: number, x1: number, r: number, deg: number, spread: number) {
  let out = block(x0, x1, r, deg, spread, 7);
  const outer = r + 7;
  for (let i = 1; i < 4; i++) {
    const x = x0 + ((x1 - x0) * i) / 4;
    const a = ringPoint(x, outer, deg - spread / 2);
    const b = ringPoint(x, outer, deg + spread / 2);
    out += `<path class="re-d" d="M${a[0]} ${a[1]} L${b[0]} ${b[1]}"/>`;
  }
  for (let i = 1; i < 3; i++) out += seam(x0, x1, outer, deg - spread / 2 + (spread * i) / 3);
  return out;
}

function drawVehicle() {
  const r = VEHICLE_RADIUS;
  const sections: string[] = [];
  const noseBase = -1110;
  const noseLength = noseBase - VEHICLE_TOP_X;
  // Starship-style bullet nose: a power-series profile that rounds smoothly into its tip.
  const noseRadius = (t: number) => Math.max(1, r * Math.pow(t, 0.55));
  const noseX = (t: number) => VEHICLE_TOP_X + noseLength * t;

  // The silhouette is the convex hull of the nose's rings, so it reads as one smooth shell
  // instead of a stack of ring outlines.
  const shell: [number, number][] = [];
  // Sampled more densely toward the tip, where the profile curves fastest.
  for (let i = 0; i <= 40; i++) {
    const t = Math.pow(i / 40, 2);
    for (let deg = 0; deg < 360; deg += 10) shell.push(ringPoint(noseX(t), noseRadius(t), deg));
  }
  let nose = `<path class="re-s re-fill" d="${hullPath(shell)}"/>`;
  let noseSeam = "";
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const [x, y] = ringPoint(noseX(t), noseRadius(t), 8);
    noseSeam += `${i ? "L" : "M"}${x} ${y}`;
  }
  nose += `<path class="re-d" d="${noseSeam}"/>`;
  for (const t of [0.5, 0.78]) nose += band(noseX(t), noseRadius(t));
  nose += frontArc(noseBase, r) + bolts(noseBase, r - 6, 24, 2.2);

  // Forward flaps: swept panels hugging both flanks, their outer edge following the nose's slope.
  const reach = r * 0.17;
  for (const side of [-1, 1]) {
    const pts = [
      [noseX(0.36), noseRadius(0.36)],
      [noseX(0.74), noseRadius(0.74)],
      [noseX(0.72), noseRadius(0.72) + reach],
      [noseX(0.52), noseRadius(0.52) + reach],
    ];
    nose += `<path class="re-s re-fill" d="M${pts.map(([x, y]) => `${round(x)} ${round(side * y)}`).join(" L")} Z"/>`;
    nose += `<path class="re-d" d="M${round(noseX(0.5))} ${round(side * (noseRadius(0.5) + reach * 0.45))} L${round(noseX(0.71))} ${round(side * (noseRadius(0.71) + reach * 0.45))}"/>`;
  }
  sections.push(nose);

  let upper = cylinder(-1110, -840, r);
  for (const x of [-1094, -1000, -910, -852]) upper += band(x, r);
  upper += seam(-1094, -852, r, 32) + seam(-1094, -852, r, -32) + block(-1070, -870, r, 78, 4, 5);
  sections.push(upper);

  let interstage = cylinder(-840, -690, r) + band(-826, r) + band(-704, r) + seams(-780, -716, r, -80, 80, 20);
  for (const deg of [42, -42]) interstage += fairing(-834, -790, r, deg, 20);
  sections.push(interstage);

  let booster = cylinder(-690, NOZZLE_SPLIT_X, r);
  for (let x = -670; x <= 240; x += 130) booster += band(x, r);
  booster += seam(-670, 300, r, 14) + seam(-670, 300, r, -14);
  booster += block(-670, 300, r, 76, 4, 6);
  booster += band(320, r, "re-s") + seams(330, NOZZLE_SPLIT_X - 8, r, -80, 80, 16);
  for (const deg of [44, -44]) {
    booster += block(-60, NOZZLE_SPLIT_X - 6, r, deg, 9, 10);
    const a = ringPoint(-40, r + 10, deg);
    const b = ringPoint(NOZZLE_SPLIT_X - 30, r + 10, deg);
    booster += `<path class="re-d" d="M${a[0]} ${a[1]} L${b[0]} ${b[1]}"/>`;
  }
  booster += ellipse(NOZZLE_SPLIT_X, r - 10, "re-d") + bolts(NOZZLE_SPLIT_X, r - 18, 28, 2.2);
  booster += ellipse(NOZZLE_SPLIT_X, nozzleRadius(NOZZLE_SPLIT_X) + 14, "re-s", true) + ellipse(NOZZLE_SPLIT_X, nozzleRadius(NOZZLE_SPLIT_X) + 6, "re-d");
  sections.push(booster);

  return sections.map((section, i) => `<g class="re-sec" data-i="${i}">${section}</g>`).join("");
}

function drawExhaust() {
  let lines = "";
  let dashes = "";
  for (let deg = 0; deg < 360; deg += 30) {
    const [ax, ay] = ringPoint(NOZZLE_EXIT_X + 8, 150, deg);
    const [bx, by] = ringPoint(NOZZLE_EXIT_X + 620, 30, deg);
    const d = `M${ax} ${ay} L${bx} ${by}`;
    lines += `<path class="re-x" d="${d}"/>`;
    dashes += `<path class="re-xd" d="${d}"/>`;
  }
  const shocks = [
    [NOZZLE_EXIT_X + 80, 128],
    [NOZZLE_EXIT_X + 180, 104],
    [NOZZLE_EXIT_X + 280, 82],
    [NOZZLE_EXIT_X + 380, 62],
    [NOZZLE_EXIT_X + 480, 46],
  ]
    .map(([x, r]) => ellipse(x, r, "re-x re-shock"))
    .join("");
  return `<g class="re-exhaust">${lines}${shocks}<g class="re-flow">${dashes}</g></g>`;
}

function buildEngineSvg(orientation: Orientation) {
  rotors = [];
  rotorCount = 0;
  const [front, back] = drawEngine();
  const guides =
    `<path class="re-c" d="M-60 0 H${NOZZLE_EXIT_X + 80}" stroke-dasharray="6 8"/>` +
    ellipse(-20, 150, "re-c") +
    ellipse(ENGINE_CENTER_X, 230, "re-c") +
    ellipse(NOZZLE_EXIT_X + 20, 210, "re-c");

  return {
    rotors: rotors.slice(),
    html: `
<svg class="re-svg" xmlns="http://www.w3.org/2000/svg" fill="none" role="img"
  aria-label="Line drawing of a liquid rocket engine with a turning turbopump and gearbox. As you scroll it draws itself, stands upright, a launch vehicle lowers over it, it ignites and lifts off.">
  <g class="re-world">
    <g class="re-cam"><g class="re-orient" transform="rotate(${ORIENTATION_ANGLE[orientation]}) translate(${-ENGINE_CENTER_X} 0)">
      <g class="re-guides">${guides}</g>
      <g class="re-recoil">
        <g class="re-exhaust-wrap">${drawExhaust()}</g>
        <g class="re-shake">
          <g class="re-eng">${front}</g>
          <g class="re-body">${drawVehicle()}</g>
          <g class="re-eng">${back}</g>
        </g>
      </g>
    </g></g>
  </g>
</svg>`,
  };
}

export function mountRocketEngine(section: HTMLElement, container: HTMLElement, callbacks: EngineCallbacks = {}) {
  const desktop = window.matchMedia("(min-width: 768px)");
  let teardown = createScene(section, container, desktop.matches ? "h" : "v", callbacks);
  const onChange = () => {
    teardown();
    teardown = createScene(section, container, desktop.matches ? "h" : "v", callbacks);
  };
  desktop.addEventListener("change", onChange);

  return () => {
    desktop.removeEventListener("change", onChange);
    teardown();
  };
}

function createScene(section: HTMLElement, container: HTMLElement, orientation: Orientation, callbacks: EngineCallbacks) {
  const built = buildEngineSvg(orientation);
  container.innerHTML = built.html;

  const root = container.querySelector("svg")!;
  const one = (selector: string) => root.querySelector(selector) as SVGGraphicsElement;
  const all = (selector: string) => Array.from(root.querySelectorAll<SVGGeometryElement>(selector));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const spinning = built.rotors.map((r) => ({ el: root.getElementById(r.id), update: r.update }));
  let rotorAngle = 0;
  const updateRotors = () => spinning.forEach((r) => r.update(r.el, rotorAngle));
  updateRotors();

  // Frame the engine alone; the vehicle and exhaust are far larger and would shrink it.
  const framedOut = [one(".re-body"), one(".re-exhaust-wrap")];
  framedOut.forEach((el) => (el.style.display = "none"));
  const bounds = one(".re-world").getBBox();
  framedOut.forEach((el) => (el.style.display = ""));
  const pad = orientation === "h" ? [60, 50] : [40, 40];
  root.setAttribute(
    "viewBox",
    `${round(bounds.x - pad[0])} ${round(bounds.y - pad[1])} ${round(bounds.width + pad[0] * 2)} ${round(bounds.height + pad[1] * 2)}`,
  );

  const length = 1000;
  const standUpAt = 0;
  const vehicleAt = 70;
  const ignitionAt = 380;
  const liftoffAt = 500;
  const viewBox = root.viewBox.baseVal;
  const stackBottom = NOZZLE_EXIT_X + 40;
  const stackScale = (viewBox.height * 0.9) / (stackBottom - VEHICLE_TOP_X);
  const stackCenter = (VEHICLE_TOP_X + stackBottom) / 2 - ENGINE_CENTER_X;
  const upright = {
    rotate: orientation === "h" ? 90 - ORIENTATION_ANGLE.h : 0,
    scale: stackScale,
    x: viewBox.x + viewBox.width / 2,
    y: viewBox.y + viewBox.height / 2 - stackScale * stackCenter,
  };

  let onProgress = () => {};
  const scroll = createTimeline({
    defaults: { ease: "linear" },
    onUpdate: () => onProgress(),
    autoplay: onScroll({
      target: section,
      enter: { target: "top", container: "top" },
      leave: { target: "bottom", container: "bottom" },
      sync: 0.15,
    }),
  });

  const engineStrokes = all(".re-eng .re-s, .re-eng .re-d, .re-eng .re-cutline");
  const intro = createTimeline({ autoplay: true, delay: reducedMotion ? 0 : 250 });
  intro
    .add(
      svg.createDrawable(all(".re-c")),
      { draw: ["0 0", "0 1", "1 1"], duration: reducedMotion ? 0 : 2600, delay: stagger(reducedMotion ? 0 : 140), ease: "inOut(3)" },
      0,
    )
    .add(
      svg.createDrawable(engineStrokes),
      {
        draw: ["0 0", "0 1"],
        duration: reducedMotion ? 0 : 1100,
        delay: stagger(reducedMotion ? 0 : 1900 / engineStrokes.length),
        ease: "inOut(2)",
      },
      reducedMotion ? 0 : 120,
    );

  scroll.add(
    one(".re-cam"),
    {
      rotate: [0, upright.rotate],
      scale: [1, upright.scale],
      translateX: [0, upright.x],
      translateY: [0, upright.y],
      duration: 110,
      ease: "inOut(3)",
    },
    standUpAt,
  );
  scroll.add(one(".re-body"), { opacity: [0, 1], duration: 10 }, vehicleAt);
  all(".re-sec")
    .reverse()
    .forEach((el, i) => scroll.add(el, { x: [-1100 - i * 180, 0], duration: 100, ease: "out(3)" }, vehicleAt + i * 26));
  scroll.add(svg.createDrawable(all(".re-body .re-s, .re-body .re-d")), { draw: ["0 0", "0 1"], duration: 140, delay: stagger(0.12) }, vehicleAt);
  scroll
    .add(svg.createDrawable(all(".re-exhaust .re-x")), { draw: ["0 0", "0 1"], duration: 90, delay: stagger(4), ease: "out(2)" }, ignitionAt)
    .add(all(".re-xd"), { opacity: [0, 0.9], duration: 40 }, ignitionAt + 50);
  scroll
    .add(one(".re-exhaust"), { scaleX: [1, 1.6], duration: 120, ease: "out(2)" }, liftoffAt)
    .add(one(".re-cam"), { translateY: [upright.y, upright.y - viewBox.height * 1.05], duration: 400, ease: "in(2)" }, liftoffAt);

  const firingLoops: JSAnimation[] = reducedMotion
    ? []
    : [
        animate(all(".re-xd"), { strokeDashoffset: [0, -88], duration: 380, loop: true, ease: "linear", autoplay: false }),
        animate(one(".re-shake"), { y: [-0.8, 0.8], duration: 46, loop: true, alternate: true, autoplay: false }),
        animate(all(".re-shock"), { opacity: [0.35, 1], duration: 120, loop: true, alternate: true, delay: stagger(40), autoplay: false }),
      ];

  let rotorSpeed = 0.4;
  let frame = 0;
  let lastTime = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    rotorAngle = (rotorAngle + dt * rotorSpeed * 60) % 36000;
    updateRotors();
    frame = requestAnimationFrame(tick);
  };
  if (!reducedMotion) frame = requestAnimationFrame(tick);

  let stage = -1;
  let firing = false;
  onProgress = () => {
    const progress = scroll.progress;
    const nextStage = STAGE_THRESHOLDS.filter((t) => progress >= t).length - 1;
    if (nextStage !== stage) {
      stage = nextStage;
      callbacks.onStage?.(stage);
    }

    const isFiring = progress >= (ignitionAt + 30) / length;
    if (isFiring !== firing) {
      firing = isFiring;
      firingLoops.forEach((loop) => (isFiring ? loop.play() : loop.pause()));
    }

    const spoolUp = Math.min(1, Math.max(0, (progress - ignitionAt / length) / ((liftoffAt - ignitionAt) / length)));
    const climb = Math.min(1, Math.max(0, (progress - liftoffAt / length) / (100 / length)));
    rotorSpeed = 0.4 + spoolUp * 1.6 + climb * 2.4;
    callbacks.onTelemetry?.({
      progress,
      pressure: Math.round(spoolUp * 97),
      thrust: Math.round(spoolUp * 180 + climb * 665),
    });
  };
  onProgress();

  return () => {
    cancelAnimationFrame(frame);
    intro.revert();
    firingLoops.forEach((loop) => loop.revert());
    scroll.revert();
    container.innerHTML = "";
  };
}
