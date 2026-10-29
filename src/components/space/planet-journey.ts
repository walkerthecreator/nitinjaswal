import { animate, stagger, type JSAnimation } from "animejs";

// A small rocket orbits each planet while its section is in view, then flies a transfer
// burn to the next one. Scroll position maps to a "journey" value: even integers are
// orbits, odd integers are transfers between planets.

type PlanetKind = "ringed" | "cratered" | "banded" | "beacon";
type Planet = { kind: PlanetKind; x: number; y: number; r: number; tilt: number; spin: number; orbitScale?: number };
type PathPoint = { x: number; y: number; z: number; f: number };
type Transfer = {
  pts: (PathPoint & { s: number })[];
  len: number;
  coastFrom: number;
  coastTo: number;
  d: string;
  thExit: number;
  thEnter: number;
};
type Layers = { back: SVGGElement; body: SVGGElement; labels: SVGGElement; front: SVGGElement };

const SVG_NS = "http://www.w3.org/2000/svg";
const ORBIT_TILT = -8;
const PLANET_PITCH = 24;
const EXIT_ARC = Math.PI * 0.22;
const ENTRY_ARC = Math.PI * 0.22;
const SPIRAL_SCALE = 1.3;
const SATELLITE_RING = 1.5;
const SATELLITE_SIZE = 22;
const SATELLITE_SPEED = 0.22;

const round = (n: number) => +n.toFixed(2);
const toRad = (deg: number) => (deg * Math.PI) / 180;
const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const PLANETS: Planet[] = [
  { kind: "ringed", x: 0, y: 0, r: 150, tilt: -18, spin: 9 },
  { kind: "cratered", x: 780, y: 1000, r: 122, tilt: 14, spin: 13 },
  // Wider orbit so the rocket clears the ring of stack logos.
  { kind: "banded", x: -140, y: 2040, r: 172, tilt: -7, spin: 7, orbitScale: 1.3 },
  { kind: "beacon", x: 640, y: 3060, r: 96, tilt: 6, spin: 16 },
];

const orbitRx = (p: Planet) => (p.r * 1.75 + 46) * (p.orbitScale ?? 1);
const orbitRy = (p: Planet) => orbitRx(p) * 0.5;

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key in attrs) node.setAttribute(key, String(attrs[key]));
  parent?.appendChild(node);
  return node;
}

function orbitPoint(index: number, th: number) {
  const p = PLANETS[index];
  const rx = orbitRx(p);
  const ry = orbitRy(p);
  const cos = Math.cos(toRad(ORBIT_TILT));
  const sin = Math.sin(toRad(ORBIT_TILT));
  const lx = rx * Math.cos(th);
  const ly = ry * Math.sin(th);
  const dx = -rx * Math.sin(th);
  const dy = ry * Math.cos(th);
  const tx = dx * cos - dy * sin;
  const ty = dx * sin + dy * cos;
  const speed = Math.hypot(tx, ty) || 1;
  return {
    x: p.x + lx * cos - ly * sin,
    y: p.y + lx * sin + ly * cos,
    z: Math.sin(th),
    tx: tx / speed,
    ty: ty / speed,
    f: speed / rx,
  };
}

function orbitAngleToward(index: number, dx: number, dy: number) {
  const p = PLANETS[index];
  const a = Math.atan2(dy, dx) - toRad(ORBIT_TILT);
  return Math.atan2(-Math.cos(a) / orbitRx(p), Math.sin(a) / orbitRy(p));
}

function spiralPoint(index: number, th: number, scale: number): PathPoint {
  const p = PLANETS[index];
  const rx = orbitRx(p) * scale;
  const ry = orbitRy(p) * scale;
  const cos = Math.cos(toRad(ORBIT_TILT));
  const sin = Math.sin(toRad(ORBIT_TILT));
  const lx = rx * Math.cos(th);
  const ly = ry * Math.sin(th);
  return {
    x: p.x + lx * cos - ly * sin,
    y: p.y + lx * sin + ly * cos,
    z: Math.sin(th),
    f: orbitPoint(index, th).f ?? 1,
  };
}

