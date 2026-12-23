/** Thin-film colour, kept to silver, slate blue and lavender. */
const film = /* glsl */ `
vec3 film(float t) {
  vec3 c = 0.5 + 0.5 * cos(6.2831 * (t + vec3(0.02, 0.16, 0.38)));
  return mix(vec3(0.60, 0.65, 0.80), c * vec3(0.80, 0.80, 1.0) + vec3(0.1, 0.12, 0.12), 0.5);
}`;

export const sheetVertex = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() {
  vUv = uv; vN = normalize(normalMatrix * normal);
  vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz;
  gl_Position = projectionMatrix * p;
}`;

export const sheetFragment = /* glsl */ `
uniform sampler2D uMap; uniform vec2 uLight; uniform float uShow, uStart, uLength;
uniform vec3 uThumb[4]; uniform vec2 uPress, uRolls;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
${film}
float under(vec3 a, vec3 b, float press) {
  vec2 p = vP.xy - vec2(-0.03, -0.07); vec2 ab = b.xy - a.xy;
  float t = clamp(dot(p - a.xy, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.1);
  return press * (1.0 - smoothstep(0.03, 0.30, length(p - a.xy - ab * t)));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  bool front = gl_FrontFacing;
  vec3 n = normalize(vN) * (front ? 1.0 : -1.0);
  vec3 v = normalize(-vP);
  vec3 l = normalize(vec3(uLight.x * 1.1 - 0.25, uLight.y * 0.9 + 0.65, 1.15));
  float along = uStart + (1.0 - vUv.y) * uLength;
  vec3 tex = texture2D(uMap, vUv).rgb;
  float fine = hash(floor(vec2(vUv.x * 900.0, along * 430.0)));
  vec3 paper = vec3(0.655, 0.690, 0.785);
  vec3 col = front ? tex : vec3(0.40, 0.44, 0.60);
  // Foil ink is recognised by its blueness.
  float foil = front ? smoothstep(0.16, 0.42, tex.b - tex.r) : 0.0;
  // A security thread woven down the whole sheet, surfacing in windows.
  float thread = smoothstep(0.0035, 0.0025, abs(vUv.x - 0.955)) * step(0.42, fract(along * 2.2));
  foil = max(foil, front ? thread : 0.0);
  vec3 h = normalize(l + v);
  float bend = dot(n, h);
  float hue = bend * 3.2 + vUv.x * 0.55 + along * 0.32 + uLight.x * 0.45 + uLight.y * 0.3;
  float diff = clamp(dot(n, l), 0.0, 1.0);
  float shade = mix(0.38, 1.02, pow(diff, 1.15));
  if (front) shade *= 1.0 - 0.5 * max(under(uThumb[0], uThumb[1], uPress.x), under(uThumb[2], uThumb[3], uPress.y));
  // Each roll darkens the open sheet beside it.
  if (along > uRolls.x) shade *= 1.0 - 0.5 * exp(-(along - uRolls.x) * 6.0);
  if (along < uRolls.y) shade *= 1.0 - 0.45 * exp(-(uRolls.y - along) * 7.0);
  col *= shade;
  col *= 1.0 - 0.035 * fine;
  // Sheen: a narrow band of film colour where the page turns towards the light.
  float sheen = pow(clamp(bend, 0.0, 1.0), 46.0);
  col = mix(col, film(hue) * col * 1.25, front ? 0.32 * sheen + 0.10 : 0.2);
  col = mix(col, film(hue * 1.6) * (0.30 + 0.75 * pow(clamp(bend, 0.0, 1.0), 9.0)), foil * 0.92);
  gl_FragColor = vec4(col, smoothstep(0.0, 0.25, uShow));
  #include <colorspace_fragment>
}`;

export const handVertex = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vP; varying vec3 vB;
void main() {
  vB = position;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  vN = normalize(transformedNormal);
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vP = mvPosition.xyz;
}`;

/**
 * Hands are drawn the way a banknote portrait is engraved: parallel lines that follow
 * the form and swell where light falls. No outline, no photographic skin.
 */
export const handFragment = /* glsl */ `
uniform vec2 uLight; uniform float uCuff;
varying vec3 vN; varying vec3 vP; varying vec3 vB;
${film}
float engrave(float t, float w) {
  float d = abs(fract(t) - 0.5) * 2.0; float a = fwidth(t) * 2.0;
  return smoothstep(w + a, w - a, d);
}
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(-vP);
  vec3 l = normalize(vec3(uLight.x * 1.4 - 0.35, uLight.y * 0.9 + 0.75, 0.8));
  float diff = clamp(dot(n, l) * 0.62 + 0.38, 0.0, 1.0);
  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4);
  float tone = diff * diff * 0.95 + rim * 0.4;
  float form = uCuff > 0.5 ? 0.0 : n.z * 1.4 + n.y * 1.1;
  float t = uCuff > 0.5 ? atan(vB.x, vB.z) * 22.0 : vB.y * 430.0 + form * 2.2;
  float lines = engrave(t, 0.12 + 0.80 * tone);
  float cross_ = uCuff > 0.5 ? 0.0 : engrave(vB.z * 380.0 - vB.y * 150.0 + form, 0.55 * smoothstep(0.55, 1.0, tone));
  vec3 ground = mix(vec3(0.020, 0.028, 0.062), vec3(0.075, 0.095, 0.18), diff);
  float hue = dot(n, normalize(l + v)) * 1.5 + vB.y * 3.0 + uLight.x * 0.35;
  vec3 silver = film(hue) * vec3(0.92, 0.93, 0.96) * (0.24 + 0.88 * tone);
  if (uCuff > 0.5) silver *= 0.30;
  vec3 col = mix(ground, silver, max(lines, cross_ * 0.7) * (0.35 + 0.65 * smoothstep(0.05, 0.5, tone)));
  col += pow(clamp(dot(n, normalize(l + v)), 0.0, 1.0), 60.0) * 0.35 * film(hue + 0.2);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
