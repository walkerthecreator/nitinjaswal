import * as THREE from "three";
import { rounded, roundedRectPath } from "./shapes";

// A small amp-style bookshelf speaker with no name on it: a cabinet wrapped in pebbled black
// vinyl, a salt-and-pepper grille cloth edged with gold piping, a brushed-brass control plate on
// top with three knobs, a toggle switch and a power light, and a stitched leather handle behind
// it, as on an amp head. Units are metres; it stands on y = 0 with its grille towards +z.

export const SPEAKER = { w: 0.24, h: 0.168, d: 0.13 };

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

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

// Pebbled vinyl: small irregular bumps, as a bump map.
function tolexTexture() {
  const size = 256;
  const rand = seeded(41);
  const { c, ctx } = canvas(size, size);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.2;
    const shade = 100 + Math.floor(rand() * 110);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    for (const dx of [-size, 0, size])
      for (const dy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, r, r * (0.7 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

// The grille cloth: a tight basket weave in black, salted with pale and gold threads. Each row
// and column of thread has its own tone, as real yarn varies in thickness.
function grilleTexture() {
  const w = 1024;
  const h = 640;
  const rand = seeded(5);
  const { c, ctx } = canvas(w, h);
  ctx.fillStyle = "#151413";
  ctx.fillRect(0, 0, w, h);
  const cell = 4;
  const rows = Array.from({ length: h / cell }, () => (rand() - 0.5) * 12);
  const columns = Array.from({ length: w / cell }, () => (rand() - 0.5) * 8);
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const over = ((x / cell + y / cell) & 1) === 0;
      // Threads alternate over and under; each crossing is a slightly lighter lozenge.
      const base = (over ? 36 : 25) + (over ? rows[y / cell] : columns[x / cell]);
      const fleck = rand();
      if (fleck > 0.996) ctx.fillStyle = `rgb(${150 + rand() * 40},${124 + rand() * 30},${76 + rand() * 20})`;
      else if (fleck > 0.988) ctx.fillStyle = `rgb(${78 + rand() * 40},${76 + rand() * 38},${72 + rand() * 34})`;
      else ctx.fillStyle = `rgb(${base + rand() * 8},${base + rand() * 7},${base + rand() * 6})`;
      if (over) ctx.fillRect(x, y + 0.6, cell - 0.4, cell - 1.6);
      else ctx.fillRect(x + 0.6, y, cell - 1.6, cell - 0.4);
    }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Dark leather for the handle: a fine grain, creased edges and a row of cream stitches down
// each side. u runs along the strap, v across it.
function leatherTexture() {
  const w = 1024;
  const h = 96;
  const rand = seeded(23);
  const { c, ctx } = canvas(w, h);
  ctx.fillStyle = "#2b1f17";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = rand() < 0.55 ? `rgba(0,0,0,${0.06 + rand() * 0.14})` : `rgba(255,214,170,${0.02 + rand() * 0.05})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2.5, 1 + rand() * 1.5);
  }
  // Worn, lighter along the middle where hands go; darker at the rolled edges.
  const wear = ctx.createLinearGradient(0, 0, 0, h);
  wear.addColorStop(0, "rgba(0,0,0,0.55)");
  wear.addColorStop(0.12, "rgba(0,0,0,0)");
  wear.addColorStop(0.5, "rgba(255,220,180,0.06)");
  wear.addColorStop(0.88, "rgba(0,0,0,0)");
  wear.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, w, h);
  // The stitch line: a pressed groove, then the thread in it.
  for (const y of [16, h - 18]) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, y - 1, w, 4);
    ctx.fillStyle = "#d9c7a0";
    for (let x = 4; x < w - 4; x += 16) ctx.fillRect(x, y, 10, 2.4);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A flat strap swept along a shallow arch in the x-y plane, `width` across in z. Open ends: they
// tuck into the end caps.
function strapGeometry(length: number, width: number, thickness: number, rise: number, segments = 48) {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const centre = (t: number) => [(t - 0.5) * length, rise * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))];
  // Each face runs between two edges, given as (along the normal, along z) in units of half the
  // thickness and half the width, with its outward direction in the same frame.
  const faces = [
    { a: [1, -1], b: [1, 1], n: [1, 0] },
    { a: [-1, 1], b: [-1, -1], n: [-1, 0] },
    { a: [1, 1], b: [-1, 1], n: [0, 1] },
    { a: [-1, -1], b: [1, -1], n: [0, -1] },
  ];
  for (const face of faces) {
    const base = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const [x, y] = centre(t);
      const [x1, y1] = centre(t - 0.001);
      const [x2, y2] = centre(t + 0.001);
      const l = Math.hypot(x2 - x1, y2 - y1);
      const nx = -(y2 - y1) / l;
      const ny = (x2 - x1) / l;
      for (const [along, across] of [face.a, face.b]) {
        positions.push(x + (nx * along * thickness) / 2, y + (ny * along * thickness) / 2, (across * width) / 2);
        normals.push(nx * face.n[0], ny * face.n[0], face.n[1]);
        uvs.push(t, (across + 1) / 2);
      }
    }
    for (let i = 0; i < segments; i++) {
      const a = base + i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

// A slotted screw head, its axis along y.
function screw(material: THREE.Material, slot: THREE.Material, radius: number, turn: number) {
  const head = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.32), material);
  dome.scale.y = 0.55;
  dome.position.y = -radius * 0.46;
  head.add(dome);
  const cut = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.7, radius * 0.5, radius * 0.28), slot);
  cut.position.y = radius * 0.02;
  cut.rotation.y = turn;
  head.add(cut);
  return head;
}

// Brushed brass with the controls' names engraved in black above each knob.
function plateTexture(labels: [string, number][]) {
  const w = 1024;
  const h = 160;
  const rand = seeded(9);
  const { c, ctx } = canvas(w, h);
  const glow = ctx.createLinearGradient(0, 0, w, 0);
  glow.addColorStop(0, "#b8924f");
  glow.addColorStop(0.35, "#e3c587");
  glow.addColorStop(0.6, "#c9a45e");
  glow.addColorStop(1, "#ad8746");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  // Fine horizontal brushing.
  for (let i = 0; i < 900; i++) {
    const y = rand() * h;
    ctx.strokeStyle = rand() < 0.5 ? `rgba(255,240,200,${0.05 + rand() * 0.12})` : `rgba(90,60,20,${0.05 + rand() * 0.1})`;
    ctx.lineWidth = 0.6 + rand();
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + (rand() - 0.5) * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#1a140c";
  ctx.font = `700 30px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.textAlign = "center";
  for (const [label, u] of labels) {
    ctx.save();
    ctx.translate(u * w, 42);
    ctx.scale(1.15, 1);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
  // Scale ticks round each knob's position.
  ctx.strokeStyle = "#1a140c";
  ctx.lineWidth = 3;
  for (const [, u] of labels.slice(1)) {
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.8 + (i / 10) * 1.4);
      const cx = u * w;
      const cy = 104;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44 * 0.95);
      ctx.lineTo(cx + Math.cos(a) * (i % 5 === 0 ? 54 : 50), cy + Math.sin(a) * (i % 5 === 0 ? 54 : 50) * 0.95);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A knurled amp knob with a brass cap and a white pointer line, its axis along y.
function buildKnob(body: THREE.Material, brass: THREE.Material, pointer: THREE.Material) {
  const knob = new THREE.Group();
  const profile = [
    [0, 0],
    [0.0108, 0],
    [0.0112, 0.0012],
    [0.0104, 0.0112],
    [0.0098, 0.0128],
    [0, 0.0128],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const skirt = new THREE.LatheGeometry(profile, 40);
  // Knurling: shallow ridges round the side.
  const position = skirt.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const y = position.getY(i);
    const r = Math.hypot(x, z);
    if (r < 0.009 || y < 0.0015 || y > 0.0115) continue;
    const a = Math.atan2(z, x);
    const k = 1 + 0.035 * Math.max(0, Math.cos(a * 20));
    position.setXYZ(i, x * k, y, z * k);
  }
  skirt.computeVertexNormals();
  knob.add(new THREE.Mesh(skirt, body));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0082, 0.0016, 36), brass);
  cap.position.y = 0.0134;
  knob.add(cap);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.0011, 0.0004, 0.0068), pointer);
  line.position.set(0, 0.0143, -0.0042);
  knob.add(line);
  return knob;
}

