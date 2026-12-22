import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BumperDef, TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';

// 新版外觀共用的工具：檯面畫、零件合併、背景的雜訊與粒子。每張檯面的主題寫在同資料夾的其他檔案。

export type Pt = [number, number];

// ================================================================ 主題的格式
export interface SkinArt {
  /** 一般顏色 */
  base: HTMLCanvasElement;
  /** 自己會發光的部分 */
  glow: HTMLCanvasElement;
}

export interface FrameState {
  t: number;
  dt: number;
  /** 多球或終極任務進行中 */
  hot: boolean;
  /** 0～1，剛拿到獎勵時的亮度衝高 */
  boost: number;
  /** 掉球時整體變暗 */
  power: number;
}

export interface SceneKit {
  scene: THREE.Scene;
  fog: THREE.Color;
  rnd: () => number;
  batch: Batch;
  chrome: THREE.Material;
  dot: THREE.Texture;
  /** 登記貼圖，離開時一起釋放 */
  own<T extends THREE.Texture>(t: T): T;
}

export interface BumperLook {
  body: THREE.MeshStandardMaterial;
  cap: THREE.MeshBasicMaterial | null;
  capColor?: THREE.Color;
  /** 會自己轉的零件 */
  spin?: THREE.Object3D;
  skirtY?: number;
  /** 平常的發光強度 */
  idle?: number;
}

export interface Skin {
  left: number;
  right: number;
  accent: number;
  lane: number;
  magnet: number;
  fog: number;
  hemi: [number, number, number];
  key: number;
  keyPower?: number;
  /** 左、右、下方三盞彩色燈的強度 */
  lamps: [number, number, number];
  bottomLamp: number;
  wall: number;
  body: number;
  gate: number;
  flipper: { rubber: number; glow: number; top: number; topGlow: number };
  drop: { color: number; glow: number };
  trail: [number, number, number];
  bulb: number;
  sign: Array<[string, number]>;
  /** 檯面倒影：一般處、積水處的強度，還有晃動程度 */
  wet: { min: number; max: number; wobble: number; tint: number };
  /** 反射環境的背景亮度色 */
  env?: number;
  art(def: TableDef, width: number): SkinArt;
  backdrop(k: SceneKit): (s: FrameState) => void;
  bumper(k: SceneKit, b: BumperDef, i: number, group: THREE.Group, rims: THREE.MeshBasicMaterial): BumperLook;
}

// ================================================================ 小工具
/** 超過 1 的亮度才會產生光暈 */
export const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);

export const rgbOf = (c: number) => `${(c >> 16) & 255},${(c >> 8) & 255},${c & 255}`;

export function makeRnd(seed: number) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

/** 把同材質的靜態零件合成一塊，減少繪製次數 */
export class Batch {
  private map = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; shadow: boolean }>();

  add(mat: THREE.Material, geo: THREE.BufferGeometry, m?: THREE.Matrix4, shadow = false) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (m) g = g.applyMatrix4(m);
    const e = this.map.get(mat) ?? { geos: [], shadow: false };
    e.geos.push(g);
    e.shadow ||= shadow;
    this.map.set(mat, e);
  }

  flush(scene: THREE.Object3D) {
    for (const [mat, e] of this.map) {
      const merged = mergeGeometries(e.geos, false);
      e.geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = e.shadow;
      mesh.receiveShadow = e.shadow;
      scene.add(mesh);
    }
    this.map.clear();
  }
}

export const at = (x: number, y: number, z: number, yaw = 0) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);

export function xform(p: [number, number, number], r: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
}

/** 兩端圓頭的長條（從 a 到 b，底在 y0） */
export function bar(batch: Batch, mat: THREE.Material, a: Pt, b: Pt, t: number, y0: number, h: number, shadow = false) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  batch.add(mat, new THREE.BoxGeometry(len, h, t), at((a[0] + b[0]) / 2, y0 + h / 2, (a[1] + b[1]) / 2, Math.atan2(-dz, dx)), shadow);
  for (const p of [a, b]) batch.add(mat, new THREE.CylinderGeometry(t / 2, t / 2, h, 14), at(p[0], y0 + h / 2, p[1]), shadow);
}

/** 把同一個形狀擺很多份（一次畫完） */
export function scatter(k: SceneKit, geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], colors?: THREE.Color[]): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((x, i) => m.setMatrixAt(i, x));
  colors?.forEach((c, i) => m.setColorAt(i, c));
  m.frustumCulled = false;
  k.scene.add(m);
  return m;
}

