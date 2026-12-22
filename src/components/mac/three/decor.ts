import * as THREE from "three";
import { rounded } from "./shapes";
import { liveryTexture, pageEdgeTexture, spineTexture, wheelCoverTexture, type SpineStyle } from "./textures";

// Things on the desk by the window: a stack of books with a model racing car on top.

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function rod(from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 8), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(v(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

// ------------------------------------------------------------ Books

type Book = SpineStyle & { length: number; width: number; thickness: number; cover: string };

const BOOKS: Book[] = [
  { title: "Algorithms to Live By", author: "Christian · Griffiths", length: 0.236, width: 0.158, thickness: 0.03, cover: "#f3c64f", paper: "#f3c64f", ink: "#1d2a4a", accent: "#d9472b" },
  { title: "A Brief History of Time", author: "Stephen Hawking", length: 0.222, width: 0.146, thickness: 0.022, cover: "#3f9fe0", paper: "#3f9fe0", ink: "#ffffff", accent: "#ffe08a" },
  { title: "Black Holes", author: "Stephen Hawking", length: 0.198, width: 0.13, thickness: 0.016, cover: "#17181f", paper: "#17181f", ink: "#ffffff", accent: "#ff8a3d" },
  { title: "Everyday Things", author: "Don Norman", length: 0.228, width: 0.15, thickness: 0.026, cover: "#c85b46", paper: "#c85b46", ink: "#faf4e8", accent: "#f4d38a" },
  { title: "Less, But Better", author: "Dieter Rams", length: 0.214, width: 0.142, thickness: 0.024, cover: "#2f574b", paper: "#2f574b", ink: "#eef2eb", accent: "#e0b650" },
];

// A hardback lying flat, spine towards +z: two boards and a spine around a block of pages.
function buildBook(book: Book, edges: THREE.Texture) {
  const group = new THREE.Group();
  const { length: l, width: w, thickness: t } = book;
  const board = 0.0018;
  const cover = new THREE.MeshPhysicalMaterial({ color: book.cover, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const pages = new THREE.MeshStandardMaterial({ map: edges, roughness: 0.95 });

  for (const y of [board / 2, t - board / 2]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(l, board, w), cover);
    plate.position.y = y;
    group.add(plate);
  }
  const block = new THREE.Mesh(new THREE.BoxGeometry(l - 0.006, t - board * 2, w - 0.006), pages);
  block.position.set(0, t / 2, -0.002);
  group.add(block);

  // BoxGeometry faces: +x, -x, +y, -y, +z, -z. The title goes on the +z face.
  const spine = new THREE.MeshPhysicalMaterial({ map: spineTexture(book, l, t), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(l, t, 0.003), [cover, cover, cover, cover, spine, cover]);
  back.position.set(0, t / 2, w / 2 - 0.0015);
  group.add(back);
  return group;
}

export function buildBookStack() {
  const group = new THREE.Group();
  const edges = pageEdgeTexture();
  let y = 0;
  const offsets = [
    [0, 0, 0],
    [0.006, 0.004, 0.05],
    [-0.004, 0.012, -0.04],
  ];
  BOOKS.slice(0, 3).forEach((book, i) => {
    const mesh = buildBook(book, edges);
    const [dx, dz, turn] = offsets[i];
    mesh.position.set(dx, y, dz);
    mesh.rotation.y = turn;
    group.add(mesh);
    y += book.thickness;
  });
  return { group, top: y };
}

// A sleek matte-steel L-shaped bookend with subtle brass base trim.
function buildBookend(side: -1 | 1, metal: THREE.Material, brass: THREE.Material) {
  const g = new THREE.Group();
  const wallT = 0.004;
  const h = 0.155;
  const w = 0.115;
  const foot = 0.075;
  const upright = new THREE.Mesh(rounded(wallT, h, w, 0.0014, 2), metal);
  upright.position.set(0, h / 2, 0);
  g.add(upright);
  // Foot tucks inward underneath the books.
  const base = new THREE.Mesh(rounded(foot, 0.003, w, 0.001, 2), metal);
  base.position.set(-side * (foot / 2 - wallT / 2), 0.0015, 0);
  g.add(base);
  // Tiny brushed-brass accent bar along the front lower edge of the bookend.
  const accent = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.001, 0.012, 0.016), brass);
  accent.position.set(0, 0.012, w / 2 - 0.012);
  g.add(accent);
  return g;
}

// Five hardbacks standing vertically with spines facing forward, held by L-bookends,
// with one book leaning gently and a ribbon bookmark peeking out the top.
export function buildVerticalBooks() {
  const group = new THREE.Group();
  const edges = pageEdgeTexture();
  const metal = new THREE.MeshStandardMaterial({ color: "#23252a", metalness: 0.45, roughness: 0.55 });
  const brass = new THREE.MeshStandardMaterial({ color: "#c9ab72", metalness: 0.85, roughness: 0.3 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: "#c9423a", roughness: 0.85, side: THREE.DoubleSide });

  const totalW = BOOKS.reduce((sum, b) => sum + b.thickness, 0);
  let x = -totalW / 2;

  // Left bookend snug against the first book.
  const leftEnd = buildBookend(-1, metal, brass);
  leftEnd.position.set(x - 0.0025, 0, 0);
  group.add(leftEnd);

  BOOKS.forEach((book, i) => {
    const mesh = buildBook(book, edges);
    const lean = i === BOOKS.length - 1 ? -0.11 : 0; // last book leans naturally toward the right bookend
    const zJitter = [0.004, -0.006, 0.008, -0.002, 0.003][i] ?? 0;
    // Rotate -90 deg about Z so the spine (+z) faces forward and titles read top-to-bottom.
    mesh.rotation.z = -Math.PI / 2 + lean;
    const pivotX = lean < 0 ? x + 0.002 : x;
    mesh.position.set(pivotX, book.length / 2 + (lean < 0 ? 0.0015 : 0), zJitter);
    group.add(mesh);

    // Subtle cloth bookmark ribbon peeking from the top of the second book.
    if (i === 1) {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.0012), ribbonMat);
      ribbon.position.set(x + book.thickness * 0.48, book.length + 0.009, 0.048);
      ribbon.rotation.z = -0.18;
      ribbon.rotation.x = 0.28;
      group.add(ribbon);
    }
    x += book.thickness;
  });

  // Right bookend snug where the leaning book rests.
  const rightEnd = buildBookend(1, metal, brass);
  rightEnd.position.set(x + 0.014, 0, 0);
  group.add(rightEnd);

  return group;
}

