import * as THREE from "three";
import { rounded, roundedRectPath } from "./shapes";
import { pegboardTexture } from "./textures";

// An IKEA SKÅDIS-inspired white pegboard mounted on wall standoffs behind the desk,
// fitted with modular accessories: a framed Claude Monet print, over-ear studio
// headphones on a J-hook, a metal shelf with a potted succulent and notebooks,
// a hanging pen cup, an elastic cord, and a clipped note card.

export const PEGBOARD_W = 1.08;
export const PEGBOARD_H = 0.54;
const BOARD_D = 0.008;
const STANDOFF = 0.018;
const MONET_URL = "/lab/mac/monet-impression-sunrise.jpg";
const POLAROID_URL = "/lab/mac/polaroid-1.jpg";

function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}

// A white rounded-wire SKÅDIS hook emerging from local (0, 0, 0) along +z.
function buildHook(material: THREE.Material, length = 0.042, tipUp = 0.016) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -0.004),
    new THREE.Vector3(0, 0, length * 0.65),
    new THREE.Vector3(0, tipUp * 0.25, length),
    new THREE.Vector3(0, tipUp, length + 0.003),
  ]);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.0028, 10, false), material);
}

// Framed Claude Monet "Impression, Sunrise" (1280x993 -> ~1.29:1).
function buildMonetPrint(loader: THREE.TextureLoader, oakFrame: THREE.Material, whiteMat: THREE.Material, clipSteel: THREE.Material, onReady?: () => void) {
  const group = new THREE.Group();
  const artW = 0.236;
  const artH = 0.183;
  const matBorder = 0.016;
  const frameBar = 0.01;
  const frameDepth = 0.015;
  const outerW = artW + matBorder * 2;
  const outerH = artH + matBorder * 2;

  // Backboard & warm-white museum mat.
  group.add(box(outerW, outerH, 0.004, whiteMat, 0, 0, 0.004));

  // Painting surface (matte oil canvas feel).
  const canvasMat = new THREE.MeshStandardMaterial({ color: "#d8d4c8", roughness: 0.78 });
  loader.load(
    MONET_URL,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      canvasMat.color.set("#ffffff");
      canvasMat.map = texture;
      canvasMat.needsUpdate = true;
      onReady?.();
    },
    undefined,
    () => onReady?.(),
  );
  const painting = new THREE.Mesh(new THREE.PlaneGeometry(artW, artH), canvasMat);
  painting.position.set(0, 0, 0.0063);
  painting.userData.noShadow = true;
  group.add(painting);

  // Slim natural oak gallery frame wrapping all four edges.
  group.add(box(outerW + frameBar * 2, frameBar, frameDepth, oakFrame, 0, outerH / 2 + frameBar / 2, frameDepth / 2));
  group.add(box(outerW + frameBar * 2, frameBar, frameDepth, oakFrame, 0, -outerH / 2 - frameBar / 2, frameDepth / 2));
  group.add(box(frameBar, outerH, frameDepth, oakFrame, -outerW / 2 - frameBar / 2, 0, frameDepth / 2));
  group.add(box(frameBar, outerH, frameDepth, oakFrame, outerW / 2 + frameBar / 2, 0, frameDepth / 2));

  // Two subtle brushed-steel pegboard clips holding the top edge.
  for (const cx of [-0.075, 0.075]) {
    const tab = box(0.012, 0.022, 0.006, clipSteel, cx, outerH / 2 + frameBar + 0.002, 0.002);
    group.add(tab);
  }
  return group;
}

