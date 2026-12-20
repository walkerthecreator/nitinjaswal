import * as THREE from "three";
import { buildPegboard } from "./pegboard";
import { plasterTexture, skyTexture } from "./textures";

// The room round the desk on a summer afternoon: a back wall with a white IKEA SKÅDIS
// pegboard, and an open window on the left with the sky outside and a sheer curtain moving
// in the breeze.

// Where the walls stand. The desk runs into the back wall and up to the window wall.
export const BACK_Z = -0.62;
export const LEFT_X = -0.9;
const WALL = 0.08;

// The window opening in the left wall.
export const WINDOW = { z0: -0.52, z1: 1.3, y0: 0.12, y1: 1.55 };

// Left in place if a custom photo board is ever re-enabled.
export const PHOTOS: (string | null)[] = [null, null, null];

function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}

// A box spanning two corners.
function span(a: [number, number, number], b: [number, number, number], material: THREE.Material) {
  return box(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]), material, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

export function buildRoom(lowPower: boolean, onArtReady?: () => void) {
  const group = new THREE.Group();
  // Painted plaster: faint mottling in colour and a fine uneven surface.
  const plaster = plasterTexture();
  const wall = new THREE.MeshStandardMaterial({ color: "#efe4cf", map: plaster, bumpMap: plaster, bumpScale: 0.6, roughness: 0.92 });
  const trim = new THREE.MeshStandardMaterial({ color: "#fbf8f0", roughness: 0.6 });

  // ------------------------------------------------------------ Walls
  const top = 3.2;
  const bottom = -0.74;
  group.add(span([LEFT_X - WALL, bottom, BACK_Z - WALL], [2.8, top, BACK_Z], wall));
  // A pale wooden floor.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ color: "#d2b28a", roughness: 0.7 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(1.5, bottom, 2.3);
  group.add(floor);
  // The window wall, in four pieces round the opening. It runs well forward of the desk so
  // the low sun can only reach the room through the window.
  const far = 3.5;
  const { z0, z1, y0, y1 } = WINDOW;
  const L: [number, number] = [LEFT_X - WALL, LEFT_X];
  group.add(span([L[0], bottom, BACK_Z - WALL], [L[1], y0, far], wall));
  group.add(span([L[0], y1, BACK_Z - WALL], [L[1], top, far], wall));
  group.add(span([L[0], y0, BACK_Z - WALL], [L[1], y1, z0], wall));
  group.add(span([L[0], y0, z1], [L[1], y1, far], wall));

  // Painted window frame: a sill, a head and two mullions dividing three tall panes.
  group.add(span([L[0] - 0.02, y0 - 0.02, z0 - 0.03], [L[1] + 0.05, y0, z1 + 0.03], trim));
  group.add(span([L[0], y1, z0], [L[1] + 0.01, y1 + 0.03, z1], trim));
  const pane = (z1 - z0) / 3;
  for (const z of [z0 + pane, z0 + pane * 2]) group.add(span([L[0] + 0.02, y0, z - 0.016], [L[1] - 0.01, y1, z + 0.016], trim));
  group.add(span([L[0] + 0.02, y0 + (y1 - y0) * 0.72 - 0.016, z0], [L[1] - 0.01, y0 + (y1 - y0) * 0.72 + 0.016, z1], trim));
  for (const z of [z0, z1]) group.add(span([L[0], y0, z - 0.012], [L[1] + 0.012, y1, z + 0.012], trim));

  // ------------------------------------------------------------ Outside
  // A big painted sky square-on to the view through the window, far enough off to sit still.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.2), new THREE.MeshBasicMaterial({ map: skyTexture(), fog: false, toneMapped: false }));
  sky.position.set(-6.2, 0.75, -4.7);
  sky.lookAt(0.73, 0.4, 1.1);
  sky.userData.noShadow = true;
  group.add(sky);

  // ------------------------------------------------------------ Curtain
  // A sheer curtain gathered at the back of the window, its folds lifted by the breeze.
  const curtainW = 0.22;
  const curtainH = y1 - y0 + 0.02;
  const geometry = new THREE.PlaneGeometry(curtainW, curtainH, 28, 36);
  geometry.rotateY(Math.PI / 2);
  const rest = Float32Array.from(geometry.attributes.position.array);
  const curtain = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#fff3dc", emissiveIntensity: 0.45, roughness: 1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
  );
  curtain.position.set(LEFT_X + 0.03, y0 + curtainH / 2 - 0.01, z0 + curtainW / 2 + 0.01);
  curtain.userData.noShadow = true;
  group.add(curtain);
  const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, z1 - z0 + 0.1, 12), new THREE.MeshStandardMaterial({ color: "#c9a26a", metalness: 0.6, roughness: 0.35 }));
  rodMesh.rotation.x = Math.PI / 2;
  rodMesh.position.set(LEFT_X + 0.03, y1 + 0.005, (z0 + z1) / 2);
  group.add(rodMesh);

  const sway = (seconds: number) => {
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const z = rest[i * 3 + 2];
      const y = rest[i * 3 + 1];
      // 0 at the rod, 1 at the hem.
      const drop = Math.min(1, Math.max(0, 0.5 - y / curtainH));
      const folds = Math.sin((z / curtainW) * Math.PI * 7) * 0.012;
      const breeze = 0.5 + 0.5 * Math.sin(seconds * 0.9 + drop * 1.6) * Math.sin(seconds * 0.37 + 1.3);
      const billow = drop ** 1.6 * (0.03 + 0.07 * breeze) * (0.6 + 0.4 * Math.sin(z * 18 + seconds * 1.7));
      position.setX(i, folds + billow);
      position.setZ(i, z + drop ** 2 * 0.03 * breeze);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  sway(0);

  // ------------------------------------------------------------ Dust in the sunbeam
  const motes = lowPower ? 40 : 110;
  const dust = new Float32Array(motes * 3);
  const seeds = new Float32Array(motes * 3);
  for (let i = 0; i < motes; i++) {
    seeds.set([Math.random(), Math.random(), Math.random()], i * 3);
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 32;
  const sctx = sprite.getContext("2d");
  if (sctx) {
    const glow = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = glow;
    sctx.fillRect(0, 0, 32, 32);
  }
  const dustTexture = new THREE.CanvasTexture(sprite);
  const dustMesh = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({ map: dustTexture, color: "#fff2d0", size: 0.006, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  dustMesh.userData.noShadow = true;
  dustMesh.frustumCulled = false;
  group.add(dustMesh);

  const float = (seconds: number) => {
    for (let i = 0; i < motes; i++) {
      const [a, b, c] = [seeds[i * 3], seeds[i * 3 + 1], seeds[i * 3 + 2]];
      dust[i * 3] = LEFT_X + 0.1 + a * 0.75 + Math.sin(seconds * 0.11 + c * 40) * 0.03;
      dust[i * 3 + 1] = 0.08 + ((b * 0.85 + seconds * 0.004 * (0.5 + c)) % 0.85) + Math.sin(seconds * 0.3 + a * 30) * 0.01;
      dust[i * 3 + 2] = -0.45 + c * 0.9 + Math.cos(seconds * 0.13 + b * 40) * 0.03;
    }
    dustGeometry.attributes.position.needsUpdate = true;
  };
  float(0);

  // ------------------------------------------------------------ IKEA SKÅDIS pegboard
  const board = buildPegboard(onArtReady);
  board.position.set(0, 0.4, BACK_Z + 0.018);
  group.add(board);

  return {
    group,
    update: (seconds: number) => {
      sway(seconds);
      float(seconds);
    },
  };
}