// Low dark-slate collector plinth with a brushed-brass front nameplate and corner studs.
export function buildCarPlinth() {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshPhysicalMaterial({ color: "#1c1e22", roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.45 });
  const brass = new THREE.MeshStandardMaterial({ color: "#c9ab72", metalness: 0.85, roughness: 0.28 });
  const w = 0.196;
  const d = 0.092;
  const h = 0.0046;
  const slab = new THREE.Mesh(rounded(w, h, d, 0.004, 3), baseMat);
  slab.position.y = h / 2;
  group.add(slab);

  // Subtle inset inner border groove.
  const trim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.012, 0.0008, d - 0.012), new THREE.MeshStandardMaterial({ color: "#2b2e34", roughness: 0.7 }));
  trim.position.y = h - 0.0001;
  trim.userData.noShadow = true;
  group.add(trim);

  // Brushed-brass front nameplate strip.
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.0028, 0.0012), brass);
  plaque.position.set(0, h / 2, d / 2 + 0.0004);
  group.add(plaque);

  // Four tiny corner studs.
  for (const sx of [-w / 2 + 0.009, w / 2 - 0.009]) {
    for (const sz of [-d / 2 + 0.009, d / 2 - 0.009]) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.0012, 12), brass);
      stud.position.set(sx, h + 0.0003, sz);
      group.add(stud);
    }
  }
  return { group, top: h };
}

// Two miniature red-striped soft-compound spare F1 tyres stacked casually beside the plinth.
export function buildSpareTyres() {
  const group = new THREE.Group();
  const rubber = new THREE.MeshStandardMaterial({ color: "#1c1c1f", roughness: 0.85 });
  const rim = new THREE.MeshStandardMaterial({ color: "#2b2e33", metalness: 0.7, roughness: 0.35 });
  const softRed = new THREE.MeshStandardMaterial({ color: "#e03e36", roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
  const scale = 1 / 30;
  const radius = 0.36 * scale;
  const width = 0.36 * scale;

  [
    [0, 0],
    [0.0025, 0.0015],
  ].forEach(([ox, oz], i) => {
    const t = new THREE.Group();
    const tyre = new THREE.Mesh(tyreGeometry(radius, width), rubber);
    tyre.rotation.x = Math.PI / 2;
    t.add(tyre);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.665, radius * 0.665, width * 0.84, 24), rim);
    t.add(hub);
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.74, radius * 0.81, 32), softRed);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = width / 2 + 0.0002;
    t.add(ring);
    t.position.set(ox, width / 2 + i * width, oz);
    group.add(t);
  });
  return group;
}

