// The black hole as a point cloud: tens of thousands of fine dots, stippled rather than glowing,
// so it sits with the dithered planets. The disk orbits at Keplerian speed; its far side is lensed
// up over the shadow and an inner image wraps beneath it. The shadow itself is just an absence of dots.

const DISK = 0;
const UNDER = 1;
const RING = 2;
const DUST = 3;

const VERTEX = `
attribute vec4 aData;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uR;
uniform float uTilt;
uniform float uTime;
uniform float uDpr;
varying float vA;

float h1(float s) { return fract(sin(s * 91.7) * 43758.5453); }

// Lensed image heights, in units of the shadow radius, for the disk's far side and underside.
float upperRy(float r) { return 1.071 + (r - 1.05) * 0.16; }
float lowerRy(float r) { return 1.0185 + (r - 1.05) * 0.14; }

void main() {
  float kind = aData.w;
  float seed = aData.z;
  float twinkle = 0.65 + 0.35 * sin(uTime * (0.5 + 1.4 * h1(seed + 3.0)) + seed * 50.0);
  vec2 p;
  float a;
  float size;

  if (kind > 2.5) {
    p = aData.xy * uRes;
    a = (0.06 + 0.22 * h1(seed + 1.0)) * twinkle;
    if (length(p - uCenter) < uR * 1.03) a = 0.0;
    size = 1.0 + h1(seed + 7.0);
  } else if (kind > 1.5) {
    float th = aData.y + uTime * 0.04;
    p = uCenter + vec2(cos(th), sin(th)) * aData.x * uR;
    a = 0.5 + 0.5 * twinkle;
    size = 1.3;
  } else {
    float r = aData.x;
    float th = aData.y - uTime * 0.35 * pow(1.05 / r, 1.5);
    float s = sin(th);
    float thickness = (h1(seed + 11.0) - 0.5) * 0.008 * r;
    // Only the inner far side is bent into the crown over the shadow; farther out the lensing
    // weakens and the far disk settles back into its flat plane.
    float far = mix(upperRy(r), r * uTilt, smoothstep(1.3, 3.2, r));
    float y = kind > 0.5 ? lowerRy(r) * s : (s >= 0.0 ? r * uTilt * s : far * s);
    p = uCenter + vec2(r * cos(th), y + thickness) * uR;

    float fall = 1.0 - clamp((r - 1.05) / 2.95, 0.0, 1.0);
    // Doppler beaming: the side swinging toward us (left) is brighter.
    a = (0.1 + 0.9 * fall * fall) * twinkle * (0.72 - 0.3 * cos(th));
    if (kind > 0.5) a *= s > 0.0 ? 0.5 : 0.0;
    else if (s < 0.0 && length(p - uCenter) < uR * 1.03) a = 0.0;
    size = 1.1 + 0.9 * h1(seed + 5.0);
  }

  vA = a;
  gl_PointSize = size * uDpr;
  gl_Position = vec4((p / uRes * 2.0 - 1.0) * vec2(1.0, -1.0), 0.0, 1.0);
}
`;

const FRAGMENT = `
precision mediump float;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float m = 1.0 - smoothstep(0.2, 0.5, length(c));
  gl_FragColor = vec4(vec3(0.96, 0.95, 0.92), vA * m);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  console.warn(gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}

function buildParticles(mobile: boolean) {
  let seed = 5;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const counts = { [DISK]: mobile ? 16000 : 34000, [UNDER]: mobile ? 2500 : 5000, [RING]: 1800, [DUST]: mobile ? 700 : 1400 };
  const total = counts[DISK] + counts[UNDER] + counts[RING] + counts[DUST];
  const data = new Float32Array(total * 4);
  let i = 0;
  const push = (a: number, b: number, kind: number) => {
    data.set([a, b, random() * 1000, kind], i * 4);
    i++;
  };
  // Radii are in units of the shadow radius; the disk thins out toward its outer edge and is
  // combed into fine bands (rejection sampled), like the ringed texture of Gargantua's disk.
  const banded = () => {
    for (;;) {
      const r = 1.05 + 2.95 * Math.pow(random(), 1.7);
      const band = Math.pow(0.5 + 0.5 * Math.sin(r * 11 + Math.sin(r * 3.7) * 2), 1.6);
      if (random() < 0.3 + 0.7 * band) return r;
    }
  };
  for (let n = 0; n < counts[DISK]; n++) push(banded(), random() * Math.PI * 2, DISK);
  for (let n = 0; n < counts[UNDER]; n++) push(1.05 + 0.85 * Math.pow(random(), 1.4), random() * Math.PI * 2, UNDER);
  for (let n = 0; n < counts[RING]; n++) push(1.0 + random() * 0.025, random() * Math.PI * 2, RING);
  for (let n = 0; n < counts[DUST]; n++) push(random(), random(), DUST);
  return { data, total };
}

export function mountBlackHole(container: HTMLElement) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  // Transparent, so the footer's own background (and the label tucked under its edge) shows through.
  const gl = canvas.getContext("webgl", { antialias: false });
  const vertex = gl && compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = gl && compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl?.createProgram();
  if (!gl || !vertex || !fragment || !program) {
    canvas.remove();
    return () => {};
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  // Additive dots, with alpha accumulating alongside so the premultiplied output stays valid.
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
  gl.clearColor(0, 0, 0, 0);

  const buffer = gl.createBuffer();
  const aData = gl.getAttribLocation(program, "aData");
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uRes = uniform("uRes");
  const uCenter = uniform("uCenter");
  const uR = uniform("uR");
  const uTilt = uniform("uTilt");
  const uTime = uniform("uTime");
  const uDpr = uniform("uDpr");

  let count = 0;
  let builtFor: boolean | null = null;
  const layout = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const mobile = width < 768;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);

    if (builtFor !== mobile) {
      const particles = buildParticles(mobile);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, particles.data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aData);
      gl.vertexAttribPointer(aData, 4, gl.FLOAT, false, 0, 0);
      count = particles.total;
      builtFor = mobile;
    }

    const R = mobile ? Math.min(width * 0.17, height * 0.16) : Math.min(width * 0.085, height * 0.17);
    gl.uniform2f(uRes, width, height);
    gl.uniform2f(uCenter, width / 2, height * 0.52);
    gl.uniform1f(uR, R);
    // A little above the disk plane, so the near side opens into a flat ellipse in front of the shadow.
    gl.uniform1f(uTilt, 0.18);
    gl.uniform1f(uDpr, dpr);
  };

  const start = performance.now();
  const draw = (now: number) => {
    gl.uniform1f(uTime, reducedMotion ? 8 : (now - start) / 1000);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  };

  let frame = 0;
  let visible = true;
  const tick = (now: number) => {
    draw(now);
    if (visible && !reducedMotion) frame = requestAnimationFrame(tick);
  };

  layout();
  draw(performance.now());
  const resizeObserver = new ResizeObserver(() => {
    layout();
    draw(performance.now());
  });
  resizeObserver.observe(container);
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(frame);
    if (visible && !reducedMotion) frame = requestAnimationFrame(tick);
  });
  intersectionObserver.observe(container);

  return () => {
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    canvas.remove();
  };
}
