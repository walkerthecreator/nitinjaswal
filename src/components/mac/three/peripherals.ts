import * as THREE from "three";
import { deform, rounded, roundedRectPath } from "./shapes";
import { floppyLabelTexture, legendAtlas } from "./textures";

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- Keyboard

const U = 0.019; // one key unit
const GAP = 0.0024;
const KEY_H = 0.0085;
const TAPER = 0.0016; // how much smaller the keycap top is on each side
const LIFT = 0.0028; // gap between keycap and plate

const LAYOUT: [string, number][][] = [
  [["`", 1], ["1", 1], ["2", 1], ["3", 1], ["4", 1], ["5", 1], ["6", 1], ["7", 1], ["8", 1], ["9", 1], ["0", 1], ["-", 1], ["=", 1], ["Backspace", 2]],
  [["Tab", 1.5], ["Q", 1], ["W", 1], ["E", 1], ["R", 1], ["T", 1], ["Y", 1], ["U", 1], ["I", 1], ["O", 1], ["P", 1], ["[", 1], ["]", 1], ["\\", 1.5]],
  [["Caps Lock", 1.75], ["A", 1], ["S", 1], ["D", 1], ["F", 1], ["G", 1], ["H", 1], ["J", 1], ["K", 1], ["L", 1], [";", 1], ["'", 1], ["Return", 2.25]],
  [["Shift", 2.25], ["Z", 1], ["X", 1], ["C", 1], ["V", 1], ["B", 1], ["N", 1], ["M", 1], [",", 1], [".", 1], ["/", 1], ["Shift", 2.75]],
  [["Option", 1.5], ["Cmd", 1.5], ["", 9], ["Enter", 1.5], ["Option", 1.5]],
];

function dishDepth(width: number) {
  return width > 2 ? 0.00025 : 0.0006;
}

// A sculpted keycap: tapered sides and a cylindrical dish across the top.
function keycapGeometry(units: number) {
  const w = units * U - GAP;
  const d = U - GAP;
  const dish = dishDepth(units);
  const geometry = rounded(w, KEY_H, d, 0.0016, 5);
  return deform(geometry, (v) => {
    const t = (v.y + KEY_H / 2) / KEY_H;
    v.x *= 1 - ((2 * TAPER) / w) * t;
    v.z *= 1 - ((2 * TAPER) / d) * t;
    if (t > 0.9) {
      const hw = w / 2 - TAPER;
      const u = Math.min(1, Math.abs(v.x) / hw);
      v.y -= dish * (1 - u * u) * smoothstep(0.9, 1, t);
    }
  });
}

export function buildKeyboard(caseMaterial: THREE.Material, keyMaterial: THREE.Material, cordMaterial: THREE.Material) {
  const group = new THREE.Group();
  const width = 15 * U + 0.024;
  const depth = 5 * U + 0.028;
  const frontH = 0.019;
  const backH = 0.031;

  // Case: a wedge profile extruded across the width, with rounded ends.
  const bevel = 0.003;
  const profile = new THREE.Shape();
  profile.moveTo(0.004, 0);
  profile.lineTo(depth - 0.004, 0);
  profile.quadraticCurveTo(depth, 0, depth, 0.004);
  profile.lineTo(depth, backH - 0.006);
  profile.quadraticCurveTo(depth, backH, depth - 0.006, backH);
  profile.lineTo(0.006, frontH);
  profile.quadraticCurveTo(0, frontH, 0, frontH - 0.006);
  profile.lineTo(0, 0.004);
  profile.quadraticCurveTo(0, 0, 0.004, 0);
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(profile, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 10 }),
    caseMaterial,
  );
  body.rotation.y = Math.PI / 2;
  body.position.set(-(width - 2 * bevel) / 2, bevel, 0);
  group.add(body);

  // Keys live on a plate that follows the sloped top.
  const slope = Math.atan((backH - frontH) / (depth - 0.012));
  const plate = new THREE.Group();
  plate.position.set(0, frontH + bevel, -0.006);
  plate.rotation.x = slope;
  group.add(plate);

  const labels = Array.from(new Set(LAYOUT.flat().map(([label]) => label).filter(Boolean)));
  const atlas = legendAtlas(labels);
  const legendPositions: number[] = [];
  const legendUvs: number[] = [];
  const legendIndex: number[] = [];

  const byWidth = new Map<number, { x: number; z: number; dark: boolean }[]>();
  LAYOUT.forEach((row, r) => {
    const z = -(0.009 + (4 - r) * U + U / 2);
    let cursor = -7.5 * U;
    row.forEach(([label, units]) => {
      const x = cursor + (units * U) / 2;
      cursor += units * U;
      const dark = units > 1 && label !== "";
      if (!byWidth.has(units)) byWidth.set(units, []);
      byWidth.get(units)!.push({ x, z, dark });

      if (!label) return;
      // Legend: a small quad bent to follow the dish, top-left on the keycap.
      const w = units * U - GAP;
      const d = U - GAP;
      const hw = w / 2 - TAPER;
      const hd = d / 2 - TAPER;
      const { u0, u1, v0, v1 } = atlas.uv(labels.indexOf(label));
      const qw = 0.012;
      const qd = 0.006;
      const x0 = x - hw + 0.0012;
      const z0 = z - hd + 0.0008;
      const steps = 6;
      const base = legendPositions.length / 3;
      for (let j = 0; j <= 1; j++) {
        for (let i = 0; i <= steps; i++) {
          const px = x0 + (qw * i) / steps;
          const u = Math.min(1, Math.abs(px - x) / hw);
          const py = LIFT + KEY_H - dishDepth(units) * (1 - u * u) + 0.00022;
          legendPositions.push(px, py, z0 + qd * j);
          legendUvs.push(u0 + ((u1 - u0) * i) / steps, v1 - (v1 - v0) * j);
        }
      }
      for (let i = 0; i < steps; i++) {
        const a = base + i;
        const b = base + i + 1;
        const c = base + steps + 1 + i;
        const e = base + steps + 2 + i;
        legendIndex.push(a, c, b, b, c, e);
      }
    });
  });

  const light = new THREE.Color("#d5cbb0");
  const dark = new THREE.Color("#b3a78c");
  const matrix = new THREE.Matrix4();
  for (const [units, keys] of byWidth) {
    const mesh = new THREE.InstancedMesh(keycapGeometry(units), keyMaterial, keys.length);
    keys.forEach((key, i) => {
      matrix.makeTranslation(key.x, LIFT + KEY_H / 2, key.z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, key.dark ? dark : light);
    });
    plate.add(mesh);
  }

  const legendGeometry = new THREE.BufferGeometry();
  legendGeometry.setAttribute("position", new THREE.Float32BufferAttribute(legendPositions, 3));
  legendGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(legendUvs, 2));
  legendGeometry.setIndex(legendIndex);
  legendGeometry.computeVertexNormals();
  const legends = new THREE.Mesh(
    legendGeometry,
    new THREE.MeshStandardMaterial({ map: atlas.texture, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  legends.castShadow = false;
  legends.userData.noShadow = true;
  plate.add(legends);

  // Plate the keys sit in: a slightly darker inset under the key field.
  const well = new THREE.Mesh(rounded(15 * U + 0.004, 0.002, 5 * U + 0.004, 0.0009, 2), cordMaterial);
  well.position.set(0, 0.0004, -(0.009 + 2.5 * U));
  plate.add(well);

  return { group, width, depth, backH };
}

// A coiled cord: a helix wound around a path, straightening out at both ends.
export function coiledCord(path: [number, number, number][], material: THREE.Material, turns = 70, radius = 0.0034, wire = 0.0011) {
  const base = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  const n = turns * 14;
  const frames = base.computeFrenetFrames(n, false);
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const fade = smoothstep(0, 0.07, s) * smoothstep(1, 0.93, s);
    const a = s * turns * Math.PI * 2;
    points.push(
      base
        .getPointAt(s)
        .addScaledVector(frames.normals[i], Math.cos(a) * radius * fade)
        .addScaledVector(frames.binormals[i], Math.sin(a) * radius * fade),
    );
  }
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), n * 2, wire, 6, false), material);
}