function buildTransfer(to: number, from: number | { x: number; y: number; dx: number; dy: number }): Transfer {
  const target = PLANETS[to];
  const source = typeof from === "number" ? PLANETS[from] : from;
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const pts: PathPoint[] = [];
  let thExit = 0;

  if (typeof from === "number") {
    thExit = orbitAngleToward(from, dx, dy) - EXIT_ARC;
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      pts.push(spiralPoint(from, thExit + t * EXIT_ARC, 1 + (SPIRAL_SCALE - 1) * t * t));
    }
  } else {
    pts.push({ x: from.x, y: from.y, z: 1, f: 1 });
  }

  const thArrive = orbitAngleToward(to, dx, dy);
  const arrival: PathPoint[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    arrival.push(spiralPoint(to, thArrive + t * ENTRY_ARC, 1 + (SPIRAL_SCALE - 1) * (1 - t) * (1 - t)));
  }

  // Hermite curve joining the departure spiral to the arrival spiral.
  const end = pts[pts.length - 1];
  const beforeEnd = pts.length > 1 ? pts[pts.length - 2] : { x: end.x - (from as { dx: number }).dx, y: end.y - (from as { dy: number }).dy };
  const start = arrival[0];
  const afterStart = arrival[1];
  const gap = Math.hypot(start.x - end.x, start.y - end.y);
  const out = { x: end.x - beforeEnd.x, y: end.y - beforeEnd.y };
  const into = { x: afterStart.x - start.x, y: afterStart.y - start.y };
  const outLen = Math.hypot(out.x, out.y) || 1;
  const intoLen = Math.hypot(into.x, into.y) || 1;
  const reach = gap * 0.45;
  const m0 = { x: (out.x / outLen) * reach, y: (out.y / outLen) * reach };
  const m1 = { x: (into.x / intoLen) * reach, y: (into.y / intoLen) * reach };
  const coastStart = pts.length - 1;
  for (let i = 1; i < 64; i++) {
    const t = i / 64;
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
    const h10 = t ** 3 - 2 * t ** 2 + t;
    const h01 = -2 * t ** 3 + 3 * t ** 2;
    const h11 = t ** 3 - t ** 2;
    pts.push({
      x: h00 * end.x + h10 * m0.x + h01 * start.x + h11 * m1.x,
      y: h00 * end.y + h10 * m0.y + h01 * start.y + h11 * m1.y,
      z: 1,
      f: 1,
    });
  }
  const coastEnd = pts.length;
  pts.push(...arrival);

  const measured: Transfer["pts"] = [];
  let total = 0;
  pts.forEach((pt, i) => {
    if (i) total += Math.hypot(pt.x - pts[i - 1].x, pt.y - pts[i - 1].y);
    measured.push({ ...pt, s: total });
  });
  const len = total || 1;

  return {
    pts: measured,
    len,
    coastFrom: measured[coastStart].s / len,
    coastTo: measured[coastEnd].s / len,
    d: "M" + measured.map((pt) => `${round(pt.x)} ${round(pt.y)}`).join(" L"),
    thExit,
    thEnter: thArrive + ENTRY_ARC,
  };
}

function sampleTransfer(transfer: Transfer, t: number) {
  const target = clamp(t) * transfer.len;
  const pts = transfer.pts;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].s < target) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const u = b.s > a.s ? (target - a.s) / (b.s - a.s) : 0;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), f: lerp(a.f, b.f, u), tx: dx / dist, ty: dy / dist };
}

