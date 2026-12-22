import * as THREE from 'three';

// 檯面外的夜城：一排排會亮窗戶的大樓、街道和車流。全部用 InstancedMesh，一種東西只畫一次。

const TOWER_VERT = /* glsl */ `
attribute vec3 aSize;
attribute vec4 aLook; // 色相選擇、亮窗比例、樓頂霓虹、亂數
varying vec3 vP;
varying vec3 vN;
varying vec3 vSize;
varying vec4 vLook;
varying float vDepth;
void main() {
  vP = position * aSize;
  vN = normal;
  vSize = aSize;
  vLook = aLook;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const TOWER_FRAG = /* glsl */ `
uniform float uCell;
uniform float uGain;
uniform float uTime;
uniform vec3 uFog;
uniform vec2 uFogRange;
varying vec3 vP;
varying vec3 vN;
varying vec3 vSize;
varying vec4 vLook;
varying float vDepth;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 pick(float h) {
  return h < 0.42 ? vec3(1.0, 0.72, 0.36) : h < 0.72 ? vec3(0.25, 0.8, 1.0) : vec3(1.0, 0.32, 0.75);
}
void main() {
  vec3 col = vec3(0.012, 0.012, 0.035);
  float up = (vP.y + vSize.y * 0.5) / vSize.y;
  if (abs(vN.y) > 0.5) {
    // 屋頂：深色，部分有霓虹邊
    vec2 e = abs(vP.xz) / (vSize.xz * 0.5);
    float edge = smoothstep(0.86, 0.93, max(e.x, e.y));
    col += vec3(0.02, 0.018, 0.05);
    col += pick(vLook.x) * edge * vLook.z * 1.1;
  } else {
    vec2 uv = abs(vN.x) > 0.5 ? vP.zy : vP.xy;
    vec2 cell = uv / vec2(uCell, uCell * 1.45);
    vec2 id = floor(cell);
    vec2 f = fract(cell);
    float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.25, f.y) * step(f.y, 0.78);
    float h = hash(id + vLook.w * 91.0 + vN.xz * 7.0);
    float on = step(1.0 - vLook.y, h);
    float tw = 0.75 + 0.25 * sin(uTime * (0.3 + h) + h * 40.0);
    vec3 wc = mix(pick(vLook.x), vec3(1.0, 0.8, 0.5), step(0.6, hash(id.yx + 3.0)) * 0.7);
    col += wc * win * on * (0.35 + 0.65 * hash(id + 9.0)) * tw;
    col += pick(fract(vLook.x + 0.3)) * 0.05 * (1.0 - up);
  }
  col *= uGain;
  col = mix(col, uFog, smoothstep(uFogRange.x, uFogRange.y, vDepth));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface TowerSpec {
  x: number;
  y0: number;
  z: number;
  w: number;
  h: number;
  d: number;
  hue: number;
  lit: number;
  roof: number;
}

export function makeTowers(list: TowerSpec[], cell: number, gain: number, fog: THREE.Color, fogRange: [number, number]): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const size = new Float32Array(list.length * 3);
  const look = new Float32Array(list.length * 4);
  const mat = new THREE.ShaderMaterial({
    vertexShader: TOWER_VERT,
    fragmentShader: TOWER_FRAG,
    uniforms: {
      uCell: { value: cell },
      uGain: { value: gain },
      uTime: { value: 0 },
      uFog: { value: fog },
      uFogRange: { value: new THREE.Vector2(...fogRange) }
    }
  });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4();
  list.forEach((t, i) => {
    m.makeScale(t.w, t.h, t.d);
    m.setPosition(t.x, t.y0 + t.h / 2, t.z);
    mesh.setMatrixAt(i, m);
    size.set([t.w, t.h, t.d], i * 3);
    look.set([t.hue, t.lit, t.roof, (i * 0.6180339) % 1], i * 4);
  });
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3));
  geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
  mesh.frustumCulled = false;
  return mesh;
}

const BLOCK = 7.5;
const GROUND = -27;

/** 機台下方的城市 */
export function cityTowers(rnd: () => number): TowerSpec[] {
  const list: TowerSpec[] = [];
  for (let gx = -8; gx <= 8; gx++) {
    for (let gz = -9; gz <= 3; gz++) {
      const cx = gx * BLOCK;
      const cz = gz * BLOCK;
      // 機台正下方看不到，不用畫
      if (Math.abs(cx) < 4 && cz > -20 && cz < 3) continue;
      for (const [ox, oz] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) {
        if (rnd() < 0.12) continue;
        const near = Math.max(0, 1 - Math.hypot(cx, cz + 6) / 60);
        const h = 4 + rnd() * rnd() * 17 * (0.5 + near * 0.7);
        list.push({
          x: cx + ox + (rnd() - 0.5) * 0.3,
          z: cz + oz + (rnd() - 0.5) * 0.3,
          y0: GROUND,
          w: 1.7 + rnd() * 0.85,
          d: 1.7 + rnd() * 0.85,
          h,
          hue: rnd(),
          lit: 0.14 + rnd() * 0.26,
          roof: rnd() < 0.3 ? 0.4 + rnd() * 0.6 : 0
        });
      }
    }
  }
  return list;
}

