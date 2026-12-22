import * as THREE from 'three';
import type { TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';
import { artCanvases, at, canvasTex, capDisc, capTexture, foggy, ground, hdr, makeRnd, neon, paintCommon, particles, pool, rgbOf, scatter, speckle, torus, wash, xform, type Skin, type SkinArt } from './kit';

// 叢林探險：晨光裡的雨林神廟，機台懸在樹冠上方，底下有河流和螢火蟲。

const L = 0x5cf03a;
const R = 0xffc824;
const CLAY = 0xff7a2a;

function leaf(ctx: CanvasRenderingContext2D, x: number, z: number, a: number, l: number, w: number, fill: string, vein: string) {
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(a);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(l * 0.45, -w, l, 0);
  ctx.quadraticCurveTo(l * 0.45, w, 0, 0);
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = 0.022;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(l * 0.94, 0);
  for (let i = 1; i < 6; i++) for (const s of [-1, 1]) {
    ctx.moveTo((l * i) / 7, 0);
    ctx.lineTo((l * (i + 1.1)) / 7, s * w * 0.4);
  }
  ctx.stroke();
  ctx.restore();
}

function art(def: TableDef, width: number): SkinArt {
  const { base, glow, b, g } = artCanvases(width);
  const rnd = makeRnd(577);
  const { x0: X0, z0: Z0, w: W, d: D } = FLOOR;
  const H = -1.5;
  wash(b, Z0, Z0 + D, [[0, '#0b2a1c'], [0.2, '#1d4a26'], [0.38, '#5a6a24'], [0.45, '#2a4a1c'], [0.5, '#0f2a16'], [0.8, '#08190e'], [1, '#040f08']]);
  // 晨光
  pool(g, -0.2, -6.2, 5.6, '255,190,70', 0.16);
  for (let i = 0; i < 8; i++) {
    const a = 0.5 + i * 0.3;
    g.fillStyle = 'rgba(255,220,130,0.035)';
    g.beginPath();
    g.moveTo(-0.2, -9);
    g.lineTo(-0.2 + Math.cos(a) * 11, -9 + Math.sin(a) * 11);
    g.lineTo(-0.2 + Math.cos(a + 0.12) * 11, -9 + Math.sin(a + 0.12) * 11);
    g.fill();
  }
  // 神廟
  for (let i = 0; i < 8; i++) {
    const w = 7.8 - i * 0.85;
    const z = H - i * 0.72;
    const gr = b.createLinearGradient(-0.2 - w / 2, 0, -0.2 + w / 2, 0);
    gr.addColorStop(0, '#26361e');
    gr.addColorStop(0.5, '#5c6438');
    gr.addColorStop(1, '#22301c');
    b.fillStyle = gr;
    b.fillRect(-0.2 - w / 2, z - 0.72, w, 0.73);
    b.fillStyle = 'rgba(10,20,8,0.5)';
    b.fillRect(-0.2 - w / 2, z - 0.06, w, 0.06);
    b.fillStyle = 'rgba(120,190,70,0.24)';
    for (let q = 0; q < 5; q++) b.fillRect(-0.2 - w / 2 + rnd() * (w - 0.6), z - 0.72, 0.2 + rnd() * 0.5, 0.1 + rnd() * 0.14);
  }
  b.fillStyle = '#0a1408';
  b.fillRect(-0.75, H - 1.7, 1.1, 1.7);
  pool(g, -0.2, H - 0.7, 1.3, '255,140,40', 0.5);
  neon(g, () => g.rect(-0.75, H - 1.7, 1.1, 1.72), rgbOf(CLAY), 0.03, 0.55);
  // 左右瀑布（旋轉片後面）
  for (const x of [-4.6, 3.4]) {
    const gr = g.createLinearGradient(0, -9.5, 0, 0.4);
    gr.addColorStop(0, 'rgba(110,220,255,0.05)');
    gr.addColorStop(0.7, 'rgba(110,230,255,0.24)');
    gr.addColorStop(1, 'rgba(160,240,255,0)');
    g.fillStyle = gr;
    g.fillRect(x - 0.75, -9.5, 1.5, 9.9);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(190,245,255,${0.06 + rnd() * 0.14})`;
      g.fillRect(x - 0.72 + rnd() * 1.4, -9 + rnd() * 6.5, 0.03 + rnd() * 0.04, 0.8 + rnd() * 2.4);
    }
    pool(g, x, -0.4, 1.7, '120,230,255', 0.22);
  }
  // 層層樹葉框住兩側
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 34; i++) {
    const s = rnd() < 0.5 ? -1 : 1;
    const x = s < 0 ? X0 - 0.4 + rnd() * (1.7 - layer * 0.3) : 4.8 - rnd() * (1.5 - layer * 0.3);
    const z = Z0 + rnd() * D;
    const v = 1 - layer * 0.3;
    leaf(b, x, z, (s < 0 ? 0 : Math.PI) + (rnd() - 0.5) * 2, 0.9 + rnd() * 1.4, 0.2 + rnd() * 0.24, `rgba(${Math.floor(38 * v + rnd() * 24)},${Math.floor(104 * v + rnd() * 34)},${Math.floor(36 * v)},0.82)`, 'rgba(10,34,10,0.55)');
  }
  // 石板路
  for (let j = 0; j < 17; j++) for (let i = 0; i < 6; i++) {
    const z = 0.6 + j * 0.68;
    const x = -3.3 + i * 0.95 + (j % 2) * 0.46 + (rnd() - 0.5) * 0.1;
    if (x > 2.6 || rnd() < 0.12) continue;
    const v = 20 + rnd() * 18;
    b.fillStyle = `rgba(${v + 10},${v + 20},${v},0.75)`;
    b.beginPath();
    b.roundRect(x, z, 0.84, 0.58, 0.1);
    b.fill();
    b.strokeStyle = 'rgba(90,150,60,0.16)';
    b.lineWidth = 0.03;
    b.stroke();
  }
  speckle(b, rnd, H, 3600, 'rgba(190,240,150,0.05)', 'rgba(0,10,0,0.16)');
  // 太陽圖騰
  const cx = -0.6;
  const cz = 3.1;
  b.fillStyle = 'rgba(8,16,8,0.8)';
  b.beginPath();
  b.arc(cx, cz, 1.95, 0, Math.PI * 2);
  b.fill();
  for (const [r, a] of [[1.92, 0.5], [1.2, 0.5]] as const) neon(g, () => g.arc(cx, cz, r, 0, Math.PI * 2), rgbOf(R), 0.034, a);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    neon(g, () => {
      g.moveTo(cx + Math.cos(a - 0.15) * 1.26, cz + Math.sin(a - 0.15) * 1.26);
      g.quadraticCurveTo(cx + Math.cos(a - 0.05) * 1.6, cz + Math.sin(a - 0.05) * 1.6, cx + Math.cos(a + 0.1) * 1.8, cz + Math.sin(a + 0.1) * 1.8);
    }, i % 2 ? rgbOf(L) : rgbOf(R), 0.03, 0.5, 0.7);
  }
  for (const s of [-1, 1]) neon(g, () => { g.moveTo(cx + s * 0.22, cz - 0.25); g.lineTo(cx + s * 0.72, cz - 0.4); g.lineTo(cx + s * 0.6, cz - 0.05); g.closePath(); }, rgbOf(L), 0.028, 0.5, 0.7);
  neon(g, () => { g.moveTo(cx - 0.55, cz + 0.4); for (let q = 0; q <= 6; q++) g.lineTo(cx - 0.55 + q * 0.183, cz + 0.4 + (q % 2 ? 0.2 : 0)); }, rgbOf(CLAY), 0.03, 0.55, 0.7);
  // 發光的小花
  for (let i = 0; i < 24; i++) {
    const s = rnd() < 0.5;
    const x = s ? -5.7 + rnd() * 1.4 : 2.9 + rnd() * 1.5;
    const z = -0.5 + rnd() * 11;
    const c = ['255,110,190', '255,210,80', '120,255,190'][Math.floor(rnd() * 3)];
    pool(g, x, z, 0.36, c, 0.28);
    g.fillStyle = `rgba(${c},0.6)`;
    for (let q = 0; q < 5; q++) {
      const a = (q / 5) * Math.PI * 2;
      g.beginPath();
      g.ellipse(x + Math.cos(a) * 0.075, z + Math.sin(a) * 0.075, 0.06, 0.035, a, 0, 7);
      g.fill();
    }
  }
  paintCommon(b, g, def, { left: L, right: R, accent: CLAY, magnet: L, plate: 'rgba(5,14,6,0.8)', lane: '#07140a', stripe: 'rgba(255,200,40,0.12)' });
  return { base, glow };
}

export const jungleSkin: Skin = {
  left: L, right: R, accent: CLAY, lane: 0x9dff6b, magnet: L,
  fog: 0x04120a, hemi: [0xa8e08a, 0x14240c, 0.5], key: 0xfff2d0, keyPower: 1.9,
  lamps: [18, 20, 8], bottomLamp: 0xffa040,
  wall: 0x3a4a2c, body: 0x1c2412, gate: R,
  flipper: { rubber: 0xff4a24, glow: 0xd82404, top: 0xd8b080, topGlow: 0xc07030 },
  drop: { color: 0xc88430, glow: 0xff7a10 },
  trail: [0.9, 1.0, 0.45], bulb: 0xffd86a,
  sign: [['JUNGLE', L], ['QUEST', R]],
  wet: { min: 0.08, max: 0.3, wobble: 1.3, tint: 0xeaffd0 },
  env: 0x050b04,
  art,
  backdrop(k) {
    const river = ground(k, -20, `
      float bend = sin(p.y * 0.09) * 6.0 + sin(p.y * 0.21 + 1.0) * 2.5;
      float d1 = min(abs(p.x - bend + 15.0), abs(p.x - bend * 0.7 - 17.0));
      float n1 = fbm(p * 0.3);
      col = mix(vec3(0.006, 0.018, 0.008), vec3(0.018, 0.042, 0.014), n1);
      float w = 1.0 - smoothstep(3.0, 4.2, d1 + n1 * 1.4);
      float r1 = vnoise(vec2(p.x * 1.1, p.y * 0.45 - uTime * 1.3)); float r2 = vnoise(vec2(p.x * 2.2, p.y * 0.8 - uTime * 2.1));
      vec3 water = vec3(0.008, 0.07, 0.085) + vec3(0.07, 0.21, 0.2) * smoothstep(0.55, 0.9, r1 * 0.6 + r2 * 0.5);
      col = mix(col, water, w);`, [32, 66]);
    // 樹冠：一團團的葉子，頂面受光
    const crown = new THREE.IcosahedronGeometry(1, 2);
    const p = crown.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const w = 0.86 + 0.2 * Math.abs(Math.sin(x * 5.1 + z * 3.3) * Math.cos(y * 4.7 + x * 2.1));
      p.setXYZ(i, x * w, y * w * 0.72, z * w);
    }
    const list: THREE.Matrix4[] = [];
    const tint: THREE.Color[] = [];
    for (let i = 0; i < 330; i++) {
      const s = k.rnd() < 0.5 ? -1 : 1;
      const x = s * (7.5 + k.rnd() * 28);
      const z = -46 + k.rnd() * 64;
      const bend = Math.sin(z * 0.09) * 6 + Math.sin(z * 0.21 + 1) * 2.5;
      const d = Math.min(Math.abs(x - bend + 15), Math.abs(x - bend * 0.7 - 17));
      if (d < 3.4) continue;
      const r = 1.5 + k.rnd() * 2.3;
      const y = -17 + k.rnd() * 6;
      for (let j = 0; j < 2; j++) {
        list.push(xform([x + (k.rnd() - 0.5) * r, y + j * r * 0.35, z + (k.rnd() - 0.5) * r], [0, k.rnd() * 6, 0], [r * (1 - j * 0.35), r * (1 - j * 0.3), r * (1 - j * 0.35)]));
        tint.push(new THREE.Color([0x2f7a28, 0x3d8f2c, 0x5a9a30, 0x1f6a34][Math.floor(k.rnd() * 4)]).multiplyScalar(0.18 + k.rnd() * 0.18));
      }
    }
    scatter(k, crown, foggy(k, { fogRange: [32, 66], rim: 0x2c4a10, top: 1.15, side: 0.1, flat: true, glow: 'col *= 0.65 + 0.7 * vnoise(vWp.xz * 2.6 + vWp.y * 2.0);' }), list, tint);
    // 遠處的階梯神廟
    const stone = foggy(k, { fogRange: [32, 66], rim: 0x3a3a14, top: 1, side: 0.35 });
    const steps: THREE.Matrix4[] = [];
    for (const [x, z, s] of [[-19, -20, 1.2], [22, -14, 1], [-24, 6, 0.9]]) for (let i = 0; i < 6; i++) steps.push(xform([x, -20 + (i + 0.5) * 1.7 * s, z], [0, 0.4, 0], [(11 - i * 1.7) * s, 1.7 * s, (11 - i * 1.7) * s]));
    scatter(k, new THREE.BoxGeometry(1, 1, 1), stone, steps, steps.map(() => new THREE.Color(0x8a8458).multiplyScalar(0.18)));
    const flies = particles(k, { count: 240, box: [25, -16, 3, -36, 15], hole: 7.3, rise: 0.22, sway: 1.3, size: [0.13, 0.34], colors: [0xffe86a, 0xb8ff5a, 0xffc040], gain: 1.1, twinkle: 0.9 });
    // 拱門角落：大葉子和圖騰柱
    const leafGeo = () => {
      const lg = new THREE.PlaneGeometry(0.5, 1.9, 2, 7);
      const q = lg.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const u = (q.getY(i) + 0.95) / 1.9;
        q.setXYZ(i, q.getX(i) * Math.sin(Math.PI * Math.min(0.97, u * 0.9 + 0.1)) * 1.5, u * 1.7 - u * u * 0.75, u * u * 1.05 - Math.abs(q.getX(i)) * 0.25);
      }
      lg.computeVertexNormals();
      return lg;
    };
    const greens = [0x3f9a2c, 0x62b83a, 0x2c7a3a].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.12, roughness: 0.55, side: THREE.DoubleSide }));
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.8 });
    const eye = new THREE.MeshBasicMaterial({ color: hdr(CLAY, 1.6) });
    for (const s of [-1, 1]) {
      for (const [x, z, r] of [[6.2, -9.9, 0.85], [4.3, -12.5, 0.9], [6.2, -12.4, 1.15]] as const) for (let i = 0; i < 9; i++) k.batch.add(greens[i % 3], leafGeo(), xform([s * x, 0, z], [0, (i / 9) * Math.PI * 2 + x, 0], [r, r, r]), true);
      const tx = s * 5.35;
      const tz = -11.35;
      for (let i = 0; i < 3; i++) {
        k.batch.add(wood, new THREE.CylinderGeometry(0.46 - i * 0.03, 0.5 - i * 0.03, 0.72, 10), at(tx, 0.38 + i * 0.76, tz), true);
        k.batch.add(wood, new THREE.BoxGeometry(0.16, 0.3, 0.2), at(tx, 0.36 + i * 0.76, tz + 0.5));
        for (const e of [-1, 1]) k.batch.add(eye, new THREE.BoxGeometry(0.17, 0.1, 0.06), xform([tx + e * 0.21, 0.52 + i * 0.76, tz + 0.45], [0, e * 0.4, e * 0.3]));
      }
      for (const e of [-1, 1]) k.batch.add(wood, new THREE.BoxGeometry(0.9, 0.2, 0.12), xform([tx + e * 0.75, 1.95, tz], [0, 0, e * 0.35]), true);
    }
    return ({ t }) => {
      river.uniforms.uTime.value = t;
      flies.uniforms.uTime.value = t;
    };
  },
  bumper(k, b, i, group, rims) {
    if (i === 3) {
      // 巨石：刻著發光符文
      const tex = k.own(canvasTex(256, 128, (x) => {
        x.fillStyle = '#050505';
        x.fillRect(0, 0, 256, 128);
        x.strokeStyle = '#fff';
        x.lineWidth = 5;
        for (let q = 0; q < 6; q++) {
          x.save();
          x.translate(q * 43 + 20, 54);
          x.beginPath();
          x.arc(0, 0, 12, 0.4, 5.6);
          x.moveTo(0, 0);
          x.lineTo(0, 22);
          x.stroke();
          x.restore();
        }
      }));
      const body = new THREE.MeshStandardMaterial({ color: 0x7a7d6a, emissive: L, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.95, flatShading: true });
      const geo = new THREE.SphereGeometry(b.r * 1.0, 12, 9);
      const p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const w = 0.92 + 0.09 * Math.sin(p.getX(j) * 9 + p.getY(j) * 7) * Math.cos(p.getZ(j) * 8);
        p.setXYZ(j, p.getX(j) * w, p.getY(j) * w, p.getZ(j) * w);
      }
      const m = new THREE.Mesh(geo, body);
      m.position.y = 0.5;
      m.castShadow = true;
      group.add(m);
      return { body, cap: null, skirtY: 0.14, idle: 0.7 };
    }
    // 木雕大鼓：鋸齒刻紋、一圈葉子
    const tex = k.own(canvasTex(256, 64, (x) => {
      x.fillStyle = '#0c0c0c';
      x.fillRect(0, 0, 256, 64);
      x.strokeStyle = '#fff';
      x.lineWidth = 6;
      x.beginPath();
      for (let q = 0; q <= 16; q++) x.lineTo(q * 16, q % 2 ? 18 : 46);
      x.stroke();
      x.fillStyle = '#fff';
      for (let q = 0; q < 8; q++) x.fillRect(q * 32 + 12, 26, 8, 12);
    }));
    const body = new THREE.MeshStandardMaterial({ color: 0x8a5228, emissive: b.neon, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.7 });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.92, b.r * 0.8, 0.86, 28, 1, true), body);
    drum.position.y = 0.44;
    drum.castShadow = true;
    group.add(drum);
    torus(group, rims, b.r * 0.86, 0.05, 0.9);
    const cap = capDisc(k, group, b.r * 0.86, 0.89, capTexture((x) => {
      if (i === 0) {
        // 爪印
        for (const [px, pz, r] of [[0, 22, 30], [-36, -14, 14], [-13, -36, 15], [13, -36, 15], [36, -14, 14]]) {
          x.beginPath();
          x.ellipse(px, pz, r, r * 0.9, 0, 0, 7);
          x.fill();
        }
      } else if (i === 1) {
        x.moveTo(0, -66);
        x.quadraticCurveTo(58, -10, 0, 58);
        x.quadraticCurveTo(-58, -10, 0, -66);
        x.fill();
        x.strokeStyle = '#0c0c14';
        x.lineWidth = 6;
        x.beginPath();
        x.moveTo(0, -50);
        x.lineTo(0, 70);
        x.stroke();
      } else {
        x.arc(0, 0, 30, 0, 7);
        x.fill();
        for (let q = 0; q < 8; q++) {
          x.rotate(Math.PI / 4);
          x.beginPath();
          x.moveTo(-9, -40);
          x.lineTo(0, -68);
          x.lineTo(9, -40);
          x.fill();
        }
      }
    }), hdr(b.neon, 1));
    const green = new THREE.MeshStandardMaterial({ color: 0x4aa832, emissive: 0x2c7a1c, emissiveIntensity: 0.3, roughness: 0.5, side: THREE.DoubleSide });
    for (let q = 0; q < 10; q++) {
      const lg = new THREE.CircleGeometry(0.2, 8);
      lg.scale(0.62, 1.35, 1);
      const m = new THREE.Mesh(lg, green);
      const a = (q / 10) * Math.PI * 2;
      m.position.set(Math.cos(a) * b.r * 0.98, 0.8, Math.sin(a) * b.r * 0.98);
      m.rotation.set(-Math.PI / 2, 0, -a - Math.PI / 2, 'XYZ');
      group.add(m);
    }
    return { body, cap, skirtY: 0.16 };
  }
};
