import * as THREE from "three";
import { PLANE_H, PLANE_W } from "../screen";
import { deform, loftRing, rounded, roundedRectPath, roundedRectPoints, worldUvs } from "./shapes";

// A wide vintage studio CRT monitor of the late nineties (Trinitron / FW900 proportions):
// deliberately unbranded, resting on a swivel-tilt pedestal with a cylindrically curved tube.
// Units are metres; the front face of the bezel sits at z = 0, the desk at y = 0.

const W = 0.386;
const H = 0.296;
const BODY_BOTTOM = 0.062;
const CHIN = 0.048;
const BEZEL_D = 0.054;
const REAR_D = 0.265;
const OPEN_W = 0.34;
const OPEN_H = 0.226;
const BEVEL = 0.008;

export const OPEN_Y = BODY_BOTTOM + CHIN + OPEN_H / 2;
export const SCREEN_Z = -0.022;
export const BULGE = 0.009;
export const REAR_Z = -BEZEL_D - 0.002 - REAR_D;

export type ComputerMaterials = {
  plastic: THREE.Material;
  plasticDark: THREE.Material;
  recess: THREE.Material;
  rubber: THREE.Material;
};

export function buildComputer(materials: ComputerMaterials, screenTexture: THREE.Texture) {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  // ------------------------------------------------------------ Swivel-tilt pedestal
  const baseW = 0.22;
  const baseD = 0.2;
  const baseH = 0.017;
  const baseZ = -0.14;
  // Thin rubber pad ring lifting the stand cleanly off the desk.
  add(rounded(baseW - 0.016, 0.004, baseD - 0.016, 0.002, 2), materials.rubber, 0, 0.002, baseZ);
  // Broad stepped plinth.
  const plinth = worldUvs(rounded(baseW, baseH, baseD, 0.008, 4));
  deform(plinth, (v) => {
    const t = Math.max(0, (v.y + baseH / 2) / baseH);
    v.x *= 1 - 0.08 * t;
    v.z *= 1 - 0.08 * t;
  });
  add(plinth, materials.plastic, 0, 0.004 + baseH / 2, baseZ);
  // Recessed dark swivel collar between base and neck.
  add(new THREE.CylinderGeometry(0.068, 0.072, 0.007, 40), materials.recess, 0, 0.023, baseZ - 0.006);
  // Tapered support neck cradling the underside of the CRT.
  const neck = worldUvs(rounded(0.132, 0.048, 0.128, 0.01, 4));
  deform(neck, (v) => {
    const t = (v.y + 0.024) / 0.048;
    v.x *= 0.88 + 0.22 * t;
    v.z *= 0.9 + 0.16 * t;
  });
  add(neck, materials.plasticDark, 0, 0.049, baseZ - 0.008);

  // ------------------------------------------------------------ Front bezel
  // Broad widescreen bezel with a crisp, slightly rounded studio aperture.
  const front = new THREE.Shape();
  roundedRectPath(front, W - 2 * BEVEL, H - 2 * BEVEL, 0.014, 0, BODY_BOTTOM + H / 2);
  const opening = new THREE.Path();
  roundedRectPath(opening, OPEN_W, OPEN_H, 0.009, 0, OPEN_Y);
  front.holes.push(opening);
  const bezelGeometry = new THREE.ExtrudeGeometry(front, {
    depth: BEZEL_D - 2 * BEVEL,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 7,
    curveSegments: 24,
  });
  // Extrusion UVs are in metres; scale them to match the rest of the plastic.
  const uv = bezelGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 4);
  add(bezelGeometry, materials.plastic, 0, 0, -(BEZEL_D - BEVEL));

  // Dark matte sloped surround stepping down from the bezel to the glass tube.
  const surround = loftRing(
    roundedRectPoints(OPEN_W - 2 * BEVEL, OPEN_H - 2 * BEVEL, 0.009, 0, OPEN_Y),
    roundedRectPoints(OPEN_W - 2 * BEVEL - 0.01, OPEN_H - 2 * BEVEL - 0.01, 0.005, 0, OPEN_Y),
    -BEVEL,
    SCREEN_Z,
  );
  const surroundMaterial = (materials.recess as THREE.MeshStandardMaterial).clone();
  surroundMaterial.side = THREE.DoubleSide;
  add(surround, surroundMaterial);

  // ------------------------------------------------------------ Cylindrical Trinitron tube
  // Curved horizontally along X and straight vertically along Y — the studio CRT signature.
  const screenGeometry = new THREE.PlaneGeometry(PLANE_W, PLANE_H, 64, 16);
  deform(screenGeometry, (v) => {
    const u = v.x / (PLANE_W / 2);
    v.z = BULGE * (1 - u * u);
  });
  const screenMaterial = new THREE.MeshBasicMaterial({ map: screenTexture, color: new THREE.Color(0.86, 0.88, 0.86) });
  const screen = add(screenGeometry, screenMaterial, 0, OPEN_Y, SCREEN_Z);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.035,
    metalness: 0,
    transparent: true,
    opacity: 0.14,
    envMapIntensity: 1.9,
    depthWrite: false,
  });
  const glass = add(screenGeometry, glassMaterial, 0, OPEN_Y, SCREEN_Z + 0.0012);

  // ------------------------------------------------------------ Rear CRT housing
  // Dark parting seam between bezel and main cabinet.
  add(rounded(W - 0.008, H - 0.008, 0.006, 0.014, 4), materials.recess, 0, BODY_BOTTOM + H / 2, -BEZEL_D - 0.001);

  // Deep wide housing tapering sharply behind the tube collar like a 24" studio CRT.
  const bodyH = H - 0.006;
  const halfH = bodyH / 2;
  const bodyCenterY = BODY_BOTTOM + H / 2;
  const rear = worldUvs(rounded(W - 0.006, bodyH, REAR_D, 0.018, 7));
  deform(rear, (v) => {
    // 0 right behind the bezel, 1 at the rear yoke plate.
    const t = Math.max(0, Math.min(1, (REAR_D / 2 - v.z) / REAR_D));
    const taper = t * t * (0.9 + 0.1 * t);
    v.x *= 1 - 0.34 * taper;
    // Slight slope down from top, steeper lift up from the bottom to clear the neck.
    const yNorm = (v.y + halfH) / bodyH;
    const topY = halfH - 0.055 * taper;
    const botY = -halfH + 0.075 * taper;
    v.y = botY + yNorm * (topY - botY);
  });
  add(rear, materials.plastic, 0, bodyCenterY, -BEZEL_D - 0.002 - REAR_D / 2);

  // Subtle top handle/grip ridge along the upper rear curve.
  const topAtZ = (z: number) => {
    const t = Math.max(0, Math.min(1, (-BEZEL_D - 0.002 - z) / REAR_D));
    const taper = t * t * (0.9 + 0.1 * t);
    return bodyCenterY + halfH - 0.055 * taper;
  };
  const topSlope = (z: number) => Math.atan((topAtZ(z - 0.01) - topAtZ(z + 0.01)) / 0.02);

  // Cooling louver vents across the top of the housing.
  for (let i = 0; i < 16; i++) {
    const vx = -0.12 + i * 0.016;
    const vz = -0.15;
    const vent = add(rounded(0.0045, 0.0038, 0.095, 0.0014, 2), materials.recess, vx, topAtZ(vz) - 0.0005, vz);
    vent.rotation.x = topSlope(vz);
  }

  // Side cooling vent arrays along both cheeks of the rear cabinet.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const vz = -0.105 - i * 0.014;
      const t = Math.max(0, Math.min(1, (-BEZEL_D - 0.002 - vz) / REAR_D));
      const taper = t * t * (0.9 + 0.1 * t);
      const sx = side * (((W - 0.006) * (1 - 0.34 * taper)) / 2 - 0.0005);
      const slot = add(rounded(0.004, 0.072, 0.004, 0.0014, 2), materials.recess, sx, bodyCenterY + 0.02, vz);
      slot.rotation.y = side * -0.14 * t;
    }
  }

  // Rear input recess plate (for the mouse cable plug).
  add(rounded(0.18, 0.07, 0.006, 0.003, 2), materials.recess, 0, BODY_BOTTOM + 0.095, REAR_Z + 0.001);

  // ------------------------------------------------------------ Front chin details
  const chinY = BODY_BOTTOM + 0.02;
  // Crisp horizontal trim groove above the chin controls.
  add(new THREE.BoxGeometry(W - 0.044, 0.0012, 0.0016), materials.recess, 0, BODY_BOTTOM + 0.038, -0.0003);
  // Subtle unbranded badge plate on the left.
  add(rounded(0.036, 0.009, 0.0018, 0.002, 2), materials.plasticDark, -W / 2 + 0.046, chinY, -0.0005);

  // Four low-profile OSD menu buttons.
  for (let i = 0; i < 4; i++) {
    add(rounded(0.01, 0.0055, 0.003, 0.0018, 2), materials.plasticDark, 0.048 + i * 0.016, chinY, 0.0002);
  }
  // Power button + glowing emerald status LED on the right.
  add(rounded(0.014, 0.012, 0.004, 0.0025, 2), materials.plasticDark, 0.132, chinY, 0.0004);
  const ledMaterial = new THREE.MeshStandardMaterial({
    color: "#1e3a28",
    emissive: new THREE.Color("#2ee56e"),
    emissiveIntensity: 0,
    roughness: 0.35,
  });
  add(new THREE.BoxGeometry(0.006, 0.0026, 0.0022), ledMaterial, 0.148, chinY, 0.0006);

  return { group, screen, glass, screenMaterial, glassMaterial, ledMaterial };
}
