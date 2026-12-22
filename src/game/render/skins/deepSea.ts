import * as THREE from 'three';
import type { TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';
import { artCanvases, canvasTex, foggy, ground, hdr, makeRnd, neon, paintCommon, particles, pool, rgbOf, scatter, speckle, wash, xform, type Skin, type SkinArt } from './kit';

// 深海遺跡：機台沉在海底，下面是長滿海草的石柱廢墟，水面的光紋在沙地上晃。

const L = 0x00e0b8;
const R = 0x2f9dff;
const SAND = 0xffc04a;
const CORAL = 0xff5f7e;

function art(def: TableDef, width: number): SkinArt {
  const { base, glow, b, g } = artCanvases(width);
  const rnd = makeRnd(733);
  const { x0: X0, z0: Z0, w: W, d: D } = FLOOR;
  const H = -1.4;
  wash(b, Z0, Z0 + D, [[0, '#0a4a66'], [0.25, '#083a58'], [0.46, '#0a2f4e'], [0.7, '#051f38'], [1, '#031324']]);
  // 從水面射下來的光
  for (let i = 0; i < 9; i++) {
    const x = X0 + 0.4 + i * 1.45 + rnd() * 0.6;
    const w = 0.25 + rnd() * 0.7;
    const gr = g.createLinearGradient(0, Z0, 0, 2 + rnd() * 4);
    gr.addColorStop(0, `rgba(120,230,255,${0.1 + rnd() * 0.12})`);
    gr.addColorStop(1, 'rgba(120,230,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x, Z0);
    g.lineTo(x + w, Z0);
    g.lineTo(x + w * 2.4 - 1.6, 6);
    g.lineTo(x - 2.4, 6);
    g.fill();
  }
  // 沉沒的神殿：遠、近兩層柱子
  for (let layer = 0; layer < 2; layer++) {
    const c0 = layer ? '#04263c' : '#0f5670';
    const c1 = layer ? '#0a4258' : '#0c4662';
    for (let i = 0; i < (layer ? 7 : 9); i++) {
      const x = X0 + 0.3 + i * (layer ? 1.85 : 1.42) + rnd() * 0.3;
      const h = (layer ? 2.2 : 4.0) + rnd() * 2.6;
      const w = layer ? 0.72 : 0.5;
      const gr = b.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, c0);
      gr.addColorStop(0.45, c1);
      gr.addColorStop(1, c0);
      b.fillStyle = gr;
      b.fillRect(x, H - h, w, h);
      b.strokeStyle = 'rgba(0,20,34,0.45)';
      b.lineWidth = 0.035;
      for (let q = 1; q < 4; q++) {
        b.beginPath();
        b.moveTo(x + (w * q) / 4, H - h + 0.2);
        b.lineTo(x + (w * q) / 4, H);
        b.stroke();
      }
      if (rnd() < 0.7) {
        b.fillStyle = c1;
        b.fillRect(x - 0.13, H - h - 0.2, w + 0.26, 0.22);
      } else {
        b.fillStyle = c0;
        b.beginPath();
        b.moveTo(x, H - h);
        b.lineTo(x + w * 0.4, H - h - 0.4);
        b.lineTo(x + w, H - h + 0.1);
        b.fill();
      }
      // 發光的符文
      if (layer && rnd() < 0.8) for (let q = 0; q < 3; q++) neon(g, () => { g.moveTo(x + 0.22, H - h + 0.55 + q * 0.4); g.lineTo(x + 0.5, H - h + 0.55 + q * 0.4 + (q % 2 ? 0.14 : -0.1)); }, rgbOf(L), 0.03, 0.5, 0.6);
    }
  }
  // 沙地與水面光紋
  const sand = b.createLinearGradient(0, H, 0, Z0 + D);
  sand.addColorStop(0, '#0d4056');
  sand.addColorStop(0.25, '#08293f');
  sand.addColorStop(1, '#03121f');
  b.fillStyle = sand;
  b.fillRect(X0, H, W, Z0 + D - H);
  for (let i = 0; i < 34; i++) {
    const z = H + 0.2 + i * 0.39;
    b.strokeStyle = `rgba(150,220,230,${0.09 - i * 0.0018})`;
    b.lineWidth = 0.05;
    b.beginPath();
    for (let x = X0; x <= X0 + W; x += 0.3) b.lineTo(x, z + Math.sin(x * 1.7 + i * 1.1) * 0.12 + Math.sin(x * 0.6 + i) * 0.1);
    b.stroke();
  }
  speckle(b, rnd, H, 4200, 'rgba(190,240,240,0.07)', 'rgba(0,10,20,0.14)');
  // 中央漩渦
  for (let arm = 0; arm < 4; arm++) neon(g, () => {
    for (let q = 0; q <= 40; q++) {
      const a = (arm * Math.PI) / 2 + q * 0.09;
      const r = 0.25 + q * 0.052;
      g.lineTo(-0.6 + Math.cos(a) * r, 3.2 + Math.sin(a) * r * 0.82);
    }
  }, arm % 2 ? rgbOf(R) : rgbOf(L), 0.032, 0.34, 0.8);
  // 珊瑚
  const coral = (x: number, z: number, dir: number, s: number, c: string) => {
    const branch = (px: number, pz: number, a: number, l: number, d: number) => {
      const qx = px + Math.cos(a) * l;
      const qz = pz + Math.sin(a) * l;
      neon(g, () => { g.moveTo(px, pz); g.lineTo(qx, qz); }, c, 0.02 + d * 0.014, 0.24 + d * 0.07, 0.7);
      if (d > 0) for (const da of [-0.55, 0.15, 0.62]) branch(qx, qz, a + da * (0.8 + rnd() * 0.5), l * 0.72, d - 1);
    };
    branch(x, z, dir, s, 3);
  };
  coral(-5.6, 6.4, -1.0, 0.62, rgbOf(CORAL));
  coral(4.2, 6.6, -2.1, 0.6, '255,150,70');
  coral(-5.7, -0.8, -1.2, 0.45, '190,110,255');
  coral(4.3, -3.4, -2.0, 0.45, rgbOf(CORAL));
  // 小魚群
  for (let i = 0; i < 16; i++) {
    const x = -4.4 + rnd() * 3.4 + (i % 2) * 3.6;
    const z = -11.6 + rnd() * 3.2;
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,200,110' : '150,240,255'},0.42)`;
    g.beginPath();
    g.ellipse(x, z, 0.14, 0.055, 0, 0, Math.PI * 2);
    g.moveTo(x + 0.12, z);
    g.lineTo(x + 0.23, z - 0.06);
    g.lineTo(x + 0.23, z + 0.06);
    g.fill();
  }
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(180,245,255,${0.12 + rnd() * 0.2})`;
    g.lineWidth = 0.018;
    g.beginPath();
    g.arc(X0 + rnd() * W, Z0 + rnd() * D, 0.03 + rnd() * 0.09, 0, Math.PI * 2);
    g.stroke();
  }
  pool(g, -0.6, H, 4.5, '0,200,190', 0.09);
  paintCommon(b, g, def, { left: L, right: R, accent: SAND, magnet: R, plate: 'rgba(2,14,24,0.75)', lane: '#041624', stripe: 'rgba(0,224,184,0.12)' });
  return { base, glow };
}

export const deepSeaSkin: Skin = {
  left: L, right: R, accent: SAND, lane: 0x5fffe0, magnet: 0x4fb8ff,
  fog: 0x021420, hemi: [0x3fa8d8, 0x04202a, 0.55], key: 0xc8f4ff,
  lamps: [22, 26, 9], bottomLamp: 0xff7a6a,
  wall: 0x1d4a60, body: 0x0a2230, gate: L,
  flipper: { rubber: 0xff5a48, glow: 0xf02c1c, top: 0xe8b8a0, topGlow: 0xff9070 },
  drop: { color: 0xc87a28, glow: 0xff7a10 },
  trail: [0.25, 0.95, 1.15], bulb: 0x7dffe6,
  sign: [['DEEP', L], ['SEA', R], ['RUINS', SAND]],
  wet: { min: 0.2, max: 0.36, wobble: 1.5, tint: 0xc8fff4 },
  art,
  backdrop(k) {
    const floor = ground(k, -17, `
      float d1 = fbm(p * 0.09); 
      col = mix(vec3(0.006, 0.040, 0.060), vec3(0.018, 0.068, 0.085), d1);
      float a = vnoise(p * 0.95 + vec2(uTime * 0.35, uTime * 0.2)); float c2 = vnoise(p * 1.05 - vec2(uTime * 0.28, -uTime * 0.31) + 5.0);
      float ca = pow(1.0 - abs(a - c2), 9.0);
      col += vec3(0.03, 0.13, 0.14) * ca * (0.5 + uHot * 0.5);`, [30, 62]);
    const stone = foggy(k, { fogRange: [30, 62], rim: 0x0f8f86, top: 0.6, side: 0.12, glow: 'col *= 0.7 + 0.6 * vnoise(vWp.xz * 1.6 + vWp.y);' });
    const cols: THREE.Matrix4[] = [];
    const caps: THREE.Matrix4[] = [];
    const tint: THREE.Color[] = [];
    for (let i = 0; i < 74; i++) {
      // 排成幾條殘破的柱廊
      const row = i % 6;
      const side = row < 3 ? -1 : 1;
      const x = side * (9.5 + (row % 3) * 6.2) + (k.rnd() - 0.5);
      const z = -40 + Math.floor(i / 6) * 4.6 + (k.rnd() - 0.5);
      if (k.rnd() < 0.14) continue;
      const h = 3 + k.rnd() * 9;
      const lean = k.rnd() < 0.2 ? 0.25 : 0.03;
      cols.push(xform([x, -17 + h / 2, z], [(k.rnd() - 0.5) * lean, k.rnd() * 3, (k.rnd() - 0.5) * lean], [0.95, h, 0.95]));
      tint.push(new THREE.Color(0x4f8f96).multiplyScalar(0.35 + k.rnd() * 0.3));
      if (k.rnd() < 0.7) caps.push(xform([x, -17 + h + 0.2, z], [0, k.rnd() * 0.2, 0], [2.7, 0.5, 2.7]));
      if (i % 5 === 0) caps.push(xform([x, -16.8, z + 1.5], [0.2, k.rnd(), 1.4], [1, 3.4, 1]));
    }
    scatter(k, new THREE.CylinderGeometry(1, 1.08, 1, 12), stone, cols, tint);
    scatter(k, new THREE.BoxGeometry(1, 1, 1), stone, caps, caps.map(() => new THREE.Color(0x4f8f96).multiplyScalar(0.5)));
    // 發光珊瑚叢
    const coralM: THREE.Matrix4[] = [];
    const coralC: THREE.Color[] = [];
    for (let i = 0; i < 170; i++) {
      const s = k.rnd() < 0.5 ? -1 : 1;
      const cx = s * (8 + k.rnd() * 22);
      const cz = -40 + k.rnd() * 56;
      const c = [CORAL, 0xffa040, 0xb06bff, 0x20ffc8][Math.floor(k.rnd() * 4)];
      for (let j = 0; j < 5; j++) {
        coralM.push(xform([cx + (k.rnd() - 0.5) * 1.2, -16.4, cz + (k.rnd() - 0.5) * 1.2], [(k.rnd() - 0.5) * 0.9, k.rnd() * 6, (k.rnd() - 0.5) * 0.9], [0.13, 0.8 + k.rnd() * 1.3, 0.13]));
        coralC.push(hdr(c, 0.2 + k.rnd() * 0.18));
      }
    }
    scatter(k, new THREE.ConeGeometry(1, 1, 6), foggy(k, { fogRange: [30, 62], top: 1.2, side: 0.7 }), coralM, coralC);
    // 魚群：繞著機台游
    const N = 54;
    const fishGeo = new THREE.ConeGeometry(0.15, 0.62, 6);
    fishGeo.rotateX(Math.PI / 2);
    fishGeo.scale(0.6, 1.2, 1);
    const fish = new THREE.InstancedMesh(fishGeo, foggy(k, { fogRange: [30, 62], top: 1.1, side: 0.6 }), N);
    const fd = Array.from({ length: N }, (_, i) => ({ r: 11 + (i % 3) * 4 + k.rnd() * 2, y: -4 - (i % 3) * 3 - k.rnd() * 2, a: Math.floor(i / 9) * 1.05 + k.rnd() * 0.5, v: (i % 2 ? 1 : -1) * (0.1 + (i % 3) * 0.03), p: k.rnd() * 6 }));
    fd.forEach((_, i) => fish.setColorAt(i, hdr([0xffc04a, 0x6fe8ff, 0xff7a90][i % 3], 0.6)));
    fish.frustumCulled = false;
    k.scene.add(fish);
    const bubbles = particles(k, { count: 220, box: [26, -17, 4, -36, 16], hole: 7.4, rise: 1.3, sway: 0.35, size: [0.1, 0.34], colors: [0xa8f4ff, 0x6fffe8], gain: 0.42 });

    // 拱門角落：珊瑚礁與海葵
    const mats = [CORAL, 0xff9a3c, 0xa45cff, L].map((c) => new THREE.MeshStandardMaterial({ color: hdr(c, 0.5), emissive: c, emissiveIntensity: 0.55, roughness: 0.6 }));
    const rock = new THREE.MeshStandardMaterial({ color: 0x23505a, roughness: 0.9 });
    for (const s of [-1, 1]) {
      for (const [x, z, r] of [[5.5, -11.6, 1.0], [6.3, -10.2, 0.6], [4.3, -12.5, 0.65]] as const) {
        k.batch.add(rock, new THREE.IcosahedronGeometry(r, 1), xform([s * x, 0.1, z], [0, x, 0], [1, 0.6, 1]));
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const h = 0.8 + k.rnd() * 1.3;
          k.batch.add(mats[(i + (s > 0 ? 1 : 0)) % 4], new THREE.CapsuleGeometry(0.075, h, 3, 6), xform([s * x + Math.cos(a) * r * 0.55, 0.3 + h * 0.5, z + Math.sin(a) * r * 0.55], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]));
        }
      }
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const one = new THREE.Vector3(1, 1, 1);
    const v = new THREE.Vector3();
    return ({ t, hot }) => {
      floor.uniforms.uTime.value = t;
      floor.uniforms.uHot.value = hot ? 1 : 0;
      bubbles.uniforms.uTime.value = t;
      fd.forEach((f, i) => {
        const a = f.a + t * f.v;
        v.set(Math.cos(a) * f.r * 1.15, f.y + Math.sin(t + f.p) * 0.4, -4 + Math.sin(a) * f.r * 1.3);
        e.set(0, Math.atan2(-Math.sin(a) * 1.15, Math.cos(a) * 1.3) + (f.v < 0 ? Math.PI : 0) + Math.sin(t * 7 + f.p) * 0.22, 0);
        fish.setMatrixAt(i, m.compose(v, q.setFromEuler(e), one));
      });
      fish.instanceMatrix.needsUpdate = true;
    };
  },
  bumper(k, b, i, group, rims) {
    // 發光水母：半透明圓傘加裙邊
    const tex = k.own(canvasTex(256, 128, (x) => {
      x.fillStyle = '#2a2a2a';
      x.fillRect(0, 0, 256, 128);
      for (let q = 0; q < 16; q++) {
        const gr = x.createLinearGradient(0, 0, 0, 100);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)');
        gr.addColorStop(1, 'rgba(255,255,255,0.25)');
        x.fillStyle = gr;
        x.beginPath();
        x.moveTo(q * 16 + 8, 0);
        x.lineTo(q * 16 + 13, 100);
        x.lineTo(q * 16 + 3, 100);
        x.fill();
        x.fillStyle = '#fff';
        x.beginPath();
        x.arc(q * 16 + 8, 60, 3, 0, 7);
        x.fill();
      }
    }));
    const body = new THREE.MeshStandardMaterial({ color: hdr(b.neon, 0.3), emissive: b.neon, emissiveMap: tex, emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.93 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.98, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), body);
    dome.scale.y = 0.85;
    dome.position.y = 0.42;
    dome.castShadow = true;
    group.add(dome);
    // 波浪裙邊和觸手
    const geo = new THREE.CylinderGeometry(b.r * 0.98, b.r * 0.86, 0.4, 48, 3, true);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const a = Math.atan2(p.getZ(j), p.getX(j));
      const w = 1 + Math.sin(a * 12) * 0.05 * (0.5 - p.getY(j));
      p.setX(j, p.getX(j) * w);
      p.setZ(j, p.getZ(j) * w);
    }
    const veil = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hdr(b.neon, 0.6), transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    veil.position.y = 0.23;
    group.add(veil);
    const top = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.42, 0.04, 6, 32), rims);
    top.rotation.x = Math.PI / 2;
    top.position.y = 0.42 + b.r * 0.76;
    group.add(top);
    void i;
    return { body, cap: null, skirtY: 0.4, idle: 0.6 };
  }
};
