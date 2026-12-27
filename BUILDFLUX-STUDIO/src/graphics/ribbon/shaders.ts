/**
 * Shaders for the sculpture.
 *
 * The metal is not an environment map. The studio is a handful of rectangular light cards that are
 * intersected analytically, so reflections stay sharp at any size and the lights can move.
 * The seven tubes lie side by side, which makes a reflection of one tube in its neighbour a
 * ray-circle intersection in the plane of the cross-section: cheap enough to follow three bounces.
 * That inter-reflection is what makes offline renders of this object look like metal.
 */
import { LANES, RADIUS, SAMPLES, SPACING } from './path';

export const CARDS = 7;

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

const SHAPE = /* glsl */ `
uniform highp sampler2D uPath;
uniform float uGrow, uSpread, uRadius, uAngle, uTwist, uTilt, uScale;
uniform vec3 uOffset;
uniform vec4 uCam;   // distance, focal length in px, principal point in px
uniform vec2 uRes;

const float N = ${f(SAMPLES)};

vec3 at(int row, float s) {
  float x = clamp(s, 0.0, 1.0) * (N - 1.0);
  int i = int(min(floor(x), N - 2.0));
  return mix(texelFetch(uPath, ivec2(i, row), 0).xyz, texelFetch(uPath, ivec2(i + 1, row), 0).xyz, x - float(i));
}
vec3 lane(float s, float off) { return at(0, s) + normalize(at(1, s)) * off; }

// Turn about the vertical axis by an angle that may depend on height, then tilt.
// Vectors go through the Jacobian of that map, so the tubes stay round while they are twisted.
void turn(inout vec3 p, inout vec3 a, inout vec3 b) {
  float t = uAngle + uTwist * p.y, c = cos(t), s = sin(t);
  mat3 R = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec3 q = R * p;
  vec3 dq = vec3(q.z, 0.0, -q.x) * uTwist;
  a = R * a + dq * a.y;
  b = R * b + dq * b.y;
  float ct = cos(uTilt), st = sin(uTilt);
  mat3 X = mat3(1.0, 0.0, 0.0, 0.0, ct, st, 0.0, -st, ct);
  p = X * q; a = X * a; b = X * b;
}
vec4 toClip(vec3 p) {
  float d = uCam.x - p.z;
  vec2 px = uCam.zw + vec2(p.x, -p.y) * uCam.y / d;
  vec2 ndc = vec2(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0);
  const float n = 1.0, fr = 80.0;
  return vec4(ndc * d, ((fr + n) * d - 2.0 * fr * n) / (fr - n), d);
}
`;

const RING = /* glsl */ `
layout(location = 0) in vec4 aRow;   // position along the lane, offset past the end, radius, cap angle
layout(location = 1) in float aSeg;  // angle around the tube
`;

export const METAL_VERT = /* glsl */ `#version 300 es
precision highp float;
${RING}
${SHAPE}
centroid out vec3 vPos; centroid out vec3 vNormal; centroid out vec3 vTan; centroid out vec3 vSide; centroid out float vU;
flat out float vLane;
void main() {
  vLane = float(gl_InstanceID);
  float off = (vLane - ${f((LANES - 1) / 2)}) * ${SPACING} * uSpread;
  float s = aRow.x * uGrow, e = 1.0 / (N - 1.0);
  vec3 c = lane(s, off);
  vec3 T = normalize(lane(s + e, off) - lane(s - e, off));
  vec3 S = normalize(at(1, s));
  turn(c, T, S);
  T = normalize(T);
  S = normalize(S - T * dot(S, T));
  vec3 B = cross(T, S);
  vec3 dir = cos(aSeg) * S + sin(aSeg) * B;
  float r = ${RADIUS} * uRadius;
  vec3 p = c + T * aRow.y * r + dir * r * aRow.z;
  vPos = p * uScale + uOffset;
  vNormal = dir * cos(aRow.w) + T * sin(aRow.w);
  vTan = T; vSide = S; vU = aRow.x;
  gl_Position = toClip(vPos);
}`;