export function cable(path: [number, number, number][], material: THREE.Material, radius = 0.0016) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 120, radius, 8, false), material);
}

// ---------------------------------------------------------------- Mouse, pad and disk

export function buildMouse(bodyMaterial: THREE.Material, seamMaterial: THREE.Material) {
  const group = new THREE.Group();
  const body = rounded(0.056, 0.03, 0.098, 0.012, 7);
  deform(body, (v) => {
    const towardsUser = (v.z + 0.049) / 0.098;
    if (v.y > 0) v.y *= 1 - 0.2 * towardsUser;
    v.x *= 1 - 0.08 * ((v.y + 0.015) / 0.03);
  });
  const mesh = new THREE.Mesh(body, bodyMaterial);
  mesh.position.y = 0.015;
  group.add(mesh);

  // The single button, with a dark seam around it.
  const seam = new THREE.Mesh(rounded(0.046, 0.0036, 0.031, 0.0015, 2), seamMaterial);
  seam.position.set(0, 0.0276, -0.022);
  const button = new THREE.Mesh(rounded(0.044, 0.004, 0.03, 0.0015, 3), bodyMaterial);
  button.position.set(0, 0.0283, -0.0225);
  group.add(seam, button);
  return group;
}

export function buildDeskMat(material: THREE.Material, stitchMaterial?: THREE.Material) {
  const group = new THREE.Group();
  const w = 0.62;
  const d = 0.27;
  const r = 0.016;
  const shape = new THREE.Shape();
  roundedRectPath(shape, w, d, r, 0, 0);
  const pad = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.0024, bevelEnabled: true, bevelThickness: 0.0007, bevelSize: 0.0007, bevelSegments: 2 }),
    material,
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.0007;
  group.add(pad);

  // Subtle stitched edge trim along the top perimeter for an authentic cloth desk mat look.
  if (stitchMaterial) {
    const inset = 0.006;
    const stitchShape = new THREE.Shape();
    roundedRectPath(stitchShape, w - inset * 2, d - inset * 2, r - inset * 0.5, 0, 0);
    const pts = stitchShape.getSpacedPoints(160).map((p) => new THREE.Vector3(p.x, 0.0039, -p.y));
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const trim = new THREE.Mesh(new THREE.TubeGeometry(curve, 180, 0.0007, 6, true), stitchMaterial);
    trim.userData.noShadow = true;
    group.add(trim);
  }
  return group;
}

export function buildFloppy() {
  const group = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: "#2b2d31", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const metal = new THREE.MeshStandardMaterial({ color: "#b8bcc2", metalness: 1, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ color: "#121212", roughness: 0.6 });

  const body = new THREE.Mesh(rounded(0.09, 0.0033, 0.094, 0.0012, 2), shell);
  body.position.y = 0.00165;
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.0037, 0.036), metal);
  shutter.position.set(-0.004, 0.00185, -0.029);
  const window = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0038, 0.017), dark);
  window.position.set(0.006, 0.00185, -0.032);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.07, 0.044),
    new THREE.MeshStandardMaterial({ map: floppyLabelTexture(), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, 0.0034, 0.02);
  group.add(body, shutter, window, label);
  return group;
}