/** 小張貼圖 */
export function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 凸塊頂蓋：放射底紋加中間圖案 */
export function capTexture(icon: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  return canvasTex(256, 256, (x) => {
    x.fillStyle = '#0c0c14';
    x.fillRect(0, 0, 256, 256);
    x.translate(128, 128);
    for (let k = 0; k < 24; k++) {
      x.rotate((Math.PI * 2) / 24);
      x.fillStyle = k % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.3)';
      x.beginPath();
      x.moveTo(0, 0);
      x.arc(0, 0, 128, -Math.PI / 24, Math.PI / 24);
      x.fill();
    }
    x.fillStyle = '#0c0c14';
    x.beginPath();
    x.arc(0, 0, 84, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#fff';
    x.strokeStyle = '#fff';
    x.beginPath();
    icon(x);
  });
}

/** 平躺的圓頂蓋 */
export function capDisc(k: SceneKit, group: THREE.Group, r: number, y: number, tex: THREE.Texture, color: THREE.Color): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ map: k.own(tex), color });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  group.add(m);
  return mat;
}

export function torus(group: THREE.Object3D, mat: THREE.Material, r: number, t: number, y: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 44), mat);
  m.rotation.x = Math.PI / 2;
  m.position.y = y;
  group.add(m);
  return m;
}

// ================================================================ 檯面畫
export function makeCanvas(w: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round((w * FLOOR.d) / FLOOR.w);
  const ctx = c.getContext('2d')!;
  // 之後一律用檯面座標（x、z）畫圖
  const s = w / FLOOR.w;
  ctx.setTransform(s, 0, 0, s, -FLOOR.x0 * s, -FLOOR.z0 * s);
  return [c, ctx];
}

/** 開兩張畫布：b 是底色、g 是發光（黑底、疊加） */
export function artCanvases(width: number) {
  const [base, b] = makeCanvas(width);
  const [glow, g] = makeCanvas(width);
  g.fillStyle = '#000';
  g.fillRect(FLOOR.x0, FLOOR.z0, FLOOR.w, FLOOR.d);
  g.globalCompositeOperation = 'lighter';
  return { base, glow, b, g };
}

/** 霓虹線：外圈淡淡的光暈加中間亮線 */
export function neon(ctx: CanvasRenderingContext2D, path: () => void, rgb: string, w: number, a = 1, spread = 1) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [k, al] of [[14, 0.035], [9, 0.06], [5, 0.12], [2.6, 0.22]] as const) {
    ctx.strokeStyle = `rgba(${rgb},${al * a})`;
    ctx.lineWidth = w * k * spread;
    ctx.beginPath();
    path();
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(${rgb},${0.95 * a})`;
  ctx.lineWidth = w;
  ctx.beginPath();
  path();
  ctx.stroke();
}

export function pool(ctx: CanvasRenderingContext2D, x: number, z: number, r: number, rgb: string, a: number) {
  const g = ctx.createRadialGradient(x, z, 0, x, z, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.45, `rgba(${rgb},${a * 0.38})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, z - r, r * 2, r * 2);
}

/** 上下漸層塗滿一段 */
export function wash(ctx: CanvasRenderingContext2D, z0: number, z1: number, stops: Array<[number, string]>) {
  const gr = ctx.createLinearGradient(0, z0, 0, z1);
  stops.forEach(([p, c]) => gr.addColorStop(p, c));
  ctx.fillStyle = gr;
  ctx.fillRect(FLOOR.x0, z0, FLOOR.w, z1 - z0);
}

export function speckle(ctx: CanvasRenderingContext2D, rnd: () => number, z0: number, n: number, light: string, dark: string) {
  const z1 = FLOOR.z0 + FLOOR.d;
  for (let i = 0; i < n; i++) {
    const z = z0 + rnd() * (z1 - z0);
    ctx.fillStyle = rnd() < 0.5 ? light : dark;
    ctx.fillRect(FLOOR.x0 + rnd() * FLOOR.w, z, 0.03 + rnd() * 0.05, 0.02 + rnd() * 0.03);
  }
}

export interface ShotTrail {
  pts: [Pt, Pt, Pt];
  rgb: string;
  a: number;
}

