import * as THREE from 'three';
import type { TableDef, InsertDef } from '../tables/types';
import { BALL_RADIUS, PLUNGER_SPAWN, PLUNGER_REST_Z, type Simulation, type FxEvent } from '../sim/Simulation';
import type { RulesStatus } from '../rules/Rules';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { levelSettings, type QualityLevel } from '../quality';
import { createPlayfieldTexture, textTexture, FLOOR } from './playfield';

// 依檯面資料蓋出 3D 場景，每一幀讀物理與規則的狀態來更新畫面。

const SPARK_POOL = 140;

export interface InsertObj {
  def: InsertDef;
  mat: THREE.MeshBasicMaterial;
  base: THREE.Color;
}

interface Spark {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
}

export class TableRenderer {
  readonly scene = new THREE.Scene();
  protected def: TableDef;
  protected sim: Simulation;
  protected balls: THREE.Mesh[] = [];
  protected flippers: THREE.Group[] = [];
  protected bumpers: Array<{ group: THREE.Group; core: THREE.MeshStandardMaterial; ring: THREE.Mesh; ringMat: THREE.MeshBasicMaterial; light: THREE.PointLight }> = [];
  protected slings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
  protected drops: THREE.Mesh[][] = [];
  protected spinners: THREE.Group[] = [];
  protected saucerRims: THREE.MeshBasicMaterial[] = [];
  protected magnets: Array<{ glow: THREE.MeshBasicMaterial; ring: THREE.Mesh }> = [];
  protected rampGlow: THREE.MeshStandardMaterial[] = [];
  protected lanes: InsertObj[] = [];
  protected inserts = new Map<string, InsertObj>();
  protected neonTubes: Array<{ core: THREE.MeshStandardMaterial; halo: THREE.MeshBasicMaterial; light: THREE.PointLight }> = [];
  protected gateMat!: THREE.MeshStandardMaterial;
  protected plunger = new THREE.Group();
  protected kickPistons: THREE.Mesh[] = [];
  protected sparks: Spark[] = [];
  protected popups: Array<{ sprite: THREE.Sprite; canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; life: number }> = [];
  protected textures: THREE.Texture[] = [];
  protected t = 0;
  protected tmpV = new THREE.Vector3();
  shake = 0;
  protected keyLight!: THREE.DirectionalLight;

  constructor(def: TableDef, sim: Simulation) {
    this.def = def;
    this.sim = sim;
  }

