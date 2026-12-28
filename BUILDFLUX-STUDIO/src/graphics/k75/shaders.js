// One shader for the whole product. Lamps are rectangles with real size, position and brightness,
// evaluated with linearly transformed cosines (Heitz, Dupuy, Hill, Neubelt 2016), the same lamps
// as in the Blender studio. There is no environment image and no shadow map: contact shadows come
// from occlusion that is stored in the corners of the model.

export const MAX_LAMPS = 12;

const COMMON = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
`;

export const vertex = /* glsl */ `${COMMON}
in vec3 position;
in vec3 normal;
in vec4 color;
in vec4 _id;
uniform mat4 viewMatrix, projectionMatrix;
uniform mat4 uLocal;                 // undoes the compression of the model
uniform mat4 uDeck;                  // tilted deck to world, including the height above the desk
uniform sampler2D uKeys;             // row 0: press, cap lift, switch lift, colour phase; row 1: x, y, repaint, spark
uniform vec4 uPaint;                 // repaint by the visitor: on, from, to, front
uniform vec4 uMatA[N_MAT];           // colour, roughness
uniform vec4 uMatB[N_MAT];           // metal, reflectance, edge, receiver group
uniform vec3 uWays[27];
uniform vec3 uLayer[16];
uniform vec3 uRig[8];
uniform vec2 uSpring;                // seat height, compression
uniform vec4 uBack;                  // level, radius, indicator x, y
uniform vec4 uGlow;                  // legend, gap, film seen directly, ember
uniform float uOpen, uSampleKey, uSense, uStatus[3];
out vec3 vP, vN, vD, vQ;
out float vAO, vEdge, vOpen;
flat out vec3 vEmit;
flat out vec4 vA, vB;
flat out int vPal;
flat out vec3 vAround;               // colour of the keys around this one
out float vGap;

vec3 way(int m, float phase) {
  vec3 a = uWays[m * 3], b = uWays[m * 3 + 1], c = uWays[m * 3 + 2];
  return phase < 1. ? mix(a, b, phase) : phase < 2. ? mix(b, c, phase - 1.) : mix(c, a, min(phase, 3.) - 2.);
}

void main() {
  vec3 d = (uLocal * vec4(position, 1.)).xyz;
  int m = int(_id.x + .5), part = int(_id.y + .5), key = -1;
  vec3 off = vec3(0.);
  float ao = color.r, phase = 0.;
#if defined(CAPS)
  key = part;
#elif defined(SWITCH)
  key = gl_InstanceID;
#endif
  vec4 s = vec4(0.);
  vec2 at = vec2(0.);
  float repaint = 0., spark = 0.;
  if (key >= 0) {
    s = texelFetch(uKeys, ivec2(key, 0), 0);
    vec4 k = texelFetch(uKeys, ivec2(key, 1), 0);
    at = k.xy;
    repaint = k.z;
    spark = k.w;
    phase = s.w;
  }
  vD = d;
#if defined(CAPS)
  off.z = s.y - s.x;
  ao = mix(color.r, color.g, smoothstep(0., 30., s.y));
#elif defined(SWITCH)
  off = vec3(at, s.z - (m == STEM ? s.x : 0.));
  ao = color.g;
#elif defined(SAMPLE)
  if (part == 3 || part == 7) d.z = uSpring.x + (d.z - uSpring.x) * uSpring.y;
  off = uRig[part];
  ao = part < 4 ? mix(color.r, color.g, uOpen) : color.r;
#else
  off = uLayer[part];
  ao = mix(color.r, color.g, smoothstep(0., 24., abs(off.z)));
#endif
  vQ = d + off;
  vec4 w = uDeck * vec4(vQ, 1.);
  vP = w.xyz;
  vN = mat3(uDeck) * normal;
  vAO = ao;
  vA = uMatA[m];
  vB = uMatB[m];
#if defined(SAMPLE)
  vB.w = 6.;
#endif
  vOpen = 0.;
#if defined(BOARD) || defined(INSIDE)
  vOpen = smoothstep(0., 24., abs(off.z));
#endif
  vPal = -1;
  vAround = vec3(.03);
  vEmit = vec3(0.);
  vGap = 0.;
  vEdge = 0.;
  if (m < 9) {
    if (key < 0) vPal = m;
    else vAround = uPaint.x > .5 ? mix(uWays[int(uPaint.y)], uWays[int(uPaint.z)], repaint) : way(0, phase);
    if (key >= 0) vA.rgb = uPaint.x > .5 ? mix(uWays[m * 3 + int(uPaint.y)], uWays[m * 3 + int(uPaint.z)], repaint) : way(m, phase);
  }
  // backlight: a soft front that grows from the indicator
  float lit = uBack.x * smoothstep(-30., 30., uBack.y - distance(key >= 0 ? at : vD.xy, uBack.zw));
#if defined(CAPS)
  if (m == 3) vEmit = GLOW * uGlow.x * max(lit, spark);
  else if (m == 2) vEdge = uGlow.w * max(lit, spark);
  else if (m < 2) vGap = uGlow.y * lit * (1. - color.r) * (1. - color.r);
#elif defined(BOARD)
  if (m == FILM) vEmit = GLOW * uGlow.z * lit;
  if (m == STATUS) vEmit = AMBER * uStatus[part - 13];
#elif defined(INSIDE)
  if (m == LED) vEmit = vec3(1.);
#elif defined(SAMPLE)
  if (m == SENSOR && part < 4) vEmit = AMBER * uSense;
#endif
  gl_Position = projectionMatrix * (viewMatrix * w);
#if defined(CAPS) || defined(SWITCH)
  if (float(key) == uSampleKey) gl_Position = vec4(2., 2., 2., 1.);
#endif
}
`;

const LTC = /* glsl */ `
uniform vec3 cameraPosition;
uniform sampler2D uLtc1, uLtc2;
uniform int uLampN, uLampM[MAX_LAMPS];
uniform vec3 uLampP[MAX_LAMPS], uLampX[MAX_LAMPS], uLampY[MAX_LAMPS], uLampC[MAX_LAMPS], uLampF[MAX_LAMPS];
uniform vec3 uWorld;
uniform float uGain;

