import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { InsertDef } from '../tables/types';
import type { RulesStatus } from '../rules/Rules';
import type { QualityLevel } from '../quality';
import { BALL_RADIUS, PLUNGER_SPAWN, PLUNGER_REST_Z, type FxEvent } from '../sim/Simulation';
import { TableRenderer, type InsertObj } from './TableRenderer';
import { FLOOR } from './playfield';
import { drawCityArt } from './neonCityArt';
import { cityTowers, cornerTowers, makeStreets, makeTowers } from './neonCityBackdrop';

// 霓虹都市的新版外觀：雨夜街道檯面、會發光的霓虹、真正的倒影、機台下方的城市。
// 只換畫面；球怎麼滾、怎麼計分都和原版一樣（共用同一個 Simulation 與 Rules）。

const CYAN = 0x00c4f5;
const PINK = 0xff2ab8;
const AMBER = 0xffa51f;
const SPARKS = 260;
const TRAIL = 16;
const GUIDE_H = 0.72;

/** 超過 1 的亮度才會產生光暈 */
const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);

/** 把同材質的靜態零件合成一塊，減少繪製次數 */
class Batch {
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

const at = (x: number, y: number, z: number, yaw = 0) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);

/** 兩端圓頭的長條（從 a 到 b，底在 y0） */
function bar(batch: Batch, mat: THREE.Material, a: [number, number], b: [number, number], t: number, y0: number, h: number, shadow = false) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  batch.add(mat, new THREE.BoxGeometry(len, h, t), at((a[0] + b[0]) / 2, y0 + h / 2, (a[1] + b[1]) / 2, Math.atan2(-dz, dx)), shadow);
  for (const p of [a, b]) batch.add(mat, new THREE.CylinderGeometry(t / 2, t / 2, h, 14), at(p[0], y0 + h / 2, p[1]), shadow);
}