/** 拱門外兩個角落的小大樓（站在機台上） */
export function cornerTowers(rnd: () => number): TowerSpec[] {
  const out: TowerSpec[] = [];
  const spots: Array<[number, number, number, number]> = [
    [6.25, -9.6, 0.62, 1.3], [6.1, -10.55, 0.8, 1.9], [5.35, -11.35, 0.75, 1.55], [6.2, -11.5, 0.78, 2.7],
    [4.55, -12.1, 0.7, 1.85], [5.45, -12.3, 0.85, 3.1], [6.35, -12.45, 0.7, 2.2], [3.65, -12.65, 0.62, 1.45]
  ];
  for (const s of [-1, 1]) {
    for (const [x, z, w, h] of spots) {
      out.push({ x: x * s, z, y0: 0, w, d: w, h: h * (0.85 + rnd() * 0.3), hue: rnd(), lit: 0.6, roof: rnd() < 0.7 ? 1 : 0.3 });
    }
  }
  return out;
}

const STREET_FRAG = /* glsl */ `
uniform vec3 uFog;
varying vec3 vW;
varying float vDepth;
void main() {
  vec2 g = abs(fract(vW.xz / ${BLOCK.toFixed(1)}) - 0.5) * 2.0; // 1 = 路口中線
  float road = max(smoothstep(0.62, 1.0, g.x), smoothstep(0.62, 1.0, g.y));
  vec3 col = mix(vec3(0.01, 0.008, 0.03), vec3(0.17, 0.05, 0.17), road * 0.55);
  col += vec3(0.45, 0.24, 0.08) * smoothstep(0.93, 1.0, g.x) * smoothstep(0.93, 1.0, g.y);
  col = mix(col, uFog, smoothstep(32.0, 68.0, vDepth));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const CAR_VERT = /* glsl */ `
attribute vec4 aCar; // 線道位置、速度、起點、方向（0 = 沿 z、1 = 沿 x）
attribute vec3 aCol;
uniform float uTime;
varying vec3 vC;
varying float vDepth;
void main() {
  float L = 104.0;
  float t = mod(aCar.z + uTime * aCar.y, L) - 70.0;
  vec3 p = position;
  vec3 w = aCar.w < 0.5 ? vec3(aCar.x + p.x, ${(GROUND + 0.3).toFixed(1)} + p.y, t + p.z) : vec3(t + 18.0 + p.z, ${(GROUND + 0.3).toFixed(1)} + p.y, aCar.x + p.x);
  vec4 mv = viewMatrix * vec4(w, 1.0);
  vDepth = -mv.z;
  vC = aCol;
  gl_Position = projectionMatrix * mv;
}`;

const CAR_FRAG = /* glsl */ `
uniform vec3 uFog;
varying vec3 vC;
varying float vDepth;
void main() {
  gl_FragColor = vec4(mix(vC, uFog, smoothstep(32.0, 68.0, vDepth)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function makeStreets(rnd: () => number, fog: THREE.Color): { group: THREE.Group; time: { value: number } } {
  const group = new THREE.Group();
  const time = { value: 0 };
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 150),
    new THREE.ShaderMaterial({
      uniforms: { uFog: { value: fog } },
      vertexShader: /* glsl */ `
        varying vec3 vW; varying float vDepth;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: STREET_FRAG
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, GROUND, -20);
  group.add(ground);

  const N = 170;
  const geo = new THREE.BoxGeometry(0.22, 0.12, 1.5);
  const car = new Float32Array(N * 4);
  const col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const alongX = rnd() < 0.4;
    const dir = rnd() < 0.5 ? 1 : -1;
    const line = (Math.floor(rnd() * (alongX ? 12 : 16)) - (alongX ? 9 : 8) + 0.5) * BLOCK + dir * 0.32;
    car.set([line, dir * (3.5 + rnd() * 5), rnd() * 104, alongX ? 1 : 0], i * 4);
    // 迎面是白車燈，背面是紅尾燈
    col.set(dir > 0 ? [0.9, 0.75, 0.55] : [0.95, 0.08, 0.13], i * 3);
  }
  geo.setAttribute('aCar', new THREE.InstancedBufferAttribute(car, 4));
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
  const cars = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: { uTime: time, uFog: { value: fog } }, vertexShader: CAR_VERT, fragmentShader: CAR_FRAG }), N);
  const id = new THREE.Matrix4();
  for (let i = 0; i < N; i++) cars.setMatrixAt(i, id);
  cars.frustumCulled = false;
  group.add(cars);
  return { group, time };
}
