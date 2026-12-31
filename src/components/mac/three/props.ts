import * as THREE from "three";
import { rounded } from "./shapes";

// Things on the desk around the computer: the desk itself, a lamp, a mug and a notepad.

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// A rod between two points.
function rod(from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material) {
  const length = from.distanceTo(to);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(v(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

// A solid desk top with a softly rounded front edge, rather than an endless floor.
export function buildDesk(top: THREE.Material, edge: THREE.Material, { left = -1.2, right = 1.2, back = -0.98 } = {}) {
  const group = new THREE.Group();
  const width = right - left;
  const x = (left + right) / 2;
  const thickness = 0.034;
  const front = 0.52;
  const depth = front - back;

  const slab = new THREE.Mesh(rounded(width, thickness, depth, 0.007, 5), top);
  slab.position.set(x, -thickness / 2, front - depth / 2);
  group.add(slab);

  // A darker lacquered band along the front edge, like a solid wood lipping.
  const lip = new THREE.Mesh(rounded(width - 0.01, thickness - 0.006, 0.012, 0.004, 3), edge);
  lip.position.set(x, -thickness / 2, front - 0.0045);

  // Underneath, for views that look past the front edge: an apron and four square legs
  // down to the floor.
  const floor = -0.74;
  const apron = new THREE.Mesh(rounded(width - 0.1, 0.07, 0.02, 0.004, 2), edge);
  apron.position.set(x, -thickness - 0.035, front - 0.05);
  group.add(apron);
  for (const lx of [left + 0.05, right - 0.05]) {
    for (const lz of [front - 0.05, back + 0.05]) {
      const leg = new THREE.Mesh(rounded(0.05, -floor - thickness, 0.05, 0.004, 2), edge);
      leg.position.set(lx, (floor - thickness) / 2, lz);
      group.add(leg);
    }
  }
  group.add(lip);
  return group;
}

// A small enamel desk lamp with a two-part arm, brass knuckles and a dome shade. Returns
// the bulb position and where it points, so the scene can put a light there.
export function buildLamp(enamel: THREE.Material, inside: THREE.Material, brass: THREE.Material, bulb: THREE.Material, cordMaterial: THREE.Material) {
  // Lathed parts can face either way; render both sides so nothing goes missing.
  const group = new THREE.Group();

  // Weighted round base.
  const base = new THREE.Mesh(
    new THREE.LatheGeometry(
      [v(0, 0, 0), v(0.056, 0, 0), v(0.058, 0.003, 0), v(0.056, 0.011, 0), v(0.04, 0.019, 0), v(0.014, 0.022, 0), v(0, 0.022, 0)].map((p) => new THREE.Vector2(p.x, p.y)),
      48,
    ),
    enamel,
  );
  group.add(base);
  const felt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.0015, 40), cordMaterial);
  felt.position.y = -0.0005;
  group.add(felt);

  const shoulder = v(0, 0.03, 0);
  const elbow = v(0.025, 0.24, -0.045);
  const head = v(0.1, 0.285, 0.075);
  const knuckle = new THREE.SphereGeometry(0.0085, 20, 12);
  for (const at of [shoulder, elbow, head]) {
    const joint = new THREE.Mesh(knuckle, brass);
    joint.position.copy(at);
    group.add(joint);
  }
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.012, 24), brass);
  collar.position.set(0, 0.025, 0);
  group.add(collar);

  // Each arm is a pair of thin rods with a spring, as on an architect's lamp.
  for (const [a, b] of [
    [shoulder, elbow],
    [elbow, head],
  ]) {
    const side = b.clone().sub(a).cross(v(0, 0, 1)).normalize().multiplyScalar(0.0045);
    if (side.lengthSq() === 0) side.set(0.0045, 0, 0);
    group.add(rod(a.clone().add(side), b.clone().add(side), 0.0028, enamel));
    group.add(rod(a.clone().sub(side), b.clone().sub(side), 0.0028, enamel));
  }
  const spring = rod(v(0.006, 0.06, -0.006), v(0.02, 0.19, -0.034), 0.0022, brass);
  group.add(spring);

  // The shade points down and forward, onto the desk in front of the computer.
  const aim = v(0.17, 0, 0.27);
  const axis = aim.clone().sub(head).normalize();
  const shade = new THREE.Group();
  shade.position.copy(head);
  shade.quaternion.setFromUnitVectors(v(0, -1, 0), axis);
  group.add(shade);

  const profile = [
    [0.0, 0.016],
    [0.012, 0.016],
    [0.014, 0.008],
    [0.018, -0.006],
    [0.028, -0.026],
    [0.041, -0.044],
    [0.05, -0.056],
    [0.053, -0.06],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(profile, 56);
  shade.add(new THREE.Mesh(geometry, enamel));
  const lining = new THREE.Mesh(geometry, inside);
  lining.scale.setScalar(0.985);
  shade.add(lining);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.0018, 8, 64), enamel);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.06;
  shade.add(rim);

  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.017, 24, 16), bulb);
  glow.position.y = -0.03;
  glow.userData.noShadow = true;
  shade.add(glow);

  // Mains cord, off the back of the base and away out of the light.
  const curve = new THREE.CatmullRomCurve3([v(-0.02, 0.008, -0.045), v(-0.04, 0.0018, -0.08), v(-0.03, 0.0018, -0.2), v(0.02, 0.0018, -0.4)]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0018, 8, false), cordMaterial));

  group.updateMatrixWorld(true);
  const bulbAt = glow.getWorldPosition(new THREE.Vector3());
  return { group, bulb: bulbAt, aim: bulbAt.clone().add(axis) };
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { c, ctx };
}