function buildPlanet(planet: Planet, layers: Layers, loops: JSAnimation[], label?: { name: string }, satelliteIcons: string[] = []) {
  const r = planet.r;
  const placement = `translate(${planet.x} ${planet.y}) rotate(${planet.tilt})`;
  const back = el("g", { transform: placement }, layers.back);
  const body = el("g", { transform: placement }, layers.body);
  const front = el("g", { transform: placement }, layers.front);
  const pitchCos = Math.cos(toRad(PLANET_PITCH));
  const pitchSin = Math.sin(toRad(PLANET_PITCH));
  const rx = orbitRx(planet);
  const ry = orbitRy(planet);
  const orbitPlacement = `translate(${planet.x} ${planet.y}) rotate(${ORBIT_TILT})`;

  el("path", { class: "sp-orbit", d: `M${-rx} 0 A${rx} ${ry} 0 0 1 ${rx} 0`, transform: orbitPlacement }, layers.back);
  el("path", { class: "sp-orbit", d: `M${-rx} 0 A${rx} ${ry} 0 0 0 ${rx} 0`, transform: orbitPlacement }, layers.front);

  if (planet.kind === "ringed") {
    for (const [scale, className] of [
      [1.95, "sp-s"],
      [1.78, "sp-d"],
      [1.6, "sp-d"],
      [1.42, "sp-s"],
    ] as const) {
      const ringRx = r * scale;
      const ringRy = ringRx * 0.2;
      el("path", { class: className, d: `M${-ringRx} 0 A${ringRx} ${ringRy} 0 0 1 ${ringRx} 0` }, back);
      el("path", { class: className, d: `M${-ringRx} 0 A${ringRx} ${ringRy} 0 0 0 ${ringRx} 0` }, front);
    }
  }

  el("circle", { class: "sp-s sp-fill", r }, body);
  const latitudes = planet.kind === "banded" ? [-70, -55, -42, -30, -18, -8, 4, 16, 28, 41, 56, 70] : [-60, -32, 0, 32, 60];
  for (const lat of latitudes) {
    const half = r * Math.cos(toRad(lat));
    const y = -r * Math.sin(toRad(lat)) * pitchCos;
    const bulge = half * pitchSin;
    el(
      "path",
      {
        class: lat === 0 || (planet.kind === "banded" && lat === 4) ? "sp-s" : "sp-d",
        d: `M${round(-half)} ${round(y)} A${round(half)} ${round(bulge)} 0 0 0 ${round(half)} ${round(y)}`,
      },
      body,
    );
  }

  const meridians: SVGPathElement[] = [];
  const meridianCount = planet.kind === "banded" ? 8 : 12;
  for (let i = 0; i < meridianCount; i++) meridians.push(el("path", { class: "sp-d" }, body));

  if (label) {
    const group = el("g", { class: "sp-label", transform: `translate(${planet.x} ${planet.y})` }, layers.labels);
    const width = Math.max(label.name.length, 4) * 24 * 0.74 + 34;
    el("rect", { class: "sp-label-bg", x: round(-width / 2), y: -24, width: round(width), height: 46, rx: 10 }, group);
    el("text", { class: "sp-label sp-label-name", "text-anchor": "middle", y: 8 }, group).textContent = label.name;
  }

  const features: { lat: number; lon: number; size: number; e: SVGEllipseElement; e2?: SVGEllipseElement }[] = [];
  const addFeature = (lat: number, lon: number, size: number, rim = false) => {
    const e = el("ellipse", { class: "sp-s sp-fill" }, body);
    const e2 = rim ? el("ellipse", { class: "sp-d" }, body) : undefined;
    features.push({ lat, lon, size, e, e2 });
  };
  if (planet.kind === "cratered") {
    for (const [lat, lon, size] of [
      [22, 10, 16],
      [-18, 70, 11],
      [40, 140, 13],
      [-38, 200, 18],
      [8, 260, 9],
      [-4, 320, 14],
      [52, 290, 8],
    ]) {
      addFeature(lat, lon, size, true);
    }
  }
  if (planet.kind === "banded") addFeature(-20, 40, 26, true);

  let moon: { g: SVGGElement; a: number; b: number; th: number } | null = null;
  if (planet.kind === "cratered") {
    const g = el("g", {}, front);
    el("circle", { class: "sp-s sp-fill", r: r * 0.17 }, g);
    el("path", { class: "sp-d", d: `M${-r * 0.17} 0 A${r * 0.17} ${r * 0.05} 0 0 0 ${r * 0.17} 0` }, g);
    moon = { g, a: r * 2.5, b: r * 0.55, th: 0.6 };
  }

  if (planet.kind === "beacon") {
    const top = -r * pitchCos;
    el("path", { class: "sp-s", d: `M0 ${round(top)} L0 ${round(top - 46)}` }, body);
    el("path", { class: "sp-s sp-fill", d: `M-16 ${round(top - 34)} Q0 ${round(top - 18)} 16 ${round(top - 34)} Z` }, body);
    el("circle", { class: "sp-s sp-fill", cy: round(top - 50), r: 4 }, body);
    const waves: SVGPathElement[] = [];
    for (const size of [16, 30, 44]) {
      waves.push(
        el(
          "path",
          {
            class: "sp-x",
            d: `M${-size * 0.7} ${round(top - 50 - size * 0.7)} A${size} ${size} 0 0 1 ${size * 0.7} ${round(top - 50 - size * 0.7)}`,
          },
          body,
        ),
      );
    }
    loops.push(animate(waves, { opacity: [0, 0.9, 0], duration: 2200, delay: stagger(380), loop: true, ease: "inOut(2)" }));
  }

  // Logos ride a ring in the orbit plane: the far half sits behind the planet, the near half in front.
  const satelliteRx = r * SATELLITE_RING;
  const satelliteRy = satelliteRx * 0.5;
  const satelliteBack = el("g", { transform: orbitPlacement }, layers.back);
  const satelliteFront = el("g", { transform: orbitPlacement }, layers.front);
  const satellites = satelliteIcons.map((icon) => {
    const g = el("g", {}, satelliteFront);
    el("circle", { class: "sp-s sp-fill", r: SATELLITE_SIZE }, g);
    const size = SATELLITE_SIZE * 1.1;
    el("image", { href: icon, x: -size / 2, y: -size / 2, width: size, height: size, filter: "url(#sp-logo-white)" }, g);
    return g;
  });
  if (satellites.length) {
    el("path", { class: "sp-orbit", d: `M${-satelliteRx} 0 A${satelliteRx} ${satelliteRy} 0 0 1 ${satelliteRx} 0` }, satelliteBack);
    el("path", { class: "sp-orbit", d: `M${-satelliteRx} 0 A${satelliteRx} ${satelliteRy} 0 0 0 ${satelliteRx} 0` }, satelliteFront);
  }
  let satelliteAngle = 0;
  const placeSatellites = () => {
    satellites.forEach((g, i) => {
      const th = satelliteAngle + (i * Math.PI * 2) / satellites.length;
      const depth = Math.sin(th);
      const scale = 0.78 + 0.22 * ((depth + 1) / 2);
      g.setAttribute(
        "transform",
        `translate(${round(satelliteRx * Math.cos(th))} ${round(satelliteRy * depth)}) rotate(${-ORBIT_TILT}) scale(${round(scale)})`,
      );
      g.setAttribute("opacity", String(round(0.55 + 0.45 * ((depth + 1) / 2))));
      const layer = depth > 0 ? satelliteFront : satelliteBack;
      if (g.parentNode !== layer) layer.appendChild(g);
    });
  };

  let rotation = Math.random() * 360;
  return {
    update: (dt: number) => {
      rotation = (rotation + dt * planet.spin) % 360;
      if (satellites.length) {
        satelliteAngle = (satelliteAngle + dt * SATELLITE_SPEED) % (Math.PI * 2);
        placeSatellites();
      }
      meridians.forEach((path, i) => {
        const lon = toRad(rotation + (i * 360) / meridianCount);
        if (Math.cos(lon) <= 0.02) {
          path.setAttribute("visibility", "hidden");
          return;
        }
        path.removeAttribute("visibility");
        const s = Math.sin(lon);
        const arcRx = Math.max(0.01, Math.abs(r * s));
        path.setAttribute("d", `M0 ${round(-r * pitchCos)} A${round(arcRx)} ${round(r * pitchCos)} 0 0 ${s > 0 ? 1 : 0} 0 ${round(r * pitchCos)}`);
      });

      for (const feature of features) {
        const lon = toRad(feature.lon + rotation);
        const facing = Math.cos(lon);
        if (facing <= 0.12) {
          feature.e.setAttribute("visibility", "hidden");
          feature.e2?.setAttribute("visibility", "hidden");
          continue;
        }
        const cx = round(r * Math.cos(toRad(feature.lat)) * Math.sin(lon));
        const cy = round(-r * Math.sin(toRad(feature.lat)) * pitchCos);
        for (const [node, scale] of [
          [feature.e, 1],
          [feature.e2, 0.55],
        ] as const) {
          if (!node) continue;
          node.removeAttribute("visibility");
          node.setAttribute("cx", String(cx));
          node.setAttribute("cy", String(cy));
          node.setAttribute("rx", String(round(feature.size * scale * facing)));
          node.setAttribute("ry", String(round(feature.size * scale * 0.8)));
        }
      }

      if (moon) {
        moon.th += dt * 0.5;
        moon.g.setAttribute("transform", `translate(${round(moon.a * Math.cos(moon.th))} ${round(moon.b * Math.sin(moon.th))})`);
        const layer = Math.sin(moon.th) > 0 ? front : back;
        if (moon.g.parentNode !== layer) layer.appendChild(moon.g);
      }
    },
  };
}

