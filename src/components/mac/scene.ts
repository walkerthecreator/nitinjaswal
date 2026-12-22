import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { isCompact, restingScale } from "./os/metrics";
import { CONTENT_WORLD_H, CONTENT_WORLD_W, PLANE_W, SCREEN_H, SCREEN_W } from "./screen";
import { buildComputer, BULGE, OPEN_Y, REAR_Z, SCREEN_Z } from "./three/computer";
import { buildDeskMat, buildKeyboard, buildMouse, cable, coiledCord } from "./three/peripherals";
import { buildDesk, buildLamp, buildMug, buildNotepad, buildPlug } from "./three/props";
import { buildCandle, buildFairyLights, buildPin, buildHangingVines, buildPothos, buildRecords, buildStickyNote, drawChecklist, drawSun } from "./three/cozy";
import { buildSpeaker } from "./three/speaker";
import { buildCarPlinth, buildCoaster, buildRaceCar, buildSpareTyres, buildVerticalBooks } from "./three/decor";
import { BACK_Z as WALL_Z, buildRoom, LEFT_X, WINDOW } from "./three/room";
import { HAND, plasticTexture, woodTexture } from "./three/textures";

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// A real sunlit room, photographed in 360 degrees, lights the scene and fills its
// reflections. "Lebombo" by Poly Haven, CC0.
const ROOM_HDR = "/lab/mac/room-lebombo-1k.hdr";
const ENV_TURN = 0;