  /** 蓋出整個場景（建構後呼叫一次） */
  build(renderer: THREE.WebGLRenderer, lowQuality: boolean) {
    const def = this.def;
    const scene = this.scene;
    const th = def.theme;
    scene.background = new THREE.Color(th.sky);
    scene.fog = new THREE.FogExp2(th.sky, 0.014);

    // 燈光
    scene.add(new THREE.HemisphereLight(0x7898ff, 0x16122e, 0.75));
    const key = new THREE.DirectionalLight(0xfff6ea, 1.3);
    key.position.set(7, 26, 11);
    key.castShadow = !lowQuality;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { near: 5, far: 55, left: -10, right: 10, top: 16, bottom: -16 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    key.shadow.camera.updateProjectionMatrix();
    scene.add(key);
    this.keyLight = key;
    const top = new THREE.PointLight(th.neonA, 1.3, 28);
    top.position.set(-1.5, 5.5, -7.5);
    scene.add(top);
    const bottom = new THREE.PointLight(th.neonB, 1.1, 24);
    bottom.position.set(-0.6, 4.5, 8.5);
    scene.add(bottom);

    // 檯面與機台
    const tex = createPlayfieldTexture(def, renderer.capabilities.getMaxAnisotropy());
    this.textures.push(tex);
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(FLOOR.w, 0.5, FLOOR.d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.36, metalness: 0.28 })
    );
    floor.position.set(0, -0.25, FLOOR.z0 + FLOOR.d / 2);
    floor.receiveShadow = true;
    scene.add(floor);
    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(13.8, 1.4, 25.6),
      new THREE.MeshStandardMaterial({ color: 0x16192c, roughness: 0.55, metalness: 0.45 })
    );
    cabinet.position.set(0, -0.95, FLOOR.z0 + FLOOR.d / 2);
    scene.add(cabinet);

    this.buildWalls();
    this.buildArchAndTubes();
    this.gateMat = new THREE.MeshStandardMaterial({ color: th.neonA, emissive: th.neonA, emissiveIntensity: 0.7, transparent: true, opacity: 0.2 });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 3.8), this.gateMat);
    gate.position.set(4.65, 0.55, -7.85);
    scene.add(gate);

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
    this.buildPopups();
  }

  protected buildPopups() {
    for (let i = 0; i < 10; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.textures.push(tex);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
      sprite.scale.set(3.2, 0.8, 1);
      sprite.visible = false;
      sprite.renderOrder = 10;
      this.scene.add(sprite);
      this.popups.push({ sprite, canvas, tex, life: 0 });
    }
  }

  protected showPopup(x: number, z: number, text: string, color: number) {
    const p = this.popups.find((q) => q.life <= 0) ?? this.popups.reduce((a, b) => (a.life < b.life ? a : b));
    const ctx = p.canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = 'bold 84px "Chakra Petch", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10, 4, 24, 0.9)';
    ctx.strokeText(text, 256, 66);
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
    ctx.fillText(text, 256, 66);
    p.tex.needsUpdate = true;
    p.sprite.position.set(Math.max(-4.5, Math.min(3.5, x)), 1.8, z);
    p.sprite.visible = true;
    (p.sprite.material as THREE.SpriteMaterial).opacity = 1;
    p.life = 1.1;
  }

  // ---------------------------------------------------------------- 建構
  protected buildWalls() {
    const th = this.def.theme;
    const wallMat = new THREE.MeshStandardMaterial({ color: th.wall, roughness: 0.28, metalness: 0.65 });
    const guideMat = new THREE.MeshStandardMaterial({ color: th.guide, emissive: 0x0d214f, roughness: 0.25, metalness: 0.65 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0xdfe6ff, emissive: th.neonB, emissiveIntensity: 0.25, roughness: 0.2, metalness: 0.8 });
    const edgeMat = new THREE.MeshBasicMaterial({ color: th.neonB, transparent: true, opacity: 0.75 });
    for (const w of this.def.walls) {
      const dx = w.b[0] - w.a[0];
      const dz = w.b[1] - w.a[1];
      const len = Math.hypot(dx, dz);
      const t = w.t ?? 0.2;
      const h = w.h ?? 1.1;
      const kind = w.kind ?? 'wall';
      const mat = kind === 'wall' ? wallMat : kind === 'post' ? postMat : guideMat;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len + t * 0.5, kind === 'post' ? 0.7 : h, t), mat);
      mesh.position.set((w.a[0] + w.b[0]) / 2, (kind === 'post' ? 0.7 : h) / 2, (w.a[1] + w.b[1]) / 2);
      mesh.rotation.y = Math.atan2(-dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      if (kind === 'guide') {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(len + t * 0.5, 0.05, 0.07), edgeMat);
        edge.position.set(mesh.position.x, h + 0.03, mesh.position.z);
        edge.rotation.y = mesh.rotation.y;
        this.scene.add(edge);
      }
    }
  }

  protected buildArchAndTubes() {
    const th = this.def.theme;
    const a = this.def.arch;
    const wallMat = new THREE.MeshStandardMaterial({ color: th.wall, roughness: 0.28, metalness: 0.65 });
    for (let i = 0; i < a.segments; i++) {
      const ang = ((i + 0.5) / a.segments) * Math.PI;
      const rm = a.r + a.thick / 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, a.thick), wallMat);
      m.position.set(a.cx + Math.cos(ang) * rm, 0.625, a.cz - Math.sin(ang) * rm);
      m.rotation.y = ang - Math.PI / 2;
      m.castShadow = true;
      this.scene.add(m);
    }
    const archNeon = new THREE.Mesh(
      new THREE.TorusGeometry(a.r + 0.05, 0.07, 10, 48, Math.PI),
      new THREE.MeshStandardMaterial({ color: th.neonB, emissive: th.neonB, emissiveIntensity: 0.8, roughness: 0.2, metalness: 0.4 })
    );
    archNeon.rotation.x = Math.PI / 2;
    archNeon.rotation.z = Math.PI;
    archNeon.position.set(a.cx, 1.28, a.cz);
    this.scene.add(archNeon);

    for (const x of [-6.12, 6.12]) {
      const g = new THREE.Group();
      g.position.set(x, 1.38, 2.75);
      const core = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: th.neonB, emissiveIntensity: 1.6, roughness: 0.12 });
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 17.1, 12), core);
      c.rotation.x = Math.PI / 2;
      g.add(c);
      const halo = new THREE.MeshBasicMaterial({ color: th.neonB, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
      const hm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 17.25, 12), halo);
      hm.rotation.x = Math.PI / 2;
      g.add(hm);
      const light = new THREE.PointLight(th.neonB, 0.8, 15);
      light.position.set(x < 0 ? 0.6 : -0.6, 0.6, 0);
      g.add(light);
      this.scene.add(g);
      this.neonTubes.push({ core, halo, light });
    }
  }

  protected buildBumpers() {
    for (const b of this.def.bumpers) {
      const group = new THREE.Group();
      group.position.set(b.x, 0, b.z);
      const core = new THREE.MeshStandardMaterial({ color: b.color, emissive: b.neon, emissiveIntensity: 0.45, roughness: 0.35, metalness: 0.35 });
      const cm = new THREE.Mesh(new THREE.CylinderGeometry(b.r, b.r * 1.05, 0.85, 28), core);
      cm.position.y = 0.45;
      cm.castShadow = true;
      group.add(cm);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(b.r * 0.68, b.r * 0.78, 0.22, 24),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: b.neon, emissiveIntensity: 0.3, metalness: 0.82, roughness: 0.16 })
      );
      cap.position.y = 0.96;
      group.add(cap);
      const rb = new THREE.Mesh(new THREE.TorusGeometry(b.r * 1.02, 0.055, 10, 28), new THREE.MeshStandardMaterial({ color: 0xd9e4ff, metalness: 0.88, roughness: 0.2 }));
      rb.rotation.x = Math.PI / 2;
      rb.position.y = 0.06;
      group.add(rb);
      const ringMat = new THREE.MeshBasicMaterial({ color: b.neon, transparent: true, opacity: 0, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(b.r * 0.95, b.r * 1.25, 32), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      group.add(ring);
      const light = new THREE.PointLight(b.neon, 0, 7.5);
      light.position.set(0, 1.5, 0);
      group.add(light);
      this.scene.add(group);
      this.bumpers.push({ group, core, ring, ringMat, light });
    }
  }

  protected buildSlings() {
    for (const s of this.def.slings) {
      const dx = s.b[0] - s.a[0];
      const dz = s.b[1] - s.a[1];
      const len = Math.hypot(dx, dz);
      // 彈弓本體（三角塑膠）
      const shape = new THREE.Shape();
      const back: [number, number][] = [s.a, s.b];
      // 三角形第三點：沿反法線
      const cx = (s.a[0] + s.b[0]) / 2 - s.n[0] * 0.55;
      const cz = (s.a[1] + s.b[1]) / 2 - s.n[1] * 0.55;
      shape.moveTo(back[0][0], -back[0][1]);
      shape.lineTo(back[1][0], -back[1][1]);
      shape.lineTo(cx, -cz);
      shape.closePath();
      const body = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false }),
        new THREE.MeshStandardMaterial({ color: this.def.theme.neonA, emissive: this.def.theme.neonA, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.2 })
      );
      body.rotation.x = -Math.PI / 2;
      this.scene.add(body);
      // 橡皮條
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.6 });
      const rub = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.12), mat);
      rub.position.set((s.a[0] + s.b[0]) / 2 + s.n[0] * 0.08, 0.35, (s.a[1] + s.b[1]) / 2 + s.n[1] * 0.08);
      rub.rotation.y = Math.atan2(-dz, dx);
      this.scene.add(rub);
      this.slings.push({ mesh: rub, mat });
    }
  }

  protected buildFlippers() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xff7b00, emissive: 0x702200, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.32 });
    const cap = new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffaa00, emissiveIntensity: 0.35, roughness: 0.18, metalness: 0.72 });
    for (const f of this.def.flippers) {
      const g = new THREE.Group();
      const thick = f.len > 2 ? 0.44 : 0.38;
      const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.88, 20), cap);
      pc.castShadow = true;
      g.add(pc);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(f.len, 0.82, thick), mat);
      blade.position.x = f.dir * (f.len / 2 - 0.15);
      blade.castShadow = true;
      g.add(blade);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(thick / 2, thick / 2, 0.82, 16), mat);
      tip.position.x = f.dir * (f.len - 0.15);
      g.add(tip);
      g.position.set(f.pivot[0], 0.5, f.pivot[1]);
      this.scene.add(g);
      this.flippers.push(g);
    }
  }

  protected buildDrops() {
    for (const bank of this.def.dropBanks) {
      const list: THREE.Mesh[] = [];
      for (const t of bank.targets) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff7b00, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.3 });
        const m = new THREE.Mesh(new THREE.BoxGeometry(bank.width, 0.9, 0.24), mat);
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
    const postMat = new THREE.MeshStandardMaterial({ color: 0xc8d6e5, metalness: 0.9, roughness: 0.2 });
    for (const s of this.def.spinners) {
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8), postMat);
        post.position.set(s.x + sx * s.width / 2, 0.55, s.z);
        this.scene.add(post);
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, s.width, 8), postMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(s.x, 1.05, s.z);
      this.scene.add(bar);
      const g = new THREE.Group();
      g.position.set(s.x, 1.05, s.z);
      const tex = textTexture('SPIN', '#1a0b2e', 256, 'bold 90px "Chakra Petch", Impact, sans-serif');
      this.textures.push(tex);
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(1.2, s.width * 0.8), 0.55),
        new THREE.MeshStandardMaterial({ color: 0xffd166, map: tex, emissive: 0x553300, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide })
      );
      plate.position.y = -0.3;
      g.add(plate);
      this.scene.add(g);
      this.spinners.push(g);
    }
  }

  protected buildSaucers() {
    for (const s of this.def.saucers) {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28), new THREE.MeshBasicMaterial({ color: 0x020205 }));
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(s.x, 0.012, s.z);
      this.scene.add(hole);
      const rimMat = new THREE.MeshBasicMaterial({ color: this.def.theme.accent, transparent: true, opacity: 0.6 });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.07, 8, 32), rimMat);
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(s.x, 0.05, s.z);
      this.scene.add(rim);
      this.saucerRims.push(rimMat);
    }
  }

  protected buildMagnets() {
    for (const m of this.def.magnets) {
      const disk = new THREE.Mesh(
        new THREE.CylinderGeometry(m.r * 0.75, m.r * 0.75, 0.04, 32),
        new THREE.MeshStandardMaterial({ color: 0x5b6378, metalness: 0.9, roughness: 0.25 })
      );
      disk.position.set(m.x, 0.02, m.z);
      this.scene.add(disk);
      const glow = new THREE.MeshBasicMaterial({ color: 0xff6bff, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(m.r * 0.5, m.r * 0.95, 40), glow);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(m.x, 0.05, m.z);
      this.scene.add(ring);
      for (let k = 1; k <= 3; k++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(m.r * 0.2 * k, 0.025, 6, 32), new THREE.MeshStandardMaterial({ color: 0xd08a3a, metalness: 0.9, roughness: 0.3 }));
        coil.rotation.x = -Math.PI / 2;
        coil.position.set(m.x, 0.05, m.z);
        this.scene.add(coil);
      }
      this.magnets.push({ glow, ring });
    }
  }

  protected buildKickbacks() {
    for (const k of this.def.kickbacks) {
      const piston = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.5, 16),
        new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00f5d4, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3 })
      );
      piston.rotation.x = Math.PI / 2;
      piston.position.set(k.px, 0.4, k.z1 + 0.35);
      this.scene.add(piston);
      this.kickPistons.push(piston);
    }
  }

  protected buildRamps() {
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe8eefc, metalness: 0.95, roughness: 0.15 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x8d99ae, metalness: 0.85, roughness: 0.3 });
    const up = new THREE.Vector3(0, 1, 0);
    this.def.ramps.forEach((r, ri) => {
      const path = this.sim.ramps[ri];
      const pts = path.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      const n = pts.length;
      const rails: THREE.Vector3[][] = [[], [], [], []];
      const ribbonL: THREE.Vector3[] = [];
      const ribbonR: THREE.Vector3[] = [];
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(n - 1, i + 1)];
        const tan = b.clone().sub(a).normalize();
        const side = new THREE.Vector3().crossVectors(tan, up).normalize();
        const p = pts[i];
        // 第一小段是檯面上的入口，不畫上方護欄
        rails[0].push(p.clone().addScaledVector(side, 0.5).addScaledVector(up, 0.12));
        rails[1].push(p.clone().addScaledVector(side, -0.5).addScaledVector(up, 0.12));
        rails[2].push(p.clone().addScaledVector(side, 0.26).addScaledVector(up, -0.4));
        rails[3].push(p.clone().addScaledVector(side, -0.26).addScaledVector(up, -0.4));
        ribbonL.push(p.clone().addScaledVector(side, 0.46).addScaledVector(up, -0.43));
        ribbonR.push(p.clone().addScaledVector(side, -0.46).addScaledVector(up, -0.43));
      }
      for (const rail of rails) {
        const curve = new THREE.CatmullRomCurve3(rail);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, n * 2, 0.045, 6, false), chrome);
        tube.castShadow = true;
        this.scene.add(tube);
      }
      // 半透明的坡道底板
      const pos: number[] = [];
      for (let i = 0; i < n - 1; i++) {
        const l0 = ribbonL[i], r0 = ribbonR[i], l1 = ribbonL[i + 1], r1 = ribbonR[i + 1];
        pos.push(l0.x, Math.max(0.01, l0.y), l0.z, r0.x, Math.max(0.01, r0.y), r0.z, l1.x, Math.max(0.01, l1.y), l1.z);
        pos.push(r0.x, Math.max(0.01, r0.y), r0.z, r1.x, Math.max(0.01, r1.y), r1.z, l1.x, Math.max(0.01, l1.y), l1.z);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      const glowMat = new THREE.MeshStandardMaterial({ color: r.color, emissive: r.color, emissiveIntensity: 0.35, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false });
      this.scene.add(new THREE.Mesh(geo, glowMat));
      this.rampGlow.push(glowMat);
      // 支柱
      for (let i = 6; i < n; i += 10) {
        const p = pts[i];
        if (p.y < 1.0) continue;
        const h = p.y - 0.43;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 6), postMat);
        post.position.set(p.x, h / 2, p.z);
        this.scene.add(post);
      }
    });
  }

  protected insertGeometry(d: InsertDef): THREE.BufferGeometry {
    const s = d.size;
    if (d.shape === 'circle') return new THREE.CircleGeometry(s, 24);
    if (d.shape === 'diamond') return new THREE.CircleGeometry(s, 4);
    if (d.shape === 'text') return new THREE.PlaneGeometry(s * 2.6, s);
    const shape = new THREE.Shape();
    shape.moveTo(0, s);
    shape.lineTo(s * 0.75, -s * 0.1);
    shape.lineTo(s * 0.28, -s * 0.1);
    shape.lineTo(s * 0.28, -s * 0.8);
    shape.lineTo(-s * 0.28, -s * 0.8);
    shape.lineTo(-s * 0.28, -s * 0.1);
    shape.lineTo(-s * 0.75, -s * 0.1);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }

  protected makeInsert(d: InsertDef): InsertObj {
    const base = new THREE.Color(d.color);
    let map: THREE.Texture | null = null;
    if (d.text) {
      map = textTexture(d.text, '#ffffff', 128);
      this.textures.push(map);
    }
    const mat = new THREE.MeshBasicMaterial({ color: base.clone(), transparent: true, opacity: 0.3, depthWrite: false, map: d.shape === 'text' ? map : null });
    const mesh = new THREE.Mesh(this.insertGeometry(d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = d.rot ?? 0;
    mesh.position.set(d.x, 0.015, d.z);
    this.scene.add(mesh);
    if (d.text && d.shape !== 'text' && map) {
      const label = new THREE.Mesh(new THREE.PlaneGeometry(d.size * 1.3, d.size * 1.3), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: 0x1a0b2e }));
      label.rotation.x = -Math.PI / 2;
      label.position.set(d.x, 0.02, d.z);
      this.scene.add(label);
    }
    return { def: d, mat, base };
  }

  protected buildInserts() {
    for (const d of this.def.inserts) this.inserts.set(d.id, this.makeInsert(d));
    for (const r of this.def.rollovers) {
      this.lanes.push(this.makeInsert({ id: r.id, x: r.x, z: r.z, size: 0.36, shape: 'circle', color: this.def.theme.neonA, text: r.label }));
    }
  }

  /** 畫質切換：開關影子、調影子解析度 */
  setShadows(on: boolean, mapSize = 2048) {
    const key = this.keyLight;
    if (key.castShadow === on && key.shadow.mapSize.x === mapSize) return;
    key.castShadow = on;
    if (key.shadow.mapSize.x !== mapSize) {
      key.shadow.mapSize.set(mapSize, mapSize);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m) return;
      (Array.isArray(m) ? m : [m]).forEach((mm) => (mm.needsUpdate = true));
    });
  }

  protected buildBackSign() {
    const tex = textTexture(this.def.nameEn, '#ffffff', 256, 'bold 120px "Chakra Petch", Impact, sans-serif');
    this.textures.push(tex);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 2.2),
      new THREE.MeshBasicMaterial({ map: tex, color: this.def.theme.neonA, transparent: true, depthWrite: false })
    );
    sign.position.set(0, 2.2, -12.6);
    sign.rotation.x = -0.35;
    this.scene.add(sign);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 3),
      new THREE.MeshBasicMaterial({ color: this.def.theme.neonA, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.set(0, 2.2, -12.7);
    glow.rotation.x = -0.35;
    this.scene.add(glow);
  }

  protected buildPlunger() {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.45, 20), new THREE.MeshStandardMaterial({ color: 0xff5e57, emissive: 0x7a1212, roughness: 0.35, metalness: 0.4 }));
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.42, 0);
    this.plunger.add(head);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 12), new THREE.MeshStandardMaterial({ color: 0xc8d6e5, metalness: 0.88, roughness: 0.22 }));
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0, 0.42, 0.85);
    this.plunger.add(rod);
    this.plunger.position.set(PLUNGER_SPAWN.x, 0, PLUNGER_REST_Z);
    this.scene.add(this.plunger);
  }

  protected buildBalls() {
    const geo = new THREE.SphereGeometry(BALL_RADIUS, 28, 28);
    const mat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, metalness: 0.96, roughness: 0.1 });
    for (let i = 0; i < this.sim.balls.length; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.visible = false;
      this.scene.add(m);
      this.balls.push(m);
    }
  }

  protected buildSparks() {
    const geo = new THREE.BoxGeometry(0.065, 0.065, 0.28);
    for (let i = 0; i < SPARK_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparks.push({ mesh, mat, active: false, vx: 0, vy: 0, vz: 0, life: 0, max: 0.4 });
    }
  }

  protected spawnSparks(x: number, z: number, nx: number, nz: number, color: number, count = 24) {
    let n = 0;
    for (const p of this.sparks) {
      if (n >= count) break;
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.max = 0.28 + Math.random() * 0.26;
      p.mesh.visible = true;
      p.mesh.position.set(x, 0.5, z);
      const a = (Math.random() - 0.5) * 2.2;
      const dx = nx * Math.cos(a) - nz * Math.sin(a);
      const dz = nx * Math.sin(a) + nz * Math.cos(a);
      const sp = 7.5 + Math.random() * 11.5;
      p.vx = dx * sp;
      p.vy = 2.5 + Math.random() * 6.5;
      p.vz = dz * sp;
      p.mat.color.setHex(n % 3 === 0 ? 0xffffff : n % 3 === 1 ? 0xffbe0b : color);
      p.mat.opacity = 1;
      n++;
    }
  }

  // ---------------------------------------------------------------- 每幀更新
  handleFx(fx: FxEvent) {
    if (fx.kind === 'popup') this.showPopup(fx.x ?? 0, fx.z ?? 0, fx.name ?? '', fx.color ?? 0xffd166);
    else if (fx.kind === 'spark') this.spawnSparks(fx.x ?? 0, fx.z ?? 0, fx.nx ?? 0, fx.nz ?? -1, fx.color ?? 0xffffff);
    else if (fx.kind === 'shake') this.shake = Math.max(this.shake, fx.amount ?? 0.1);
  }

  protected setInsert(obj: InsertObj | undefined, level: number) {
    if (!obj) return;
    obj.mat.opacity = 0.22 + level * 0.78;
    obj.mat.color.copy(obj.base).multiplyScalar(0.55 + level * 0.9);
  }

  protected blink(hz: number) {
    return Math.sin(this.t * Math.PI * 2 * hz) > 0 ? 1 : 0.15;
  }

  update(dt: number, st: RulesStatus) {
    this.t += dt;
    this.updateMechs(dt, st);
    this.updateLamps(st);
    this.gateMat.opacity = this.sim.gateClosed ? 0.7 : 0.16;
    const pz = PLUNGER_REST_Z + this.sim.plungerCharge * 1.35;
    this.plunger.position.z += (pz - this.plunger.position.z) * Math.min(1, dt * 22);
    this.updatePopups(dt);
    this.updateSparks(dt);
  }

  /** 球、擋板、凸塊、標靶等會動的東西 */
  protected updateMechs(_dt: number, st: RulesStatus) {
    const t = this.t;
    const sim = this.sim;
    const blink = (hz: number) => this.blink(hz);

    sim.balls.forEach((b, i) => {
      const m = this.balls[i];
      const show = b.state !== 'idle' && b.state !== 'locked';
      m.visible = show;
      if (!show) return;
      m.position.set(b.x, b.y, b.z);
      if (b.inWorld) {
        const q = b.body.quaternion;
        m.quaternion.set(q.x, q.y, q.z, q.w);
      } else {
        m.rotation.x = b.spin;
      }
    });

    sim.flippers.forEach((f, i) => {
      const g = this.flippers[i];
      g.rotation.y = f.angle;
    });

    // 霓虹燈管循環變色
    const h1 = (t * 0.065) % 1;
    const h2 = (t * 0.065 + 0.38) % 1;
    [h1, h2].forEach((h, i) => {
      const n = this.neonTubes[i];
      if (!n) return;
      n.core.emissive.setHSL(h, 1, 0.55);
      n.halo.color.setHSL(h, 1, 0.6);
      n.light.color.setHSL(h, 1, 0.6);
    });

    this.bumpers.forEach((b, i) => {
      const f = sim.bumperFlash[i];
      b.core.emissiveIntensity = 0.45 + f * 3.4;
      const s = 1 + f * 0.22;
      b.group.scale.set(s, 1 + f * 0.12, s);
      const rs = 1 + (1 - f) * 1.45;
      b.ring.scale.set(rs, rs, 1);
      b.ringMat.opacity = f * 0.85;
      b.light.intensity = f * 3.6;
    });
    this.slings.forEach((s, i) => {
      const f = sim.slingFlash[i];
      s.mat.emissiveIntensity = 0.2 + f * 2.5;
    });
    sim.drops.forEach((bank, bi) => {
      bank.forEach((d, ti) => {
        const m = this.drops[bi][ti];
        m.position.y = 0.45 - d.drop * 0.92;
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = d.down ? 0.1 : 0.6 + 0.4 * Math.sin(t * 6 + ti);
      });
    });
    this.spinners.forEach((g, i) => {
      g.rotation.x = sim.spinnerAngle[i];
    });
    this.saucerRims.forEach((m) => {
      if (st.superLit) {
        m.color.setHex(0xff2ec4);
        m.opacity = blink(5);
      } else if (st.lockLit) {
        m.color.setHex(0x7cff6b);
        m.opacity = blink(3);
      } else {
        m.color.setHex(this.def.theme.accent);
        m.opacity = 0.45;
      }
    });
    this.magnets.forEach((m, i) => {
      const active = sim.magnetActive[i] > 0;
      m.glow.opacity = active ? 0.6 + 0.4 * Math.sin(t * 40) : st.magnetArmed ? 0.35 + 0.25 * Math.sin(t * 6) : 0.08;
      m.ring.rotation.z = t * (active ? 12 : 1);
    });
    this.rampGlow.forEach((m) => {
      m.emissiveIntensity = st.multiball ? 0.5 + 0.5 * blink(4) : 0.35;
    });
    for (const piston of this.kickPistons) {
      const mat = piston.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = st.kickbackLit ? 0.9 : 0.1;
    }
  }

  /** 檯面燈號 */
  protected updateLamps(st: RulesStatus) {
    const t = this.t;
    const blink = (hz: number) => this.blink(hz);
    const ins = this.inserts;
    const rampLevel = st.multiball ? blink(4) : st.combo > 0 ? blink(6) : 0.35;
    for (const r of this.def.ramps) this.setInsert(ins.get('arrow-' + r.id), rampLevel);
    this.setInsert(ins.get('arrow-orbit'), st.multiball ? blink(4) : 0.3);
    this.setInsert(ins.get('lock-light'), st.superLit ? blink(6) : st.lockLit ? blink(2.5) : 0.1);
    this.setInsert(ins.get('lock1'), st.locks >= 1 ? 1 : 0.05);
    this.setInsert(ins.get('lock2'), st.locks >= 2 ? 1 : 0.05);
    this.setInsert(ins.get('lock3'), st.locks >= 3 ? 1 : 0.05);
    for (let k = 2; k <= 5; k++) this.setInsert(ins.get('mult' + k), st.multiplier >= k ? 1 : 0.05);
    for (const [id, obj] of ins) if (id.startsWith('kickback')) this.setInsert(obj, st.kickbackLit ? 1 : 0.05);
    this.setInsert(ins.get('save'), st.ballSave > 2 ? 1 : st.ballSave > 0 ? blink(4) : 0.05);
    this.setInsert(ins.get('magnet-light'), st.magnetArmed ? blink(2) : 0.05);
    for (const [id, obj] of ins) if (id.startsWith('bank-light')) this.setInsert(obj, !st.lockLit && !st.multiball ? blink(1.5) : 0.1);
    this.lanes.forEach((l, i) => this.setInsert(l, st.lanes[i] ? 1 : 0.08));
    if (st.wizard) {
      // 終極任務：全部燈號輪流閃
      let k = 0;
      for (const obj of this.inserts.values()) this.setInsert(obj, Math.sin(t * 12 + k++ * 0.7) > 0 ? 1 : 0.2);
      this.lanes.forEach((l, i) => this.setInsert(l, Math.sin(t * 12 + i) > 0 ? 1 : 0.2));
      this.rampGlow.forEach((m) => (m.emissiveIntensity = 0.4 + 0.6 * blink(6)));
    }
  }

  /** 得分數字往上飄 */
  protected updatePopups(dt: number) {
    for (const p of this.popups) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.sprite.position.y += dt * 1.6;
      (p.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, p.life * 2.5);
      if (p.life <= 0) p.sprite.visible = false;
    }
  }

  protected updateSparks(dt: number) {
    for (const p of this.sparks) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.max) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 18 * dt;
      p.vx *= 0.985;
      p.vz *= 0.985;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vy = Math.abs(p.vy) * 0.45;
      }
      this.tmpV.set(p.mesh.position.x + p.vx, p.mesh.position.y + p.vy, p.mesh.position.z + p.vz);
      p.mesh.lookAt(this.tmpV);
      const r = 1 - p.life / p.max;
      p.mat.opacity = r;
      const s = 0.4 + r * 0.85;
      p.mesh.scale.set(s, s, 0.7 + r * 0.9);
    }
  }

  // ---------------------------------------------------------------- 給引擎用的掛勾（新版外觀會覆寫）
  /** 反射用的環境貼圖 */
  createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(new RoomEnvironment(), 0.04);
    const env = rt.texture;
    env.addEventListener('dispose', () => rt.dispose());
    pmrem.dispose();
    return env;
  }

  setLevel(level: QualityLevel) {
    const st = levelSettings(level);
    this.setShadows(st.shadows, st.shadowMap);
  }

  setSize(_w: number, _h: number, _pixelRatio: number) {}

  /** 遊戲裡發生的聲音事件，拿來配畫面效果 */
  cue(_name: string) {}

  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    renderer.render(this.scene, camera);
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
        const mat = m.material;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      }
    });
    this.textures.forEach((t) => t.dispose());
    this.keyLight.shadow.dispose();
  }
}