function softDot(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.09)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const RAMP_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RAMP_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uLevel;
uniform float uBall;
varying vec2 vUv;
void main() {
  float x = abs(vUv.x - 0.5) * 2.0;
  float edge = smoothstep(0.84, 0.95, x);
  float f = fract(vUv.y * 0.85 + x * 0.42 - uTime * 0.9);
  float aa = fwidth(vUv.y) * 1.2;
  float chev = smoothstep(0.62 - aa, 0.62 + aa, f) * (1.0 - smoothstep(0.86 - aa, 0.86 + aa, f)) * step(x, 0.8);
  float d = vUv.y - uBall;
  float near = exp(-d * d * 0.55);
  float lit = uLevel + near * 1.6;
  vec3 col = uColor * (0.1 + chev * (0.22 + lit * 0.9) + edge * (0.75 + lit * 1.0) + near * 0.35);
  float a = 0.2 + chev * (0.16 + 0.35 * min(1.0, lit)) + edge * 0.7 + near * 0.25;
  gl_FragColor = vec4(col, min(0.95, a));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const WET_SHADER = {
  name: 'WetStreet',
  uniforms: {
    color: { value: null as THREE.Color | null },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: null as THREE.Matrix4 | null }
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUvP;
    varying vec2 vPos;
    void main() {
      vUvP = textureMatrix * vec4(position, 1.0);
      vPos = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    varying vec4 vUvP;
    varying vec2 vPos;
    float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    float n(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec2 uv = vUvP.xy / vUvP.w;
      float puddle = smoothstep(0.35, 0.75, n(vPos * 0.75) * 0.65 + n(vPos * 2.1 + 7.0) * 0.35);
      float rough = mix(0.0065, 0.0026, puddle);
      uv += (vec2(n(vPos * 2.6), n(vPos * 2.6 + 31.0)) - 0.5) * rough * 0.9;
      vec3 c = texture2D(tDiffuse, uv).rgb * 0.28;
      c += texture2D(tDiffuse, uv + vec2(rough, 0.0)).rgb * 0.14;
      c += texture2D(tDiffuse, uv - vec2(rough, 0.0)).rgb * 0.14;
      c += texture2D(tDiffuse, uv + vec2(0.0, rough * 2.0)).rgb * 0.14;
      c += texture2D(tDiffuse, uv - vec2(0.0, rough * 2.0)).rgb * 0.14;
      c += texture2D(tDiffuse, uv + rough * vec2(0.7, 1.4)).rgb * 0.08;
      c += texture2D(tDiffuse, uv - rough * vec2(0.7, 1.4)).rgb * 0.08;
      c = min(c, vec3(2.0));
      gl_FragColor = vec4(c * color * mix(0.16, 0.42, puddle) * smoothstep(-11.9, -11.0, vPos.y), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};

/** 霓虹招牌的字：用線段拼，不靠字型 */
const STROKES: Record<string, Array<Array<[number, number]>>> = {
  N: [[[0, 0], [0, 1], [0.62, 0], [0.62, 1]]],
  E: [[[0.58, 1], [0, 1], [0, 0], [0.58, 0]], [[0, 0.5], [0.46, 0.5]]],
  O: [[[0.12, 0], [0, 0.14], [0, 0.86], [0.12, 1], [0.54, 1], [0.66, 0.86], [0.66, 0.14], [0.54, 0], [0.12, 0]]],
  C: [[[0.62, 0.86], [0.5, 1], [0.12, 1], [0, 0.86], [0, 0.14], [0.12, 0], [0.5, 0], [0.62, 0.14]]],
  I: [[[0.05, 0], [0.05, 1]]],
  T: [[[0, 1], [0.64, 1]], [[0.32, 1], [0.32, 0]]],
  Y: [[[0, 1], [0.32, 0.5], [0.64, 1]], [[0.32, 0.5], [0.32, 0]]]
};

interface CityInsert extends InsertObj {
  halo: THREE.MeshBasicMaterial;
  label: THREE.MeshBasicMaterial | null;
  level: number;
}

interface Shock {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  size: number;
}

export class NeonCityRenderer extends TableRenderer {
  private batch = new Batch();
  private dot!: THREE.Texture;
  private renderer!: THREE.WebGLRenderer;
  private ballEnv: THREE.Texture | null = null;
  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private bloom: UnrealBloomPass | null = null;
  private wet: Reflector | null = null;
  private level: QualityLevel = 'high';
  private size = { w: 1, h: 1, pr: 1 };

  private towers: THREE.ShaderMaterial[] = [];
  private streetTime = { value: 0 };
  private rampMats: THREE.ShaderMaterial[] = [];
  private portals: THREE.MeshBasicMaterial[] = [];
  private railMats: THREE.MeshBasicMaterial[] = [];
  private bumperFx: Array<{ group: THREE.Group; body: THREE.MeshStandardMaterial; cap: THREE.MeshBasicMaterial; rims: THREE.MeshBasicMaterial; skirt: THREE.Mesh; neon: THREE.Color; halo: THREE.MeshBasicMaterial }> = [];
  private flipperGlow: Array<{ rubber: THREE.MeshStandardMaterial; stripe: THREE.MeshBasicMaterial }> = [];
  private slingFx: Array<{ rubber: THREE.MeshBasicMaterial; edge: THREE.MeshBasicMaterial; mesh: THREE.Mesh; nx: number; nz: number; x: number; z: number; color: number }> = [];
  private tubes: THREE.MeshBasicMaterial[] = [];
  private bulbs!: THREE.InstancedMesh;
  private sign: Array<{ mat: THREE.MeshBasicMaterial; base: THREE.Color }> = [];
  private beam!: THREE.MeshBasicMaterial;
  private holeGlow: THREE.MeshBasicMaterial[] = [];
  private spots: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private spinGlow: THREE.MeshBasicMaterial[] = [];
  private impact: Array<{ light: THREE.PointLight; life: number }> = [];
  private shocks: Shock[] = [];
  private ballGlow: THREE.Mesh[] = [];
  private trailGeo!: THREE.BufferGeometry;
  private trailHist: Array<Array<{ x: number; y: number; z: number; t: number }>> = [];
  private sparkMesh!: THREE.InstancedMesh;
  private sparkData: Array<{ on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; c: THREE.Color }> = [];
  private sparkNext = 0;
  private ambient: Array<{ light: THREE.PointLight; base: number }> = [];
  private boost = 0;
  private dim = 0;
  private launchT = 9;
  private party = 0;
  private m4 = new THREE.Matrix4();
  private col = new THREE.Color();
  private quat = new THREE.Quaternion();
  private dir = new THREE.Vector3();
  private scl = new THREE.Vector3();
  private pos = new THREE.Vector3();

  // ================================================================ 建構
  build(renderer: THREE.WebGLRenderer, _lowQuality: boolean) {
    this.renderer = renderer;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    const scene = this.scene;
    const fog = new THREE.Color(0x0a0620);
    scene.background = fog;
    scene.environmentIntensity = 0.55;
    this.dot = softDot();
    this.textures.push(this.dot);
    let seed = 4242;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

    // ---- 燈光：暗的環境、一盞有影子的主燈、左青右桃的彩色燈
    scene.add(new THREE.HemisphereLight(0x5a6cff, 0x1a0828, 0.42));
    const key = new THREE.DirectionalLight(0xdfe6ff, 1.75);
    key.position.set(-7, 25, 5);
    key.castShadow = true;
    Object.assign(key.shadow.camera, { near: 5, far: 50, left: -10, right: 10, top: 15, bottom: -15 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 3;
    key.shadow.mapSize.set(2048, 2048);
    scene.add(key);
    this.keyLight = key;
    const lamp = (c: number, i: number, x: number, y: number, z: number, d: number) => {
      const l = new THREE.PointLight(c, i, d, 1.6);
      l.position.set(x, y, z);
      scene.add(l);
      this.ambient.push({ light: l, base: i });
    };
    lamp(CYAN, 26, -5.2, 2.6, -1.5, 15);
    lamp(PINK, 28, 4.6, 2.8, -3, 15);
    lamp(0xff8a3c, 8, -0.6, 3.6, 10.6, 12);
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 9, 1.6);
      light.position.set(0, 1.6, 0);
      scene.add(light);
      this.impact.push({ light, life: 0 });
    }

    // ---- 檯面外的城市
    const city = makeTowers(cityTowers(rnd), 0.62, 0.36, fog, [30, 66]);
    const corners = makeTowers(cornerTowers(rnd), 0.13, 1.15, fog, [200, 300]);
    scene.add(city, corners);
    this.towers.push(city.material as THREE.ShaderMaterial, corners.material as THREE.ShaderMaterial);
    const streets = makeStreets(rnd, fog);
    this.streetTime = streets.time;
    scene.add(streets.group);

    this.buildFloor(renderer);
    this.buildCabinet();
    this.buildWalls();
    this.buildArchAndTubes();
    this.buildBumpers();
    this.buildSlings();
    this.buildFlippers();
    this.buildDrops();
    this.buildSpinners();
    this.buildSaucers();
    this.buildMagnets();
    this.buildKickbacks();
    this.buildRamps();
    this.buildInserts();
    this.buildBackSign();
    this.buildPlunger();
    this.buildBalls();
    this.buildSparks();
    this.buildShocks();
    this.buildSpots();
    this.buildPopups();
    this.batch.flush(scene);
    // 字型晚到的話，把燈號上的字重畫一次
    if (typeof document !== 'undefined' && document.fonts?.load) {
      document.fonts
        .load('bold 76px "Chakra Petch"')
        .then(() => this.redraws.forEach((f) => f()))
        .catch(() => {});
    }
  }

  private redraws: Array<() => void> = [];

  private label(text: string, w = 256, h = 128, px = 96): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    const draw = () => {
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, w, h);
      ctx.font = `bold ${px}px "Chakra Petch", Impact, "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(text, w / 2, h / 2 + px * 0.05, w - 8);
      tex.needsUpdate = true;
    };
    draw();
    this.redraws.push(draw);
    this.textures.push(tex);
    return tex;
  }

  private buildFloor(renderer: THREE.WebGLRenderer) {
    const big = renderer.capabilities.maxTextureSize >= 4096 && !matchMedia('(pointer: coarse)').matches;
    const art = drawCityArt(this.def, big ? 1536 : 1024);
    const mk = (c: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      this.textures.push(t);
      return t;
    };
    const geo = new THREE.PlaneGeometry(FLOOR.w, FLOOR.d);
    const floor = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map: mk(art.base), emissiveMap: mk(art.glow), emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.5 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, FLOOR.z0 + FLOOR.d / 2);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wet = new Reflector(geo.clone(), { textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: 0.001, shader: WET_SHADER, color: 0xffffff });
    const m = wet.material as THREE.ShaderMaterial;
    m.transparent = true;
    m.blending = THREE.AdditiveBlending;
    m.depthWrite = false;
    wet.rotation.x = -Math.PI / 2;
    wet.position.set(0, 0.006, floor.position.z);
    wet.renderOrder = -5;
    wet.visible = false;
    this.scene.add(wet);
    this.wet = wet;
  }

  private darkMetal = new THREE.MeshStandardMaterial({ color: 0x23264a, roughness: 0.34, metalness: 0.85 });
  private blackMetal = new THREE.MeshStandardMaterial({ color: 0x0d0e1f, roughness: 0.42, metalness: 0.8 });
  private chrome = new THREE.MeshStandardMaterial({ color: 0xe6ecff, roughness: 0.16, metalness: 1 });
  private cyanLine = new THREE.MeshBasicMaterial({ color: hdr(CYAN, 1.0) });
  private pinkLine = new THREE.MeshBasicMaterial({ color: hdr(PINK, 1.25) });
  private amberLine = new THREE.MeshBasicMaterial({ color: hdr(AMBER, 1.1) });

  private buildCabinet() {
    const cz = FLOOR.z0 + FLOOR.d / 2;
    this.batch.add(this.blackMetal, new THREE.BoxGeometry(13.8, 1.6, 25.6), at(0, -0.83, cz), true);
    this.batch.add(this.blackMetal, new THREE.BoxGeometry(12.6, 3, 24.2), at(0, -3, cz));
    // 機台腰線
    for (const [w, d, x, z, m] of [
      [13.84, 0.06, 0, cz + 12.81, this.amberLine],
      [0.06, 25.5, -6.91, cz, this.cyanLine],
      [0.06, 25.5, 6.91, cz, this.pinkLine]
    ] as const) this.batch.add(m, new THREE.BoxGeometry(w, 0.07, d), at(x, -1.35, z));
    // 前緣護條
    this.batch.add(this.darkMetal, new THREE.BoxGeometry(13.4, 0.5, 0.5), at(0, 0.18, 12.25), true);
    this.batch.add(this.amberLine, new THREE.BoxGeometry(12.6, 0.05, 0.07), at(0, 0.46, 12.25));
  }

  protected buildWalls() {
    for (const w of this.def.walls) {
      const t = w.t ?? 0.2;
      const kind = w.kind ?? 'wall';
      const left = (w.a[0] + w.b[0]) / 2 < -0.6;
      if (kind === 'wall') {
        const h = Math.min(1, w.h ?? 1);
        this.batch.add(this.darkMetal, new THREE.BoxGeometry(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) + t * 0.5, h, t), at((w.a[0] + w.b[0]) / 2, h / 2, (w.a[1] + w.b[1]) / 2, Math.atan2(-(w.b[1] - w.a[1]), w.b[0] - w.a[0])), true);
        // 發射道內牆頂端一條細光
        if (Math.abs(w.a[0]) < 5 && w.a[0] === w.b[0]) this.batch.add(this.amberLine, new THREE.BoxGeometry(0.05, 0.05, Math.abs(w.b[1] - w.a[1])), at(w.a[0], h + 0.02, (w.a[1] + w.b[1]) / 2));
      } else if (kind === 'post') {
        bar(this.batch, this.chrome, w.a, w.b, 0.16, 0, 0.5, true);
        bar(this.batch, this.amberLine, w.a, w.b, 0.07, 0.5, 0.05);
      } else {
        bar(this.batch, this.darkMetal, w.a, w.b, t, 0, GUIDE_H, true);
        bar(this.batch, left ? this.cyanLine : this.pinkLine, w.a, w.b, Math.min(0.09, t * 0.5), GUIDE_H, 0.05);
      }
    }
  }

  protected buildArchAndTubes() {
    const a = this.def.arch;
    const h = 1.05;
    const shape = new THREE.Shape();
    shape.absarc(a.cx, -a.cz, a.r + a.thick, 0, Math.PI, false);
    shape.absarc(a.cx, -a.cz, a.r, Math.PI, 0, true);
    this.batch.add(this.darkMetal, new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 56 }), new THREE.Matrix4().makeRotationX(-Math.PI / 2), true);

    // 兩側和拱門連成一圈的霓虹燈管：左青、右桃
    for (const s of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let z = 11.3; z > -6; z -= 1.2) pts.push(new THREE.Vector3(s * 6.12, h + 0.12, z));
      for (let i = 0; i <= 22; i++) {
        const ang = (i / 22) * (Math.PI / 2 - 0.03);
        pts.push(new THREE.Vector3(a.cx + s * Math.cos(ang) * (a.r + 0.22), h + 0.12, a.cz - Math.sin(ang) * (a.r + 0.22)));
      }
      const mat = new THREE.MeshBasicMaterial({ color: hdr(s < 0 ? CYAN : PINK, 1.6) });
      this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.085, 8, false), mat));
      this.tubes.push(mat);
    }

    // 跑馬燈泡：沿著外框一圈
    const bulbs: THREE.Vector3[] = [];
    for (let z = 11; z > -5.6; z -= 0.85) bulbs.push(new THREE.Vector3(-6.62, 0.14, z));
    for (let i = 1; i < 28; i++) {
      const ang = Math.PI - (i / 28) * Math.PI;
      bulbs.push(new THREE.Vector3(a.cx + Math.cos(ang) * (a.r + 0.62), h * 0.95, a.cz - Math.sin(ang) * (a.r + 0.62)));
    }
    for (let z = -5.2; z < 11.4; z += 0.85) bulbs.push(new THREE.Vector3(6.62, 0.14, z));
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial(), bulbs.length);
    bulbs.forEach((p, i) => {
      this.bulbs.setMatrixAt(i, this.m4.makeTranslation(p.x, p.y, p.z));
      this.bulbs.setColorAt(i, this.col.setHex(0x442200));
    });
    this.bulbs.frustumCulled = false;
    this.scene.add(this.bulbs);

    this.gateMat = new THREE.MeshStandardMaterial({ color: PINK, emissive: PINK, emissiveIntensity: 1.1, transparent: true, opacity: 0.2 });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 3.8), this.gateMat);
    gate.position.set(4.65, 0.45, -7.85);
    this.scene.add(gate);
  }

  private glowPlane(x: number, z: number, size: number, color: number, k: number, y = 0.02): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({ map: this.dot, color: hdr(color, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    this.scene.add(m);
    return m;
  }

  protected buildBumpers() {
    // 凸塊做成三棟圓形霓虹大樓：窗戶、鍍鉻壓環、發光圓頂
    const wc = document.createElement('canvas');
    wc.width = 256;
    wc.height = 64;
    const wx = wc.getContext('2d')!;
    wx.fillStyle = '#1a1a1a';
    wx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) {
      wx.fillStyle = (i * 7 + j * 5) % 4 === 0 ? '#555' : '#fff';
      wx.fillRect(i * 16 + 3, j * 20 + 5, 10, 13);
    }
    const win = new THREE.CanvasTexture(wc);
    win.wrapS = THREE.RepeatWrapping;
    this.textures.push(win);

    this.def.bumpers.forEach((b, i) => {
      const group = new THREE.Group();
      group.position.set(b.x, 0, b.z);
      const body = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.neon).multiplyScalar(0.16), emissive: b.neon, emissiveMap: win, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4 });
      const cm = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.86, b.r * 0.92, 0.78, 36, 1, true), body);
      cm.position.y = 0.4;
      cm.castShadow = true;
      group.add(cm);
      const skirt = new THREE.Mesh(new THREE.TorusGeometry(b.r * 1.0, 0.075, 10, 40), this.chrome);
      skirt.rotation.x = Math.PI / 2;
      skirt.position.y = 0.7;
      skirt.castShadow = true;
      group.add(skirt);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.9, b.r * 1.0, 0.16, 40), this.blackMetal);
      top.position.y = 0.9;
      top.castShadow = true;
      group.add(top);
      const rims = new THREE.MeshBasicMaterial({ color: hdr(b.neon, 1.3) });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.9, 0.05, 8, 44), rims);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.0;
      group.add(rim);
      const foot = new THREE.Mesh(new THREE.TorusGeometry(b.r * 1.05, 0.035, 6, 44), rims);
      foot.rotation.x = Math.PI / 2;
      foot.position.y = 0.04;
      group.add(foot);
      const cap = new THREE.MeshBasicMaterial({ map: this.capIcon(i), color: hdr(b.neon, 1.0) });
      const cp = new THREE.Mesh(new THREE.CircleGeometry(b.r * 0.86, 40), cap);
      cp.rotation.x = -Math.PI / 2;
      cp.position.y = 0.99;
      group.add(cp);
      this.scene.add(group);
      const halo = this.glowPlane(b.x, b.z, b.r * 5, b.neon, 1, 0.025).material as THREE.MeshBasicMaterial;
      this.bumperFx.push({ group, body, cap, rims, skirt, neon: new THREE.Color(b.neon), halo });
    });
  }

  /** 凸塊頂蓋圖案：閃電、星星、月亮 */
  private capIcon(i: number): THREE.Texture {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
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
    x.beginPath();
    if (i % 3 === 0) [[14, -70], [-40, 12], [-6, 12], [-16, 70], [42, -16], [6, -16]].forEach(([a, b]) => x.lineTo(a, b));
    else if (i % 3 === 1) for (let k = 0; k < 10; k++) x.lineTo(Math.sin((k * Math.PI) / 5) * (k % 2 ? 29 : 70), -Math.cos((k * Math.PI) / 5) * (k % 2 ? 29 : 70));
    else {
      x.arc(-4, 0, 62, -Math.PI * 0.32, Math.PI * 0.32, true);
      x.arc(20, 0, 50, Math.PI * 0.36, -Math.PI * 0.36, false);
    }
    x.closePath();
    x.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.textures.push(t);
    return t;
  }

  protected buildSlings() {
    for (const s of this.def.slings) {
      const left = s.n[0] > 0;
      const c = left ? CYAN : PINK;
      const mx = (s.a[0] + s.b[0]) / 2;
      const mz = (s.a[1] + s.b[1]) / 2;
      const back: [number, number] = left ? [s.a[0], 6.25] : [s.a[0], 6.25];
      const shape = new THREE.Shape();
      shape.moveTo(s.a[0], -s.a[1]);
      shape.lineTo(s.b[0], -s.b[1]);
      shape.lineTo(back[0], -back[1]);
      shape.closePath();
      const plate = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(0.35), emissive: c, emissiveIntensity: 0.28, transparent: true, opacity: 0.72, roughness: 0.15, metalness: 0.2 })
      );
      plate.rotation.x = -Math.PI / 2;
      plate.position.y = 0.66;
      this.scene.add(plate);
      const edge = new THREE.MeshBasicMaterial({ color: hdr(c, 1.3) });
      const eb = new Batch();
      bar(eb, edge, s.a, s.b, 0.07, 0.77, 0.05);
      bar(eb, edge, s.b, back, 0.07, 0.77, 0.05);
      bar(eb, edge, back, s.a, 0.07, 0.77, 0.05);
      eb.flush(this.scene);
      for (const p of [s.a, s.b]) this.batch.add(this.chrome, new THREE.CylinderGeometry(0.1, 0.12, 0.72, 14), at(p[0], 0.36, p[1]), true);
      // 會被球撞凹的橡皮條
      const rubber = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, 0.12), rubber);
      mesh.position.set(mx + s.n[0] * 0.1, 0.42, mz + s.n[1] * 0.1);
      mesh.rotation.y = Math.atan2(-(s.b[1] - s.a[1]), s.b[0] - s.a[0]);
      this.scene.add(mesh);
      this.slingFx.push({ rubber, edge, mesh, nx: s.n[0], nz: s.n[1], x: mesh.position.x, z: mesh.position.z, color: c });
    }
  }

  protected buildFlippers() {
    for (const f of this.def.flippers) {
      const g = new THREE.Group();
      const r0 = f.len > 2 ? 0.31 : 0.26;
      const r1 = f.len > 2 ? 0.2 : 0.18;
      const tipX = f.len - 0.15;
      // 前端較細的水滴形，兩個圓用切線連起來
      const outline = (grow: number) => {
        const a = r0 + grow;
        const b = r1 + grow;
        const phi = Math.acos((a - b) / tipX);
        const sh = new THREE.Shape();
        sh.absarc(0, 0, a, phi, Math.PI * 2 - phi, false);
        sh.absarc(tipX, 0, b, -phi, phi, false);
        sh.closePath();
        return sh;
      };
      const rubber = new THREE.MeshStandardMaterial({ color: 0xff7a14, emissive: 0xff6a00, emissiveIntensity: 0.7, roughness: 0.55, metalness: 0 });
      const body = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(0), { depth: 0.6, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 }), rubber);
      body.rotation.x = -Math.PI / 2;
      body.position.y = -0.36;
      body.castShadow = true;
      const top = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(-0.08), { depth: 0.07, bevelEnabled: false, curveSegments: 14 }), new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffc070, emissiveIntensity: 0.2, roughness: 0.62, metalness: 0, envMapIntensity: 0.35 }));
      top.rotation.x = -Math.PI / 2;
      top.position.y = 0.26;
      const stripe = new THREE.MeshBasicMaterial({ color: hdr(AMBER, 1) });
      const st = new THREE.Mesh(new THREE.BoxGeometry(tipX * 0.62, 0.03, 0.07), stripe);
      st.position.set(tipX * 0.52, 0.34, 0);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 20), this.chrome);
      hub.position.y = 0.36;
      const flip = new THREE.Group();
      if (f.dir < 0) flip.rotation.y = Math.PI;
      flip.add(body, top, st, hub);
      g.add(flip);
      g.position.set(f.pivot[0], 0.5, f.pivot[1]);
      this.scene.add(g);
      this.flippers.push(g);
      this.flipperGlow.push({ rubber, stripe });
    }
  }

  protected buildDrops() {
    const face = new THREE.BoxGeometry(1, 0.9, 0.2);
    for (const bank of this.def.dropBanks) {
      const list: THREE.Mesh[] = [];
      for (const t of bank.targets) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xffa04a, emissive: 0xff6a00, emissiveIntensity: 1, roughness: 0.35, metalness: 0.1 });
        const m = new THREE.Mesh(face, mat);
        m.scale.x = bank.width;
        m.position.set(t[0], 0.45, t[1]);
        m.rotation.y = bank.yaw;
        m.castShadow = true;
        this.scene.add(m);
        list.push(m);
      }
      this.drops.push(list);
    }
  }

  protected buildSpinners() {
    for (const s of this.def.spinners) {
      for (const sx of [-1, 1]) this.batch.add(this.chrome, new THREE.CylinderGeometry(0.07, 0.09, 1.1, 10), at(s.x + (sx * s.width) / 2, 0.55, s.z), true);
      this.batch.add(this.chrome, new THREE.BoxGeometry(s.width, 0.06, 0.06), at(s.x, 1.08, s.z));
      const g = new THREE.Group();
      g.position.set(s.x, 1.05, s.z);
      const w = Math.min(1.5, s.width * 0.8);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, 0.05), new THREE.MeshStandardMaterial({ color: 0x2a2140, metalness: 0.9, roughness: 0.25 }));
      plate.position.y = -0.32;
      plate.castShadow = true;
      g.add(plate);
      const glow = new THREE.MeshBasicMaterial({ map: this.label('SPIN'), color: hdr(AMBER, 1.2), transparent: true });
      for (const side of [0, Math.PI]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, 0.58), glow);
        face.rotation.y = side;
        face.position.set(0, -0.32, side ? -0.03 : 0.03);
        g.add(face);
      }
      this.scene.add(g);
      this.spinners.push(g);
      this.spinGlow.push(glow);
    }
  }

  protected buildSaucers() {
    // 洞：用一張由外往內變暗的圖做出深度
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#000';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 7; i++) {
      const r = 126 - i * 13;
      const v = Math.round(150 * Math.pow(0.66, i));
      x.strokeStyle = `rgb(${v},${v},${v})`;
      x.lineWidth = 5;
      x.beginPath();
      x.arc(128, 128 + i * 5, r, 0, Math.PI * 2);
      x.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    this.textures.push(tex);
    for (const s of this.def.saucers) {
      const inner = new THREE.MeshBasicMaterial({ map: tex, color: 0x334455 });
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.58, 40), inner);
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(s.x, 0.018, s.z);
      this.scene.add(hole);
      this.holeGlow.push(inner);
      this.batch.add(this.chrome, new THREE.TorusGeometry(0.62, 0.06, 10, 44), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(s.x, 0.04, s.z), true);
      const rim = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.04, 8, 44), rim);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(s.x, 0.04, s.z);
      this.scene.add(ring);
      this.saucerRims.push(rim);
      // 可以鎖球時往上照的光柱
      const bg = new THREE.CylinderGeometry(0.85, 0.5, 2.6, 28, 1, true);
      const col = new Float32Array(bg.attributes.position.count * 3);
      for (let i = 0; i < bg.attributes.position.count; i++) col.fill(bg.attributes.position.getY(i) > 0 ? 0 : 1, i * 3, i * 3 + 3);
      bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      this.beam = new THREE.MeshBasicMaterial({ color: 0, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beam = new THREE.Mesh(bg, this.beam);
      beam.position.set(s.x, 1.3, s.z);
      this.scene.add(beam);
    }
  }

  protected buildRamps() {
    const up = new THREE.Vector3(0, 1, 0);
    this.def.ramps.forEach((r, ri) => {
      const path = this.sim.ramps[ri];
      const pts = path.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      const n = pts.length;
      const L: THREE.Vector3[] = [];
      const R: THREE.Vector3[] = [];
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      let s = 0;
      for (let i = 0; i < n; i++) {
        if (i) s += pts[i].distanceTo(pts[i - 1]);
        const tan = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
        const side = new THREE.Vector3().crossVectors(tan, up).normalize();
        const p = pts[i];
        L.push(p.clone().addScaledVector(side, 0.5).addScaledVector(up, 0.02));
        R.push(p.clone().addScaledVector(side, -0.5).addScaledVector(up, 0.02));
        for (const k of [0.5, -0.5]) {
          const q = p.clone().addScaledVector(side, k);
          pos.push(q.x, Math.max(0.03, q.y - 0.42), q.z);
          uv.push(k > 0 ? 1 : 0, s);
        }
        if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      const c = ri === 0 ? CYAN : PINK;
      const mat = new THREE.ShaderMaterial({
        vertexShader: RAMP_VERT,
        fragmentShader: RAMP_FRAG,
        uniforms: { uColor: { value: new THREE.Color(c) }, uTime: { value: 0 }, uLevel: { value: 0 }, uBall: { value: -99 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.scene.add(new THREE.Mesh(geo, mat));
      this.rampMats.push(mat);
      // 護欄：亮的霓虹管加一條鍍鉻
      const rail = new THREE.MeshBasicMaterial({ color: hdr(c, 1) });
      this.railMats.push(rail);
      const rb = new Batch();
      for (const side of [L, R]) {
        rb.add(rail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(side), n * 2, 0.04, 6, false));
        this.batch.add(this.chrome, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(side.map((p) => new THREE.Vector3(p.x, Math.max(0.06, p.y - 0.3), p.z))), n * 2, 0.03, 5, false), undefined, true);
      }
      rb.flush(this.scene);
      for (let i = 8; i < n; i += 12) {
        const p = pts[i];
        if (p.y < 1.1) continue;
        const h = p.y - 0.45;
        this.batch.add(this.darkMetal, new THREE.CylinderGeometry(0.06, 0.09, h, 8), at(p.x, h / 2, p.z), true);
      }
      // 入口的霓虹拱門
      const portal = new THREE.MeshBasicMaterial({ color: hdr(c, 1) });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 32, Math.PI), portal);
      arch.position.set(r.entry.x, GUIDE_H, -1.35);
      this.scene.add(arch);
      this.portals.push(portal);
    });
  }

  protected makeInsert(d: InsertDef): InsertObj {
    const base = new THREE.Color(d.color);
    const isText = d.shape === 'text';
    const map = d.text ? this.label(d.text, isText ? 320 : 128, 128, isText ? 100 : d.text.length > 1 ? 72 : 104) : null;
    const mat = new THREE.MeshBasicMaterial({ color: base.clone(), transparent: true, depthWrite: false, map: isText ? map : null });
    const mesh = new THREE.Mesh(this.insertGeometry(d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = d.rot ?? 0;
    mesh.position.set(d.x, 0.03, d.z);
    this.scene.add(mesh);
    if (!isText) {
      // 鍍鉻燈框
      const rim = mesh.clone();
      rim.material = this.chromeRim;
      rim.scale.setScalar(1.16);
      rim.position.y = 0.022;
      this.scene.add(rim);
    }
    const halo = this.glowPlane(d.x, d.z, d.size * (isText ? 5 : 5.4), d.color, 1, 0.035).material as THREE.MeshBasicMaterial;
    let label: THREE.MeshBasicMaterial | null = null;
    if (map && !isText) {
      label = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
      const k = d.text!.length > 1 ? 1.45 : 1.7;
      const lm = new THREE.Mesh(new THREE.PlaneGeometry(d.size * k, d.size * k), label);
      lm.rotation.x = -Math.PI / 2;
      lm.position.set(d.x, 0.045, d.z);
      this.scene.add(lm);
    }
    const obj: CityInsert = { def: d, mat, base, halo, label, level: -1 };
    return obj;
  }

  private chromeRim = new THREE.MeshBasicMaterial({ color: 0x3a3f63, transparent: true, opacity: 0.8, depthWrite: false });

  protected setInsert(obj: InsertObj | undefined, level: number) {
    const o = obj as CityInsert | undefined;
    if (!o || o.level === level) return;
    o.level = level;
    // 沒亮時看得出顏色，亮起來時是真的發光
    o.mat.opacity = 0.9;
    o.mat.color.copy(o.base).multiplyScalar(0.15 + level * level * 1.05);
    o.halo.color.copy(o.base).multiplyScalar(level * level * 0.3);
    if (o.label) {
      if (level > 0.5) o.label.color.setRGB(0.02, 0.01, 0.05);
      else o.label.color.copy(o.base).lerp(this.col.setRGB(1, 1, 1), 0.35).multiplyScalar(0.62);
    }
  }

  protected buildInserts() {
    for (const d of this.def.inserts) this.inserts.set(d.id, this.makeInsert(d));
    for (const r of this.def.rollovers) this.lanes.push(this.makeInsert({ id: r.id, x: r.x, z: r.z, size: 0.4, shape: 'circle', color: 0xff5ad0, text: r.label }));
  }

  protected buildBackSign() {
    const cz = -13.0;
    const y0 = 1.55;
    const H = 1.25;
    const words: Array<[string, number]> = [['NEON', PINK], ['CITY', CYAN]];
    const gap = 0.36;
    const widthOf = (ch: string) => (ch === 'I' ? 0.1 : 0.66);
    const total = words.reduce((n, [w]) => n + [...w].reduce((m, ch) => m + widthOf(ch) * H + gap, 0), 0) - gap + 0.7;
    let x = -total / 2;
    for (const [word, color] of words) {
      for (const ch of word) {
        const mat = new THREE.MeshBasicMaterial({ color: hdr(color, 1.8) });
        const b = new Batch();
        for (const line of STROKES[ch]) {
          for (let i = 0; i < line.length; i++) {
            const p = new THREE.Vector3(x + line[i][0] * H, y0 + line[i][1] * H, 0);
            b.add(mat, new THREE.SphereGeometry(0.075, 8, 6), new THREE.Matrix4().setPosition(p.x, p.y, 0));
            if (!i) continue;
            const q = new THREE.Vector3(x + line[i - 1][0] * H, y0 + line[i - 1][1] * H, 0);
            const d = p.clone().sub(q);
            const m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1));
            b.add(mat, new THREE.CylinderGeometry(0.075, 0.075, d.length(), 8), m);
          }
        }
        const g = new THREE.Group();
        b.flush(g);
        g.position.z = cz;
        g.rotation.x = -0.35;
        this.scene.add(g);
        this.sign.push({ mat, base: hdr(color, 1.8) });
        x += widthOf(ch) * H + gap;
      }
      x += 0.7;
    }
    // 招牌架
    const tilt = new THREE.Matrix4().makeRotationX(-0.35);
    for (const y of [y0 - 0.2, y0 + H + 0.2]) this.batch.add(this.blackMetal, new THREE.BoxGeometry(total + 0.5, 0.08, 0.08), tilt.clone().setPosition(0, y * 0.94, cz - y * 0.34 - 0.12));
    for (const sx of [-1, 1]) this.batch.add(this.blackMetal, new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), tilt.clone().setPosition((sx * total) / 2 + sx * 0.2, 1.5, cz - 0.65));
  }

  protected buildPlunger() {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0xff3a5a, emissive: 0xff1040, emissiveIntensity: 0.7, roughness: 0.4 }));
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.42, 0);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 14), this.chrome);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0, 0.42, 0.85);
    // 彈簧
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 90; i++) pts.push(new THREE.Vector3(Math.cos(i * 0.56) * 0.2, 0.42 + Math.sin(i * 0.56) * 0.2, 0.18 + (i / 90) * 1.25));
    const spring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 180, 0.028, 5, false), this.chrome);
    this.plunger.add(head, rod, spring);
    this.plunger.position.set(PLUNGER_SPAWN.x, 0, PLUNGER_REST_Z);
    this.scene.add(this.plunger);
  }

  protected buildBalls() {
    const geo = new THREE.SphereGeometry(BALL_RADIUS, 40, 28);
    // 鋼珠用自己的一張比較亮的反射圖，在暗檯面上才看得清楚
    this.ballEnv = this.makeBallEnv();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.12, envMap: this.ballEnv, envMapIntensity: 1.02, emissive: 0xaac4ff, emissiveIntensity: 0.05 });
    for (let i = 0; i < this.sim.balls.length; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.visible = false;
      this.scene.add(m);
      this.balls.push(m);
      const g = this.glowPlane(0, 0, 2.3, 0xbfdcff, 0.15, 0.05);
      g.visible = false;
      this.ballGlow.push(g);
      this.trailHist.push([]);
    }
    const verts = this.sim.balls.length * TRAIL * 2;
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.trailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let b = 0; b < this.sim.balls.length; b++) for (let i = 0; i < TRAIL - 1; i++) {
      const o = (b * TRAIL + i) * 2;
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    this.trailGeo.setIndex(idx);
    const trail = new THREE.Mesh(this.trailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    trail.frustumCulled = false;
    this.scene.add(trail);
  }

  protected buildSparks() {
    this.sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.34), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), SPARKS);
    this.sparkMesh.frustumCulled = false;
    for (let i = 0; i < SPARKS; i++) {
      this.sparkMesh.setMatrixAt(i, this.m4.makeScale(0, 0, 0));
      this.sparkMesh.setColorAt(i, this.col.setHex(0));
      this.sparkData.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, c: new THREE.Color() });
    }
    this.scene.add(this.sparkMesh);
  }

  private buildShocks() {
    const geo = new THREE.RingGeometry(0.86, 1, 48);
    for (let i = 0; i < 7; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06;
      mesh.visible = false;
      this.scene.add(mesh);
      this.shocks.push({ mesh, mat, life: 0, size: 1 });
    }
  }

  private buildSpots() {
    // 多球、終極任務時掃過檯面的探照燈光圈
    for (let i = 0; i < 4; i++) {
      const mesh = this.glowPlane(0, 0, 6.5, i % 2 ? PINK : CYAN, 1, 0.055);
      mesh.visible = false;
      this.spots.push({ mesh, mat: mesh.material as THREE.MeshBasicMaterial });
    }
  }

  // ================================================================ 事件
  handleFx(fx: FxEvent) {
    if (fx.kind === 'spark') {
      const x = fx.x ?? 0;
      const z = fx.z ?? 0;
      let c = fx.color ?? 0xffffff;
      if (c === 0xffffff) c = x < -0.6 ? CYAN : PINK;
      this.burst(x, 0.5, z, fx.nx ?? 0, fx.nz ?? -1, c, 26, 1);
      this.shock(x, z, c, 1.5);
      this.flash(x, z, c);
      return;
    }
    if (fx.kind === 'shake') {
      this.shake = Math.max(this.shake, (fx.amount ?? 0.1) * 0.8);
      return;
    }
    super.handleFx(fx);
  }

  cue(name: string) {
    if (name === 'launch') this.launchT = 0;
    else if (name === 'drain') this.dim = 1;
    else if (name === 'jackpot' || name === 'multiball') {
      this.boost = 1;
      for (const [x, z] of [[-4.6, -9], [4.2, -9], [-0.4, -2]] as const) this.burst(x, 1.2, z, 0, 1, name === 'jackpot' ? AMBER : PINK, 40, 1.25, Math.PI * 2);
    } else if (name === 'award' || name === 'bank' || name === 'lock') this.boost = Math.max(this.boost, 0.6);
    else if (name === 'rampOut') this.boost = Math.max(this.boost, 0.3);
    else if (name === 'saucer' || name === 'magnet') {
      this.shock(this.sim.hx, this.sim.hz, name === 'magnet' ? PINK : AMBER, 2.2);
      this.flash(this.sim.hx, this.sim.hz, name === 'magnet' ? PINK : AMBER);
    } else if (name === 'rollover') this.shock(this.sim.hx, this.sim.hz, PINK, 0.9);
  }

  private burst(x: number, y: number, z: number, nx: number, nz: number, color: number, count: number, power: number, spread = 2.0) {
    for (let k = 0; k < count; k++) {
      const p = this.sparkData[this.sparkNext];
      this.sparkNext = (this.sparkNext + 1) % SPARKS;
      const a = (Math.random() - 0.5) * spread;
      const sp = (4 + Math.random() * Math.random() * 15) * power;
      p.on = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = (nx * Math.cos(a) - nz * Math.sin(a)) * sp;
      p.vz = (nx * Math.sin(a) + nz * Math.cos(a)) * sp;
      p.vy = 1.5 + Math.random() * 7 * power;
      p.life = 0;
      p.max = 0.28 + Math.random() * 0.4;
      p.c.setHex(k % 4 === 0 ? 0xffffff : color).multiplyScalar(k % 4 === 0 ? 1 : 1.7);
    }
  }

  private shock(x: number, z: number, color: number, size: number) {
    const s = this.shocks.reduce((a, b) => (a.life < b.life ? a : b));
    s.life = 1;
    s.size = size;
    s.mat.userData.c = color;
    s.mesh.position.x = x;
    s.mesh.position.z = z;
    s.mesh.visible = true;
  }

  private flash(x: number, z: number, color: number) {
    const f = this.impact.reduce((a, b) => (a.life < b.life ? a : b));
    f.life = 1;
    f.light.color.setHex(color);
    f.light.position.set(x, 1.7, z);
  }

  // ================================================================ 每幀更新
  protected updateMechs(dt: number, st: RulesStatus) {
    const t = this.t;
    const sim = this.sim;
    const al = sim.alpha;
    const hot = st.multiball || !!st.wizard;

    // 球：在兩個物理小步之間補位置，高更新率螢幕上才不會一頓一頓
    let onRamp = [-99, -99];
    const pa = this.trailGeo.attributes.position as THREE.BufferAttribute;
    const ca = this.trailGeo.attributes.color as THREE.BufferAttribute;
    sim.balls.forEach((b, i) => {
      const m = this.balls[i];
      const g = this.ballGlow[i];
      const hist = this.trailHist[i];
      const show = b.state !== 'idle' && b.state !== 'locked';
      m.visible = show;
      g.visible = show;
      if (!show) {
        hist.length = 0;
      } else {
        const jump = Math.abs(b.x - b.lx) + Math.abs(b.z - b.lz) > 1;
        const k = jump ? 1 : al;
        const x = b.lx + (b.x - b.lx) * k;
        const y = b.ly + (b.y - b.ly) * k;
        const z = b.lz + (b.z - b.lz) * k;
        m.position.set(x, y, z);
        if (b.inWorld) m.quaternion.set(b.body.quaternion.x, b.body.quaternion.y, b.body.quaternion.z, b.body.quaternion.w);
        g.position.set(x, 0.05, z);
        if (b.state === 'ramp') onRamp[b.mechIdx] = b.rampS;
        const last = hist[0];
        if (last && Math.hypot(last.x - x, last.z - z) > 3) hist.length = 0;
        hist.unshift({ x, y, z, t });
        while (hist.length > TRAIL || (hist.length && t - hist[hist.length - 1].t > 0.16)) hist.pop();
      }
      // 拖尾
      for (let j = 0; j < TRAIL; j++) {
        const o = (i * TRAIL + j) * 2;
        const h = hist[Math.min(j, hist.length - 1)];
        if (!h) {
          pa.setXYZ(o, 0, -50, 0);
          pa.setXYZ(o + 1, 0, -50, 0);
          continue;
        }
        const n = hist[Math.min(j + 1, hist.length - 1)];
        const q = hist[Math.max(0, Math.min(j, hist.length - 1) - 1)];
        let dx = q.x - n.x;
        let dz = q.z - n.z;
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        const age = Math.min(1, (t - h.t) / 0.16);
        const w = BALL_RADIUS * 0.8 * (1 - age);
        pa.setXYZ(o, h.x - dz * w, h.y, h.z + dx * w);
        pa.setXYZ(o + 1, h.x + dz * w, h.y, h.z - dx * w);
        const sp = q !== n ? l / Math.max(0.004, q.t - n.t) : 0;
        const a = Math.min(1, Math.max(0, (sp - 5) / 26)) * (1 - age) * 0.4;
        ca.setXYZ(o, a * 0.35, a * 0.75, a * 1.25);
        ca.setXYZ(o + 1, a * 0.35, a * 0.75, a * 1.25);
      }
    });
    pa.needsUpdate = true;
    ca.needsUpdate = true;

    // 擋板：按下去時會亮
    sim.flippers.forEach((f, i) => {
      this.flippers[i].rotation.y = f.prevAngle + (f.angle - f.prevAngle) * al;
      const k = Math.min(1, Math.abs((f.angle - f.def.rest) / (f.def.active - f.def.rest)));
      this.flipperGlow[i].rubber.emissiveIntensity = 0.6 + k * 0.75;
      this.flipperGlow[i].stripe.color.setHex(AMBER).multiplyScalar(0.9 + k * 1.2);
    });

    this.bumperFx.forEach((b, i) => {
      const f = sim.bumperFlash[i];
      const idle = 0.75 + 0.18 * Math.sin(t * 2.2 + i * 2.1) + this.boost * 0.8 + (hot ? 0.5 * this.blink(4) : 0);
      b.body.emissiveIntensity = idle + f * 2.2;
      b.cap.color.copy(b.neon).multiplyScalar(0.7 + f * 1.1 + this.boost * 0.5);
      b.rims.color.copy(b.neon).multiplyScalar(1.0 + f * 1.6);
      b.halo.color.copy(b.neon).multiplyScalar(0.04 + f * 0.4);
      // 壓環打下來再彈回去
      b.skirt.position.y = 0.7 - Math.sin(Math.min(1, f) * Math.PI) * 0.34 - (f > 0.5 ? (f - 0.5) * 0.3 : 0);
      const s = 1 + f * 0.09;
      b.group.scale.set(s, 1 - f * 0.05, s);
    });
    this.slingFx.forEach((s, i) => {
      const f = sim.slingFlash[i];
      s.rubber.color.setHex(s.color).lerp(this.col.setRGB(1, 1, 1), 0.72).multiplyScalar(0.62 + f * 3);
      s.edge.color.setHex(s.color).multiplyScalar(1.1 + f * 2.6);
      const push = Math.sin(f * Math.PI) * 0.2;
      s.mesh.position.x = s.x + s.nx * push;
      s.mesh.position.z = s.z + s.nz * push;
    });
    const bankLit = !st.lockLit && !st.multiball;
    sim.drops.forEach((bank, bi) => {
      bank.forEach((d, ti) => {
        const m = this.drops[bi][ti];
        m.position.y = 0.45 - d.drop * 0.93;
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = d.down ? 0.1 : bankLit ? 1.1 + 0.7 * Math.sin(t * 5 - ti * 0.9) : 0.5;
      });
    });
    this.spinners.forEach((g, i) => {
      g.rotation.x = sim.spinnerAngle[i];
      this.spinGlow[i].color.setHex(AMBER).multiplyScalar(0.8 + Math.min(1, sim.spinnerOmega[i] / 25) * 2);
    });

    // 鎖球洞：可以進洞時有光柱
    const lit = st.superLit ? 2 : st.lockLit ? 1 : 0;
    const sc = lit === 2 ? PINK : lit === 1 ? 0x5cff7a : AMBER;
    const pulse = lit ? 0.6 + 0.4 * Math.sin(t * (lit === 2 ? 14 : 8)) : 0;
    this.saucerRims.forEach((m) => m.color.setHex(sc).multiplyScalar(lit ? 0.6 + pulse * 1.7 : 0.45));
    this.holeGlow.forEach((m) => m.color.setHex(sc).multiplyScalar(lit ? 0.7 + pulse : 0.3));
    this.beam?.color.setHex(sc).multiplyScalar(lit ? 0.16 + pulse * 0.22 : 0);

    this.magnets.forEach((m, i) => {
      const active = sim.magnetActive[i] > 0;
      m.glow.opacity = active ? 0.7 + 0.3 * Math.sin(t * 40) : st.magnetArmed ? 0.4 + 0.3 * Math.sin(t * 6) : 0.1;
      m.glow.color.setHex(0xff4dff).multiplyScalar(active ? 2.4 : 1.3);
      m.ring.rotation.z = t * (active ? 12 : 1);
    });

    // 坡道：箭頭往上流動，球經過時跟著亮
    const lv = st.multiball ? this.blink(4) : st.wizard ? this.blink(6) : st.combo > 0 ? 0.75 : 0.12;
    this.rampMats.forEach((m, i) => {
      m.uniforms.uTime.value = t * (hot || st.combo > 0 ? 2.2 : 1);
      m.uniforms.uLevel.value += (lv - m.uniforms.uLevel.value) * Math.min(1, dt * 14);
      m.uniforms.uBall.value = onRamp[i];
      const c = i ? PINK : CYAN;
      const on = onRamp[i] > -1 ? 1 : 0;
      this.railMats[i].color.setHex(c).multiplyScalar(0.75 + m.uniforms.uLevel.value * 0.9 + on * 0.9);
      this.portals[i].color.setHex(c).multiplyScalar(0.9 + m.uniforms.uLevel.value * 1.6 + on * 1.4);
    });
    for (const piston of this.kickPistons) (piston.material as THREE.MeshStandardMaterial).emissiveIntensity = st.kickbackLit ? 0.55 : 0.05;
  }

  update(dt: number, st: RulesStatus) {
    super.update(dt, st);
    const t = this.t;
    const hot = st.multiball || !!st.wizard;
    this.boost = Math.max(0, this.boost - dt * 0.9);
    this.dim = Math.max(0, this.dim - dt * 0.8);
    this.launchT += dt;
    this.party += ((hot ? 1 : this.boost > 0.7 ? 0.7 : 0) - this.party) * Math.min(1, dt * 4);
    const power = 1 - this.dim * 0.75;

    for (const m of this.towers) m.uniforms.uTime.value = t;
    this.streetTime.value = t;

    // 燈管：平常左青右桃，多球時兩邊輪流換色
    this.tubes.forEach((m, i) => {
      if (hot) m.color.setHSL((t * 0.35 + i * 0.5) % 1, 1, 0.5).multiplyScalar(1.15);
      else m.color.setHex(i ? PINK : CYAN).multiplyScalar((1.05 + this.boost * 1.2) * power);
    });
    this.sign.forEach((s, i) => {
      let k = power * (1 + this.boost * 0.6);
      if (hot) k *= Math.sin(t * 9 - i * 0.8) > 0 ? 1.2 : 0.3;
      else if (i === 2 && Math.sin(t * 0.7) > 0.93) k *= Math.sin(t * 47) > 0 ? 1 : 0.35; // 有點老舊的 O
      s.mat.color.copy(s.base).multiplyScalar(k);
    });
    this.ambient.forEach((a, i) => (a.light.intensity = a.base * power * (1 + this.boost * 0.4 + (hot ? 0.3 * Math.sin(t * 7 + i * 2) : 0))));
    this.impact.forEach((f) => {
      f.life = Math.max(0, f.life - dt * 5);
      f.light.intensity = f.life * f.life * 26;
    });

    // 跑馬燈泡
    const n = this.bulbs.count;
    const step = st.gameOver ? 5 : hot ? 22 : 9;
    for (let i = 0; i < n; i++) {
      const phase = ((((i - t * step) % 6) + 6) % 6) / 6;
      let v = phase < 0.2 ? 1.9 : phase < 0.4 ? 0.45 : 0.1;
      if (this.boost > 0.05) v += this.boost * 1.6 * (Math.sin(t * 30 + i * 1.7) > 0 ? 1 : 0);
      if (this.launchT < 0.7) {
        const d = Math.abs(1 - i / n - this.launchT / 0.7);
        v += Math.max(0, 1 - d * 9) * 2.6;
      }
      this.bulbs.setColorAt(i, this.col.setHex(0xffb347).multiplyScalar(v * power));
    }
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;

    for (const s of this.shocks) {
      if (s.life <= 0) continue;
      s.life -= dt * 3.4;
      if (s.life <= 0) {
        s.mesh.visible = false;
        continue;
      }
      const k = 1 - s.life;
      s.mesh.scale.setScalar(s.size * (0.35 + (1 - s.life * s.life) * 1.1));
      s.mat.color.setHex(s.mat.userData.c as number).multiplyScalar(s.life * (1 - k * 0.4) * 1.3);
    }

    this.spots.forEach((s, i) => {
      s.mesh.visible = this.party > 0.02;
      if (!s.mesh.visible) return;
      s.mesh.position.x = -0.6 + Math.sin(t * (0.9 + i * 0.17) + i * 1.7) * 4.2;
      s.mesh.position.z = -0.5 + Math.cos(t * (0.7 + i * 0.13) + i * 2.3) * 8;
      s.mat.color.setHex(i % 2 ? PINK : CYAN).multiplyScalar(this.party * 0.24);
    });
  }

  protected updateSparks(dt: number) {
    for (let i = 0; i < SPARKS; i++) {
      const p = this.sparkData[i];
      if (!p.on) continue;
      p.life += dt;
      if (p.life >= p.max) {
        p.on = false;
        this.sparkMesh.setMatrixAt(i, this.m4.makeScale(0, 0, 0));
        continue;
      }
      const drag = Math.pow(0.35, dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy -= 20 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.05) {
        p.y = 0.05;
        p.vy = Math.abs(p.vy) * 0.45;
      }
      const r = 1 - p.life / p.max;
      this.dir.set(p.vx, p.vy, p.vz);
      const sp = this.dir.length() || 1;
      this.quat.setFromUnitVectors(this.scl.set(0, 0, 1), this.dir.multiplyScalar(1 / sp));
      this.m4.compose(this.pos.set(p.x, p.y, p.z), this.quat, this.scl.set(0.5 + r * 0.7, 0.5 + r * 0.7, 0.4 + Math.min(2.2, sp * 0.13)));
      this.sparkMesh.setMatrixAt(i, this.m4);
      this.sparkMesh.setColorAt(i, this.col.copy(p.c).multiplyScalar(r));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  // ================================================================ 引擎掛勾
  /** 夜城的反射環境：黑底加幾條霓虹燈管，球和鍍鉻才會有漂亮的亮線 */
  createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
    return this.makeEnv(renderer, 0x05040f, 0x1a1338, 1);
  }

  private makeBallEnv(): THREE.Texture {
    return this.makeEnv(this.renderer, 0x8d9cc8, 0x2a2350, 0.75);
  }

  private makeEnv(renderer: THREE.WebGLRenderer, back: number, ground: number, gain: number): THREE.Texture {
    const s = new THREE.Scene();
    s.background = new THREE.Color(back);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const put = (c: number, k: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hdr(c, k * gain) }));
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      s.add(m);
    };
    put(0xe8efff, 7, 0, 9, -1, 7, 0.2, 2.4);
    put(0xbcd0ff, 2.2, 0, 9, 5, 9, 0.2, 1.2);
    put(CYAN, 7, -9, 3, 0, 0.3, 1.4, 14);
    put(PINK, 7, 9, 3, 0, 0.3, 1.4, 14);
    put(AMBER, 3.5, 0, 2, 10, 9, 0.8, 0.3);
    put(PINK, 4, -2.5, 3.5, -10, 4, 1.2, 0.3);
    put(CYAN, 4, 3, 3.5, -10, 4, 1.2, 0.3);
    put(ground, 1, 0, -6, 0, 40, 0.2, 40);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(s, 0.012);
    const env = rt.texture;
    env.addEventListener('dispose', () => rt.dispose());
    pmrem.dispose();
    s.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose());
    geo.dispose();
    return env;
  }

  setLevel(level: QualityLevel) {
    super.setLevel(level);
    this.level = level;
    if (this.wet) this.wet.visible = level === 'high';
    this.dropComposer();
    // 低畫質省掉兩盞撞擊閃燈
    this.impact.forEach((f) => (f.light.visible = level !== 'low'));
    if (level === 'low') return;
    // 高、中畫質：霓虹光暈
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: level === 'high' ? 4 : 2 });
    const composer = new EffectComposer(this.renderer, target);
    const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.62, 0.55, 0.82);
    const setBloom = bloom.setSize.bind(bloom);
    const k = level === 'high' ? 0.5 : 0.32;
    bloom.setSize = (w: number, h: number) => setBloom(Math.max(64, w * k), Math.max(64, h * k));
    composer.addPass(new RenderPass(this.scene, new THREE.PerspectiveCamera()));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    this.composer = composer;
    this.composerTarget = target;
    this.bloom = bloom;
    this.setSize(this.size.w, this.size.h, this.size.pr);
  }

  setSize(w: number, h: number, pixelRatio: number) {
    this.size = { w, h, pr: pixelRatio };
    if (this.composer) {
      this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(w, h);
    }
    if (this.level === 'high') this.wet?.getRenderTarget().setSize(Math.max(64, Math.round(w * pixelRatio * 0.5)), Math.max(64, Math.round(h * pixelRatio * 0.5)));
  }

  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    if (!this.composer) {
      renderer.render(this.scene, camera);
      return;
    }
    (this.composer.passes[0] as RenderPass).camera = camera;
    this.composer.render();
  }

  private dropComposer() {
    if (!this.composer) return;
    this.composer.passes.forEach((p) => p.dispose());
    this.composer.dispose();
    this.composerTarget?.dispose();
    this.bloom = null;
    this.composer = null;
    this.composerTarget = null;
  }

  dispose() {
    this.dropComposer();
    this.wet?.dispose();
    this.scene.traverse((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose());
    super.dispose();
    this.ballEnv?.dispose();
  }
}