// A summer afternoon: the warm cream of the sunlit room behind the desk.
const BG = "#f2e6cf";

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Last pass: a soft vignette and fine film grain, so the render reads as a photograph.
const FinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.28 },
    uGrain: { value: 0.03 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec3 c = color.rgb;
      float v = 1.0 - uVignette * smoothstep(0.3, 0.95, length((vUv - 0.5) * vec2(1.25, 1.0)));
      float grain = (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * uGrain;
      gl_FragColor = vec4(c * v + grain, color.a);
    }
  `,
};

export type MacScene = {
  resize: (width: number, height: number) => void;
  render: (progress: number, pointer: { x: number; y: number }, seconds: number) => void;
  screenChanged: () => void;
  // What the music is doing, for the speaker on the desk.
  setMusic: (playing: boolean, volume: number) => void;
  // What is under a point on the canvas, in CSS pixels: the speaker, or nothing in particular.
  pick: (x: number, y: number) => "speaker" | null;
  // Steps the render resolution down when frames are slow. False once at the floor.
  degrade: () => boolean;
  screenRect: () => ScreenRect;
  restingScreenRect: () => ScreenRect;
  dispose: () => void;
};

// A rectangle in CSS pixels, relative to the viewport.
export type ScreenRect = { x: number; y: number; w: number; h: number };

export function createMacScene(canvas: HTMLCanvasElement, screenCanvas: HTMLCanvasElement, onProgress?: (progress: number, status: string) => void): MacScene {
  let hdrDone = false;
  let artDone = false;
  let firstFrameDone = false;
  const report = (status?: string) => {
    if (!onProgress) return;
    const total = 0.45 + (hdrDone ? 0.25 : 0) + (artDone ? 0.2 : 0) + (firstFrameDone ? 0.1 : 0);
    const label =
      status ??
      (!hdrDone ? "Lighting the room" : !artDone ? "Hanging the Monet print" : !firstFrameDone ? "Warming up the CRT" : "Ready");
    onProgress(total, label);
  };
  onProgress?.(0.18, "Building desk & monitor");

  const lowPower = window.matchMedia("(hover: none)").matches || window.innerWidth < 700;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // A filmic curve: bright sunlight rolls off the way it does on film rather than clipping,
  // with the contrast of a photograph.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Nothing on the desk moves, so the shadow maps are drawn once rather than every frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  const fog = new THREE.Fog(BG, 3, 9);
  scene.fog = fog;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = environment;
  scene.environmentIntensity = 0.32;
  // Swap the generated room for the photographed one once it has loaded.
  let photographed: THREE.Texture | null = null;
  let disposed = false;
  new HDRLoader().load(
    ROOM_HDR,
    (hdr) => {
      if (disposed) return hdr.dispose();
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      photographed = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      scene.environment = photographed;
      scene.environmentIntensity = 0.32;
      // Turn the room so its windows sit on the left, with the sun.
      scene.environmentRotation.set(0, ENV_TURN, 0);
      hdrDone = true;
      report();
    },
    undefined,
    () => {
      if (disposed) return;
      hdrDone = true;
      report();
    },
  );

  // ------------------------------------------------------------ Materials
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const grain = plasticTexture();
  const plastic = new THREE.MeshPhysicalMaterial({
    color: "#cbbd9c",
    roughness: 0.58,
    clearcoat: 0.16,
    clearcoatRoughness: 0.5,
    bumpMap: grain,
    bumpScale: 0.35,
    sheen: 0.25,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color("#fff6e0"),
  });
  const plasticDark = new THREE.MeshPhysicalMaterial({ color: "#b0a284", roughness: 0.62, clearcoat: 0.1, bumpMap: grain, bumpScale: 0.35 });
  const keycap = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.52, clearcoat: 0.22, clearcoatRoughness: 0.45 });
  const recess = new THREE.MeshStandardMaterial({ color: "#1b1a17", roughness: 0.78 });
  const rubber = new THREE.MeshStandardMaterial({ color: "#151413", roughness: 0.95 });
  const cord = new THREE.MeshPhysicalMaterial({ color: "#a79a7d", roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  // Deep matte black woven cloth desk mat with fine grain and subtle stitched trim.
  const matGrain = grain.clone();
  matGrain.needsUpdate = true;
  matGrain.anisotropy = anisotropy;
  matGrain.repeat.set(12, 5);
  const pad = new THREE.MeshStandardMaterial({ color: "#17181b", roughness: 0.96, bumpMap: matGrain, bumpScale: 0.55 });
  const padStitch = new THREE.MeshStandardMaterial({ color: "#2b2e34", roughness: 0.9 });

  // An oiled walnut top: long grain, a soft satin sheen that catches the window.
  const deskGrain = woodTexture("walnut");
  deskGrain.anisotropy = anisotropy;
  deskGrain.repeat.set(1.4, 1);
  const desk = new THREE.MeshPhysicalMaterial({
    color: "#f0dcc4",
    map: deskGrain,
    bumpMap: deskGrain,
    bumpScale: 0.25,
    roughness: 0.52,
    clearcoat: 0.35,
    clearcoatRoughness: 0.42,
  });
  const deskEdge = new THREE.MeshStandardMaterial({ color: "#2c1d13", roughness: 0.7 });

  const steel = new THREE.MeshStandardMaterial({ color: "#a3a29c", metalness: 1, roughness: 0.35 });

  // ------------------------------------------------------------ Objects
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.magFilter = THREE.NearestFilter;
  screenTexture.anisotropy = anisotropy;

  const computer = buildComputer({ plastic, plasticDark, recess, rubber }, screenTexture);
  // The screen is light, not a surface: keep its picture out of the film curve so it
  // matches the live desktop that replaces it.
  computer.screenMaterial.toneMapped = false;
  scene.add(computer.group);

  const deskMat = buildDeskMat(pad, padStitch);
  deskMat.position.set(0.05, 0, 0.22);
  scene.add(deskMat);

  const keyboard = buildKeyboard(plastic, keycap, recess);
  keyboard.group.position.set(-0.025, 0.0038, 0.27);
  keyboard.group.rotation.y = 0.03;
  scene.add(keyboard.group);

  const mouse = buildMouse(plastic, recess);
  mouse.position.set(0.25, 0.0038, 0.225);
  mouse.rotation.y = -0.12;
  mouse.updateMatrixWorld();
  scene.add(mouse);

  // The mouse cable leaves the nose of the mouse, runs off the pad, round the right side of
  // the wide CRT housing and into the rear input bay.
  const nose = (x: number, y: number, z: number) => mouse.localToWorld(new THREE.Vector3(x, y, z)).toArray() as [number, number, number];
  const mousePlug = buildPlug(cord, steel);
  mousePlug.position.set(0.055, 0.157, REAR_Z - 0.005);
  mousePlug.rotation.y = Math.PI;
  scene.add(mousePlug);
  scene.add(
    cable(
      [
        nose(0, 0.0085, -0.04),
        nose(0, 0.0072, -0.054),
        nose(0, 0.0056, -0.072),
        [0.256, 0.0055, 0.115],
        [0.252, 0.0055, 0.09],
        [0.246, 0.0017, 0.06],
        [0.238, 0.0017, 0.02],
        [0.232, 0.0017, -0.06],
        [0.215, 0.0017, -0.18],
        [0.186, 0.0017, -0.29],
        [0.145, 0.0017, -0.355],
        [0.09, 0.015, -0.368],
        [0.062, 0.095, -0.362],
        [0.055, 0.157, REAR_Z - 0.02],
      ],
      cord,
    ),
  );

  // Right side of the desk: vertical books arranged neatly against the back wall,
  // with the model F1 car on a collector plinth and spare soft-compound tyres in front.
  const books = buildVerticalBooks();
  books.position.set(0.5, 0, -0.495);
  books.rotation.y = 0;
  scene.add(books);

  const plinth = buildCarPlinth();
  plinth.group.position.set(0.49, 0, 0.08);
  plinth.group.rotation.y = 0.42;
  scene.add(plinth.group);

  const car = buildRaceCar();
  car.scale.setScalar(1 / 30);
  car.position.set(0.49, plinth.top, 0.08);
  car.rotation.y = 0.42;
  scene.add(car);

  const tyres = buildSpareTyres();
  tyres.position.set(0.585, 0, -0.055);
  scene.add(tyres);

  const study = buildRoom(lowPower, () => {
    if (disposed) return;
    artDone = true;
    report();
  });
  scene.add(study.group);

  // Left side by the sunlit window: cork coaster + teal mug, and the notepad.
  const coaster = buildCoaster();
  coaster.position.set(-0.43, 0, -0.1);
  scene.add(coaster);
  const mug = buildMug();
  mug.position.set(-0.43, 0.0036, -0.1);
  mug.rotation.y = 0.7;
  scene.add(mug);


  const notepad = buildNotepad(HAND);
  notepad.position.set(-0.43, 0, 0.29);
  notepad.rotation.y = 0.32;
  scene.add(notepad);

  // ------------------------------------------------------------ The cozy layer

  // A sage enamel architect's lamp in the back corner, pooling warm light over the mug.
  const enamel = new THREE.MeshPhysicalMaterial({ color: "#8d9a7c", roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const enamelInside = new THREE.MeshStandardMaterial({ color: "#fff4df", roughness: 0.5, emissive: "#ffcf8a", emissiveIntensity: 0.35, side: THREE.BackSide });
  const lampBrass = new THREE.MeshStandardMaterial({ color: "#c9a56a", metalness: 0.9, roughness: 0.3 });
  const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd9a0").multiplyScalar(2.4), toneMapped: false });
  const lamp = buildLamp(enamel, enamelInside, lampBrass, bulb, rubber);
  lamp.group.position.set(-0.53, 0, -0.47);
  lamp.group.rotation.y = 0.15;
  scene.add(lamp.group);
  lamp.group.updateMatrixWorld(true);
  // The lamp reports its bulb and aim in its own space.
  const bulbAt = lamp.group.localToWorld(lamp.bulb.clone());
  const lampAim = lamp.group.localToWorld(lamp.aim.clone());

  // A golden pothos between the computer and the books, trailing across the desk.
  const pothos = buildPothos();
  pothos.position.set(0.335, 0, -0.43);
  pothos.rotation.y = -0.35;
  scene.add(pothos);

  // A Marshall speaker between the lamp and the computer, turned a little towards the room.
  const speaker = buildSpeaker();
  speaker.group.position.set(-0.33, 0, -0.43);
  speaker.group.rotation.y = 0.2;
  scene.add(speaker.group);
  let musicPlaying = false;
  let musicVolume = 0.8;

  // A few records leaning on the wall in the corner past the books.
  const records = buildRecords();
  records.position.set(0.74, 0, WALL_Z + 0.06);
  records.rotation.y = -0.22;
  scene.add(records);

  // The shelf's plant has grown: vines trail over the lip and down the board above the computer.
  const shelfPot = new THREE.Vector3(-0.035, 0.585, -0.552);
  const vines = buildHangingVines([
    [v3(0.0, 0.0, 0.02), v3(0.004, 0.004, 0.045), v3(0.006, -0.03, 0.06), v3(0.0, -0.09, 0.05), v3(-0.012, -0.15, 0.035), v3(-0.02, -0.19, 0.03)],
    [v3(0.018, 0.0, 0.012), v3(0.035, 0.002, 0.04), v3(0.045, -0.035, 0.055), v3(0.055, -0.08, 0.045), v3(0.06, -0.115, 0.035)],
    [v3(-0.02, 0.0, 0.015), v3(-0.035, 0.002, 0.042), v3(-0.045, -0.04, 0.055), v3(-0.06, -0.1, 0.045), v3(-0.075, -0.16, 0.035), v3(-0.08, -0.215, 0.028)],
  ]);
  vines.position.copy(shelfPot);
  scene.add(vines);

  // A beeswax candle by the plinth.
  const candle = buildCandle();
  candle.group.position.set(0.66, 0, -0.18);
  scene.add(candle.group);

  // Warm bulbs pinned along the foot of the pegboard.
  const boardFront = WALL_Z + 0.018 + 0.008;
  const lights = buildFairyLights(
    [
      new THREE.Vector3(-0.53, 0.215, boardFront + 0.004),
      new THREE.Vector3(-0.24, 0.2, boardFront + 0.004),
      new THREE.Vector3(0.24, 0.2, boardFront + 0.004),
      new THREE.Vector3(0.53, 0.215, boardFront + 0.004),
    ],
    0.03,
  );
  scene.add(lights.group);
  for (const x of [-0.53, -0.24, 0.24, 0.53]) {
    const pin = buildPin("#c9423a");
    pin.position.set(x, x * x > 0.2 ? 0.215 : 0.2, boardFront);
    scene.add(pin);
  }

  // Two sticky notes on the board: a to-do list beside the print, a doodle under the shelf.
  const todo = buildStickyNote("#f6dd74", drawChecklist);
  todo.position.set(-0.195, 0.435, boardFront + 0.001);
  todo.rotation.z = 0.06;
  scene.add(todo);
  const doodle = buildStickyNote("#f4b6a4", drawSun, 0.046);
  doodle.position.set(0.205, 0.455, boardFront + 0.001);
  doodle.rotation.z = -0.09;
  scene.add(doodle);


  scene.add(
    coiledCord(
      [
        [-0.135, 0.0258, 0.145],
        [-0.155, 0.0083, 0.11],
        [-0.148, 0.0065, 0.085],
        [-0.142, 0.0045, 0.04],
        [-0.115, 0.0045, -0.02],
        [-0.085, 0.0045, -0.08],
      ],
      cord,
    ),
  );

  const table = buildDesk(desk, deskEdge, { left: LEFT_X, right: 1.6, back: WALL_Z });
  scene.add(table);

  scene.traverse((object) => {
    if (object instanceof THREE.Mesh && object !== computer.screen && object !== computer.glass && !object.userData.noShadow) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  table.traverse((object) => (object.castShadow = false));

  // ------------------------------------------------------------ Lights
  // Afternoon sun through the window on the left: warm, hard-edged, casting the window
  // frame across the desk and the board. Shadows are filled by blue sky light, and a large
  // soft fill from the front keeps the faces of the computer open.
  RectAreaLightUniformsLib.init();
  const softbox = new THREE.RectAreaLight("#eef4ff", 0.3, 1.2, 0.8);
  softbox.position.set(0.3, 0.9, 1.1);
  softbox.lookAt(0, 0.16, 0);

  const toSun = new THREE.Vector3(-1, 0.85, 0.55).normalize();
  const sun = new THREE.DirectionalLight("#ffeccc", 3.4);
  sun.target.position.set(0.1, 0.2, -0.1);
  sun.position.copy(sun.target.position).addScaledVector(toSun, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  sun.shadow.camera.left = -1.5;
  sun.shadow.camera.right = 1.5;
  sun.shadow.camera.top = 1.5;
  sun.shadow.camera.bottom = -1.5;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 9;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.004;
  // A soft penumbra: the sun is a disc, not a point.
  sun.shadow.radius = 5;

  // Sky through the window: a cool light from the window side, without shadows.
  const skylight = new THREE.RectAreaLight("#bcdcff", 1.4, WINDOW.z1 - WINDOW.z0, WINDOW.y1 - WINDOW.y0);
  skylight.position.set(LEFT_X - 0.05, (WINDOW.y0 + WINDOW.y1) / 2, (WINDOW.z0 + WINDOW.z1) / 2);
  skylight.lookAt(0.5, (WINDOW.y0 + WINDOW.y1) / 2, (WINDOW.z0 + WINDOW.z1) / 2);

  // The photographed room does most of the fill; this adds the warm bounce off the desk.
  const bounce = new THREE.HemisphereLight("#dfe8f5", "#d9b48a", 0.2);
  scene.add(softbox, sun, sun.target, skylight, bounce);

  // The desk lamp: a soft warm cone onto the corner of the desk, without shadows.
  const lampLight = new THREE.SpotLight("#ffb866", 0.35, 1.2, 0.75, 0.85, 2);
  lampLight.position.copy(bulbAt);
  lampLight.target.position.copy(lampAim);
  scene.add(lampLight, lampLight.target);
  // The candle and the string of bulbs each add a small warm glow round themselves.
  if (!lowPower) {
    const candleLight = new THREE.PointLight("#ffa040", 0.04, 0.35, 2);
    candleLight.position.copy(candle.group.position).add(candle.flameAt);
    scene.add(candleLight);
    for (const x of [-0.4, 0.4]) {
      const glow = new THREE.PointLight("#ffc070", 0.025, 0.3, 2);
      glow.position.set(x, 0.18, boardFront + 0.03);
      scene.add(glow);
    }
  }

  // ------------------------------------------------------------ Camera
  const camera = new THREE.PerspectiveCamera(28, 1, 0.004, 20);
  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector3(0, OPEN_Y, SCREEN_Z + BULGE);
  const startLook = new THREE.Vector3(0.04, 0.16, -0.01);
  const endLook = new THREE.Vector3();
  const look = new THREE.Vector3();
  let startDistance = 1.54;
  let endDistance = 0.3;
  let maxRatio = lowPower ? 1.5 : 2;
  let viewW = 1;
  let viewH = 1;
  // Where the camera comes to rest, kept to find where the screen will sit on the page.
  const endCamera = camera.clone();

  // The screen's content area as a rectangle of CSS pixels, seen from a camera.
  const cornerA = new THREE.Vector3();
  const cornerB = new THREE.Vector3();
  const screenRect = (cam: THREE.PerspectiveCamera) => {
    const edgeU = CONTENT_WORLD_W / PLANE_W;
    const z = SCREEN_Z + BULGE * (1 - edgeU * edgeU);
    cornerA.set(screenCenter.x - CONTENT_WORLD_W / 2, screenCenter.y + CONTENT_WORLD_H / 2, z).project(cam);
    cornerB.set(screenCenter.x + CONTENT_WORLD_W / 2, screenCenter.y - CONTENT_WORLD_H / 2, z).project(cam);
    const x = ((cornerA.x + 1) / 2) * viewW;
    const y = ((1 - cornerA.y) / 2) * viewH;
    return { x, y, w: ((cornerB.x + 1) / 2) * viewW - x, h: ((1 - cornerB.y) / 2) * viewH - y };
  };

  // ------------------------------------------------------------ Post-processing
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  let ao: GTAOPass | null = null;
  if (!lowPower) {
    ao = new GTAOPass(scene, camera, 1, 1);
    ao.updateGtaoMaterial({ radius: 0.04, distanceExponent: 1.4, thickness: 0.8, scale: 1.1, samples: 16 });
    ao.blendIntensity = 0.85;
    composer.addPass(ao);
  }
  // A shallow depth of field, as a real lens this close to a desk has: the computer sharp,
  // the board behind it soft.
  let dof: BokehPass | null = null;
  if (!lowPower) {
    dof = new BokehPass(scene, camera, { focus: 1.3, aperture: 0.004, maxblur: 0.004 });
    composer.addPass(dof);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.06, 0.5, 0.95);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass(FinishShader);
  composer.addPass(finish);

  const resize = (width: number, height: number) => {
    const aspect = width / height;
    const ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const byHeight = CONTENT_WORLD_H / 2 / tanHalf;
    const byWidth = CONTENT_WORLD_W / 2 / (tanHalf * aspect);
    // The camera stops with the screen filling most of the view and a band of the case still
    // around it. Phones: the screen just fits the view, and the desktop takes over from there.
    if (!isCompact(width, height)) {
      // The screen fills nearly the whole height; the live desktop uses the same scale.
      const px = restingScale(width, height, window.devicePixelRatio || 1);
      endDistance = (byHeight * height) / (SCREEN_H * px);
    } else {
      endDistance = Math.max(byHeight, byWidth);
    }
    endLook.copy(screenCenter);
    viewW = width;
    viewH = height;
    endCamera.aspect = aspect;
    endCamera.updateProjectionMatrix();
    endCamera.position.copy(endLook).setZ(endLook.z + endDistance);
    endCamera.lookAt(endLook);
    endCamera.updateMatrixWorld();
    // Portrait screens step back just far enough for the computer, keyboard and mouse to fill
    // the width, and look a little higher so the floor under the desk stays out of the shot.
    const portrait = aspect < 1;
    startDistance = 1.54 * Math.max(1, (portrait ? 0.7 : 1.08) / aspect);
    startLook.set(0.04, portrait ? 0.19 : 0.16, -0.01);
    fog.near = startDistance + 1.5;
    fog.far = startDistance + 9;
  };

  const render = (progress: number, pointer: { x: number; y: number }, seconds: number) => {
    // The caller animates progress linearly in time; this is the one ease on the move.
    const t = smoothstep(0, 0.94, progress);
    const turn = easeInOut(Math.min(1, t / 0.78));

    const azimuth = (pointer.x * 0.09 + Math.sin(seconds * 0.23) * 0.025) * (1 - turn);
    const elevation = (0.19 - pointer.y * 0.05 + Math.sin(seconds * 0.31) * 0.01) * (1 - turn);
    // Log-space dolly: the approach keeps slowing as it closes in.
    const distance = startDistance * Math.pow(endDistance / startDistance, t);

    look.copy(startLook).lerp(endLook, easeInOut(Math.min(1, t / 0.7)));
    camera.position.set(
      look.x + distance * Math.cos(elevation) * Math.sin(azimuth),
      look.y + distance * Math.sin(elevation),
      look.z + distance * Math.cos(elevation) * Math.cos(azimuth),
    );
    camera.lookAt(look);

    // Close to the glass the photographic effects fade out, so the hand-off to the sharp
    // screen is seamless.
    const close = smoothstep(0.62, 0.97, t);
    computer.glassMaterial.opacity = 0.09 * (1 - smoothstep(0.55, 0.92, t));
    bloom.strength = 0.06 * (1 - close);
    finish.uniforms.uVignette.value = 0.28 * (1 - close);
    finish.uniforms.uGrain.value = 0.03 * (1 - close);
    if (dof) {
      // Focus on the computer; the blur fades as the camera nears the screen.
      const uniforms = dof.uniforms as Record<string, THREE.IUniform>;
      uniforms.focus.value = camera.position.distanceTo(look);
      uniforms.maxblur.value = 0.004 * (1 - close);
      dof.enabled = close < 0.99;
    }
    study.update(seconds);
    lights.update(seconds);
    candle.update(seconds);
    speaker.update(seconds, musicPlaying, musicVolume);
    finish.uniforms.uTime.value = seconds;
    // Power LED glows green as the monitor powers on.
    computer.ledMaterial.emissiveIntensity = smoothstep(0.02, 0.12, progress) * 1.4;
    // The screen is dimmed a little in the wide shot so it sits in the scene, and brought
    // back to full paper white as the camera arrives, to match the sharp copy.
    const level = 0.84 + 0.16 * close;
    computer.screenMaterial.color.setRGB(level, level * 1.02, level);
    composer.render();
    if (!firstFrameDone) {
      firstFrameDone = true;
      report();
    }
  };

  report();

  return {
    resize,
    render,
    degrade: () => {
      const current = Math.min(window.devicePixelRatio || 1, maxRatio);
      if (current <= 1) return false;
      maxRatio = current > 1.5 ? 1.5 : current > 1.25 ? 1.25 : 1;
      resize(viewW, viewH);
      return true;
    },
    // Where the screen is in the frame just rendered, and where it will be at rest.
    screenRect: () => screenRect(camera),
    restingScreenRect: () => screenRect(endCamera),
    setMusic: (playing, volume) => {
      musicPlaying = playing;
      musicVolume = volume;
    },
    pick: (x, y) => {
      raycaster.setFromCamera(new THREE.Vector2((x / viewW) * 2 - 1, -(y / viewH) * 2 + 1), camera);
      return raycaster.intersectObject(speaker.group, true).length ? "speaker" : null;
    },
    screenChanged: () => {
      screenTexture.needsUpdate = true;
    },
    dispose: () => {
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            (material as THREE.MeshStandardMaterial).map?.dispose();
            material.dispose();
          });
        }
      });
      grain.dispose();
      deskGrain.dispose();
      matGrain.dispose();
      disposed = true;
      photographed?.dispose();
      screenTexture.dispose();
      environment.dispose();
      pmrem.dispose();
      composer.dispose();
      target.dispose();
      renderer.dispose();
    },
  };
}
