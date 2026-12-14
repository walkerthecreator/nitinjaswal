import * as THREE from "three";
import { PLANE_H, PLANE_W } from "../screen";
import { deform, loftRing, rounded, roundedRectPath, roundedRectPoints, worldUvs } from "./shapes";

// A generic compact all-in-one computer of the mid-eighties: deliberately unbranded.
// Units are metres; the front face of the case sits at z = 0, the desk at y = 0.

const W = 0.246;
const H = 0.345;
const FOOT = 0.01;
const BEZEL_D = 0.05;
const REAR_D = 0.215;
const OPEN_W = 0.198;
const OPEN_H = 0.152;
export const OPEN_Y = FOOT + H - 0.04 - OPEN_H / 2;
export const SCREEN_Z = -0.02;
export const BULGE = 0.006;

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

  // Front bezel: a rounded slab with the screen opening cut through. Its bevel rounds the
  // outer edges and gives the opening its first chamfer.
  const bevel = 0.008;
  const front = new THREE.Shape();
  roundedRectPath(front, W - 2 * bevel, H - 2 * bevel, 0.012, 0, FOOT + H / 2);
  const opening = new THREE.Path();
  roundedRectPath(opening, OPEN_W, OPEN_H, 0.018, 0, OPEN_Y);
  front.holes.push(opening);
  const bezelGeometry = new THREE.ExtrudeGeometry(front, {
    depth: BEZEL_D - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 8,
    curveSegments: 24,
  });
  // Extrusion UVs are in metres; scale them to match the rest of the plastic.
  const uv = bezelGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 4);
  add(bezelGeometry, materials.plastic, 0, 0, -(BEZEL_D - bevel));

  // The sloped surround that steps down from the bezel to the glass.
  const surround = loftRing(
    roundedRectPoints(OPEN_W - 2 * bevel, OPEN_H - 2 * bevel, 0.012, 0, OPEN_Y),
    roundedRectPoints(OPEN_W - 2 * bevel - 0.012, OPEN_H - 2 * bevel - 0.014, 0.008, 0, OPEN_Y),
    -bevel,
    SCREEN_Z,
  );
  const surroundMaterial = (materials.plastic as THREE.MeshPhysicalMaterial).clone();
  surroundMaterial.side = THREE.DoubleSide;
  surroundMaterial.bumpMap = null;
  add(surround, surroundMaterial);

  // The CRT: a bulging face, the one-bit desktop on it, and a reflective glass skin.
  const screenGeometry = new THREE.PlaneGeometry(PLANE_W, PLANE_H, 56, 42);
  deform(screenGeometry, (v) => {
    const u = v.x / (PLANE_W / 2);
    const w = v.y / (PLANE_H / 2);
    v.z = BULGE * (1 - u * u) * (1 - w * w);
  });
  const screenMaterial = new THREE.MeshBasicMaterial({ map: screenTexture, color: new THREE.Color(0.86, 0.88, 0.86) });
  const screen = add(screenGeometry, screenMaterial, 0, OPEN_Y, SCREEN_Z);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 0.16,
    envMapIntensity: 1.8,
    depthWrite: false,
  });
  const glass = add(screenGeometry, glassMaterial, 0, OPEN_Y, SCREEN_Z + 0.0012);

  // Parting seam between the bezel and the rear housing.
  add(rounded(W - 0.006, H - 0.006, 0.006, 0.016, 4), materials.recess, 0, FOOT + H / 2, -BEZEL_D - 0.002);

  // Rear housing: narrows and drops slightly towards the back.
  const rearTop = (z: number) => {
    const t = (-BEZEL_D - 0.003 - z) / REAR_D;
    return FOOT + (H - 0.003) * (1 - 0.07 * t);
  };
  const slope = Math.atan(((H - 0.003) * 0.07) / REAR_D);
  const rear = worldUvs(rounded(W - 0.003, H - 0.003, REAR_D, 0.02, 7));
  const halfH = (H - 0.003) / 2;
  deform(rear, (v) => {
    const t = (REAR_D / 2 - v.z) / REAR_D;
    v.x *= 1 - 0.08 * t;
    v.y = (v.y + halfH) * (1 - 0.07 * t) - halfH;
  });
  add(rear, materials.plastic, 0, FOOT + halfH, -BEZEL_D - 0.003 - REAR_D / 2);

  // Vents on top, and the carrying grip moulded into the top rear edge.
  for (let i = 0; i < 12; i++) {
    const z = -0.15;
    const vent = add(rounded(0.0045, 0.004, 0.066, 0.0016, 2), materials.recess, -0.077 + i * 0.014, rearTop(z) - 0.0013, z);
    vent.rotation.x = -slope;
  }
  const gripZ = -BEZEL_D - 0.003 - REAR_D + 0.03;
  const grip = add(rounded(0.16, 0.01, 0.024, 0.004, 3), materials.recess, 0, rearTop(gripZ) - 0.0035, gripZ);
  grip.rotation.x = -slope;

  // Front details: a fine parting line, the floppy drive and a blank badge.
  add(new THREE.BoxGeometry(W - 0.034, 0.0012, 0.0016), materials.recess, 0, 0.118, -0.0003);
  add(rounded(0.102, 0.02, 0.004, 0.003, 3), materials.plasticDark, 0.048, 0.072, -0.0013);
  add(rounded(0.088, 0.0058, 0.006, 0.0025, 3), materials.recess, 0.048, 0.073, -0.0015);
  const eject = add(new THREE.CylinderGeometry(0.0014, 0.0014, 0.004, 16), materials.recess, 0.093, 0.0655, -0.0012);
  eject.rotation.x = Math.PI / 2;
  add(rounded(0.024, 0.02, 0.002, 0.003, 3), materials.plasticDark, -0.088, 0.072, -0.0006);

  // Rubber feet lift the case a centimetre off the desk.
  for (const x of [-0.095, 0.095]) {
    for (const z of [-0.035, -0.235]) add(new THREE.CylinderGeometry(0.009, 0.01, FOOT, 20), materials.rubber, x, FOOT / 2, z);
  }

  return { group, screen, glass, screenMaterial, glassMaterial };
}