function colour(c: HTMLCanvasElement, srgb = true) {
  const texture = new THREE.CanvasTexture(c);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// ------------------------------------------------------------ Mug

// The mug's profile, from the middle of its underside, round the unglazed foot ring, up the
// outside, over the rim and down the inside to the middle of the floor.
const MUG: [number, number][] = [
  [0, 0.0012],
  [0.024, 0.0012],
  [0.027, 0],
  [0.0305, 0],
  [0.0325, 0.0025],
  [0.0345, 0.006],
  [0.036, 0.02],
  [0.0368, 0.05],
  [0.0372, 0.08],
  [0.0375, 0.0885],
  [0.0368, 0.0905],
  [0.0352, 0.0905],
  [0.0345, 0.0885],
  [0.0338, 0.06],
  [0.0332, 0.02],
  [0.031, 0.0095],
  [0.024, 0.0085],
  [0, 0.0085],
];
const COFFEE_Y = 0.062;

// Speckled stoneware: bare sandy clay on the foot, a ragged glaze line above it, the teal glaze
// pooling darker low down and breaking to brown over the rim, an oatmeal glaze inside with a
// tide mark above the coffee, and iron spots all over. v follows the profile point by point,
// as LatheGeometry lays it out; the second canvas is the matching clearcoat (red) and
// roughness (green): the bare clay takes neither gloss nor coat.
function mugTextures() {
  const W = 256;
  const H = 1024;
  const rand = seeded(17);
  const { c, ctx } = canvas(W, H);
  const mask = canvas(W, H);
  const last = MUG.length - 1;
  const y = (point: number) => (1 - point / last) * H;
  const band = (from: number, to: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, y(to), W, y(from) - y(to));
  };
  band(0, 5, "#cdb79a");
  const outside = ctx.createLinearGradient(0, y(5), 0, y(9));
  outside.addColorStop(0, "#0b4f57");
  outside.addColorStop(0.35, "#11656f");
  outside.addColorStop(1, "#1a7c84");
  band(5, 9, outside);
  const rim = ctx.createLinearGradient(0, y(9), 0, y(12));
  rim.addColorStop(0, "#2a8a8c");
  rim.addColorStop(0.5, "#9c7a55");
  rim.addColorStop(1, "#d8c8a8");
  band(9, 12, rim);
  band(12, last, "#e4d8bf");
  // The glaze line: drips and a wavering edge over the bare clay.
  ctx.fillStyle = "#0b4f57";
  for (let x = 0; x < W; x += 2) {
    const drip = rand() < 0.05 ? 6 + rand() * 18 : 0;
    ctx.fillRect(x, y(5) - 2, 2, 4 + Math.sin(x * 0.11) * 3 + rand() * 3 + drip);
  }
  // The coffee's tide mark on the inside, just above the surface.
  const tide = 13 - (COFFEE_Y + 0.003 - 0.06) / (0.0885 - 0.06);
  ctx.fillStyle = "rgba(92,58,30,0.45)";
  ctx.fillRect(0, y(tide) - 3, W, 5);
  ctx.fillStyle = "rgba(92,58,30,0.12)";
  ctx.fillRect(0, y(tide), W, y(13) - y(tide));
  // Iron spots.
  for (let i = 0; i < 2600; i++) {
    const r = rand() < 0.85 ? 0.6 + rand() * 0.9 : 1.4 + rand() * 1.4;
    ctx.fillStyle = `rgba(${40 + rand() * 30},${26 + rand() * 18},${16 + rand() * 12},${0.45 + rand() * 0.45})`;
    ctx.beginPath();
    ctx.ellipse(rand() * W, rand() * H, r, r * (0.6 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Clearcoat in red, roughness in green.
  mask.ctx.fillStyle = "rgb(255,46,0)";
  mask.ctx.fillRect(0, 0, W, H);
  mask.ctx.fillStyle = "rgb(0,235,0)";
  mask.ctx.fillRect(0, y(5) + 4, W, H - y(5));
  return { map: colour(c), mask: colour(mask.c, false) };
}

// The coffee's surface: crema, darker in the middle, a ring of fine bubbles at the edge.
function cremaTexture() {
  const S = 256;
  const rand = seeded(29);
  const { c, ctx } = canvas(S, S);
  const m = S / 2;
  const crema = ctx.createRadialGradient(m - 10, m + 8, 4, m, m, m);
  crema.addColorStop(0, "#5a321a");
  crema.addColorStop(0.45, "#80502a");
  crema.addColorStop(0.85, "#a8763f");
  crema.addColorStop(1, "#c4945a");
  ctx.fillStyle = crema;
  ctx.fillRect(0, 0, S, S);
  // Tiger-striping in the crema.
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * m * 0.95;
    ctx.fillStyle = rand() < 0.5 ? "rgba(60,30,14,0.12)" : "rgba(214,170,110,0.1)";
    ctx.beginPath();
    ctx.ellipse(m + Math.cos(a) * r, m + Math.sin(a) * r, 3 + rand() * 9, 1 + rand() * 3, a + Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2;
    const r = m * (0.82 + rand() * 0.17);
    ctx.strokeStyle = `rgba(232,200,150,${0.25 + rand() * 0.4})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, 0.8 + rand() * 1.8, 0, Math.PI * 2);
    ctx.stroke();
  }
  return colour(c);
}

// A speckled stoneware mug, teal outside and oatmeal inside, with coffee in it.
export function buildMug() {
  const group = new THREE.Group();
  const { map, mask } = mugTextures();
  const glaze = new THREE.MeshPhysicalMaterial({ map, roughnessMap: mask, roughness: 1, clearcoat: 1, clearcoatMap: mask, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
  group.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        MUG.map(([r, h]) => new THREE.Vector2(r, h)),
        64,
      ),
      glaze,
    ),
  );
  // A pulled handle, thicker where it leaves the wall. Its UVs all sample the outside glaze.
  const path = new THREE.CatmullRomCurve3([v(0.033, 0.075, 0), v(0.05, 0.077, 0), v(0.061, 0.063, 0), v(0.06, 0.041, 0), v(0.05, 0.027, 0), v(0.034, 0.023, 0)]);
  const handleGeometry = new THREE.TubeGeometry(path, 40, 0.0058, 12, false);
  const uv = handleGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 0.36 + uv.getY(i) * 0.08);
  const handle = new THREE.Mesh(handleGeometry, glaze);
  handle.scale.z = 0.8;
  group.add(handle);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.0337, 48), new THREE.MeshPhysicalMaterial({ map: cremaTexture(), roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = COFFEE_Y;
  group.add(coffee);
  return group;
}

// ------------------------------------------------------------ Notepad

const PAD = { w: 0.104, d: 0.148 };

// The top sheet: cream paper, blue rules and a red margin, the punched holes along the top, a
// few lines of pencil notes and scribble, a little sketch, and the dog-eared corner turned
// back to show the sheet beneath.
function pageTexture(hand: string) {
  const W = 520;
  const H = 740;
  const rand = seeded(13);
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = "#f3ecdc";
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(120,100,70,${rand() * 0.05})`;
    ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 3, 1 + rand() * 3);
  }
  ctx.fillStyle = "#9eb4cc";
  for (let row = 120; row < H - 20; row += 34) ctx.fillRect(0, row, W, 2);
  ctx.fillStyle = "#e0a49a";
  ctx.fillRect(66, 70, 2, H - 70);
  // Punched holes for the coil.
  ctx.fillStyle = "#3a332b";
  for (let i = 0; i < 17; i++) {
    const x = (i + 0.5) * (W / 17);
    ctx.beginPath();
    ctx.roundRect(x - 6, 22, 12, 16, 4);
    ctx.fill();
  }
  // Pencil notes: a heading in hand, then lines of scribble that read as writing from a step
  // back, a couple ticked off.
  ctx.fillStyle = "#3a3a42";
  ctx.font = `700 46px ${hand}`;
  ctx.fillText("ideas", 84, 108);
  ctx.strokeStyle = "rgba(48,48,58,0.9)";
  ctx.lineWidth = 3.6;
  ctx.lineCap = "round";
  const rows = [0.8, 0.62, 0.72, 0.45, 0.68, 0.3];
  rows.forEach((length, i) => {
    const base = 120 + 34 * (i + 1) - 9;
    let x = 92;
    const end = 92 + length * 380;
    ctx.beginPath();
    ctx.moveTo(x, base);
    while (x < end) {
      const step = 5 + rand() * 6;
      x += step;
      ctx.lineTo(x, base - 4 - rand() * 9);
      x += step * 0.6;
      ctx.lineTo(x, base - rand() * 2);
      if (rand() < 0.12) x += 10;
      ctx.moveTo(x, base);
    }
    ctx.stroke();
    // Ticks for the first two.
    if (i < 2) {
      ctx.beginPath();
      ctx.moveTo(74, base - 8);
      ctx.lineTo(79, base - 2);
      ctx.lineTo(88, base - 16);
      ctx.stroke();
    }
  });
  // A small sketch of a speaker cabinet and its knobs, by the margin of the notes.
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = "rgba(48,48,58,0.85)";
  ctx.strokeRect(300, 380, 130, 88);
  ctx.strokeRect(312, 404, 106, 54);
  for (const x of [330, 360, 390]) {
    ctx.beginPath();
    ctx.arc(x, 392, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(340, 380);
  ctx.quadraticCurveTo(365, 362, 390, 380);
  ctx.stroke();
  // The dog-ear: the sheet beneath, a shade darker, with the fold's soft shadow.
  const fold = 72;
  ctx.fillStyle = "#e6dcc6";
  ctx.beginPath();
  ctx.moveTo(W, H - fold);
  ctx.lineTo(W, H);
  ctx.lineTo(W - fold, H);
  ctx.closePath();
  ctx.fill();
  const shade = ctx.createLinearGradient(W - fold / 2, H - fold / 2, W - fold / 2 - 14, H - fold / 2 - 14);
  shade.addColorStop(0, "rgba(80,60,30,0.28)");
  shade.addColorStop(1, "rgba(80,60,30,0)");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(W, H - fold - 16);
  ctx.lineTo(W, H - fold);
  ctx.lineTo(W - fold, H);
  ctx.lineTo(W - fold - 16, H);
  ctx.closePath();
  ctx.fill();
  return colour(c);
}

// Kraft board, a little fibrous.
function kraftTexture() {
  const S = 256;
  const rand = seeded(7);
  const { c, ctx } = canvas(S, S);
  ctx.fillStyle = "#b48a5c";
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    ctx.strokeStyle = rand() < 0.5 ? `rgba(90,60,30,${rand() * 0.2})` : `rgba(230,200,160,${rand() * 0.18})`;
    ctx.lineWidth = 0.6 + rand();
    const x = rand() * S;
    const y = rand() * S;
    const a = rand() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (3 + rand() * 8), y + Math.sin(a) * (3 + rand() * 8));
    ctx.stroke();
  }
  return colour(c);
}

// Stacked page edges for the sides of the block.
function edgesTexture() {
  const rand = seeded(5);
  const { c, ctx } = canvas(64, 128);
  ctx.fillStyle = "#efe6d2";
  ctx.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = `rgba(150,130,100,${0.1 + rand() * 0.2})`;
    ctx.fillRect(0, y, 64, 1);
  }
  return colour(c);
}

// A top-bound spiral notepad on a kraft back, its top sheet written on and dog-eared, with a
// pencil lying across it.
export function buildNotepad(hand: string) {
  const group = new THREE.Group();
  const { w, d } = PAD;
  const board = 0.0016;
  const block = 0.0072;
  const kraft = new THREE.MeshStandardMaterial({ map: kraftTexture(), roughness: 0.9 });
  const back = new THREE.Mesh(rounded(w + 0.003, board, d + 0.004, 0.0007, 2), kraft);
  back.position.y = board / 2;
  group.add(back);
  const edges = new THREE.MeshStandardMaterial({ map: edgesTexture(), roughness: 0.95 });
  const sheet = new THREE.MeshStandardMaterial({ map: pageTexture(hand), roughness: 0.9 });
  const pages = new THREE.Mesh(new THREE.BoxGeometry(w, block, d), [edges, edges, sheet, edges, edges, edges]);
  pages.position.y = board + block / 2;
  group.add(pages);
  const top = board + block;

  // The dog-ear: the corner of the top sheet folded back on itself, lifting a little.
  const fold = (72 / 520) * w;
  const corner = new THREE.BufferGeometry();
  corner.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([w / 2 - fold, top + 0.0002, d / 2, w / 2, top + 0.0002, d / 2 - fold, w / 2 - fold * 0.62, top + 0.0024, d / 2 - fold * 0.62], 3),
  );
  corner.computeVertexNormals();
  const flap = new THREE.Mesh(corner, new THREE.MeshStandardMaterial({ color: "#ece3cf", roughness: 0.9, side: THREE.DoubleSide }));
  flap.userData.noShadow = true;
  group.add(flap);

  // The coil: a loop of dark wire through each hole, round the top edge of pads and board.
  const wire = new THREE.MeshStandardMaterial({ color: "#2a2b30", metalness: 0.85, roughness: 0.35 });
  const loop = new THREE.TorusGeometry(0.0055, 0.0006, 6, 20);
  for (let i = 0; i < 17; i++) {
    const coil = new THREE.Mesh(loop, wire);
    coil.rotation.set(0.12, Math.PI / 2, 0);
    coil.position.set(-w / 2 + (i + 0.5) * (w / 17), top / 2 + 0.0004, -d / 2 + 0.0012);
    group.add(coil);
  }

  const pencil = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: "#d9a52b", roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ color: "#d8b88a", roughness: 0.8 });
  const lead = new THREE.MeshStandardMaterial({ color: "#2a2a2a", roughness: 0.5, metalness: 0.3 });
  const ferrule = new THREE.MeshStandardMaterial({ color: "#b9b4a8", roughness: 0.3, metalness: 1 });
  const eraser = new THREE.MeshStandardMaterial({ color: "#c97c74", roughness: 0.9 });
  const r = 0.0036;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.15, 6), paint);
  pencil.add(shaft);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, r, 0.018, 6), wood);
  cone.position.y = 0.084;
  pencil.add(cone);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0009, 0.004, 8), lead);
  tip.position.y = 0.095;
  pencil.add(tip);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.011, 16), ferrule);
  band.position.y = -0.0805;
  pencil.add(band);
  // Two crimped rings round the ferrule.
  for (const dy of [-0.0035, 0.0035]) {
    const crimp = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, 0.00035, 6, 18), ferrule);
    crimp.rotation.x = Math.PI / 2;
    crimp.position.y = -0.0805 + dy;
    pencil.add(crimp);
  }
  const rubber = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.008, 16), eraser);
  rubber.position.y = -0.09;
  pencil.add(rubber);
  pencil.rotation.set(0, 0.5, Math.PI / 2);
  pencil.position.set(0.012, top + r * 0.87, 0.012);
  group.add(pencil);
  return group;
}

// A cable plug with a moulded boot, its cable end on local +z, its pins on -z.
export function buildPlug(body: THREE.Material, metal: THREE.Material) {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(rounded(0.026, 0.013, 0.014, 0.003, 3), body);
  group.add(shell);
  const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0045, 0.012, 16), body);
  boot.rotation.x = Math.PI / 2;
  boot.position.z = 0.012;
  group.add(boot);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.008, 0.003), metal);
  face.position.z = -0.008;
  group.add(face);
  return group;
}