vec3 edge(vec3 a, vec3 b) {
  float x = dot(a, b), y = abs(x);
  float v = (.8543985 + (.4965155 + .0145206 * y) * y) / (3.4175940 + (4.1616724 + y) * y);
  return cross(a, b) * (x > 0. ? v : .5 * inversesqrt(max(1. - x * x, 1e-7)) - v);
}

// brightness of the lamp around the point that is mirrored: many lamps have a soft gradient
float gradient(vec3 f, vec3 c, vec3 x, vec3 y, vec3 k) {
  if (k.x < .5) return 1.;
  vec3 n = cross(x, y), h = f * (dot(n, c) / dot(n, f)) - c;
  float xx = dot(x, x), yy = dot(y, y), xy = dot(x, y), hx = dot(h, x), hy = dot(h, y), det = xx * yy - xy * xy;
  vec2 uv = clamp(vec2(hx * yy - hy * xy, hy * xx - hx * xy) / det * .5 + .5, 0., 1.);
  float t = k.x < 1.5 ? uv.x : k.x < 2.5 ? uv.y : 1. - 2. * distance(uv, vec2(.5));
  t = clamp(t, 0., 1.);
  return mix(k.y, k.z, t * t * t * (t * (t * 6. - 15.) + 10.));
}

float lamp(vec3 c, vec3 x, vec3 y, vec3 k) {
  vec3 a = normalize(c + x - y), b = normalize(c - x - y), d = normalize(c - x + y), e = normalize(c + x + y);
  vec3 f = edge(a, b) + edge(b, d) + edge(d, e) + edge(e, a);
  float l = length(f);
  return max((l * l + f.z) / (l + 1.), 0.) * gradient(f, c, x, y, k);
}