/** 射擊路線：從擋板畫到坡道、環形軌道、標靶、鎖球洞前的燈 */
export function autoTrails(def: TableDef, skin: { left: number; right: number; accent: number }): ShotTrail[] {
  const out: ShotTrail[] = [];
  for (const d of def.inserts) {
    if (d.shape !== 'arrow') continue;
    const ramp = d.id.startsWith('arrow-ramp');
    // 太上面的燈前面已經有別的路線，不用再畫
    if (!ramp && d.id !== 'arrow-orbit' && d.z < -1.3) continue;
    const c = d.id === 'arrow-rampL' ? skin.left : d.id === 'arrow-rampR' ? skin.right : d.id.startsWith('bank') ? 0xff7b00 : skin.accent;
    const right = d.x > -0.6;
    const x0 = right ? -1.9 : 0.65;
    const x1 = d.rot && d.id.startsWith('bank') ? d.x - 0.4 : d.x;
    out.push({ pts: [[x0, 7.2], [x0 + (x1 - x0) * 0.92, 4.4], [x1, d.z + 0.95]], rgb: rgbOf(c), a: ramp ? 0.42 : 0.24 });
  }
  return out;
}

/** 每張檯面都要有的部分：射擊路線、磁鐵圈、燈座、機關照到地上的光、發射道、出口區 */
export function paintCommon(b: CanvasRenderingContext2D, g: CanvasRenderingContext2D, def: TableDef, o: { left: number; right: number; accent: number; magnet: number; plate?: string; lane?: string; stripe?: string; trails?: ShotTrail[]; keepLane?: boolean }) {
  const L = rgbOf(o.left);
  const R = rgbOf(o.right);
  const A = rgbOf(o.accent);
  const M = rgbOf(o.magnet);
  for (const tr of o.trails ?? autoTrails(def, o)) {
    const p = tr.pts;
    for (const off of [-0.13, 0.13]) {
      neon(g, () => {
        g.moveTo(p[0][0] + off, p[0][1]);
        g.quadraticCurveTo(p[1][0] + off, p[1][1], p[2][0] + off, p[2][1]);
      }, tr.rgb, 0.03, tr.a, 0.8);
    }
  }

  // ---- 磁鐵外圈
  for (const m of def.magnets) {
    neon(g, () => g.arc(m.x, m.z, m.r + 0.32, 0, Math.PI * 2), M, 0.04, 0.75);
    b.fillStyle = 'rgba(6,5,20,0.75)';
    b.beginPath();
    b.arc(m.x, m.z, m.r + 0.3, 0, Math.PI * 2);
    b.fill();
    b.strokeStyle = 'rgba(210,220,255,0.4)';
    b.lineWidth = 0.05;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r0 = m.r + 0.08;
      const r1 = m.r + (i % 3 ? 0.15 : 0.24);
      b.beginPath();
      b.moveTo(m.x + Math.cos(a) * r0, m.z + Math.sin(a) * r0);
      b.lineTo(m.x + Math.cos(a) * r1, m.z + Math.sin(a) * r1);
      b.stroke();
    }
  }

  // ---- 倍數燈下的飾板
  b.fillStyle = o.plate ?? 'rgba(5,5,18,0.72)';
  b.beginPath();
  b.roundRect(-2.62, 5.12, 3.84, 0.96, 0.46);
  b.fill();
  neon(g, () => g.roundRect(-2.62, 5.12, 3.84, 0.96, 0.46), A, 0.028, 0.5);

  // ---- 每顆燈的黑色燈座
  for (const d of def.inserts) {
    if (d.shape === 'text') continue;
    pool(b, d.x, d.z, d.size * 1.9, '3,3,12', 0.85);
  }
  for (const r of def.rollovers) {
    b.fillStyle = 'rgba(5,4,18,0.85)';
    b.beginPath();
    b.arc(r.x, r.z, 0.5, 0, Math.PI * 2);
    b.fill();
  }

  // ---- 機關照到地上的光
  for (const bp of def.bumpers) {
    b.fillStyle = 'rgba(4,3,16,0.6)';
    b.beginPath();
    b.arc(bp.x, bp.z, bp.r + 0.22, 0, Math.PI * 2);
    b.fill();
    pool(g, bp.x, bp.z, bp.r * 2.1, rgbOf(bp.neon), 0.42);
  }
  for (const w of def.walls) {
    if (w.kind !== 'guide') continue;
    neon(g, () => { g.moveTo(w.a[0], w.a[1]); g.lineTo(w.b[0], w.b[1]); }, (w.a[0] + w.b[0]) / 2 < -0.6 ? L : R, 0.12, 0.5, 0.75);
  }
  for (const s of def.slings) pool(g, (s.a[0] + s.b[0]) / 2 + s.n[0] * 0.3, (s.a[1] + s.b[1]) / 2, 1.7, s.n[0] > 0 ? L : R, 0.2);
  // 兩側燈管
  for (const [x, c] of [[-5.9, L], [4.45, R]] as const) {
    const dir = x < 0 ? 1 : -1;
    const gr = g.createLinearGradient(x, 0, x + dir * 1.7, 0);
    gr.addColorStop(0, `rgba(${c},0.3)`);
    gr.addColorStop(0.3, `rgba(${c},0.1)`);
    gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr;
    g.fillRect(Math.min(x, x + dir * 1.7), -6, 1.7, 18);
  }

  // ---- 發射道
  b.fillStyle = o.lane ?? '#0a0a1c';
  b.fillRect(4.7, -6, 1.3, 18);
  // 發射道裡不要露出背景的發光圖案
  g.globalCompositeOperation = 'source-over';
  if (!o.keepLane) {
    g.fillStyle = '#000';
    g.fillRect(4.72, -5.6, 1.3, 17.5);
  }
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 11; i++) {
    const z = 7.6 - i * 1.15;
    neon(g, () => { g.moveTo(5.08, z + 0.24); g.lineTo(5.37, z); g.lineTo(5.66, z + 0.24); }, A, 0.045, 0.3 + i * 0.035, 0.6);
  }

  // ---- 出口區：警示斜線
  b.save();
  b.beginPath();
  b.moveTo(-3.2, 9.4);
  b.lineTo(1.95, 9.4);
  b.lineTo(1.2, 11.9);
  b.lineTo(-2.5, 11.9);
  b.closePath();
  b.clip();
  b.fillStyle = 'rgba(4,4,14,0.55)';
  b.fillRect(-4, 9.4, 7, 3);
  b.strokeStyle = o.stripe ?? 'rgba(255,46,196,0.13)';
  b.lineWidth = 0.2;
  for (let i = -4; i < 14; i++) {
    b.beginPath();
    b.moveTo(-4 + i * 0.55, 12.2);
    b.lineTo(-2.4 + i * 0.55, 9.2);
    b.stroke();
  }
  b.restore();
}