function buildRocket(parent: SVGGElement) {
  const g = el("g", { class: "sp-rocket" }, parent);
  const plume = el("g", { transform: "translate(0 64)" }, g);
  const plumeInner = el("g", {}, plume);
  for (const [x0, x1] of [
    [-7, -3],
    [-3.5, -1.5],
    [0, 0],
    [3.5, 1.5],
    [7, 3],
  ]) {
    el("path", { class: "sp-x", d: `M${x0} 0 L${x1} 70` }, plumeInner);
    el("path", { class: "sp-xd", d: `M${x0} 0 L${x1} 70` }, plumeInner);
  }
  for (const [cy, rx] of [
    [16, 6],
    [34, 4.5],
    [50, 3],
  ]) {
    el("ellipse", { class: "sp-x", cy, rx, ry: rx * 0.35 }, plumeInner);
  }

  el("path", { class: "sp-s sp-fill", d: "M-6 46 L-9.5 62 L9.5 62 L6 46 Z" }, g);
  el("ellipse", { class: "sp-s sp-fill", cy: 62, rx: 9.5, ry: 2.6 }, g);
  el("path", { class: "sp-s sp-fill", d: "M-11 -52 L11 -52 L11 46 L-11 46 Z" }, g);
  el("path", { class: "sp-s sp-fill", d: "M-11 -52 C-11 -68 -4 -80 0 -88 C4 -80 11 -68 11 -52 Z" }, g);
  for (const y of [-40, -22, -4, 14, 32]) {
    el("path", { class: y === -40 ? "sp-s" : "sp-d", d: `M-11 ${y} A11 2.8 0 0 0 11 ${y}` }, g);
  }
  el("path", { class: "sp-d", d: "M2 -86 L4 -52" }, g);
  for (const side of [-1, 1]) {
    el("path", { class: "sp-s sp-fill", d: `M${side * 11} -36 L${side * 15} -35 L${side * 15} -29 L${side * 11} -30 Z` }, g);
    el("path", { class: "sp-s sp-fill", d: `M${side * 11} 18 L${side * 13.5} 18 L${side * 13.5} 46 L${side * 11} 46 Z` }, g);
  }
  el("path", { class: "sp-s", d: "M-11 46 A11 2.8 0 0 0 11 46" }, g);

  return { g, plumeInner };
}