export function buildSpeaker() {
  const group = new THREE.Group();
  const { w, h, d } = SPEAKER;
  const bump = tolexTexture();
  const tolex = new THREE.MeshPhysicalMaterial({ color: "#151515", roughness: 0.62, bumpMap: bump, bumpScale: 0.9, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#3a3a3a") });
  const gold = new THREE.MeshStandardMaterial({ color: "#d4b46c", metalness: 0.85, roughness: 0.32 });
  const rubber = new THREE.MeshStandardMaterial({ color: "#0d0d0d", roughness: 0.95 });
  const knobBody = new THREE.MeshPhysicalMaterial({ color: "#121212", roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const pointer = new THREE.MeshStandardMaterial({ color: "#f4f1e8", roughness: 0.4 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#e4e4e4", metalness: 1, roughness: 0.16 });

  // The cabinet.
  const r = 0.011;
  const cabinet = new THREE.Mesh(rounded(w, h, d, r, 5), tolex);
  cabinet.position.y = h / 2 + 0.004;
  group.add(cabinet);
  const y0 = 0.004;

  // Rubber feet.
  for (const x of [-w / 2 + 0.025, w / 2 - 0.025])
    for (const z of [-d / 2 + 0.02, d / 2 - 0.02]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.004, 20), rubber);
      foot.position.set(x, 0.002, z);
      group.add(foot);
    }

  // ------------------------------------------------------------ Grille and piping
  const gw = w - 0.026;
  const gh = h - 0.03;
  const gy = y0 + h / 2 - 0.004;
  const shape = new THREE.Shape();
  roundedRectPath(shape, gw, gh, 0.006, 0, 0);
  const grilleGeometry = new THREE.ShapeGeometry(shape, 12);
  const uv = grilleGeometry.attributes.uv;
  const gp = grilleGeometry.attributes.position;
  for (let i = 0; i < gp.count; i++) uv.setXY(i, gp.getX(i) / gw + 0.5, gp.getY(i) / gh + 0.5);
  const grille = new THREE.Mesh(
    grilleGeometry,
    new THREE.MeshPhysicalMaterial({ map: grilleTexture(), roughness: 0.95, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color("#5c5850") }),
  );
  grille.position.set(0, gy, d / 2 + 0.0006);
  group.add(grille);
  // The gold piping: a bead round the edge of the cloth.
  const outline = shape.getSpacedPoints(220).map((p) => v(p.x, p.y + gy, d / 2 + 0.0012));
  const piping = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline, true), 240, 0.0016, 8, true), gold);
  group.add(piping);

  // ------------------------------------------------------------ Control plate on top
  const top = y0 + h;
  const plateW = w - 0.034;
  const plateD = 0.04;
  const knobsAt: [string, number][] = [
    ["POWER", 0.09],
    ["VOLUME", 0.36],
    ["BASS", 0.6],
    ["TREBLE", 0.84],
  ];
  const plate = new THREE.Mesh(
    rounded(plateW, 0.0016, plateD, 0.0007, 2),
    [gold, gold, new THREE.MeshStandardMaterial({ map: plateTexture(knobsAt), metalness: 0.8, roughness: 0.34 }), gold, gold, gold],
  );
  // The flattened top of the rounded cabinet sits a hair below `top`.
  plate.position.set(0, top - 0.0004, d / 2 - plateD / 2 - 0.009);
  group.add(plate);
  const plateTop = top + 0.0004;
  const knobZ = plate.position.z + plateD * 0.1;
  const knobs: THREE.Group[] = [];
  for (const [, u] of knobsAt.slice(1)) {
    const knob = buildKnob(knobBody, gold, pointer);
    knob.position.set(-plateW / 2 + u * plateW, plateTop, knobZ);
    group.add(knob);
    knobs.push(knob);
  }
  knobs[1].rotation.y = -0.3;
  knobs[2].rotation.y = 0.5;

  // The power toggle: a chrome bat handle on a hex nut, and a jewel light beside it.
  const toggleX = -plateW / 2 + knobsAt[0][1] * plateW;
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 6), chrome);
  nut.position.set(toggleX - 0.006, plateTop + 0.001, knobZ);
  group.add(nut);
  const bat = new THREE.Group();
  const batRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0019, 0.012, 16), chrome);
  batRod.position.y = 0.006;
  bat.add(batRod);
  const batTip = new THREE.Mesh(new THREE.SphereGeometry(0.0017, 16, 10), chrome);
  batTip.position.y = 0.012;
  bat.add(batTip);
  bat.position.set(toggleX - 0.006, plateTop + 0.002, knobZ);
  group.add(bat);
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0016, 24), chrome);
  bezel.position.set(toggleX + 0.008, plateTop + 0.0008, knobZ);
  group.add(bezel);
  const ledMaterial = new THREE.MeshStandardMaterial({ color: "#5a1410", emissive: "#ff3a1c", emissiveIntensity: 0, roughness: 0.15 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0027, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), ledMaterial);
  led.position.set(toggleX + 0.008, plateTop + 0.0015, knobZ);
  led.userData.noShadow = true;
  group.add(led);

  // ------------------------------------------------------------ Handle
  // A stitched leather strap lying in a low arch across the top, behind the plate, held at each
  // end by a brass cap with two screws.
  const handleZ = -0.022;
  const span = 0.15;
  const leather = new THREE.MeshPhysicalMaterial({ map: leatherTexture(), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color("#6b5040") });
  const strap = new THREE.Mesh(strapGeometry(span, 0.024, 0.0042, 0.011), leather);
  strap.position.set(0, top + 0.0035, handleZ);
  group.add(strap);
  const slot = new THREE.MeshStandardMaterial({ color: "#3a2c14", metalness: 0.6, roughness: 0.6 });
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(rounded(0.019, 0.0085, 0.032, 0.0032, 3), gold);
    cap.position.set((side * span) / 2, top + 0.0032, handleZ);
    group.add(cap);
    // A dark gap where the strap goes in, on the inner face.
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.0006, 0.0052, 0.025), slot);
    mouth.position.set((side * span) / 2 - side * 0.0094, top + 0.0042, handleZ);
    group.add(mouth);
    for (const dz of [-0.0095, 0.0095]) {
      const head = screw(gold, slot, 0.0024, side * 0.6 + dz * 40);
      head.position.set((side * span) / 2 + side * 0.002, top + 0.0075, handleZ + dz);
      group.add(head);
    }
  }

  // ------------------------------------------------------------ Back
  const port = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 32), rubber);
  port.rotation.x = Math.PI / 2;
  port.position.set(0.05, y0 + h * 0.62, -d / 2 - 0.0008);
  group.add(port);
  const inlet = new THREE.Mesh(rounded(0.02, 0.012, 0.004, 0.002, 2), rubber);
  inlet.position.set(-0.06, y0 + 0.03, -d / 2 - 0.001);
  group.add(inlet);
  // Its mains lead, down the back and away to the wall.
  const lead = new THREE.CatmullRomCurve3([
    v(-0.06, y0 + 0.03, -d / 2 - 0.006),
    v(-0.062, 0.012, -d / 2 - 0.018),
    v(-0.05, 0.0018, -d / 2 - 0.04),
    v(-0.02, 0.0018, -d / 2 - 0.09),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(lead, 32, 0.0021, 8, false), rubber));

  // ------------------------------------------------------------ State
  let lit = 0;
  let target = 0;
  const update = (seconds: number, playing: boolean, volume: number) => {
    target = playing ? 1 : 0;
    lit += (target - lit) * 0.12;
    ledMaterial.emissiveIntensity = lit * (2.6 + 0.25 * Math.sin(seconds * 3));
    ledMaterial.color.setRGB(0.35 + lit * 0.6, 0.08 + lit * 0.12, 0.06);
    // The toggle flips up when it's on; the volume knob follows the player's volume.
    bat.rotation.x = THREE.MathUtils.lerp(0.45, -0.45, lit);
    knobs[0].rotation.y = THREE.MathUtils.lerp(2.1, -2.1, volume);
  };
  update(0, false, 0.8);

  return { group, update };
}
