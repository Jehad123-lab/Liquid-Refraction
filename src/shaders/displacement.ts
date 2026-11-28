import * as THREE from 'three';

export interface LiquidUniforms {
  uTime: THREE.IUniform<number>;
  uHover: THREE.IUniform<number>;
  uHoverPos: THREE.IUniform<THREE.Vector3>;
}

export function createLiquidUniforms(): LiquidUniforms {
  return {
    uTime: { value: 0 },
    uHover: { value: 0 },
    uHoverPos: { value: new THREE.Vector3() },
  };
}

const SIMPLEX_NOISE_CHUNK = /* glsl */ `
vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const DISPLACEMENT_CHUNK = /* glsl */ `
uniform float uTime;
uniform float uHover;
uniform vec3 uHoverPos;

float getDisplacement(vec3 p, vec3 worldP) {
  float noise = snoise(p * 1.5 + uTime * 0.4 + worldP * 0.1) * 0.12;
  float dist = distance(worldP, uHoverPos);
  float influence = smoothstep(2.5, 0.0, dist) * uHover;
  return noise + influence * 0.3;
}
`;

const BEGIN_VERTEX_DISPLACEMENT = /* glsl */ `
vec3 pos = position;
vec4 worldP = modelMatrix * vec4(pos, 1.0);

float offset = 0.01;
vec3 tangent = cross(normal, vec3(0.0, 1.0, 0.0));
if (length(tangent) < 0.1) {
  tangent = cross(normal, vec3(1.0, 0.0, 0.0));
}
tangent = normalize(tangent);
vec3 bitangent = normalize(cross(normal, tangent));

vec3 p1 = pos + tangent * offset;
vec3 p2 = pos + bitangent * offset;

vec4 worldP1 = modelMatrix * vec4(p1, 1.0);
vec4 worldP2 = modelMatrix * vec4(p2, 1.0);

float d0 = getDisplacement(pos, worldP.xyz);
float d1 = getDisplacement(p1, worldP1.xyz);
float d2 = getDisplacement(p2, worldP2.xyz);

vec3 pos0 = pos + normal * d0;
vec3 pos1 = p1 + normal * d1;
vec3 pos2 = p2 + normal * d2;

objectNormal = normalize(cross(pos1 - pos0, pos2 - pos0));
vec3 transformed = pos0;
`;

export function applyLiquidDisplacement(
  material: THREE.MeshPhysicalMaterial,
  uniforms: LiquidUniforms
): void {
  material.customProgramCacheKey = () => 'liquid-displacement-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uHover = uniforms.uHover;
    shader.uniforms.uHoverPos = uniforms.uHoverPos;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>\n${SIMPLEX_NOISE_CHUNK}\n${DISPLACEMENT_CHUNK}`
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      BEGIN_VERTEX_DISPLACEMENT
    );
  };
}