// Over-ear studio headphones hanging naturally off a hook.
function buildHeadphones(shell: THREE.Material, leather: THREE.Material, steel: THREE.Material, accent: THREE.Material) {
  const group = new THREE.Group();

  // Headband arch centered so its underside rests on the hook at local (0, 0.088, 0).
  const bandRadius = 0.068;
  const bandY = 0.02;
  const headband = new THREE.Mesh(new THREE.TorusGeometry(bandRadius, 0.0085, 16, 48, Math.PI), shell);
  headband.position.set(0, bandY, 0);
  headband.scale.set(0.95, 1.05, 1.65);
  group.add(headband);

  // Soft leatherette underside cushion hugging the top of the arch.
  const cushion = new THREE.Mesh(new THREE.TorusGeometry(bandRadius - 0.0055, 0.007, 12, 32, Math.PI * 0.62), leather);
  cushion.rotation.z = Math.PI * 0.19;
  cushion.position.set(0, bandY + 0.001, 0);
  cushion.scale.set(0.95, 1.05, 1.45);
  group.add(cushion);

  // Brushed steel sliders & rounded oval earcups hanging slightly inward.
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * bandRadius * 0.95, bandY, 0);

    // Slider stem.
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.048, 12), steel);
    stem.position.set(0, -0.022, 0);
    arm.add(stem);

    // Yoke hinge block.
    const yoke = new THREE.Mesh(rounded(0.011, 0.012, 0.016, 0.003, 2), shell);
    yoke.position.set(0, -0.046, 0);
    arm.add(yoke);

    // Earcup tilted slightly inward as headphones relax on a hook.
    const cup = new THREE.Group();
    cup.position.set(side * -0.006, -0.088, 0);
    cup.rotation.z = side * 0.16;

    // Outer matte-graphite shell.
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.024, 32), shell);
    housing.rotation.z = Math.PI / 2;
    housing.scale.set(1.08, 1, 0.88);
    cup.add(housing);

    // Outer flat cap + fine champagne accent ring.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0016, 10, 32), accent);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(side * 0.0128, 0, 0);
    ring.scale.set(0.88, 1.08, 1);
    cup.add(ring);

    // Plush earpad cushion on the inside face.
    const pad = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0115, 16, 36), leather);
    pad.rotation.y = Math.PI / 2;
    pad.position.set(side * -0.014, 0, 0);
    pad.scale.set(0.88, 1.08, 1);
    cup.add(pad);

    arm.add(cup);
    group.add(arm);
  }
  return group;
}

// White IKEA SKÅDIS metal shelf holding a mini terracotta succulent and stacked notebooks.
function buildShelf(whiteMetal: THREE.Material) {
  const group = new THREE.Group();
  const w = 0.28;
  const d = 0.082;
  const lipH = 0.014;
  const t = 0.003;

  // Shelf tray + front & side bent-metal lips + back mounting flange.
  group.add(box(w, t, d, whiteMetal, 0, 0, d / 2));
  group.add(box(w, lipH, t, whiteMetal, 0, lipH / 2 - t / 2, d - t / 2));
  group.add(box(t, lipH, d, whiteMetal, -w / 2 + t / 2, lipH / 2 - t / 2, d / 2));
  group.add(box(t, lipH, d, whiteMetal, w / 2 - t / 2, lipH / 2 - t / 2, d / 2));
  group.add(box(w, 0.028, t, whiteMetal, 0, 0.012, t / 2));

  // Mini terracotta pot with a layered green succulent.
  const plant = new THREE.Group();
  const clay = new THREE.MeshStandardMaterial({ color: "#b86b4b", roughness: 0.88 });
  const soil = new THREE.MeshStandardMaterial({ color: "#3d2f24", roughness: 0.98 });
  const leafDark = new THREE.MeshStandardMaterial({ color: "#4d7452", roughness: 0.72 });
  const leafLight = new THREE.MeshStandardMaterial({ color: "#769c69", roughness: 0.68 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.021, 0.048, 28), clay);
  pot.position.y = 0.024;
  plant.add(pot);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0295, 0.028, 0.011, 28), clay);
  rim.position.y = 0.045;
  plant.add(rim);
  const dirt = new THREE.Mesh(new THREE.CircleGeometry(0.0255, 24), soil);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0.049;
  plant.add(dirt);
  // Rosette blades arranged in two rings.
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.42;
      const blade = new THREE.Mesh(new THREE.SphereGeometry(ring === 0 ? 0.013 : 0.01, 12, 8), ring === 0 ? leafDark : leafLight);
      blade.scale.set(0.55, 1.5, 0.25);
      const r = ring === 0 ? 0.017 : 0.008;
      blade.position.set(Math.cos(a) * r, 0.056 + ring * 0.008, Math.sin(a) * r);
      blade.rotation.set(0.65 * Math.sin(a), -a + Math.PI / 2, ring === 0 ? -0.55 : -0.3);
      plant.add(blade);
    }
  }
  plant.position.set(-0.075, t / 2, 0.042);
  group.add(plant);

  // Two small stacked studio notebooks on the right half of the shelf.
  const coverA = new THREE.MeshStandardMaterial({ color: "#3d556a", roughness: 0.78 });
  const coverB = new THREE.MeshStandardMaterial({ color: "#e0b650", roughness: 0.78 });
  const bookA = new THREE.Mesh(rounded(0.11, 0.014, 0.068, 0.002, 2), coverA);
  bookA.position.set(0.06, t / 2 + 0.007, 0.04);
  bookA.rotation.y = 0.04;
  group.add(bookA);
  const bookB = new THREE.Mesh(rounded(0.096, 0.012, 0.062, 0.002, 2), coverB);
  bookB.position.set(0.056, t / 2 + 0.02, 0.039);
  bookB.rotation.y = -0.06;
  group.add(bookB);

  return group;
}

