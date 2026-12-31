import * as THREE from "three";
import { rounded } from "./shapes";

// The lived-in details: a trailing pothos, a candle, a string of warm bulbs along the foot
// of the pegboard, a couple of sticky notes and a pile of records.

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ------------------------------------------------------------ Pothos

// A heart-shaped leaf, flat in its local xz plane with the tip towards +z.
function leafGeometry(size: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.55, 0.05, -0.62, 0.55, -0.32, 0.78);
  shape.bezierCurveTo(-0.16, 0.9, -0.02, 0.92, 0, 1.12);
  shape.bezierCurveTo(0.02, 0.92, 0.16, 0.9, 0.32, 0.78);
  shape.bezierCurveTo(0.62, 0.55, 0.55, 0.05, 0, 0);
  const geometry = new THREE.ShapeGeometry(shape, 10);
  // Fold it a little along the midrib so it catches the light like a real leaf.
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    position.setXYZ(i, x * size, Math.abs(x) * size * 0.35 - (y / 1.12) ** 2 * size * 0.12, y * size);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A glazed pot with a golden pothos: a mound of leaves and a few vines that spill over the rim
// and trail across the desk.
export function buildPothos() {
  const group = new THREE.Group();
  const rand = seeded(23);
  const glaze = new THREE.MeshPhysicalMaterial({ color: "#efe7d6", roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const soil = new THREE.MeshStandardMaterial({ color: "#3a2a1f", roughness: 1 });
  const leafMaterials = ["#3f6b3a", "#4f7d3f", "#6a8f44", "#7c9a4e"].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide }),
  );
  const stem = new THREE.MeshStandardMaterial({ color: "#5d7a3a", roughness: 0.7 });

  // A rounded, slightly bellied pot on a little saucer.
  const potProfile = [
    [0, 0],
    [0.034, 0],
    [0.04, 0.006],
    [0.046, 0.03],
    [0.047, 0.056],
    [0.049, 0.07],
    [0.045, 0.072],
    [0.042, 0.066],
    [0, 0.064],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 48), glaze);
  pot.position.y = 0.004;
  group.add(pot);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.005, 40), glaze);
  saucer.position.y = 0.0025;
  group.add(saucer);
  const dirt = new THREE.Mesh(new THREE.CircleGeometry(0.042, 32), soil);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0.068;
  group.add(dirt);

  const leaves = [leafGeometry(0.022), leafGeometry(0.028), leafGeometry(0.034)];
  const addLeaf = (at: THREE.Vector3, heading: number, lift: number, size: number) => {
    const leaf = new THREE.Mesh(leaves[size], leafMaterials[Math.floor(rand() * leafMaterials.length)]);
    leaf.position.copy(at);
    leaf.rotation.set(-lift, heading, (rand() - 0.5) * 0.6, "YXZ");
    group.add(leaf);
  };

  // The mound: leaves on short petioles rising from the soil and arching outwards.
  for (let i = 0; i < 22; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.008 + rand() * 0.03;
    const h = 0.078 + rand() * 0.06;
    addLeaf(v(Math.cos(a) * r, h, Math.sin(a) * r), Math.PI / 2 - a, 0.2 + rand() * 0.7, 1 + Math.floor(rand() * 2));
  }

  // Vines over the rim: forward and to the left along the desk, one back towards the board.
  const vines: THREE.Vector3[][] = [
    [v(-0.02, 0.07, 0.03), v(-0.045, 0.062, 0.05), v(-0.06, 0.03, 0.065), v(-0.07, 0.004, 0.1), v(-0.09, 0.003, 0.17), v(-0.13, 0.003, 0.22)],
    [v(0.025, 0.07, 0.03), v(0.05, 0.06, 0.045), v(0.06, 0.028, 0.06), v(0.065, 0.004, 0.1), v(0.07, 0.003, 0.15)],
    [v(-0.03, 0.07, -0.01), v(-0.055, 0.06, -0.01), v(-0.065, 0.03, 0.0), v(-0.08, 0.004, 0.01), v(-0.12, 0.003, 0.03)],
  ];
  for (const points of vines) {
    const curve = new THREE.CatmullRomCurve3(points);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.0013, 6, false), stem));
    const count = Math.round(curve.getLength() / 0.018);
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 0.5);
      const at = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const side = i % 2 ? 1 : -1;
      const heading = Math.atan2(tangent.x, tangent.z) + side * (0.7 + rand() * 0.4);
      // Leaves on the desk lie nearly flat; those on the way over the rim hang more.
      const lift = at.y < 0.01 ? -0.08 : 0.4;
      addLeaf(at.add(v(0, 0.002, 0)), heading, lift, i > count - 2 ? 0 : Math.floor(rand() * 2));
    }
  }
  return group;
}