/** 選單縮圖用：兩張疊成一張 */
export function compositeArt(art: SkinArt): HTMLCanvasElement {
  const ctx = art.base.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(art.glow, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return art.base;
}

// ================================================================ 背景
export const NOISE = /* glsl */ `
float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.0;
  a += 0.5 * vnoise(p); p = p * 2.03 + 17.1;
  a += 0.28 * vnoise(p); p = p * 2.11 + 9.2;
  a += 0.22 * vnoise(p);
  return a;
}`;

const TAIL = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/** 機台下方的大地面：body 是一段算出 col 的 GLSL，可用 p（世界座標 xz）、uTime */
export function ground(k: SceneKit, y: number, body: string, fogRange: [number, number] = [32, 70], w = 190, d = 160): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uFog: { value: k.fog }, uTime: { value: 0 }, uHot: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying float vDepth;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFog; uniform float uTime; uniform float uHot;
      varying vec3 vW; varying float vDepth;
      ${NOISE}
      void main() {
        vec2 p = vW.xz; vec3 col = vec3(0.0);
        ${body}
        col = mix(col, uFog, smoothstep(${fogRange[0].toFixed(1)}, ${fogRange[1].toFixed(1)}, vDepth));
        gl_FragColor = vec4(col, 1.0);${TAIL}
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, y, -20);
  k.scene.add(m);
  return mat;
}

export interface ParticleOpts {
  count: number;
  /** 活動範圍 x 半寬、y 下限、y 上限、z 前後 */
  box: [number, number, number, number, number];
  /** 中間多寬不要有粒子（避開檯面） */
  hole: number;
  /** 每秒上升量（負數是下降） */
  rise: number;
  sway: number;
  size: [number, number];
  colors: number[];
  gain: number;
  twinkle?: number;
}