export function mountPlanetJourney(
  container: HTMLElement,
  intro: HTMLElement,
  sections: HTMLElement[],
  transfers: HTMLElement[],
  onActive?: (index: number) => void,
  labels?: string[],
  satellites: Record<number, string[]> = {},
) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const planetCount = Math.min(sections.length, PLANETS.length);
  const loops: JSAnimation[] = [];
  const root = el("svg", { class: "sp-svg", "aria-hidden": "true" });
  container.appendChild(root);
  const logoFilter = el("filter", { id: "sp-logo-white" }, el("defs", {}, root));
  el("feColorMatrix", { type: "matrix", values: "0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" }, logoFilter);

  let segments: { top: number; h: number; j0: number }[] = [];
  let width = 0;
  let height = 0;
  let viewportHeight = 0;
  let mobile = false;
  const measure = () => {
    width = container.clientWidth;
    height = container.clientHeight;
    viewportHeight = window.innerHeight;
    mobile = width < 768;
    const box = (node: HTMLElement) => {
      const rect = node.getBoundingClientRect();
      return { top: rect.top + window.scrollY, h: Math.max(1, rect.height) };
    };
    segments = [{ ...box(intro), j0: -1 }];
    for (let i = 0; i < planetCount; i++) {
      segments.push({ ...box(sections[i]), j0: 2 * i });
      if (i < planetCount - 1 && transfers[i]) segments.push({ ...box(transfers[i]), j0: 2 * i + 1 });
    }
  };
  measure();
  const resizeObserver = new ResizeObserver(() => measure());
  resizeObserver.observe(document.body);
  resizeObserver.observe(container);

  const starLayers = [0.18, 0.42, 0.72].map((f) => ({ f, g: el("g", {}, root) }));
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const stars: SVGCircleElement[] = [];
  const starsPerLayer = mobile ? 40 : 90;
  starLayers.forEach((layer, depth) => {
    for (let i = 0; i < starsPerLayer; i++) {
      stars.push(
        el(
          "circle",
          {
            class: "sp-star",
            cx: round(-1600 + random() * 3600),
            cy: round(-1600 + random() * 5600 * (1 - layer.f * 0.4)),
            r: round(0.5 + random() * (0.5 + depth * 0.35)),
            opacity: round(0.15 + random() * 0.5),
          },
          layer.g,
        ),
      );
    }
  });
  if (!reducedMotion && !mobile) {
    const twinkling = stars.filter((_, i) => i % 6 === 0);
    loops.push(animate(twinkling, { opacity: [0.1, 0.8], duration: 1800, delay: stagger(140), loop: true, alternate: true, ease: "inOut(2)" }));
  }

  const world = el("g", {}, root);
  const backLayer = el("g", {}, world);
  const rocketBehind = el("g", {}, world);
  const bodyLayer = el("g", {}, world);
  const frontLayer = el("g", {}, world);
  const trail = el("path", { class: "sp-trail", pathLength: 1, "stroke-dasharray": "0 1" }, world);
  const rocketAhead = el("g", {}, world);
  const labelLayer = el("g", {}, world);
  const planets = PLANETS.slice(0, planetCount).map((planet, i) =>
    buildPlanet(
      planet,
      { back: backLayer, body: bodyLayer, labels: labelLayer, front: frontLayer },
      loops,
      labels?.[i] ? { name: labels[i] } : undefined,
      satellites[i],
    ),
  );
  const rocket = buildRocket(rocketAhead);
  if (!reducedMotion) {
    loops.push(animate(rocket.g.querySelectorAll(".sp-xd"), { strokeDashoffset: [0, -40], duration: 420, loop: true, ease: "linear" }));
  }

  const journeyAt = () => {
    const probe = window.scrollY + viewportHeight * (mobile ? 0.62 : 0.5);
    if (probe < segments[0].top) return -1;
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      if (probe < segment.top + segment.h || i === segments.length - 1) {
        return segment.j0 + clamp((probe - segment.top) / segment.h, 0, 0.999);
      }
    }
    return 2 * (planetCount - 1) + 0.999;
  };

  const launchPoint = { x: PLANETS[0].x - 520, y: PLANETS[0].y + 1150 };
  const TAU = Math.PI * 2;
  const approach = buildTransfer(0, { ...launchPoint, dx: 0.25, dy: -0.97 });
  const burns: Transfer[] = [];
  for (let i = 0; i < planetCount - 1; i++) burns.push(buildTransfer(i + 1, i));

  const orbitStart: number[] = [];
  const orbitSweep: number[] = [];
  for (let i = 0; i < planetCount; i++) {
    orbitStart.push(i === 0 ? approach.thEnter : burns[i - 1].thEnter);
    if (i < planetCount - 1) {
      let sweep = (((burns[i].thExit - orbitStart[i]) % TAU) + TAU) % TAU;
      if (sweep < Math.PI * 0.35) sweep += TAU;
      orbitSweep.push(sweep);
    } else {
      orbitSweep.push(Math.PI * 1.2);
    }
  }

  let journey = journeyAt();
  let wobbleTime = 0;
  let heading: number | null = null;
  let squash = 1;
  let camera = { x: PLANETS[0].x, y: PLANETS[0].y };
  // Pull the camera back at planets with a widened orbit so the whole orbit stays in frame.
  const zoomFor = (i: number) => {
    const s = PLANETS[i].orbitScale ?? 1;
    return 1 / (mobile ? s : 1 + (s - 1) * 0.65);
  };
  let zoom = zoomFor(0);
  let lastPos = { x: 0, y: 0 };
  let plume = 0.6;
  let active = -2;
  let lastTime = performance.now();
  let frame = 0;
  let frameCount = 0;

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    journey += (journeyAt() - journey) * (1 - Math.exp(-dt * (reducedMotion ? 30 : 3.6)));

    const scale = mobile ? Math.min(width / 640, height / 560) : Math.min(width / 1500, height / 920) * 1.08;
    const anchorX = mobile ? width * 0.5 : width * 0.69;
    const anchorY = height * 0.5;
    let pos: { x: number; y: number; z: number; f: number; tx: number; ty: number };
    let focus: { x: number; y: number };
    let focusZoom: number;
    let behind = false;
    let burning = false;
    let coasting = false;
    let trailPath = "";
    let trailProgress = 0;
    let nowActive: number;

    if (journey < 0) {
      const t = easeInOutCubic(clamp(journey + 1));
      pos = sampleTransfer(approach, t);
      behind = pos.z < -0.04;
      trailPath = approach.d;
      trailProgress = t;
      burning = t > approach.coastTo;
      focus = { x: PLANETS[0].x, y: PLANETS[0].y };
      focusZoom = zoomFor(0);
      nowActive = -1;
    } else {
      const step = Math.min(2 * (planetCount - 1), Math.floor(journey));
      const t = clamp(journey - step);
      const planet = Math.floor(step / 2);
      if (step % 2 === 0) {
        if (!reducedMotion) wobbleTime += dt;
        const wobble = reducedMotion ? 0 : 0.07 * Math.sin(wobbleTime * 0.9) * Math.sin(Math.PI * t);
        pos = orbitPoint(planet, orbitStart[planet] + t * orbitSweep[planet] + wobble);
        behind = pos.z < -0.04;
        focus = { x: PLANETS[planet].x, y: PLANETS[planet].y };
        focusZoom = zoomFor(planet);
        nowActive = planet;
      } else {
        const burn = burns[planet];
        const eased = (1 - Math.cos(Math.PI * t)) / 2;
        pos = sampleTransfer(burn, eased);
        behind = pos.z < -0.04;
        trailPath = burn.d;
        trailProgress = eased;
        burning = eased < burn.coastFrom || eased > burn.coastTo;
        coasting = !burning;
        const between = {
          x: lerp(PLANETS[planet].x, PLANETS[planet + 1].x, eased),
          y: lerp(PLANETS[planet].y, PLANETS[planet + 1].y, eased),
        };
        const pull = Math.sin(Math.PI * eased) * 0.8;
        focus = { x: lerp(between.x, pos.x, pull), y: lerp(between.y, pos.y, pull) };
        focusZoom = lerp(zoomFor(planet), zoomFor(planet + 1), eased);
        nowActive = eased < 0.5 ? planet : planet + 1;
      }
    }

    if (nowActive !== active) {
      active = nowActive;
      onActive?.(active);
    }

    const follow = 1 - Math.exp(-dt * (reducedMotion ? 30 : 5));
    camera = { x: camera.x + (focus.x - camera.x) * follow, y: camera.y + (focus.y - camera.y) * follow };
    zoom += (focusZoom - zoom) * follow;
    const worldScale = scale * zoom;
    world.setAttribute(
      "transform",
      `translate(${round(anchorX - camera.x * worldScale)} ${round(anchorY - camera.y * worldScale)}) scale(${round(worldScale)})`,
    );
    if (!mobile || (frameCount = (frameCount + 1) % 2) === 0) {
      starLayers.forEach((layer) =>
        layer.g.setAttribute(
          "transform",
          `translate(${round(anchorX - camera.x * scale * layer.f)} ${round(anchorY - camera.y * scale * layer.f)}) scale(${round(scale)})`,
        ),
      );
    }

    const speed = dt > 0 ? Math.hypot(pos.x - lastPos.x, pos.y - lastPos.y) / dt : 0;
    lastPos = { x: pos.x, y: pos.y };
    const plumeTarget = burning ? clamp(1.3 + speed / 900, 1.3, 2.2) : coasting ? 0.06 : 0.45;
    plume += (plumeTarget - plume) * (1 - Math.exp(-dt * 4));

    const targetHeading = (Math.atan2(pos.ty, pos.tx) * 180) / Math.PI + 90;
    if (heading === null) heading = targetHeading;
    const turn = ((((targetHeading - heading) % 360) + 540) % 360) - 180;
    const maxTurn = (reducedMotion ? 3000 : 260) * dt;
    heading += clamp(turn * (1 - Math.exp(-dt * (reducedMotion ? 60 : 7))), -maxTurn, maxTurn);
    squash += (clamp(pos.f ?? 1, 0.42, 1) - squash) * (1 - Math.exp(-dt * 8));

    const depthScale = 0.62 * (1 + 0.12 * pos.z);
    rocket.g.setAttribute(
      "transform",
      `translate(${round(pos.x)} ${round(pos.y)}) rotate(${round(heading)}) scale(${round(depthScale)} ${round(depthScale * squash)})`,
    );
    rocket.plumeInner.setAttribute("transform", `scale(1 ${round(plume)})`);
    const rocketLayer = behind ? rocketBehind : rocketAhead;
    if (rocket.g.parentNode !== rocketLayer) rocketLayer.appendChild(rocket.g);
    rocket.g.style.opacity = journey < -0.97 ? "0" : "1";

    if (trailPath) {
      trail.setAttribute("d", trailPath);
      trail.setAttribute("stroke-dasharray", `${round(trailProgress)} 1`);
      trail.style.opacity = String(round(Math.sin(Math.PI * clamp(trailProgress)) * 0.9 + 0.1));
    } else if (trail.style.opacity !== "0") {
      trail.style.opacity = "0";
    }

    const nearPlanet = journey / 2;
    planets.forEach((planet, i) => {
      if (Math.abs(i - nearPlanet) < 1.2) planet.update(reducedMotion ? 0 : dt);
    });

    frame = requestAnimationFrame(tick);
  };

  planets.forEach((planet) => planet.update(0));
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    loops.forEach((loop) => loop.revert());
    root.remove();
  };
}