// Pothos vines trailing down from a pot above, their leaves hanging tip-down and turned to
// the room. `vines` are paths from the rim downwards, in the group's space.
export function buildHangingVines(vines: THREE.Vector3[][], seed = 61) {
  const group = new THREE.Group();
  const rand = seeded(seed);
  const leafMaterials = ["#3f6b3a", "#4f7d3f", "#6a8f44", "#7c9a4e"].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide }),
  );
  const stem = new THREE.MeshStandardMaterial({ color: "#5d7a3a", roughness: 0.7 });
  const leaves = [leafGeometry(0.018), leafGeometry(0.024), leafGeometry(0.03)];
  for (const points of vines) {
    const curve = new THREE.CatmullRomCurve3(points);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0012, 6, false), stem));
    const count = Math.round(curve.getLength() / 0.02);
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 0.4);
      const at = curve.getPointAt(t);
      const side = i % 2 ? 1 : -1;
      const leaf = new THREE.Mesh(leaves[i > count - 2 ? 0 : 1 + Math.floor(rand() * 2)], leafMaterials[Math.floor(rand() * leafMaterials.length)]);
      leaf.position.copy(at);
      // Alternate sides of the stem, tip down, faces mostly to the front.
      leaf.rotation.set(1.05 + rand() * 0.35, side * (0.5 + rand() * 0.5), side * (0.2 + rand() * 0.3), "YXZ");
      group.add(leaf);
    }
  }
  return group;
}

// ------------------------------------------------------------ Fairy lights

// A string of small warm bulbs pinned along the foot of the board, sagging between the pins.
// `pins` are points in the board's local space.
export function buildFairyLights(pins: THREE.Vector3[], sag = 0.035, spacing = 0.045) {
  const group = new THREE.Group();
  const wire = new THREE.MeshStandardMaterial({ color: "#6e6a5e", roughness: 0.6, metalness: 0.4 });
  const cap = new THREE.MeshStandardMaterial({ color: "#c9ab72", roughness: 0.35, metalness: 0.8 });
  const bulbs: THREE.MeshBasicMaterial[] = [];
  const bulbGeometry = new THREE.SphereGeometry(0.0062, 14, 10);
  bulbGeometry.scale(1, 1.35, 1);

  let index = 0;
  for (let p = 0; p < pins.length - 1; p++) {
    const a = pins[p];
    const b = pins[p + 1];
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= sag;
    mid.z += 0.01;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.0007, 5, false), wire));
    const n = Math.max(1, Math.round(curve.getLength() / spacing));
    for (let i = 0; i < n; i++) {
      const at = curve.getPointAt((i + 0.5) / n);
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.005, 10), cap);
      holder.position.copy(at);
      group.add(holder);
      const material = new THREE.MeshBasicMaterial({ color: "#ffd28a", toneMapped: false });
      material.userData.phase = index++ * 1.7;
      bulbs.push(material);
      const bulb = new THREE.Mesh(bulbGeometry, material);
      bulb.position.copy(at).add(v(0, -0.0078, 0.0005));
      bulb.userData.noShadow = true;
      group.add(bulb);
    }
  }

  const warm = new THREE.Color("#ffc874");
  const update = (seconds: number) => {
    // A slow, uneven shimmer, like cheap bulbs on a long string.
    for (const material of bulbs) {
      const phase = material.userData.phase as number;
      const level = 1.35 + 0.25 * Math.sin(seconds * 1.3 + phase) * Math.sin(seconds * 0.47 + phase * 0.6);
      material.color.copy(warm).multiplyScalar(level);
    }
  };
  update(0);
  return { group, update };
}