// Cork: granules of every shade of brown pressed together, as a colour map and a matching bump
// map, with the ghost of an old coffee ring off to one side.
function corkTextures() {
  const S = 512;
  let seed = 61;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const make = () => {
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    return { c, ctx };
  };
  const colour = make();
  const bump = make();
  colour.ctx.fillStyle = "#a47a4e";
  colour.ctx.fillRect(0, 0, S, S);
  bump.ctx.fillStyle = "#808080";
  bump.ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 1 + rand() * 3.2;
    const a = rand() * Math.PI;
    const tone = rand();
    colour.ctx.fillStyle = tone < 0.08 ? "#5e3d22" : `rgb(${140 + tone * 70},${98 + tone * 58},${60 + tone * 40})`;
    colour.ctx.beginPath();
    colour.ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), a, 0, Math.PI * 2);
    colour.ctx.fill();
    const height = tone < 0.08 ? 60 : 110 + rand() * 90;
    bump.ctx.fillStyle = `rgb(${height},${height},${height})`;
    bump.ctx.beginPath();
    bump.ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), a, 0, Math.PI * 2);
    bump.ctx.fill();
  }
  // A faint ring where a wet mug once stood, not quite centred.
  colour.ctx.strokeStyle = "rgba(80,44,20,0.32)";
  colour.ctx.lineWidth = 5;
  colour.ctx.beginPath();
  colour.ctx.arc(S / 2 + 52, S / 2 - 30, S * 0.36, 0, Math.PI * 2);
  colour.ctx.stroke();
  colour.ctx.strokeStyle = "rgba(80,44,20,0.12)";
  colour.ctx.lineWidth = 12;
  colour.ctx.stroke();
  const map = new THREE.CanvasTexture(colour.c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bump.c);
  bumpMap.anisotropy = 8;
  return { map, bumpMap };
}

// A round cork coaster under the mug.
export function buildCoaster() {
  const { map, bumpMap } = corkTextures();
  const cork = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 1.4, roughness: 0.96 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.0478, 0.0036, 72), cork);
  disc.position.y = 0.0018;
  return disc;
}

// ------------------------------------------------------------ Model car

// The car is built in real metres, nose at x = 0 and tail at x = CAR, wheels on y = 0, then
// scaled down. Every lofted part takes its livery u from x over the whole length, so stripes and
// the fade run on from one part to the next.
const CAR = 5.2;

// One cross-section of a lofted part: half width and half height, centre height, the centre's
// offset sideways, squareness, and how much narrower its lower half is (an undercut).
type Section = { x: number; w: number; h: number; y: number; z?: number; n?: number; under?: number };

function sectionPoint(s: Section, a: number): [number, number] {
  const e = 2 / (s.n ?? 3);
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const pinch = sn < 0 ? 1 - (1 - (s.under ?? 1)) * Math.abs(sn) ** 0.7 : 1;
  return [s.y + s.h * Math.sign(sn) * Math.abs(sn) ** e, (s.z ?? 0) + s.w * pinch * Math.sign(c) * Math.abs(c) ** e];
}