export const metalFrag = (bounces: number, taps: number) => /* glsl */ `#version 300 es
#define BOUNCES ${bounces}
#define TAPS ${taps}
precision highp float;
centroid in vec3 vPos; centroid in vec3 vNormal; centroid in vec3 vTan; centroid in vec3 vSide; centroid in float vU;
flat in float vLane;
uniform vec4 uCam;
uniform float uScale, uRadius, uSpread, uWarm, uFinish, uExposure;
uniform vec3 uWorld, uKeyDir, uClayTint;
uniform vec3 uCardC[${CARDS}], uCardX[${CARDS}], uCardY[${CARDS}], uCardL[${CARDS}];
uniform vec2 uCardH[${CARDS}];
out vec4 outColor;

const vec3 SILVER = vec3(0.93, 0.94, 0.955), BRASS = vec3(0.985, 0.61, 0.30);

vec3 tint(float l) { return (l > 0.5 && l < 2.5) ? mix(SILVER, BRASS, uWarm) : SILVER; }
vec3 fresnel(vec3 f0, float c) { float k = 1.0 - clamp(c, 0.0, 1.0); return f0 + (1.0 - f0) * k * k * k * k * k; }

// Share of the footprint [x - w, x + w] that falls on a card of half-size h. A wide footprint
// dims the card instead of smearing it over the whole room, so no light is invented.
vec2 cover(vec2 x, vec2 h, float w) {
  return clamp((min(x + w, h) - max(x - w, -h)) / (2.0 * w), 0.0, 1.0);
}

vec3 studio(vec3 p, vec3 d, float spread) {
  vec3 sum = uWorld;
  for (int i = 0; i < ${CARDS}; i++) {
    vec3 n = cross(uCardX[i], uCardY[i]);
    float den = dot(d, n);
    float t = dot(uCardC[i] - p, n) / (abs(den) < 1e-5 ? 1e-5 : den);
    if (t <= 0.0) continue;
    vec3 q = p + d * t - uCardC[i];
    vec2 m = cover(vec2(dot(q, uCardX[i]), dot(q, uCardY[i])), uCardH[i], t * spread);
    sum += uCardL[i] * m.x * m.y;
  }
  return sum;
}

vec3 neutral(vec3 c) {   // Khronos PBR Neutral, the transform the project was rendered with
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float p = max(c.r, max(c.g, c.b));
  if (p < 0.76) return c;
  float n = 1.0 - 0.0576 / (p + 0.24 - 0.76);
  c *= n / p;
  return mix(c, vec3(n), 1.0 - 1.0 / (0.15 * (p - n) + 1.0));
}
vec3 encode(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

/**
 * Light that reaches the eye from one point of a tube. The ray is followed until it leaves the
 * bundle. One that is still in the groove at the end has lost its light.
 */
vec3 trace(vec3 N, vec3 S, vec3 B, vec3 V, float r, float gap, float foot, float share) {
  float nv = clamp(dot(N, V), 0.02, 1.0);
  float spread = 0.004 + 1.4 * share * foot / (r * max(nv, 0.12));
  float lane = vLane;
  vec2 o = r * vec2(dot(N, S), dot(N, B));
  vec3 through = fresnel(tint(lane), nv), d = reflect(-V, N);
  for (int b = 0; b < BOUNCES; b++) {
    vec2 q = vec2(dot(d, S), dot(d, B));
    float a = max(dot(q, q), 1e-6), best = 1e9, hit = 0.0;
    vec2 at = vec2(0.0);
    for (int k = -2; k <= 2; k++) {
      float l = lane + float(k);
      if (k == 0 || l < -0.5 || l > ${f(LANES - 1)} + 0.5) continue;
      vec2 c = vec2(float(k) * gap, 0.0), oc = o - c;
      float bq = dot(oc, q), disc = bq * bq - a * (dot(oc, oc) - r * r);
      if (disc < 0.0) continue;
      float t = (-bq - sqrt(disc)) / a;
      if (t > r * 0.002 && t < best) { best = t; hit = l; at = c; }
    }
    if (best > 1e8) return through * studio(vPos, d, min(spread, 4.0));
    vec2 h = (o + q * best - at) / r;
    vec3 n = h.x * S + h.y * B;
    float c = max(-dot(d, n), 0.05);
    foot += best * spread;
    spread += 2.0 * foot / (r * max(c, 0.2));
    o = h * r; lane = hit;
    through *= fresnel(tint(lane), c);
    d = reflect(d, n);
  }
  return vec3(0.0);
}

void main() {
  vec3 N = normalize(vNormal), T = normalize(vTan);
  vec3 S = normalize(vSide - T * dot(vSide, T)), B = cross(T, S);
  vec3 V = normalize(vec3(0.0, 0.0, uCam.x) - vPos);
  float r = ${RADIUS} * uRadius * uScale, gap = ${SPACING} * uSpread * uScale;
  float foot = (uCam.x - vPos.z) / uCam.y;              // one pixel, in world units

  // Reflections change fastest around the tube. Where one pixel sees a wide arc of it, several
  // points of that arc are followed and averaged, otherwise the grooves break up into dashes.
  float arc = min(foot / (r * max(dot(N, V), 0.16)), 0.9);
  vec3 side3 = cross(T, N);
  vec3 metal = vec3(0.0);
  if (arc < 0.1) metal = trace(N, S, B, V, r, gap, foot, 1.0);
  else for (int i = 0; i < TAPS; i++) {
    float w = arc * ((float(i) + 0.5) / float(TAPS) - 0.5);
    metal += trace(N * cos(w) + side3 * sin(w), S, B, V, r, gap, foot, 1.0 / float(TAPS)) / float(TAPS);
  }

  // unfinished surface: what the object looks like before the material has reached it
  float side = dot(N, S);
  float open = 1.0 - 0.72 * smoothstep(0.25, 1.0, abs(side)) * step(0.02, uSpread)
    * ((side > 0.0 ? vLane < ${f(LANES - 1)} - 0.5 : vLane > 0.5) ? 1.0 : 0.0);
  float key = max(dot(N, uKeyDir), 0.0), sky = 0.5 + 0.5 * N.y;
  vec3 clay = uClayTint * (0.20 + 0.34 * sky + 0.62 * key) * open;

  outColor = vec4(encode(neutral(mix(metal, clay, smoothstep(uFinish - 0.006, uFinish + 0.006, vU)) * uExposure)), 1.0);
}`;