/** 飄動的光點（火星、氣泡、雪、螢火蟲、星星），一次畫完、位置在顯示卡上算 */
export function particles(k: SceneKit, o: ParticleOpts): THREE.ShaderMaterial {
  const [bx, y0, y1, z0, z1] = o.box;
  const pos = new Float32Array(o.count * 3);
  const col = new Float32Array(o.count * 3);
  const par = new Float32Array(o.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < o.count; i++) {
    const s = k.rnd() < 0.5 ? -1 : 1;
    pos.set([s * (o.hole + k.rnd() * (bx - o.hole)), y0 + k.rnd() * (y1 - y0), z0 + k.rnd() * (z1 - z0)], i * 3);
    c.setHex(o.colors[Math.floor(k.rnd() * o.colors.length)]).multiplyScalar(o.gain * (0.5 + k.rnd() * 0.7));
    col.set([c.r, c.g, c.b], i * 3);
    par.set([o.size[0] + k.rnd() * (o.size[1] - o.size[0]), k.rnd() * 6.28, 0.6 + k.rnd() * 0.8], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aPar', new THREE.BufferAttribute(par, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 } },
    vertexShader: /* glsl */ `
      attribute vec3 aCol; attribute vec3 aPar;
      uniform float uTime; uniform float uScale;
      varying vec3 vC;
      void main() {
        vec3 p = position;
        float H = ${(y1 - y0).toFixed(2)};
        float y = mod(p.y - (${y0.toFixed(2)}) + uTime * ${o.rise.toFixed(3)} * aPar.z, H);
        p.y = ${y0.toFixed(2)} + y;
        p.x += sin(uTime * 0.7 * aPar.z + aPar.y) * ${o.sway.toFixed(3)};
        p.z += cos(uTime * 0.53 * aPar.z + aPar.y * 1.7) * ${o.sway.toFixed(3)};
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float edge = smoothstep(0.0, 0.12, y / H) * (1.0 - smoothstep(0.82, 1.0, y / H));
        float tw = 1.0 - ${(o.twinkle ?? 0).toFixed(2)} * (0.5 + 0.5 * sin(uTime * 3.0 * aPar.z + aPar.y * 5.0));
        vC = aCol * edge * tw;
        gl_PointSize = clamp(aPar.x * uScale / -mv.z, 1.0, 64.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.1, d);
        gl_FragColor = vec4(vC * a * a, 1.0);${TAIL}
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.onBeforeRender = (r) => {
    mat.uniforms.uScale.value = (r.getRenderTarget()?.height ?? r.domElement.height) * 1.25;
  };
  k.scene.add(pts);
  return mat;
}

/** 有霧的簡單受光材質（給背景的石柱、樹、齒輪）：頂面亮、側面暗，再加一點邊光 */
export function foggy(k: SceneKit, o: { fogRange?: [number, number]; rim?: number; top?: number; side?: number; glow?: string; flat?: boolean } = {}): THREE.ShaderMaterial {
  const [f0, f1] = o.fogRange ?? [32, 70];
  return new THREE.ShaderMaterial({
    uniforms: { uFog: { value: k.fog }, uTime: { value: 0 }, uRim: { value: new THREE.Color(o.rim ?? 0) } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vDepth; varying vec3 vC; varying vec3 vL; varying vec3 vWp;
      void main() {
        vec4 p = vec4(position, 1.0); vec3 n = normal; vC = vec3(1.0); vL = position;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        vec4 w = modelMatrix * p; vWp = w.xyz;
        vec4 mv = viewMatrix * w; vDepth = -mv.z; vV = cameraPosition - w.xyz;
        vN = mat3(modelMatrix) * n;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFog; uniform vec3 uRim; uniform float uTime;
      varying vec3 vN; varying vec3 vV; varying float vDepth; varying vec3 vC; varying vec3 vL; varying vec3 vWp;
      ${NOISE}
      void main() {
        vec3 n = ${o.flat ? 'normalize(cross(dFdx(vWp), dFdy(vWp)))' : 'normalize(vN)'};
        float up = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = vC * mix(${(o.side ?? 0.35).toFixed(2)}, ${(o.top ?? 1).toFixed(2)}, up * up);
        float fr = pow(1.0 - clamp(dot(n, normalize(vV)), 0.0, 1.0), 2.5);
        col += uRim * fr;
        ${o.glow ?? ''}
        col = mix(col, uFog, smoothstep(${f0.toFixed(1)}, ${f1.toFixed(1)}, vDepth));
        gl_FragColor = vec4(col, 1.0);${TAIL}
      }`
  });
}