// ------------------------------------------------------------ Sticky notes

// A square paper note with a hand-drawn doodle, standing in its local xy plane.
export function buildStickyNote(color: string, draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 0.052) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 256);
    // The glued strip along the top is a touch darker.
    ctx.fillStyle = "rgba(0,0,0,0.05)";
    ctx.fillRect(0, 0, 256, 38);
    ctx.strokeStyle = "#2a2f45";
    ctx.fillStyle = "#2a2f45";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    draw(ctx, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  // Paper that curls away from the board towards its free bottom edge.
  const geometry = new THREE.PlaneGeometry(size, size, 6, 6);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const free = Math.max(0, (size / 2 - 0.012 - y) / (size - 0.012));
    position.setZ(i, free ** 2 * 0.012);
  }
  geometry.computeVertexNormals();
  const note = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, side: THREE.DoubleSide }));
  return note;
}

// A tiny to-do list: three boxes, two of them ticked.
export function drawChecklist(ctx: CanvasRenderingContext2D) {
  [70, 130, 190].forEach((y, i) => {
    ctx.strokeRect(34, y - 18, 30, 30);
    if (i < 2) {
      ctx.beginPath();
      ctx.moveTo(38, y - 4);
      ctx.lineTo(48, y + 8);
      ctx.lineTo(70, y - 26);
      ctx.stroke();
    }
    // A scribbled line of writing.
    ctx.beginPath();
    ctx.moveTo(86, y);
    for (let x = 86; x < 210 - i * 26; x += 12) ctx.quadraticCurveTo(x + 3, y - 10, x + 6, y - 2), ctx.quadraticCurveTo(x + 9, y + 6, x + 12, y);
    ctx.stroke();
  });
}

// A little hand-drawn sun.
export function drawSun(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.arc(128, 140, 36, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 52, 140 + Math.sin(a) * 52);
    ctx.lineTo(128 + Math.cos(a) * 72, 140 + Math.sin(a) * 72);
    ctx.stroke();
  }
}

// A round brass pushpin, its point along local -z.
export function buildPin(color: string) {
  const group = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0046, 0.004, 20), new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1 }));
  head.rotation.x = Math.PI / 2;
  head.position.z = 0.004;
  group.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0022, 0.004, 12), head.material);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = 0.001;
  group.add(neck);
  return group;
}

// The candle's label: kraft paper with a printed border and a small honeycomb.
function candleLabelTexture() {
  const w = 512;
  const h = 160;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#e9dcc2";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#5b4630";
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    // Seven hexagons, a cell of comb.
    const hex = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        if (i === 0) ctx.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
        else ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
      ctx.closePath();
      ctx.stroke();
    };
    ctx.lineWidth = 3;
    const r = 15;
    const dx = r * Math.sqrt(3);
    hex(w / 2, h / 2, r);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      hex(w / 2 + Math.cos(a) * dx, h / 2 + Math.sin(a) * dx, r);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A stubby beeswax candle in a little amber glass, burned down a way: a glossy pool of melted