// diffuse and mirrored light of all lamps that reach this receiver group
void studio(vec3 P, vec3 N, vec3 V, float rough, int group, out vec3 diffuse, out vec3 mirrored, out vec2 fresnel) {
  float nv = clamp(dot(N, V), 0., 1.);
  vec2 uv = vec2(rough, sqrt(1. - nv)) * (63. / 64.) + .5 / 64.;
  vec4 t = textureLod(uLtc1, uv, 0.);
  fresnel = textureLod(uLtc2, uv, 0.).xy;
  vec3 T1 = normalize(V - N * dot(V, N) + vec3(1e-6, 0., 0.)), T2 = -cross(N, T1);
  mat3 B = transpose(mat3(T1, T2, N));
  mat3 M = mat3(vec3(t.x, 0., t.y), vec3(0., 1., 0.), vec3(t.z, 0., t.w));
  diffuse = mirrored = vec3(0.);
  for (int i = 0; i < uLampN; i++) {
    if ((uLampM[i] & (1 << group)) == 0) continue;
    vec3 q = uLampP[i] - P;
    if (dot(cross(uLampX[i], uLampY[i]), q) < 0.) continue;
    vec3 c = B * q, x = B * uLampX[i], y = B * uLampY[i];
#ifndef SPEC_ONLY
    diffuse += uLampC[i] * lamp(c, x, y, uLampF[i]);
#endif
    mirrored += uLampC[i] * lamp(M * c, M * x, M * y, uLampF[i]);
  }
}

vec3 display(vec3 c) {
  c = clamp(c * uGain, 0., 1.);
  c = mix(1.055 * pow(c, vec3(1. / 2.4)) - .055, c * 12.92, step(c, vec3(.0031308)));
  // a little noise below one brightness step keeps dark gradients free of bands
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  return c + (n - .5) / 255.;
}
`;

export const fragment = /* glsl */ `${COMMON}
in vec3 vP, vN, vD, vQ;
in float vAO, vEdge, vGap, vOpen;
flat in vec3 vEmit;
flat in vec4 vA, vB;
flat in int vPal;
flat in vec3 vAround;
out vec4 outColor;
uniform vec3 uWays[27];
uniform float uFloorLight;           // brightness of the floor, mirrored in the side walls
uniform vec4 uPaint;
uniform vec3 uFront;
uniform vec4 uDir;                   // direction of the colour front, offset, softness
uniform sampler2D uGrain;
uniform float uGrainAmount;
uniform mat4 uDeck;
uniform float uCapsTop;               // how high the block of keycaps stands right now
uniform vec4 uTune;
uniform vec2 uOpenTune;               // how much mirrored light reaches the open case and the open layers
${LTC}
// share of a mirrored cone that passes the block of keycaps (deck coordinates)
float pastCaps(vec3 o, vec3 d) {
  float r = 1., t = .4;
  for (int i = 0; i < 9; i++) {
    vec3 q = abs(o + d * t - vec3(0., -.1, uCapsTop - 6.)) - vec3(151.9, 59.1, 6.);
    float h = length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.);
    r = min(r, .5 + .5 * h / (uTune.x * t + .25));
    if (r <= 0. || t > 60.) break;
    t += clamp(h, .7, 18.);
  }
  r = max(r, 0.);
  return r * r * (3. - 2. * r);
}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  if (dot(N, V) < 0.) N = normalize(N - V * dot(N, V) * 1.02);
  vec3 base = vA.rgb;
  if (vPal >= 0) {
    float s = dot(vD.xy, uDir.xy) - uDir.z;
    if (uPaint.x > .5) {
      base = mix(uWays[vPal * 3 + int(uPaint.y)], uWays[vPal * 3 + int(uPaint.z)], smoothstep(-uDir.w, uDir.w, uPaint.w - s));
    } else {
      vec3 f = smoothstep(-uDir.w, uDir.w, uFront - s);
      vec3 a = uWays[vPal * 3], b = uWays[vPal * 3 + 1], c = uWays[vPal * 3 + 2];
      base = mix(mix(mix(a, b, f.x), c, f.y), a, f.z);
    }
  }
#ifdef GRAIN
  vec3 g = abs(N);
  vec2 q = g.z > .6 ? vD.xy : g.x > g.y ? vD.yz : vD.xz;
  vec2 b = (texture(uGrain, q / 9.).xy - .5) * uGrainAmount;
  N = normalize(N + (g.z > .6 ? vec3(b, 0.) : g.x > g.y ? vec3(0., b) : vec3(b.x, 0., b.y)));
#endif
  vec3 D, S;
  vec2 fr;
  studio(vP, N, V, vA.a, int(vB.w + .5), D, S, fr);
  float metal = vB.x, ao = vAO;
  vec3 albedo = base * (1. - metal), f0 = mix(vec3(vB.y), base, metal);
#ifdef SAMPLE
  vec3 aoD = ao / (1. - min(albedo, .5) * (1. - ao));
#else
  vec3 aoD = ao / (1. - vAround * (1. - ao)) + uTune.y * vAround * (1. - ao);            // light that bounces between bright keys
