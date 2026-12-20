// Planet bodies as Bayer-dithered spheres on one WebGL canvas. The journey's SVG is split
// around this canvas, so far orbit lines and a rocket behind a planet sit underneath it while
// rings, near orbits and labels stay on top.

export type DitherPlanet = { x: number; y: number; r: number; kind: number; tilt: number; rotation: number };

const MAX_PLANETS = 4;
const CELL = 3;

const VERTEX = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT = `
precision highp float;
uniform float u_cell;
uniform vec4 u_planets[${MAX_PLANETS}];
uniform vec2 u_spin[${MAX_PLANETS}];
uniform int u_count;

float hash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
                 mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
                 mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p *= 2.07;
    a *= 0.5;
  }
  return v;
}

float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

// Sampled on the spun unit normal, so there's no longitude seam as the planet turns.
float surface(float kind, vec3 n) {
  if (kind < 0.5) return 0.78 + 0.22 * sin(n.y * 9.0 + fbm3(n * 2.0) * 2.0);
  if (kind < 1.5) return 0.55 + 0.6 * fbm3(n * 3.2) - 0.45 * smoothstep(0.58, 0.68, noise3(n * 5.0));
  if (kind < 2.5) return 0.5 + 0.5 * sin(n.y * 15.0 + fbm3(n * vec3(1.0, 3.0, 1.0)) * 3.0);
  return 0.82 + 0.18 * fbm3(n * 2.5);
}

void main() {
  for (int i = 0; i < ${MAX_PLANETS}; i++) {
    if (i >= u_count) break;
    vec4 planet = u_planets[i];
    // Cells are anchored to the planet so the pattern travels with it instead of crawling.
    vec2 cell = floor((gl_FragCoord.xy - planet.xy) / u_cell);
    vec2 d = (cell + 0.5) * u_cell / planet.z;
    float r2 = dot(d, d);
    if (r2 >= 1.0) continue;

    float diffuse = max(dot(vec3(d, sqrt(1.0 - r2)), normalize(vec3(-0.45, 0.5, 0.85))), 0.0);
    float tc = cos(u_spin[i].x);
    float ts = sin(u_spin[i].x);
    vec2 local = vec2(tc * d.x - ts * d.y, ts * d.x + tc * d.y);
    vec3 n = vec3(local, sqrt(1.0 - r2));
    // Same 24deg pitch as the old wireframe latitudes, then the planet's spin.
    n = vec3(n.x, n.y * 0.9135 + n.z * 0.4067, -n.y * 0.4067 + n.z * 0.9135);
    float rc = cos(u_spin[i].y);
    float rs = sin(u_spin[i].y);
    n = vec3(rc * n.x - rs * n.z, n.y, rs * n.x + rc * n.z);

    float lum = pow(diffuse, 0.85) * surface(planet.w, n);
    // A faint limb keeps the night side readable as a silhouette.
    lum += smoothstep(0.82, 1.0, r2) * 0.22;
    float on = step(bayer8(cell) + 0.5 / 64.0, lum);
    gl_FragColor = vec4(mix(vec3(0.0667), vec3(0.92), on), 1.0);
    return;
  }
  gl_FragColor = vec4(0.0);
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

export function createPlanetDither(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uCell = gl.getUniformLocation(program, "u_cell");
  const uPlanets = gl.getUniformLocation(program, "u_planets");
  const uSpin = gl.getUniformLocation(program, "u_spin");
  const uCount = gl.getUniformLocation(program, "u_count");
  const planetData = new Float32Array(MAX_PLANETS * 4);
  const spinData = new Float32Array(MAX_PLANETS * 2);
  let dpr = 1;
  let width = 0;
  let height = 0;

  return {
    resize(nextWidth: number, nextHeight: number) {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(uCell, CELL * dpr);
    },
    // Planets are in CSS pixels from the container's top-left.
    draw(planets: DitherPlanet[]) {
      let count = 0;
      for (const planet of planets) {
        if (count === MAX_PLANETS) break;
        if (planet.x + planet.r < 0 || planet.x - planet.r > width || planet.y + planet.r < 0 || planet.y - planet.r > height) continue;
        planetData.set([planet.x * dpr, (height - planet.y) * dpr, planet.r * dpr, planet.kind], count * 4);
        spinData.set([planet.tilt, planet.rotation], count * 2);
        count++;
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!count) return;
      gl.uniform4fv(uPlanets, planetData);
      gl.uniform2fv(uSpin, spinData);
      gl.uniform1i(uCount, count);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    },
  };
}