// wax round a curled wick with a glowing tip, a rim of solid wax at the glass, a kraft label,
// and its wooden lid set down beside it. The flame flickers.
export function buildCandle() {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: "#c98a3c", roughness: 0.08, transmission: 0.6, thickness: 0.004, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const wax = new THREE.MeshStandardMaterial({ color: "#f2e2bd", roughness: 0.6, emissive: "#ffb24a", emissiveIntensity: 0.18 });
  const jar = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 0],
        [0.026, 0],
        [0.028, 0.003],
        [0.028, 0.05],
        [0.0265, 0.05],
        [0.0265, 0.004],
        [0, 0.004],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      48,
    ),
    glass,
  );
  jar.userData.noShadow = true;
  group.add(jar);
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.0258, 0.0258, 0.029, 40), wax);
  fill.position.y = 0.0185;
  group.add(fill);
  // The top of the wax: a ring still solid at the glass, sloping down into the pool.
  const rim = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0.0258, 0.0332],
        [0.0258, 0.0352],
        [0.0225, 0.035],
        [0.0195, 0.0341],
        [0.0185, 0.0338],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      48,
    ),
    wax,
  );
  group.add(rim);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(0.0188, 40),
    new THREE.MeshPhysicalMaterial({ color: "#e8bf74", roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: "#ff9a2a", emissiveIntensity: 0.3 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.0338;
  pool.userData.noShadow = true;
  group.add(pool);
  // The wick, curling over at the top, and its ember.
  const wickPath = new THREE.CatmullRomCurve3([v(0, 0.0334, 0), v(0, 0.037, 0), v(0.0004, 0.0398, 0), v(0.0014, 0.0412, 0)]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(wickPath, 12, 0.00055, 6, false), new THREE.MeshStandardMaterial({ color: "#1d1712", roughness: 0.9 })));
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0008, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff6a1a").multiplyScalar(2), toneMapped: false }));
  ember.position.set(0.0014, 0.0412, 0);
  ember.userData.noShadow = true;
  group.add(ember);
  const flameMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb347").multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0.95 });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 14, 10), flameMaterial);
  flame.scale.set(1, 2.6, 1);
  flame.position.y = 0.0475;
  flame.userData.noShadow = true;
  group.add(flame);
  // The flame's blue root.
  const root = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color("#4d7dff").multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.6 }));
  root.scale.set(1, 0.8, 1);
  root.position.y = 0.0405;
  root.userData.noShadow = true;
  group.add(root);
  // The label, curved round the front of the glass.
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0283, 0.0283, 0.019, 24, 1, true, -0.55, 1.1),
    new THREE.MeshStandardMaterial({ map: candleLabelTexture(), roughness: 0.9 }),
  );
  label.position.y = 0.024;
  group.add(label);
  // Its lid, set down on the desk beside it: a pale oak cap with a turned knob, on a cork seal.
  const lid = new THREE.Group();
  const oak = new THREE.MeshPhysicalMaterial({ color: "#c49a68", roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.0262, 0.0262, 0.004, 40), new THREE.MeshStandardMaterial({ color: "#a57e55", roughness: 0.95 }));
  seal.position.y = 0.002;
  lid.add(seal);
  const cap = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 0.004],
        [0.029, 0.004],
        [0.0292, 0.0085],
        [0.0284, 0.0098],
        [0, 0.0098],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      48,
    ),
    oak,
  );
  lid.add(cap);
  const knob = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 0.0098],
        [0.0045, 0.0098],
        [0.0032, 0.0115],
        [0.0052, 0.0138],
        [0.0046, 0.0152],
        [0, 0.0156],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      24,
    ),
    oak,
  );
  lid.add(knob);
  lid.position.set(-0.052, 0, 0.026);
  group.add(lid);
  const update = (seconds: number) => {
    const f = 1 + 0.08 * Math.sin(seconds * 13) * Math.sin(seconds * 7.3) + 0.05 * Math.sin(seconds * 3.1);
    flame.scale.set(1 / f, 2.6 * f, 1 / f);
    flame.rotation.z = 0.06 * Math.sin(seconds * 2.3);
  };
  return { group, update, flameAt: v(0, 0.05, 0) };
}

// ------------------------------------------------------------ Records

