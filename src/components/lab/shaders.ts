const common = `
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_dark;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 paper() { return mix(vec3(0.985), vec3(0.039), u_dark); }
vec3 ink() { return mix(vec3(0.09), vec3(0.93), u_dark); }
`;

// Silk: soft folds of light drifting across black, faintly tinted cool to warm.
export const silkShader = `${common}
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;
  float t = u_time * 0.25;
  // Low-frequency sine warps only, so the folds stay smooth instead of turning into smoke.
  vec2 q = p;
  q.x += 0.35 * sin(q.y * 2.1 + t * 1.3);
  q.y += 0.25 * sin(q.x * 1.7 - t);
  q += 0.12 * vec2(sin(q.y * 3.3 + t * 0.7), cos(q.x * 2.9 - t * 0.9));
  float fold = sin((q.x * 1.2 - q.y * 2.0) * 3.0 + t);
  float sheen = pow(fold * 0.5 + 0.5, 8.0);
  float edge = pow(sin((q.x * 1.2 - q.y * 2.0) * 6.0 + t * 1.4) * 0.5 + 0.5, 30.0) * 0.35;
  float body = (fold * 0.5 + 0.5) * 0.12;
  float falloff = smoothstep(1.5, 0.0, length(p - vec2(0.3, 0.2)));
  vec3 tint = mix(vec3(0.62, 0.7, 1.0), vec3(1.0, 0.78, 0.62), uv.x);
  vec3 col = tint * (sheen * 0.9 + edge + body) * falloff;
  col += (hash(gl_FragCoord.xy + floor(u_time * 24.0)) - 0.5) * 0.04;
  gl_FragColor = vec4(col, 1.0);
}
`;

// Grid: slow domain-warped noise in monochrome, with film grain.
export const flowShader = `${common}
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y) * 2.4;
  float t = u_time * 0.05;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.5 * q + vec2(1.7, 9.2) + t * 1.6), fbm(p + 3.5 * q + vec2(8.3, 2.8) - t * 1.2));
  float f = fbm(p + 3.0 * r);
  float shade = smoothstep(0.28, 0.88, f);
  float grain = (hash(gl_FragCoord.xy + floor(u_time * 24.0)) - 0.5) * 0.07;
  gl_FragColor = vec4(mix(paper(), ink(), clamp(shade * 0.8 + grain, 0.0, 1.0)), 1.0);
}
`;

// Horizon: the lit edge of a planet low in the frame, cool to warm, breathing slowly. Dark only.
export const horizonShader = `${common}
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;
  float t = u_time;
  vec2 center = vec2(0.0, -1.38);
  float radius = 1.12;
  vec2 rel = uv - center;
  float edge = length(rel) - radius;
  float ang = atan(rel.x, rel.y);

  float rim = exp(-abs(edge) * 110.0);
  float halo = exp(-max(edge, 0.0) * 6.5) * step(0.0, edge);
  float inner = exp(edge * 22.0) * step(edge, 0.0);
  float shimmer = 0.78 + 0.22 * sin(ang * 5.0 + t * 0.35) * sin(ang * 3.0 - t * 0.21);

  vec3 cool = vec3(0.42, 0.6, 1.0);
  vec3 warm = vec3(1.0, 0.6, 0.4);
  vec3 tint = mix(cool, warm, smoothstep(-0.7, 0.7, ang + 0.3 * sin(t * 0.15)));

  vec3 col = tint * halo * 0.32 * shimmer;
  col += mix(tint, vec3(1.0), 0.65) * rim * 1.3 * shimmer;
  col += tint * inner * 0.1;
  col *= smoothstep(1.25, 0.15, abs(ang));
  col += (hash(gl_FragCoord.xy + floor(t * 24.0)) - 0.5) * 0.03;
  gl_FragColor = vec4(col, 1.0);
}
`;

// Dither: a lit, textured sphere turning slowly, quantised through an 8x8 Bayer matrix.
export const ditherShader = `${common}
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  float size = 4.0;
  vec2 cell = floor(gl_FragCoord.xy / size);
  vec2 pos = (cell * size - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);
  float t = u_time * 0.25;
  float radius = 0.34;
  float r2 = dot(pos, pos);
  float lum;

  if (r2 < radius * radius) {
    vec3 n = normalize(vec3(pos, sqrt(radius * radius - r2)));
    vec3 light = normalize(vec3(-0.55 + 0.25 * sin(t), 0.6, 0.75));
    float diffuse = max(dot(n, light), 0.0);
    float lon = atan(n.x, n.z) + t * 0.8;
    float tex = fbm(vec2(lon * 1.8, n.y * 3.0));
    lum = pow(diffuse, 0.8) * (0.5 + 0.75 * tex);
  } else {
    // A thin atmosphere hugging the sphere, nothing else, so the figure stays the subject.
    float d = sqrt(r2) - radius;
    lum = exp(-d * 28.0) * 0.22;
  }

  // Offset by half a step so the matrix's zero cell doesn't light up over empty space.
  float on = step(bayer8(cell) + 0.5 / 64.0, lum);
  gl_FragColor = vec4(mix(paper(), ink(), on), 1.0);
}
`;
