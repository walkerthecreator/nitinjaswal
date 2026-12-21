import * as THREE from "three";
import { rounded } from "./shapes";

// The lived-in details: a trailing pothos, a candle, a string of warm bulbs along the foot
// of the pegboard and a couple of sticky notes.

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

// A stubby beeswax candle in a little amber glass, with a flickering flame.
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
      40,
    ),
    glass,
  );
  jar.userData.noShadow = true;
  group.add(jar);
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.0258, 0.0258, 0.03, 32), wax);
  fill.position.y = 0.019;
  group.add(fill);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.006, 6), new THREE.MeshStandardMaterial({ color: "#1d1712" }));
  wick.position.y = 0.037;
  group.add(wick);
  const flameMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb347").multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0.95 });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 14, 10), flameMaterial);
  flame.scale.set(1, 2.6, 1);
  flame.position.y = 0.0465;
  flame.userData.noShadow = true;
  group.add(flame);
  const label = new THREE.Mesh(rounded(0.022, 0.016, 0.001, 0.0005, 1), new THREE.MeshStandardMaterial({ color: "#f4ede0", roughness: 0.9 }));
  label.position.set(0, 0.024, 0.0283);
  group.add(label);
  const update = (seconds: number) => {
    const f = 1 + 0.08 * Math.sin(seconds * 13) * Math.sin(seconds * 7.3) + 0.05 * Math.sin(seconds * 3.1);
    flame.scale.set(1 / f, 2.6 * f, 1 / f);
    flame.rotation.z = 0.06 * Math.sin(seconds * 2.3);
  };
  return { group, update, flameAt: v(0, 0.05, 0) };
}