// A smooth part lofted through superellipse sections along x and closed at both ends. v runs
// round each section from the waist on the +z side, over the top.
function loft(sections: Section[], segments = 32) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const ring = segments + 1;
  for (const s of sections) {
    for (let j = 0; j <= segments; j++) {
      const [y, z] = sectionPoint(s, (j / segments) * Math.PI * 2);
      positions.push(s.x, y, z);
      uvs.push(s.x / CAR, j / segments);
    }
  }
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * ring + j;
      const b = a + ring;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  for (const [i, flip] of [
    [0, false],
    [sections.length - 1, true],
  ] as const) {
    const s = sections[i];
    const centre = positions.length / 3;
    positions.push(s.x, s.y, s.z ?? 0);
    uvs.push(s.x / CAR, 0.25);
    for (let j = 0; j < segments; j++) {
      const p = i * ring + j;
      if (flip) index.push(centre, p + 1, p);
      else index.push(centre, p, p + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A section's outline, shrunk, as a flat face looking forward: the dark mouth of an intake.
function mouth(s: Section, scale: number, material: THREE.Material) {
  const shape = new THREE.Shape();
  const small = { ...s, w: s.w * scale, h: s.h * scale };
  for (let j = 0; j <= 32; j++) {
    const [y, z] = sectionPoint(small, (j / 32) * Math.PI * 2);
    if (j === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  }
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  mesh.rotation.y = -Math.PI / 2;
  mesh.position.x = s.x - 0.004;
  return mesh;
}

// An upside-down cambered aerofoil of chord 1, leading edge at x = 0, as a loop from the
// trailing edge forward over the top and back underneath (NACA four-digit shape).
function aerofoil(thickness: number, camber: number, points = 12) {
  const top: THREE.Vector2[] = [];
  const bottom: THREE.Vector2[] = [];
  const p = 0.4;
  for (let i = 0; i <= points; i++) {
    const x = (1 - Math.cos((i / points) * Math.PI)) / 2;
    const half = 5 * thickness * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const line = -camber * (x < p ? (2 * p * x - x * x) / (p * p) : (1 - 2 * p + 2 * p * x - x * x) / ((1 - p) * (1 - p)));
    top.push(new THREE.Vector2(x, line + half));
    bottom.push(new THREE.Vector2(x, line - half));
  }
  return [...top.reverse(), ...bottom.slice(1)];
}

// Where a wing element's aerofoil sits at one point of its span: leading edge, chord, and how
// far its trailing edge is tipped up.
type Station = { z: number; x: number; y: number; chord: number; pitch: number };

// A wing element swept across its stations, which run in order of z, with flat tips.
function wingGeometry(profile: THREE.Vector2[], stations: Station[]) {
  const positions: number[] = [];
  const index: number[] = [];
  const n = profile.length;
  const place = (s: Station, q: THREE.Vector2) => {
    const c = Math.cos(s.pitch);
    const sn = Math.sin(s.pitch);
    positions.push(s.x + q.x * s.chord * c - q.y * s.chord * sn, s.y + q.x * s.chord * sn + q.y * s.chord * c, s.z);
  };
  for (const s of stations) for (const q of profile) place(s, q);
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const a1 = i * n + ((j + 1) % n);
      index.push(a, a1, a + n, a1, a1 + n, a + n);
    }
  }
  for (const [s, flip] of [
    [stations[0], true],
    [stations[stations.length - 1], false],
  ] as const) {
    const base = positions.length / 3;
    for (const q of profile) place(s, q);
    for (let j = 1; j < n - 1; j++) {
      if (flip) index.push(base, base + j + 1, base + j);
      else index.push(base, base + j, base + j + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Stations for an element across a span of ±half: towards the tips it rises, sweeps back,
// changes chord and tips up further, by `k(|z| / half)`.
function element(
  half: number,
  root: { x: number; y: number; chord: number; pitch: number },
  tip: { rise: number; sweep: number; chord: number; twist: number },
  k: (t: number) => number,
  count = 17,
): Station[] {
  return Array.from({ length: count }, (_, i) => {
    const z = -half + (2 * half * i) / (count - 1);
    const f = k(Math.abs(z) / half);
    return { z, x: root.x + tip.sweep * f, y: root.y + tip.rise * f, chord: root.chord + (tip.chord - root.chord) * f, pitch: root.pitch + tip.twist * f };
  });
}

// A flat plate, `depth` thick and centred on z, whose outline runs through `points` (x, y):
// smoothly, or straight from point to point.
function plate(points: [number, number][], depth: number, material: THREE.Material, z: number, smooth = true) {
  const outline = smooth
    ? new THREE.CatmullRomCurve3(
        points.map(([x, y]) => v(x, y, 0)),
        true,
        "centripetal",
      )
        .getPoints(64)
        .map((q) => new THREE.Vector2(q.x, q.y))
    : points.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(outline);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 });
  geometry.translate(0, 0, z - depth / 2);
  return new THREE.Mesh(geometry, material);
}

// A wing endplate: a carbon plate with a painted bead round its edge.
function endplate(points: [number, number][], depth: number, z: number, face: THREE.Material, edge: THREE.Material) {
  const group = new THREE.Group();
  group.add(plate(points, depth, face, z));
  const outline = new THREE.CatmullRomCurve3(
    points.map(([x, y]) => v(x, y, z)),
    true,
    "centripetal",
  );
  group.add(new THREE.Mesh(new THREE.TubeGeometry(outline, 120, depth * 0.72, 6, true), edge));
  return group;
}

// A tyre turned on a lathe, its axis along z: flat tread, rounded shoulders, a slight bulge in
// the sidewall.
function tyreGeometry(radius: number, width: number) {
  const hw = width / 2;
  const rim = radius * 0.66;
  const profile = [
    [rim, -hw * 0.94],
    [radius * 0.8, -hw * 0.99],
    [radius * 0.92, -hw],
    [radius * 0.975, -hw * 0.9],
    [radius, -hw * 0.7],
    [radius, hw * 0.7],
    [radius * 0.975, hw * 0.9],
    [radius * 0.92, hw],
    [radius * 0.8, hw * 0.99],
    [rim, hw * 0.94],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(profile, 48);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

// A 1:30 model of a current grand prix car in silver, black and teal: a long nose on a
// four-element front wing, sidepods undercut above the floor, an engine cover rising to the
// airbox and shark fin, a diffuser and beam wing under a rear wing whose tips roll into its
// endplates, a halo over the driver, mirrors on stalks, wheel covers and brake ducts, and the
// wishbones, push and pull rods reaching each wheel. Nose towards -x once centred.
export function buildRaceCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ map: liveryTexture(), metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  const carbon = new THREE.MeshPhysicalMaterial({ color: "#16171b", roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const carbonThin = new THREE.MeshPhysicalMaterial({ color: "#16171b", roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const silver = new THREE.MeshPhysicalMaterial({ color: "#dfe3e8", metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 });
  const teal = new THREE.MeshPhysicalMaterial({ color: "#11c8b8", roughness: 0.32, clearcoat: 0.8 });
  const black = new THREE.MeshStandardMaterial({ color: "#060607", roughness: 0.9 });
  const rubber = new THREE.MeshStandardMaterial({ color: "#1d1d20", roughness: 0.78 });
  const alloy = new THREE.MeshStandardMaterial({ color: "#a7adb5", metalness: 0.9, roughness: 0.3 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#f2f4f6", metalness: 1, roughness: 0.06 });
  const titanium = new THREE.MeshStandardMaterial({ color: "#5b5f6e", metalness: 0.85, roughness: 0.32 });
  const compound = new THREE.MeshStandardMaterial({ color: "#ffd23a", roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
  const helmet = new THREE.MeshPhysicalMaterial({ color: "#ffd23a", roughness: 0.25, clearcoat: 1 });
  const cover = new THREE.MeshPhysicalMaterial({ map: wheelCoverTexture(), metalness: 0.3, roughness: 0.38, clearcoat: 0.8 });
  const red = new THREE.MeshStandardMaterial({ color: "#ff2e2e", emissive: new THREE.Color("#ff2424"), emissiveIntensity: 1.4, roughness: 0.2 });
  const add = (mesh: THREE.Object3D) => car.add(mesh);

  // ------------------------------------------------------------ Body
  // Nose, survival cell and gearbox in one, the cockpit rim at the top of the widest part.
  add(
    new THREE.Mesh(
      loft([
        { x: 0.1, w: 0.06, h: 0.045, y: 0.155 },
        { x: 0.35, w: 0.085, h: 0.065, y: 0.215 },
        { x: 0.8, w: 0.12, h: 0.1, y: 0.32 },
        { x: 1.3, w: 0.17, h: 0.15, y: 0.4 },
        { x: 1.8, w: 0.23, h: 0.24, y: 0.4, n: 3.2 },
        { x: 2.3, w: 0.27, h: 0.29, y: 0.39, n: 3.5 },
        { x: 2.8, w: 0.28, h: 0.3, y: 0.38, n: 3.5 },
        { x: 3.4, w: 0.24, h: 0.27, y: 0.36, n: 3.2 },
        { x: 3.95, w: 0.17, h: 0.21, y: 0.33 },
        { x: 4.45, w: 0.1, h: 0.13, y: 0.33 },
        { x: 4.82, w: 0.07, h: 0.08, y: 0.33 },
      ]),
      paint,
    ),
  );
  // Sidepods: a wide mouth behind the front wheels, undercut hard above the floor, falling
  // away to the gearbox.
  for (const side of [-1, 1]) {
    const pod: Section[] = [
      { x: 2.02, z: 0.47, w: 0.17, h: 0.12, y: 0.47, n: 4, under: 0.55 },
      { x: 2.14, z: 0.48, w: 0.2, h: 0.14, y: 0.46, n: 4, under: 0.5 },
      { x: 2.5, z: 0.48, w: 0.22, h: 0.15, y: 0.45, n: 4, under: 0.42 },
      { x: 3.0, z: 0.44, w: 0.22, h: 0.13, y: 0.42, n: 3.5, under: 0.42 },
      { x: 3.5, z: 0.36, w: 0.17, h: 0.1, y: 0.37, n: 3, under: 0.5 },
      { x: 3.95, z: 0.27, w: 0.1, h: 0.07, y: 0.32, under: 0.6 },
      { x: 4.3, z: 0.2, w: 0.05, h: 0.04, y: 0.28 },
    ].map((s) => ({ ...s, z: side * s.z }));
    add(new THREE.Mesh(loft(pod), paint));
    add(mouth(pod[0], 0.82, black));
    // Cooling gills on the top of the pod, behind the shoulder.
    for (let i = 0; i < 4; i++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.15), black);
      gill.position.set(3.02 + i * 0.075, 0.553 - i * 0.012, side * 0.44);
      gill.rotation.z = -0.16;
      add(gill);
    }
  }
  // Engine cover, rising from behind the driver into the airbox, with its intake, the shark
  // fin down its spine and the exhaust out of the back.
  add(
    new THREE.Mesh(
      loft([
        { x: 2.72, w: 0.11, h: 0.11, y: 0.84 },
        { x: 2.86, w: 0.16, h: 0.16, y: 0.78 },
        { x: 3.25, w: 0.18, h: 0.21, y: 0.66 },
        { x: 3.75, w: 0.15, h: 0.18, y: 0.55 },
        { x: 4.25, w: 0.1, h: 0.12, y: 0.46 },
        { x: 4.6, w: 0.06, h: 0.07, y: 0.42 },
      ]),
      paint,
    ),
  );
  add(mouth({ x: 2.72, w: 0.11, h: 0.11, y: 0.84 }, 0.72, black));
  add(
    plate(
      [
        [3.2, 0.875],
        [4.4, 0.74],
        [4.43, 0.6],
        [3.8, 0.7],
        [3.3, 0.83],
      ],
      0.014,
      carbon,
      0,
      false,
    ),
  );
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.16, 20, 1, true), titanium);
  exhaust.rotation.z = Math.PI / 2;
  exhaust.position.set(4.64, 0.44, 0);
  add(exhaust);
  const exhaustBore = new THREE.Mesh(new THREE.CircleGeometry(0.036, 20), black);
  exhaustBore.rotation.y = Math.PI / 2;
  exhaustBore.position.set(4.71, 0.44, 0);
  add(exhaustBore);

  // ------------------------------------------------------------ Cockpit
  const opening = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12), black);
  opening.scale.set(0.34, 0.04, 0.19);
  opening.position.set(2.45, 0.672, 0);
  add(opening);
  // Padded headrest round the driver's shoulders.
  const headrest = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 24, Math.PI), carbon);
  headrest.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  headrest.position.set(2.56, 0.69, 0);
  add(headrest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 28, 18), helmet);
  head.position.set(2.52, 0.77, 0);
  add(head);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.133, 28, 8, -0.75, 1.5, 1.15, 0.5), black);
  visor.rotation.y = Math.PI / 2;
  visor.position.copy(head.position);
  add(visor);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.127, 0.012, 8, 40), teal);
  band.rotation.x = Math.PI / 2;
  band.position.set(2.52, 0.8, 0);
  add(band);
  const wheelInCockpit = new THREE.Mesh(rounded(0.03, 0.07, 0.17, 0.012, 2), carbon);
  wheelInCockpit.position.set(2.22, 0.7, 0);
  wheelInCockpit.rotation.z = -0.5;
  add(wheelInCockpit);
  // The halo and its pillar.
  const halo = new THREE.CatmullRomCurve3([v(2.8, 0.66, -0.29), v(2.55, 0.8, -0.29), v(2.25, 0.86, -0.18), v(2.12, 0.875, 0), v(2.25, 0.86, 0.18), v(2.55, 0.8, 0.29), v(2.8, 0.66, 0.29)]);
  add(new THREE.Mesh(new THREE.TubeGeometry(halo, 48, 0.03, 10, false), carbon));
  add(rod(v(1.98, 0.58, 0), v(2.12, 0.875, 0), 0.03, carbon));
  // T-camera on the airbox: yellow for the first car of the team.
  const tCam = new THREE.Mesh(rounded(0.08, 0.04, 0.22, 0.012, 2), helmet);
  tCam.position.set(2.86, 0.99, 0);
  add(tCam);
  const tCamStem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.04), carbon);
  tCamStem.position.set(2.86, 0.94, 0);
  add(tCamStem);
  // Mirrors on two stalks each, glass facing back.
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(rounded(0.09, 0.06, 0.17, 0.022, 3), silver);
    housing.position.set(2.1, 0.78, side * 0.47);
    add(housing);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.045), chrome);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(2.147, 0.78, side * 0.47);
    add(glass);
    add(rod(v(2.18, 0.6, side * 0.3), v(2.12, 0.76, side * 0.43), 0.011, carbon));
    add(rod(v(2.02, 0.6, side * 0.27), v(2.08, 0.76, side * 0.42), 0.011, carbon));
  }
  // Camera pods on the nose, and the pitot probe in front of them.
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), carbon);
    pod.scale.set(0.08, 0.024, 0.024);
    pod.position.set(1.0, 0.43, side * 0.16);
    add(pod);
  }
  add(rod(v(0.62, 0.38, 0), v(0.62, 0.47, 0), 0.007, alloy));
  add(rod(v(0.62, 0.47, 0), v(0.5, 0.47, 0), 0.006, alloy));

  // ------------------------------------------------------------ Floor and diffuser
  const floorShape = new THREE.Shape(
    (
      [
        [1.65, 0.2],
        [2.0, 0.62],
        [2.3, 0.78],
        [3.85, 0.78],
        [4.05, 0.62],
        [4.2, 0.55],
        [4.78, 0.55],
        [4.78, -0.55],
        [4.2, -0.55],
        [4.05, -0.62],
        [3.85, -0.78],
        [2.3, -0.78],
        [2.0, -0.62],
        [1.65, -0.2],
      ] as const
    ).map(([x, z]) => new THREE.Vector2(x, z)),
  );
  const floor = new THREE.Mesh(new THREE.ExtrudeGeometry(floorShape, { depth: 0.022, bevelEnabled: false }), carbon);
  floor.rotation.x = Math.PI / 2;
  floor.position.y = 0.082;
  add(floor);
  // The floor's edge wing, curled up along each side, and the fences under its leading edge.
  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.016), carbon);
    edge.position.set(3.08, 0.1, side * 0.79);
    edge.rotation.x = side * -0.35;
    add(edge);
    for (let i = 0; i < 4; i++) {
      add(
        plate(
          [
            [1.78 + i * 0.05, 0.075],
            [2.25 + i * 0.07, 0.075],
            [2.2 + i * 0.07, 0.03],
            [1.85 + i * 0.05, 0.045],
          ],
          0.01,
          carbon,
          side * (0.24 + i * 0.1),
          false,
        ),
      );
    }
  }
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.014, 1.08), carbon);
  ramp.position.set(4.43, 0.19, 0);
  ramp.rotation.z = 0.3;
  add(ramp);
  for (const z of [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54]) {
    add(
      plate(
        [
          [4.06, 0.07],
          [4.8, 0.06],
          [4.8, 0.31],
        ],
        0.012,
        carbon,
        z,
        false,
      ),
    );
  }

  // ------------------------------------------------------------ Front wing
  // Four elements, a neutral section in the middle under the nose, sweeping up and back into
  // the endplates outboard.
  const outboard = (t: number) => t * t;
  const frontWing: [Station[], THREE.Material][] = [
    [element(0.98, { x: 0.0, y: 0.08, chord: 0.34, pitch: 0.06 }, { rise: 0.04, sweep: 0.02, chord: 0.3, twist: 0.08 }, outboard), carbon],
    [element(0.98, { x: 0.27, y: 0.135, chord: 0.17, pitch: 0.32 }, { rise: 0.07, sweep: 0.03, chord: 0.15, twist: 0.15 }, outboard), carbon],
    [element(0.98, { x: 0.38, y: 0.2, chord: 0.13, pitch: 0.55 }, { rise: 0.08, sweep: 0.04, chord: 0.12, twist: 0.18 }, outboard), carbon],
    [element(0.98, { x: 0.46, y: 0.27, chord: 0.1, pitch: 0.8 }, { rise: 0.06, sweep: 0.04, chord: 0.09, twist: 0.18 }, outboard), silver],
  ];
  for (const [stations, material] of frontWing) add(new THREE.Mesh(wingGeometry(aerofoil(0.11, 0.05), stations), material));
  for (const side of [-1, 1]) {
    add(
      endplate(
        [
          [0.0, 0.055],
          [0.32, 0.045],
          [0.62, 0.06],
          [0.66, 0.14],
          [0.62, 0.32],
          [0.5, 0.45],
          [0.32, 0.43],
          [0.14, 0.28],
          [0.03, 0.14],
        ],
        0.018,
        side * 0.99,
        carbon,
        teal,
      ),
    );
    // The footplate along the bottom of the endplate.
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.012, 0.07), carbon);
    foot.position.set(0.32, 0.05, side * 0.965);
    add(foot);
  }

  // ------------------------------------------------------------ Rear wing
  // Main plane and the DRS flap, their tips rolling down into the endplates; the beam wing
  // below over the diffuser; one swan-neck pylon; rain lights.
  const tips = (t: number) => t ** 6;
  add(new THREE.Mesh(wingGeometry(aerofoil(0.12, 0.06), element(0.5, { x: 4.66, y: 0.8, chord: 0.32, pitch: 0.12 }, { rise: -0.12, sweep: 0.02, chord: 0.3, twist: 0.1 }, tips)), carbon));
  add(new THREE.Mesh(wingGeometry(aerofoil(0.11, 0.05), element(0.5, { x: 4.93, y: 0.9, chord: 0.2, pitch: 0.5 }, { rise: -0.1, sweep: -0.01, chord: 0.18, twist: 0.1 }, tips)), carbon));
  add(new THREE.Mesh(wingGeometry(aerofoil(0.12, 0.05), element(0.36, { x: 4.7, y: 0.36, chord: 0.16, pitch: 0.15 }, { rise: 0, sweep: 0, chord: 0.16, twist: 0 }, tips, 9)), carbon));
  add(new THREE.Mesh(wingGeometry(aerofoil(0.12, 0.05), element(0.36, { x: 4.84, y: 0.43, chord: 0.12, pitch: 0.4 }, { rise: 0, sweep: 0, chord: 0.12, twist: 0 }, tips, 9)), carbon));
  for (const side of [-1, 1]) {
    add(
      endplate(
        [
          [4.64, 0.5],
          [4.9, 0.47],
          [5.16, 0.5],
          [5.2, 0.72],
          [5.18, 1.0],
          [5.08, 1.05],
          [4.8, 1.02],
          [4.66, 0.92],
          [4.62, 0.7],
        ],
        0.022,
        side * 0.512,
        carbon,
        teal,
      ),
    );
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.03), red);
    light.position.set(5.2, 0.76, side * 0.512);
    add(light);
  }
  add(
    plate(
      [
        [4.5, 0.42],
        [4.62, 0.4],
        [4.8, 0.6],
        [4.94, 0.82],
        [4.88, 0.87],
        [4.76, 0.8],
        [4.6, 0.58],
      ],
      0.03,
      carbon,
      0,
    ),
  );
  const drs = new THREE.Mesh(rounded(0.13, 0.07, 0.05, 0.02, 2), carbon);
  drs.position.set(4.9, 0.88, 0);
  add(drs);
  const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.08), red);
  rainLight.position.set(4.84, 0.32, 0);
  add(rainLight);

  // ------------------------------------------------------------ Wheels and suspension
  const radius = 0.36;
  const wheels: { x: number; width: number; front: boolean }[] = [
    { x: 1.0, width: 0.3, front: true },
    { x: 4.25, width: 0.4, front: false },
  ];
  for (const { x, width, front } of wheels) {
    for (const side of [-1, 1]) {
      const z = side * (0.66 + width / 2);
      const out = (d: number) => z + side * d;
      const tyre = new THREE.Mesh(tyreGeometry(radius, width), rubber);
      tyre.position.set(x, radius, z);
      add(tyre);
      // The rim's lip, the wheel cover inside it, and the centre-lock nut.
      const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.655, 0.011, 8, 48), alloy);
      lip.position.set(x, radius, out(width * 0.46));
      add(lip);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.65, 48), cover);
      disc.position.set(x, radius, out(width * 0.41));
      if (side < 0) disc.rotation.y = Math.PI;
      add(disc);
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 6), teal);
      nut.rotation.x = Math.PI / 2;
      nut.position.set(x, radius, out(width * 0.44));
      add(nut);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12), alloy);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(x, radius, out(width * 0.47));
      add(pin);
      // The compound's coloured band round the sidewall.
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.8, radius * 0.86, 48), compound);
      ring.position.set(x, radius, out(width / 2 + 0.002));
      if (side < 0) ring.rotation.y = Math.PI;
      add(ring);
      // Brake duct drum on the inside of the wheel, its scoop facing forward.
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.16, 24), carbon);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(x, radius, side * 0.64);
      add(drum);
      const scoop = new THREE.Mesh(rounded(0.14, 0.1, 0.1, 0.02, 2), carbon);
      scoop.position.set(x - 0.2, radius + 0.08, side * 0.6);
      add(scoop);
      const scoopMouth = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.06), black);
      scoopMouth.rotation.y = -Math.PI / 2;
      scoopMouth.position.set(x - 0.271, radius + 0.08, side * 0.6);
      add(scoopMouth);
      if (front) {
        // The little winglet arched over the front tyre.
        const arc = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.06, radius + 0.06, 0.13, 20, 1, true, Math.PI - 0.75, 1.5), carbonThin);
        arc.rotation.x = Math.PI / 2;
        arc.position.set(x, radius, side * 0.76);
        add(arc);
      }
      // Wishbones, the push rod (front) or pull rod (rear), and the track rod.
      const hub = z - side * width * 0.42;
      const upper = v(x, 0.52, hub);
      const lower = v(x, 0.22, hub);
      const inner = side * (front ? 0.13 : 0.11);
      add(rod(v(x - 0.25, front ? 0.5 : 0.55, inner), upper, 0.016, carbon));
      add(rod(v(x + 0.25, front ? 0.52 : 0.55, inner), upper, 0.016, carbon));
      add(rod(v(x - 0.3, 0.29, inner), lower, 0.016, carbon));
      add(rod(v(x + 0.3, 0.31, inner), lower, 0.016, carbon));
      if (front) add(rod(v(x, 0.25, hub - side * 0.02), v(x + 0.08, 0.55, side * 0.15), 0.014, carbon));
      else add(rod(v(x, 0.5, hub - side * 0.02), v(x - 0.15, 0.27, side * 0.13), 0.014, carbon));
      add(rod(v(x + (front ? -0.16 : 0.22), 0.4, inner), v(x + (front ? -0.12 : 0.18), 0.38, hub), 0.011, carbon));
    }
  }

  const group = new THREE.Group();
  car.position.x = -CAR / 2;
  group.add(car);
  group.scale.setScalar(1 / 30);
  return group;
}