#endif
  float nv = clamp(dot(N, V), 0., 1.);
  float aoS = clamp(pow(nv + ao, exp2(-16. * vA.a - 1.)) - 1. + ao, 0., 1.);
#ifdef BOARD
  //  once the board is open, the layers above shade the case as well
  if (vB.w > 2.5) aoS = mix(pastCaps(vQ, transpose(mat3(uDeck)) * reflect(-V, N)), 1., uTune.z) * mix(1., mix(aoS, 1., uOpenTune.x), vOpen);
#else
  aoS = mix(aoS, 1., uOpenTune.y * vOpen);
#endif
  vec3 F = f0 * fr.x + (vB.z - f0) * fr.y;
#ifndef SAMPLE
  float down = smoothstep(.12, -.3, reflect(-V, N).z);
  S = mix(S, vec3(uTune.w * uFloorLight), down * .85);
#endif
  vec3 c = albedo * aoD * (D + uWorld) + F * aoS * (S + uWorld);
  c += vEmit + albedo * GLOW * vGap;
  if (vEdge > 0.) c += EMBER * vEdge * (1. - .8 * smoothstep(0., 9.5, vD.z - CAP_SEAT));
  outColor = vec4(display(c), 1.);
}
`;

// -- floor and wall ------------------------------------------------------------------------------
export const floorVertex = /* glsl */ `${COMMON}
in vec3 position;
in vec3 normal;
uniform mat4 viewMatrix, projectionMatrix, uLocal;
out vec3 vP, vN;
void main() {
  vP = (uLocal * vec4(position, 1.)).xyz;
  vN = normal;
  gl_Position = projectionMatrix * (viewMatrix * vec4(vP, 1.));
}
`;

export const floorFragment = /* glsl */ `${COMMON}
in vec3 vP, vN;
out vec4 outColor;
uniform vec4 uFloor;                 // colour, roughness
uniform vec4 uTune2;                 // spread of the mirror image, of the contact shadow, its strength, gain
uniform float uFloorF0;
uniform vec4 uBox[2];                // centre and half size of the board, for its mirror image and contact shadow
uniform mat3 uBoxTilt;
${LTC}
float box(vec3 p) {
  vec3 q = abs(uBoxTilt * (p - uBox[0].xyz)) - uBox[1].xyz;
  return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.);
}
// share of a cone that misses the board
float miss(vec3 o, vec3 d, float spread) {
  float r = 1., t = 3.;
  for (int i = 0; i < 14; i++) {
    float h = box(o + d * t);
    r = min(r, .5 + .5 * h / (spread * t + .4));
    if (r <= 0. || t > 500.) break;
    t += clamp(h, 3., 60.);
  }
  r = max(r, 0.);
  return r * r * (3. - 2. * r);
}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), D, S;
  vec2 fr;
  studio(vP, N, V, uFloor.a, 0, D, S, fr);
  float near = exp(-max(uBox[0].z - 15., 0.) / 60.);                              // the higher the board floats, the fainter its image
  float mirror = mix(1., miss(vP, reflect(-V, N), uTune2.x), near), sky = mix(1., mix(1., miss(vP, N, uTune2.y), uTune2.z), near);
  vec3 F = vec3(uFloorF0) * fr.x + (1. - uFloorF0) * fr.y;
  vec3 c = uTune2.w * (uFloor.rgb * (D + uWorld) * sky + F * (S + uWorld) * mirror);
  outColor = vec4(display(c), 1.);
}
`;

// -- field lines ---------------------------------------------------------------------------------
export const fieldVertex = /* glsl */ `${COMMON}
in vec3 position;
in vec4 color;
uniform mat4 viewMatrix, projectionMatrix, uLocal, uDeck;
uniform vec3 uRig[8];
out vec2 vF;
void main() {
  vF = color.ba;
  gl_Position = projectionMatrix * (viewMatrix * (uDeck * vec4((uLocal * vec4(position, 1.)).xyz + uRig[2], 1.)));
}
`;

export const fieldFragment = /* glsl */ `${COMMON}
in vec2 vF;
out vec4 outColor;
uniform float uField;
void main() {
  float a = smoothstep(-.02, .10, uField * 1.1 - vF.x) * vF.y;
  outColor = vec4(1., .737, .588, a);
}
`;
