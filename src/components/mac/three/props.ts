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

// A glazed mug with a little coffee left in it.
export function buildMug(glaze: THREE.Material, coffee: THREE.Material) {
  const group = new THREE.Group();
  const profile = [
    [0, 0],
    [0.033, 0],
    [0.036, 0.003],
    [0.037, 0.05],
    [0.0375, 0.088],
    [0.036, 0.0905],
    [0.034, 0.089],
    [0.0335, 0.01],
    [0, 0.008],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 56), glaze));

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0055, 14, 32, Math.PI), glaze);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.035, 0.047, 0);
  group.add(handle);

  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.0334, 40), coffee);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.062;
  group.add(surface);
  return group;
}

// A notepad with a pencil lying across it.
export function buildNotepad(paper: THREE.Material, binding: THREE.Material, lines: THREE.Material) {
  const group = new THREE.Group();
  const pad = new THREE.Mesh(rounded(0.105, 0.009, 0.15, 0.002, 2), paper);
  pad.position.y = 0.0045;
  group.add(pad);
  const strip = new THREE.Mesh(rounded(0.107, 0.0105, 0.018, 0.002, 2), binding);
  strip.position.set(0, 0.0052, -0.067);
  group.add(strip);
  // Ruled lines on the top sheet.
  for (let i = 0; i < 9; i++) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.0006), lines);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.0091, -0.042 + i * 0.013);
    line.userData.noShadow = true;
    group.add(line);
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
  const rubber = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.008, 16), eraser);
  rubber.position.y = -0.09;
  pencil.add(rubber);
  pencil.rotation.set(0, 0.5, Math.PI / 2);
  pencil.position.set(0.012, 0.0091 + r * 0.87, 0.012);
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