// Concentric grooves with a faint sheen, and a paper label in the middle.
function vinylTexture(label: string) {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const c = size / 2;
    ctx.fillStyle = "#0b0b0c";
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
    const rand = seeded(31);
    for (let r = c * 0.36; r < c * 0.98; r += 1.6) {
      ctx.strokeStyle = `rgba(255,255,255,${0.02 + rand() * 0.035})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The gaps between songs.
    for (const k of [0.52, 0.66, 0.8]) {
      ctx.strokeStyle = "rgba(0,0,0,0.9)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(c, c, c * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = label;
    ctx.beginPath();
    ctx.arc(c, c, c * 0.33, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillRect(c - c * 0.2, c - c * 0.14, c * 0.4, 6);
    ctx.fillRect(c - c * 0.14, c - c * 0.08, c * 0.28, 4);
    ctx.fillStyle = "#0b0b0c";
    ctx.beginPath();
    ctx.arc(c, c, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Original sleeve art: flat print-shop designs in a few inks, with a little wear at the edges.
function sleeveTexture(paint: (ctx: CanvasRenderingContext2D, size: number) => void) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    paint(ctx, size);
    // Ring wear: the faint circle a record leaves on its sleeve, and scuffed edges.
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    const rand = seeded(13);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(255,250,240,${rand() * 0.18})`;
      const edge = Math.floor(rand() * 4);
      const t = rand() * size;
      const [x, y] = edge === 0 ? [t, rand() * 6] : edge === 1 ? [t, size - rand() * 6] : edge === 2 ? [rand() * 6, t] : [size - rand() * 6, t];
      ctx.fillRect(x, y, 2 + rand() * 6, 1 + rand() * 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A low sun over the sea, in three inks.
const sunsetSleeve = (ctx: CanvasRenderingContext2D, s: number) => {
  ctx.fillStyle = "#e9dcc3";
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = "#d9542f";
  ctx.beginPath();
  ctx.arc(s * 0.5, s * 0.58, s * 0.22, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#1f3b4d";
  for (let i = 0; i < 6; i++) ctx.fillRect(s * 0.18, s * (0.62 + i * 0.045), s * 0.64, s * (0.018 - i * 0.002));
  ctx.font = `600 ${s * 0.045}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.fillText("SIDE A · 33⅓", s * 0.08, s * 0.12);
};

// Big overlapping discs in two colours, a jazz-label kind of design.
const discsSleeve = (ctx: CanvasRenderingContext2D, s: number) => {
  ctx.fillStyle = "#1c1c1e";
  ctx.fillRect(0, 0, s, s);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "#2f7d6d";
  ctx.beginPath();
  ctx.arc(s * 0.38, s * 0.45, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c79a3a";
  ctx.beginPath();
  ctx.arc(s * 0.62, s * 0.58, s * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#e9e2d0";
  ctx.fillRect(s * 0.08, s * 0.86, s * 0.42, s * 0.022);
  ctx.fillRect(s * 0.08, s * 0.9, s * 0.26, s * 0.016);
};

// A few records leaning against the wall, sleeves face out, one disc half out of its sleeve.
// Built standing on y = 0 with their backs to -z.
export function buildRecords() {
  const group = new THREE.Group();
  const size = 0.31;
  const card = new THREE.MeshStandardMaterial({ color: "#d9cfbd", roughness: 0.92 });
  const sleeves = [sleeveTexture(sunsetSleeve), sleeveTexture(discsSleeve)];
  const tilt = 0.13;
  // Back to front: each leans on the one behind it, a little further out at the foot.
  [0, 1].forEach((i) => {
    const art = new THREE.MeshStandardMaterial({ map: sleeves[i], roughness: 0.82 });
    // Faces: +x, -x, +y, -y, +z (front), -z.
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(size, size, 0.003), [card, card, card, card, art, card]);
    sleeve.geometry.translate(0, size / 2, 0);
    sleeve.position.set(i * 0.022, 0, i * 0.012);
    sleeve.rotation.set(-tilt, i * 0.05, i * -0.015);
    group.add(sleeve);
  });

  // The back record's disc, pulled half out of the top of its sleeve.
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.0016, 96), [
    new THREE.MeshStandardMaterial({ color: "#0b0b0c", roughness: 0.3 }),
    new THREE.MeshPhysicalMaterial({ map: vinylTexture("#c63b2d"), roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.18 }),
    new THREE.MeshStandardMaterial({ color: "#0b0b0c", roughness: 0.3 }),
  ]);
  const holder = new THREE.Group();
  holder.rotation.x = -tilt;
  disc.rotation.x = Math.PI / 2;
  disc.position.set(-0.03, size * 0.62, -0.004);
  holder.add(disc);
  group.add(holder);
  return group;
}