/** The sculpture flattened onto the wall along the key light. R = coverage. */
export const SHADOW_VERT = /* glsl */ `#version 300 es
precision highp float;
${RING}
${SHAPE}
uniform vec3 uKey;
uniform float uWall;
void main() {
  float off = (float(gl_InstanceID) - ${f((LANES - 1) / 2)}) * ${SPACING} * uSpread;
  float s = aRow.x * uGrow, e = 1.0 / (N - 1.0);
  vec3 c = lane(s, off);
  vec3 T = normalize(lane(s + e, off) - lane(s - e, off));
  vec3 S = normalize(at(1, s));
  turn(c, T, S);
  T = normalize(T); S = normalize(S - T * dot(S, T));
  vec3 p = (c + (cos(aSeg) * S + sin(aSeg) * cross(T, S)) * ${RADIUS} * uRadius * aRow.z * 1.04) * uScale + uOffset;
  gl_Position = toClip(uKey + (p - uKey) * ((uWall - uKey.z) / (p.z - uKey.z)));
}`;

export const SHADOW_FRAG = /* glsl */ `#version 300 es
precision mediump float;
out vec4 o;
void main() { o = vec4(1.0); }`;

export const QUAD_VERT = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const BLUR_FRAG = /* glsl */ `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
out vec4 o;
void main() {
  float s = 0.0, k = 0.0;
  for (int i = -7; i <= 7; i++) {
    float x = float(i), g = exp(-x * x / 18.0);
    s += texture(uTex, vUv + uStep * x).r * g; k += g;
  }
  o = vec4(s / k);
}`;

export const WALL_FRAG = /* glsl */ `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec4 uTint, uTintB;   // straight colour and strength, left and right of the split
uniform float uSplit;         // 0 to 1 across the canvas
out vec4 o;
void main() {
  vec4 t = vUv.x < uSplit ? uTint : uTintB;
  float a = texture(uTex, vUv).r * t.a;
  o = vec4(t.rgb * a, a);
}`;
