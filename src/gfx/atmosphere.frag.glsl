precision mediump float;

// OCTAVES (3 or 4) is prepended by atmosphere.ts.
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPointer; // 0-1, origin bottom left
uniform vec3 uColorDeep; // linear light
uniform vec3 uColorMid;
uniform vec3 uColorAccent;
uniform float uSmoke;
uniform float uHeat;
uniform float uFrost;
uniform float uGrain;
uniform float uVignette;
uniform float uPointerGlow;
uniform vec3 uPulse; // x, y (0-1, origin bottom left), strength
uniform float uDread;
uniform float uHeartbeat;

varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < OCTAVES; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(17.0, 9.0);
    a *= 0.5;
  }
  return v;
}

// Distance to the nearest cell point: crystalline edges for the frost.
float cells(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d = 1.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hash(i + g), hash(i + g + 37.0));
      d = min(d, length(g + o - f));
    }
  }
  return d;
}

// A face that is not there: two hollow eyes and a slack mouth, pressed out of the smoke.
// Returns how dark it makes this pixel (0 to 1).
float phantom(vec2 uv, float aspect, vec2 warp, float t) {
  float slot = floor(t / 23.0);
  float life = fract(t / 23.0);
  float env = pow(sin(3.14159 * life), 4.0);
  // Only ever in the outer thirds, never under the text column.
  float side = step(0.5, hash(vec2(slot, 3.7)));
  vec2 anchor = vec2(mix(0.12, 0.28, hash(vec2(slot, 1.3))), mix(0.28, 0.72, hash(vec2(slot, 9.1))));
  anchor.x = mix(anchor.x, 1.0 - anchor.x, side);
  vec2 fp = (uv - anchor) * vec2(aspect, 1.0) / 0.2 + (warp - 0.5) * 0.35;
  vec2 le = fp - vec2(-0.32, 0.18);
  vec2 re = fp - vec2(0.32, 0.18);
  vec2 mo = (fp - vec2(0.0, -0.42)) * vec2(1.0 / 0.22, 1.0 / 0.38);
  float eyes = exp(-dot(le, le) * 34.0) + exp(-dot(re, re) * 34.0);
  float mouth = exp(-dot(mo, mo) * 1.6) * 0.8;
  float head = exp(-dot(fp * vec2(1.0, 0.75), fp * vec2(1.0, 0.75)) * 2.2) * 0.25;
  return clamp(eyes + mouth + head, 0.0, 1.0) * env;
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 uv = vUv;
  float t = uTime;

  // Heat shimmer bends the lookup coordinates.
  uv.x += sin(uv.y * 40.0 + t * 6.0) * 0.003 * uHeat;

  vec2 p = vec2(uv.x * aspect, uv.y) * 2.2;
  // Domain-warped fBm smoke.
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.10)), fbm(p + vec2(5.2, 1.3 - t * 0.08)));
  float n = fbm(p + 1.8 * q + vec2(t * 0.05, 0.0));
  float smoke = smoothstep(0.15, 0.95, n) * uSmoke;
  vec3 col = mix(uColorDeep, uColorMid, clamp(smoke * 1.1, 0.0, 1.0));

  // Hot glow rising from the bottom edge.
  if (uHeat > 0.005) {
    float rise = pow(clamp(1.0 - uv.y, 0.0, 1.0), 3.5);
    float flicker = 0.75 + 0.25 * n;
    col += uColorAccent * uHeat * rise * flicker * 0.3;
  }

  // Frost grows inward from the borders along crystal edges (Sloth only).
  vec2 edge = min(uv, 1.0 - uv);
  if (uFrost > 0.005) {
    float border = min(edge.x * aspect, edge.y);
    float reach = 0.08 + 0.34 * uFrost;
    float inward = 1.0 - smoothstep(0.0, reach, border + (n - 0.5) * 0.22 + (q.x - 0.5) * 0.12);
    float lines = 1.0 - smoothstep(0.02, 0.09, cells(p * 3.0 + q));
    vec3 cold = mix(vec3(0.55, 0.68, 0.85), uColorAccent, 0.35);
    col = mix(col, cold * 0.55, uFrost * inward * 0.55);
    col += cold * uFrost * inward * lines * 0.45;
  }

  // Creeping abyssal tendrils reaching from the dark edges as dread climbs.
  if (uDread > 0.005) {
    float edgeMask = 1.0 - smoothstep(0.04, 0.42, min(edge.x, edge.y));
    float tendril = smoothstep(0.45, 0.78, n + edgeMask * 0.42) * edgeMask;
    col *= 1.0 - tendril * uDread * 0.62;
    col += uColorAccent * edgeMask * uHeartbeat * 0.14 * (0.5 + 0.5 * n);
  }

  // Faces in the smoke, only once dread has started to build.
  if (uDread > 0.155) {
    float face = phantom(uv, aspect, q, t) * smoothstep(0.15, 0.6, uDread);
    col *= 1.0 - face * 0.7;
  }

  // Soft pointer light in the accent color.
  if (uPointerGlow > 0.005) {
    float pd = length((uv - uPointer) * vec2(aspect, 1.0));
    col += uColorAccent * uPointerGlow * 0.22 * exp(-pd * pd * 14.0);
  }

  // Local pulse bloom with jagged vein cracks.
  if (uPulse.z > 0.001) {
    vec2 pv = (uv - uPulse.xy) * uResolution / min(uResolution.x, uResolution.y);
    float vein = 0.65 + 0.7 * vnoise(pv * 16.0 + t * 1.4);
    col += uColorAccent * uPulse.z * vein * exp(-dot(pv, pv) / (0.16 * 0.16));
  }

  // Vignette tightens slightly with dread and heartbeat.
  vec2 c = uv - 0.5;
  float vigStrength = clamp(uVignette + uDread * 0.14 + uHeartbeat * 0.06, 0.0, 1.0);
  col *= 1.0 - vigStrength * smoothstep(0.24, 0.84, length(c * vec2(aspect * 0.6 + 0.4, 1.0)));

  // Crush the mids so the smoke rises out of darkness instead of washing the screen.
  col = pow(max(col, 0.0), vec3(1.22)) * 0.9;

  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  // Film grain, static per pixel so a still frame stays still.
  col += (hash(gl_FragCoord.xy + floor(t * 24.0)) - 0.5) * 0.06 * uGrain;
  gl_FragColor = vec4(col, 1.0);
}