// White rounded SKÅDIS container cup filled with colored studio markers/pencils.
function buildContainer(whitePlastic: THREE.Material) {
  const group = new THREE.Group();
  const cup = new THREE.Mesh(rounded(0.078, 0.09, 0.054, 0.01, 4), whitePlastic);
  cup.position.set(0, 0, 0.027);
  group.add(cup);
  // Subtle dark opening cavity at the top.
  const hollow = new THREE.Mesh(rounded(0.068, 0.01, 0.044, 0.007, 3), new THREE.MeshStandardMaterial({ color: "#4a4845", roughness: 0.9 }));
  hollow.position.set(0, 0.042, 0.027);
  group.add(hollow);

  const pens: [string, number, number, number][] = [
    ["#d27566", -0.018, 0.024, 0.14],
    ["#d9a52b", -0.004, 0.03, -0.05],
    ["#14707a", 0.012, 0.023, -0.16],
    ["#2f3236", 0.024, 0.031, 0.1],
  ];
  pens.forEach(([color, x, z, tilt]) => {
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.095, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.45 }));
    pen.position.set(x, 0.044, z);
    pen.rotation.z = tilt;
    pen.rotation.x = 0.08;
    group.add(pen);
  });
  return group;
}

// Build the full mounted white IKEA SKÅDIS pegboard assembly.
export function buildPegboard(onArtReady?: () => void) {
  const group = new THREE.Group();
  const { map, bumpMap } = pegboardTexture(PEGBOARD_W, PEGBOARD_H);

  const boardEdge = new THREE.MeshStandardMaterial({ color: "#e8e7e2", roughness: 0.72 });
  const boardFace = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.45, roughness: 0.78 });
  const whiteAccessory = new THREE.MeshStandardMaterial({ color: "#f4f3ef", roughness: 0.46 });
  const whiteMetal = new THREE.MeshStandardMaterial({ color: "#ecebe6", roughness: 0.36, metalness: 0.18 });
  const steel = new THREE.MeshStandardMaterial({ color: "#b6b7b4", metalness: 0.85, roughness: 0.28 });
  const graphite = new THREE.MeshStandardMaterial({ color: "#2d3035", roughness: 0.56, metalness: 0.15 });
  const leather = new THREE.MeshStandardMaterial({ color: "#191a1d", roughness: 0.82 });
  const accent = new THREE.MeshStandardMaterial({ color: "#c8b18a", metalness: 0.75, roughness: 0.32 });
  const oakFrame = new THREE.MeshStandardMaterial({ color: "#c2935e", roughness: 0.62 });
  const matBoard = new THREE.MeshStandardMaterial({ color: "#faf8f2", roughness: 0.9 });

  // Rounded panel body (extruded for smooth beveled edges).
  const cornerR = 0.018;
  const bevel = 0.0014;
  const shape = new THREE.Shape();
  roundedRectPath(shape, PEGBOARD_W - bevel * 2, PEGBOARD_H - bevel * 2, cornerR, 0, 0);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: BOARD_D - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 16 });
  const body = new THREE.Mesh(bodyGeo, boardEdge);
  body.position.z = bevel;
  group.add(body);

  // Front slotted face mapped exactly [0..1] across the panel.
  const faceShape = new THREE.Shape();
  roundedRectPath(faceShape, PEGBOARD_W - 0.002, PEGBOARD_H - 0.002, cornerR, 0, 0);
  const faceGeo = new THREE.ShapeGeometry(faceShape, 16);
  const pos = faceGeo.attributes.position;
  const uv = faceGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / PEGBOARD_W + 0.5, pos.getY(i) / PEGBOARD_H + 0.5);
  }
  const face = new THREE.Mesh(faceGeo, boardFace);
  face.position.z = BOARD_D + 0.0003;
  group.add(face);

  // Wall-mount standoff spacers behind the board so sunlight casts a realistic gap shadow.
  const spacerMat = new THREE.MeshStandardMaterial({ color: "#d8d6d0", roughness: 0.6 });
  group.add(box(PEGBOARD_W - 0.16, 0.022, STANDOFF, spacerMat, 0, PEGBOARD_H / 2 - 0.045, -STANDOFF / 2));
  for (const sx of [-PEGBOARD_W / 2 + 0.06, PEGBOARD_W / 2 - 0.06]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, STANDOFF, 16), spacerMat);
    pad.rotation.x = Math.PI / 2;
    pad.position.set(sx, -PEGBOARD_H / 2 + 0.055, -STANDOFF / 2);
    group.add(pad);
  }

  const frontZ = BOARD_D;
  const loader = new THREE.TextureLoader();
  let remaining = 2;
  const markReady = () => {
    remaining -= 1;
    if (remaining <= 0) onArtReady?.();
  };

  // 1. Framed Claude Monet "Impression, Sunrise" (left wing).
  const monet = buildMonetPrint(loader, oakFrame, matBoard, steel, markReady);
  monet.position.set(-0.35, 0.08, frontZ);
  group.add(monet);

  // 2. White SKÅDIS metal shelf with mini succulent & notebooks (above the wide CRT).
  const shelf = buildShelf(whiteMetal);
  shelf.position.set(0.04, 0.135, frontZ);
  group.add(shelf);

  // 3. Over-ear studio headphones hanging from a curved white SKÅDIS J-hook (right wing).
  const hook = buildHook(whiteMetal, 0.044, 0.018);
  hook.position.set(0.36, 0.135, frontZ);
  group.add(hook);
  const headphones = buildHeadphones(graphite, leather, steel, accent);
  headphones.position.set(0.36, 0.054, frontZ + 0.03);
  headphones.rotation.x = -0.05;
  group.add(headphones);

  // 4. White hanging container cup with colored studio markers (left lower).
  const container = buildContainer(whiteAccessory);
  container.position.set(-0.41, -0.145, frontZ);
  group.add(container);

  // 5. Clipped Polaroid print with a brushed-steel bulldog clip (right lower).
  const polaroid = new THREE.Group();
  polaroid.add(box(0.098, 0.118, 0.0022, new THREE.MeshStandardMaterial({ color: "#fbfaf4", roughness: 0.72 }), 0, 0, 0.003));
  const photoMat = new THREE.MeshStandardMaterial({ color: "#263336", roughness: 0.48 });
  loader.load(
    POLAROID_URL,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      photoMat.color.set("#ffffff");
      photoMat.map = texture;
      photoMat.needsUpdate = true;
      markReady();
    },
    undefined,
    () => markReady(),
  );
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.086, 0.086), photoMat);
  photo.position.set(0, 0.01, 0.0044);
  photo.userData.noShadow = true;
  polaroid.add(photo);
  const clip = new THREE.Mesh(rounded(0.024, 0.02, 0.011, 0.0025, 2), steel);
  clip.position.set(0, 0.058, 0.006);
  polaroid.add(clip);
  polaroid.position.set(0.31, -0.15, frontZ);
  polaroid.rotation.z = -0.05;
  group.add(polaroid);

  // 6. Spare white pegs + elastic cord band for unmistakable SKÅDIS modularity.
  for (const [px, py] of [
    [0.46, 0.175],
    [0.42, 0.175],
  ]) {
    const peg = buildHook(whiteMetal, 0.028, 0.008);
    peg.position.set(px, py, frontZ);
    group.add(peg);
  }
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.33, -0.145, frontZ + 0.002),
    new THREE.Vector3(-0.27, -0.152, frontZ + 0.008),
    new THREE.Vector3(-0.21, -0.145, frontZ + 0.002),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.0022, 8, false), new THREE.MeshStandardMaterial({ color: "#d7d4cc", roughness: 0.8 })));

  return group;
}
