import * as THREE from "three";
import { rounded } from "./shapes";
import { liveryTexture, pageEdgeTexture, spineTexture, type SpineStyle } from "./textures";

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
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width * 0.84, 24), rim);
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

// Natural cork round coaster for the coffee mug.
export function buildCoaster() {
  const cork = new THREE.MeshStandardMaterial({ color: "#9c744c", roughness: 0.96 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.048, 0.0036, 36), cork);
  disc.position.y = 0.0018;
  return disc;
}

// ------------------------------------------------------------ Model car

// One cross-section of a lofted body: half width, half height, centre height, roundness.
type Section = { x: number; w: number; h: number; y: number; n?: number };

// A smooth body lofted through superellipse sections along x, with UVs for the livery:
// u from the first section to the last, v round the section from the right-hand waist.
function loft(sections: Section[], segments = 28) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const ring = segments + 1;
  sections.forEach((s, i) => {
    const e = 2 / (s.n ?? 3);
    for (let j = 0; j <= segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      positions.push(s.x, s.y + s.h * Math.sign(sn) * Math.abs(sn) ** e, s.w * Math.sign(c) * Math.abs(c) ** e);
      uvs.push(i / (sections.length - 1), j / segments);
    }
  });
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * ring + j;
      const b = a + ring;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // Close both ends with a fan.
  for (const [i, flip] of [
    [0, false],
    [sections.length - 1, true],
  ] as const) {
    const s = sections[i];
    const centre = positions.length / 3;
    positions.push(s.x, s.y, 0);
    uvs.push(i / (sections.length - 1), 0.25);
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

// A tyre turned on a lathe, its axis along z.
function tyreGeometry(radius: number, width: number) {
  const hw = width / 2;
  const rim = radius * 0.64;
  const profile = [
    [rim, -hw],
    [radius * 0.9, -hw],
    [radius * 0.98, -hw * 0.82],
    [radius, -hw * 0.45],
    [radius, hw * 0.45],
    [radius * 0.98, hw * 0.82],
    [radius * 0.9, hw],
    [rim, hw],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(profile, 40);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

// A 1:33 model of a modern grand prix car in silver, black and teal. Built in real metres,
// nose towards -x, then scaled down. Its wheels stand on y = 0.
export function buildRaceCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ map: liveryTexture(), metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  const carbon = new THREE.MeshPhysicalMaterial({ color: "#15161a", roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const teal = new THREE.MeshPhysicalMaterial({ color: "#11c8b8", roughness: 0.35, clearcoat: 0.8 });
  const rubber = new THREE.MeshStandardMaterial({ color: "#1c1c1f", roughness: 0.82 });
  const wheel = new THREE.MeshStandardMaterial({ color: "#2b2e33", metalness: 0.7, roughness: 0.35 });
  const stripe = new THREE.MeshStandardMaterial({ color: "#ffd23a", roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  const helmet = new THREE.MeshPhysicalMaterial({ color: "#ffd23a", roughness: 0.25, clearcoat: 1 });

  // Nose, monocoque, sidepods, coke-bottle waist and gearbox.
  car.add(
    new THREE.Mesh(
      loft([
        { x: 0.0, w: 0.07, h: 0.05, y: 0.22 },
        { x: 0.5, w: 0.13, h: 0.09, y: 0.27 },
        { x: 1.2, w: 0.2, h: 0.15, y: 0.34 },
        { x: 1.9, w: 0.28, h: 0.21, y: 0.4 },
        { x: 2.4, w: 0.42, h: 0.25, y: 0.41, n: 3.5 },
        { x: 2.65, w: 0.74, h: 0.21, y: 0.37, n: 4 },
        { x: 3.3, w: 0.72, h: 0.22, y: 0.37, n: 4 },
        { x: 3.9, w: 0.46, h: 0.22, y: 0.39 },
        { x: 4.45, w: 0.2, h: 0.18, y: 0.4 },
        { x: 4.9, w: 0.11, h: 0.11, y: 0.37 },
      ]),
      paint,
    ),
  );
  // Engine cover rising from behind the driver into the airbox.
  car.add(
    new THREE.Mesh(
      loft([
        { x: 2.72, w: 0.11, h: 0.09, y: 0.86 },
        { x: 2.86, w: 0.17, h: 0.14, y: 0.82 },
        { x: 3.3, w: 0.2, h: 0.2, y: 0.68 },
        { x: 3.9, w: 0.15, h: 0.16, y: 0.55 },
        { x: 4.5, w: 0.07, h: 0.07, y: 0.48 },
      ]),
      paint,
    ),
  );
  const intake = new THREE.Mesh(new THREE.CircleGeometry(1, 24), carbon);
  intake.scale.set(0.075, 0.06, 1);
  intake.rotation.y = -Math.PI / 2;
  intake.position.set(2.715, 0.87, 0);
  car.add(intake);
  // Shark fin.
  const fin = new THREE.Shape();
  fin.moveTo(3.2, 0.84);
  fin.lineTo(4.62, 0.9);
  fin.lineTo(4.62, 0.5);
  fin.lineTo(3.9, 0.62);
  const finMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.012, bevelEnabled: false }), paint);
  finMesh.position.z = -0.006;
  car.add(finMesh);

  // Cockpit opening, driver's helmet, halo and mirrors.
  const tCam = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.24), helmet);
  tCam.position.set(2.85, 0.97, 0);
  car.add(tCam);
  const tCamStem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.05), carbon);
  tCamStem.position.set(2.85, 0.91, 0);
  car.add(tCamStem);
  // Subtle nose pitot sensor antenna.
  car.add(rod(v(1.38, 0.44, 0), v(1.38, 0.62, 0), 0.008, wheel));
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), carbon);
  cockpit.scale.set(0.36, 0.05, 0.2);
  cockpit.position.set(2.42, 0.655, 0);
  car.add(cockpit);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), helmet);
  head.position.set(2.5, 0.74, 0);
  car.add(head);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.132, 24, 8, -0.7, 1.4, 1.2, 0.5), carbon);
  visor.rotation.y = Math.PI / 2;
  visor.position.copy(head.position);
  car.add(visor);
  const halo = new THREE.CatmullRomCurve3([v(2.78, 0.66, -0.32), v(2.5, 0.8, -0.31), v(2.2, 0.86, -0.17), v(2.1, 0.87, 0), v(2.2, 0.86, 0.17), v(2.5, 0.8, 0.31), v(2.78, 0.66, 0.32)]);
  car.add(new THREE.Mesh(new THREE.TubeGeometry(halo, 40, 0.032, 8, false), carbon));
  car.add(rod(v(1.95, 0.6, 0), v(2.1, 0.87, 0), 0.03, carbon));
  for (const side of [-1, 1]) {
    car.add(rod(v(2.15, 0.55, side * 0.3), v(2.1, 0.7, side * 0.46), 0.012, carbon));
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.14), paint);
    mirror.position.set(2.1, 0.72, side * 0.5);
    car.add(mirror);
  }

  // Sidepod inlets and leading-edge floor strakes.
  for (const side of [-1, 1]) {
    const inlet = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.28), carbon);
    inlet.position.set(2.62, 0.42, side * 0.52);
    car.add(inlet);
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.02), carbon);
    strake.position.set(2.15, 0.16, side * 0.64);
    strake.rotation.y = side * -0.14;
    car.add(strake);
  }

  // Floor.
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.025, 1.5), carbon);
  floor.position.set(3.1, 0.07, 0);
  car.add(floor);

  // Front wing: three elements between two endplates.
  [
    [0.05, 0.1, 0.42, 0],
    [0.3, 0.16, 0.26, -0.25],
    [0.46, 0.23, 0.2, -0.45],
  ].forEach(([x, y, depth, pitch], i) => {
    const plane = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.022, i === 0 ? 2 : 1.9 - i * 0.12), i === 0 ? carbon : paint);
    plane.position.set(x + depth / 2, y, 0);
    plane.rotation.z = pitch;
    car.add(plane);
  });
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.025), teal);
    plate.position.set(0.32, 0.18, side * 1.0);
    car.add(plate);
  }
  car.add(rod(v(0.3, 0.12, 0.12), v(0.45, 0.22, 0.08), 0.02, carbon));
  car.add(rod(v(0.3, 0.12, -0.12), v(0.45, 0.22, -0.08), 0.02, carbon));

  // Rear wing: main plane and flap on teal endplates, held up by a central pylon.
  for (const [y, x, depth] of [
    [0.78, 4.7, 0.34],
    [0.9, 4.82, 0.22],
  ]) {
    const plane = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.025, 1.0), carbon);
    plane.position.set(x + depth / 2, y, 0);
    plane.rotation.z = -0.25;
    car.add(plane);
  }
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.64, 0.025), teal);
    plate.position.set(4.92, 0.66, side * 0.51);
    car.add(plate);
  }
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.04), carbon);
  pylon.position.set(4.82, 0.56, 0);
  car.add(pylon);
  // DRS actuator pod and glowing red rear rain light.
  const drsPod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.055), carbon);
  drsPod.position.set(4.94, 0.9, 0);
  car.add(drsPod);
  const rainLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.12, 0.07),
    new THREE.MeshStandardMaterial({ color: "#ff2e2e", emissive: new THREE.Color("#ff2424"), emissiveIntensity: 1.4, roughness: 0.2 }),
  );
  rainLight.position.set(5.04, 0.34, 0);
  car.add(rainLight);

  // Wheels, with a coloured stripe on each sidewall, and the suspension arms reaching them.
  const wheels: [number, number][] = [
    [0.95, 0.3],
    [4.25, 0.4],
  ];
  const radius = 0.36;
  for (const [x, width] of wheels) {
    for (const side of [-1, 1]) {
      const z = side * (0.66 + width / 2);
      const tyre = new THREE.Mesh(tyreGeometry(radius, width), rubber);
      tyre.position.set(x, radius, z);
      car.add(tyre);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width * 0.86, 28), wheel);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(x, radius, z);
      car.add(hub);
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.74, radius * 0.8, 40), stripe);
      ring.position.set(x, radius, z + side * (width / 2 + 0.002));
      if (side < 0) ring.rotation.y = Math.PI;
      car.add(ring);
      // Center-lock anodized teal wheel nut.
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 16), teal);
      nut.rotation.x = Math.PI / 2;
      nut.position.set(x, radius, z + side * (width * 0.44));
      car.add(nut);
      const inner = side * 0.14;
      car.add(rod(v(x - 0.25, 0.42, inner), v(x, 0.44, z - side * width * 0.4), 0.018, carbon));
      car.add(rod(v(x + 0.25, 0.4, inner), v(x, 0.44, z - side * width * 0.4), 0.018, carbon));
      car.add(rod(v(x - 0.2, 0.22, inner), v(x, 0.26, z - side * width * 0.4), 0.018, carbon));
      car.add(rod(v(x + 0.22, 0.22, inner), v(x, 0.26, z - side * width * 0.4), 0.018, carbon));
    }
  }

  const group = new THREE.Group();
  car.position.x = -2.45;
  car.scale.setScalar(1);
  group.add(car);
  group.scale.setScalar(1 / 33);
  return group;
}
