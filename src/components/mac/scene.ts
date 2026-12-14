import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { CONTENT_WORLD_H, CONTENT_WORLD_W, SCREEN_H, SCREEN_W } from "./screen";
import { buildComputer, BULGE, OPEN_Y, SCREEN_Z } from "./three/computer";
import { buildFloppy, buildKeyboard, buildMouse, buildMousePad, cable, coiledCord } from "./three/peripherals";
import { buildDesk, buildLamp, buildMug, buildNotepad, buildPlug } from "./three/props";
import { plasticTexture, woodTexture } from "./three/textures";

const BG = "#0d0c0b";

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
    uVignette: { value: 0.4 },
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
      float v = 1.0 - uVignette * smoothstep(0.3, 0.95, length((vUv - 0.5) * vec2(1.25, 1.0)));
      float grain = (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * uGrain;
      gl_FragColor = vec4(color.rgb * v + grain, color.a);
    }
  `,
};

export type MacScene = {
  resize: (width: number, height: number) => void;
  render: (progress: number, pointer: { x: number; y: number }, seconds: number) => void;
  screenChanged: () => void;
  // Steps the render resolution down when frames are slow. False once at the floor.
  degrade: () => boolean;
  screenRect: () => ScreenRect;
  restingScreenRect: () => ScreenRect;
  dispose: () => void;
};

// A rectangle in CSS pixels, relative to the viewport.
export type ScreenRect = { x: number; y: number; w: number; h: number };

export function createMacScene(canvas: HTMLCanvasElement, screenCanvas: HTMLCanvasElement): MacScene {
  const lowPower = window.matchMedia("(hover: none)").matches || window.innerWidth < 700;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral keeps the beige and the screen's paper close to their true colours.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Nothing on the desk moves, so the shadow maps are drawn once rather than every frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  const fog = new THREE.Fog(BG, 2, 4.5);
  scene.fog = fog;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = environment;
  scene.environmentIntensity = 0.16;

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
  const pad = new THREE.MeshStandardMaterial({ color: "#26292e", roughness: 0.98 });

  const wood = woodTexture();
  wood.anisotropy = anisotropy;
  wood.repeat.set(1.8, 2.25);
  const desk = new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.35 });
  const deskEdge = new THREE.MeshPhysicalMaterial({ color: "#2b1c12", roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });

  const enamel = new THREE.MeshPhysicalMaterial({ color: "#22362d", roughness: 0.32, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const lining = new THREE.MeshStandardMaterial({ color: "#f1e7d2", roughness: 0.55, emissive: "#ffcf8a", emissiveIntensity: 0.5, side: THREE.DoubleSide });
  const brass = new THREE.MeshStandardMaterial({ color: "#b48f56", metalness: 1, roughness: 0.32 });
  const bulbGlow = new THREE.MeshStandardMaterial({ color: "#fff4dc", emissive: "#ffd394", emissiveIntensity: 7 });
  const glaze = new THREE.MeshPhysicalMaterial({ color: "#e9e3d6", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
  const coffee = new THREE.MeshPhysicalMaterial({ color: "#2a160b", roughness: 0.08, clearcoat: 1 });
  const paper = new THREE.MeshStandardMaterial({ color: "#ebe4d2", roughness: 0.92 });
  const binding = new THREE.MeshStandardMaterial({ color: "#5a2b23", roughness: 0.7 });
  const ruled = new THREE.MeshStandardMaterial({ color: "#9cb0c4", roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
  const steel = new THREE.MeshStandardMaterial({ color: "#a3a29c", metalness: 1, roughness: 0.35 });

  // ------------------------------------------------------------ Objects
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.magFilter = THREE.NearestFilter;
  screenTexture.anisotropy = anisotropy;

  const computer = buildComputer({ plastic, plasticDark, recess, rubber }, screenTexture);
  scene.add(computer.group);

  const keyboard = buildKeyboard(plastic, keycap, recess);
  keyboard.group.position.set(-0.025, 0, 0.27);
  keyboard.group.rotation.y = 0.03;
  scene.add(keyboard.group);

  const mousePad = buildMousePad(pad);
  mousePad.position.set(0.255, 0, 0.22);
  mousePad.rotation.z = 0.08;
  const mouse = buildMouse(plastic, recess);
  mouse.position.set(0.25, 0.0038, 0.225);
  mouse.rotation.y = -0.12;
  mouse.updateMatrixWorld();
  scene.add(mousePad, mouse);

  // The mouse cable leaves the nose of the mouse, runs off the pad, round the right side of
  // the computer and into a plug on its back panel.
  const nose = (x: number, y: number, z: number) => mouse.localToWorld(new THREE.Vector3(x, y, z)).toArray() as [number, number, number];
  const BACK_Z = -0.268;
  const mousePlug = buildPlug(cord, steel);
  mousePlug.position.set(0.07, 0.035, BACK_Z - 0.007);
  mousePlug.rotation.y = Math.PI;
  scene.add(mousePlug);
  scene.add(
    cable(
      [
        nose(0, 0.0085, -0.04),
        nose(0, 0.0072, -0.054),
        nose(0, 0.0029, -0.07),
        [0.257, 0.0064, 0.14],
        [0.253, 0.0042, 0.123],
        [0.243, 0.0017, 0.1],
        [0.2, 0.0017, 0.04],
        [0.166, 0.0017, -0.03],
        [0.152, 0.0017, -0.12],
        [0.15, 0.0017, -0.24],
        [0.133, 0.0017, -0.305],
        [0.092, 0.004, -0.322],
        [0.072, 0.019, -0.31],
        [0.07, 0.035, BACK_Z - 0.024],
      ],
      cord,
    ),
  );

  // The keyboard cord plugs into a jack low on the front of the case.
  const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0046, 0.013, 16), cord);
  jack.rotation.x = Math.PI / 2;
  jack.position.set(-0.1, 0.03, 0.006);
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.002, 24), recess);
  socket.rotation.x = Math.PI / 2;
  socket.position.set(-0.1, 0.03, 0.0);
  scene.add(jack, socket);

  // Around the computer: a lamp on the left, a mug on the right, a notepad by the disk.
  const lamp = buildLamp(enamel, lining, brass, bulbGlow, rubber);
  lamp.group.position.set(-0.4, 0, -0.06);
  lamp.group.updateMatrixWorld(true);
  scene.add(lamp.group);
  const mug = buildMug(glaze, coffee);
  mug.position.set(0.39, 0, -0.03);
  mug.rotation.y = -0.7;
  scene.add(mug);
  const notepad = buildNotepad(paper, binding, ruled);
  notepad.position.set(-0.43, 0, 0.29);
  notepad.rotation.y = 0.32;
  scene.add(notepad);

  const floppy = buildFloppy();
  floppy.position.set(-0.29, 0, 0.215);
  floppy.rotation.y = 0.42;
  scene.add(floppy);

  scene.add(
    coiledCord(
      [
        [-0.135, 0.022, 0.145],
        [-0.16, 0.0045, 0.105],
        [-0.15, 0.0045, 0.055],
        [-0.115, 0.0045, 0.022],
        [-0.104, 0.017, 0.02],
        [-0.1, 0.03, 0.016],
      ],
      cord,
    ),
  );

  const table = buildDesk(desk, deskEdge);
  scene.add(table);

  scene.traverse((object) => {
    if (object instanceof THREE.Mesh && object !== computer.screen && object !== computer.glass && !object.userData.noShadow) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  table.traverse((object) => (object.castShadow = false));

  // ------------------------------------------------------------ Lights
  // A large softbox up front-left gives the plastic broad, soft highlights; a warm spot
  // from the right casts the shadows; a cool rim separates the case from the dark.
  RectAreaLightUniformsLib.init();
  const softbox = new THREE.RectAreaLight("#fff3e2", 1.1, 1.0, 0.7);
  softbox.position.set(-0.6, 0.95, 0.85);
  softbox.lookAt(0, 0.16, 0);

  const key = new THREE.SpotLight("#ffe7c8", 7, 0, 0.36, 0.85, 2);
  key.position.set(0.6, 1.3, 0.8);
  key.target.position.set(0, 0.12, -0.02);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00015;
  key.shadow.normalBias = 0.006;
  key.shadow.radius = 6;
  key.shadow.camera.near = 0.6;
  key.shadow.camera.far = 3;

  const rim = new THREE.DirectionalLight("#d9dcf2", 0.4);
  rim.position.set(-1.1, 0.9, -1.6);
  const bounce = new THREE.HemisphereLight("#fff8ee", "#2a1d14", 0.08);
  const glow = new THREE.PointLight("#dfe8ff", 0.07, 0.9, 2);
  glow.position.set(0, OPEN_Y - 0.03, 0.09);
  scene.add(softbox, key, key.target, rim, bounce, glow);

  // The desk lamp: a warm pool of light on the desk in front of the computer.
  const lampLight = new THREE.SpotLight("#ffc888", 0.5, 0, 0.78, 0.75, 2);
  lampLight.position.copy(lamp.group.localToWorld(lamp.bulb.clone()));
  lampLight.target.position.copy(lamp.group.localToWorld(lamp.aim.clone()));
  if (!lowPower) {
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(1024, 1024);
    lampLight.shadow.camera.near = 0.02;
    lampLight.shadow.camera.far = 1.4;
    lampLight.shadow.bias = -0.0002;
    lampLight.shadow.normalBias = 0.004;
    lampLight.shadow.radius = 4;
  }
  scene.add(lampLight, lampLight.target);

  // ------------------------------------------------------------ Camera
  const camera = new THREE.PerspectiveCamera(28, 1, 0.004, 20);
  const screenCenter = new THREE.Vector3(0, OPEN_Y, SCREEN_Z + BULGE);
  const startLook = new THREE.Vector3(0.0, 0.14, 0.01);
  const endLook = new THREE.Vector3();
  const look = new THREE.Vector3();
  let startDistance = 1.3;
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
    const z = SCREEN_Z + BULGE * 0.5;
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
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.08, 0.35, 0.9);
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
    // Landscape: the camera stops with the screen filling most of the view and a band of
    // the case still around it. Portrait: the screen fits the width, framed by the CRT.
    if (aspect >= 1) {
      // About 82% of the height, rounded down to a whole number of device pixels per screen
      // pixel so the desktop's bitmap type stays crisp.
      const dpr = window.devicePixelRatio || 1;
      const fit = Math.min((0.82 * height) / SCREEN_H, (0.9 * width) / SCREEN_W);
      const px = Math.max(1, Math.floor(fit * dpr)) / dpr;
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
    // Portrait screens step back so the keyboard and mouse still fit across.
    startDistance = 1.32 * Math.max(1, 0.95 / aspect);
    fog.near = startDistance + 0.1;
    fog.far = startDistance + 1.9;
  };

  const render = (progress: number, pointer: { x: number; y: number }, seconds: number) => {
    // The caller animates progress linearly in time; this is the one ease on the move.
    const t = smoothstep(0, 0.94, progress);
    const turn = easeInOut(Math.min(1, t / 0.78));

    const azimuth = (0.58 + pointer.x * 0.09 + Math.sin(seconds * 0.23) * 0.025) * (1 - turn);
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
    bloom.strength = 0.08 * (1 - close);
    finish.uniforms.uVignette.value = 0.4 * (1 - close);
    finish.uniforms.uGrain.value = 0.03 * (1 - close);
    finish.uniforms.uTime.value = seconds;
    glow.intensity = 0.07 * (0.95 + 0.05 * Math.sin(seconds * 7.3));
    // The screen is dimmed a little in the wide shot so it sits in the scene, and brought
    // back to full paper white as the camera arrives, to match the sharp copy.
    const level = 0.84 + 0.16 * close;
    computer.screenMaterial.color.setRGB(level, level * 1.02, level);
    composer.render();
  };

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
      screenTexture.dispose();
      environment.dispose();
      pmrem.dispose();
      composer.dispose();
      target.dispose();
      renderer.dispose();
    },
  };
}
