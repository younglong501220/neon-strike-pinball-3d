import * as THREE from 'three';
import type { TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';
import { artCanvases, at, canvasTex, foggy, ground, hdr, makeRnd, neon, paintCommon, particles, pool, rgbOf, scatter, speckle, wash, xform, type Skin, type SkinArt } from './kit';

// 熔岩神殿：黑色玄武岩檯面裂著熔岩縫，機台架在流動的熔岩湖上方。

const L = 0xff4a12;
const R = 0xffa800;
const GOLD = 0xffd84a;

function art(def: TableDef, width: number): SkinArt {
  const { base, glow, b, g } = artCanvases(width);
  const rnd = makeRnd(1907);
  const { x0: X0, z0: Z0, w: W, d: D } = FLOOR;
  const H = -1.5;
  wash(b, Z0, Z0 + D, [[0, '#2a0a08'], [0.25, '#4a1409'], [0.45, '#5e1c0a'], [0.5, '#1c0c0a'], [0.8, '#120808'], [1, '#0a0506']]);
  // 階梯神殿
  const cx = -0.2;
  for (let i = 0; i < 9; i++) {
    const w = 11 - i * 1.02;
    const z = H - i * 0.78;
    b.fillStyle = i % 2 ? '#25100c' : '#2e140e';
    b.fillRect(cx - w / 2, z - 0.78, w, 0.8);
    b.fillStyle = 'rgba(255,140,60,0.16)';
    b.fillRect(cx - w / 2, z - 0.78, w, 0.06);
    b.strokeStyle = 'rgba(0,0,0,0.35)';
    b.lineWidth = 0.03;
    for (let x = cx - w / 2 + (i % 2) * 0.4; x < cx + w / 2; x += 0.85) {
      b.beginPath();
      b.moveTo(x, z - 0.72);
      b.lineTo(x, z);
      b.stroke();
    }
    // 台階邊的火盆
    for (const s of [-1, 1]) pool(g, cx + s * (w / 2 - 0.25), z - 0.85, 0.42, '255,150,40', 0.5);
  }
  // 中央階梯的熔岩瀑布
  const fall = g.createLinearGradient(0, H - 7, 0, H);
  fall.addColorStop(0, 'rgba(255,220,120,0.55)');
  fall.addColorStop(0.5, 'rgba(255,110,20,0.42)');
  fall.addColorStop(1, 'rgba(255,60,10,0.55)');
  g.fillStyle = fall;
  g.fillRect(cx - 0.55, H - 7, 1.1, 7);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(255,${160 + rnd() * 80},60,0.16)`;
    g.fillRect(cx - 0.55 + rnd() * 1.0, H - 7 + rnd() * 4, 0.04 + rnd() * 0.06, 1 + rnd() * 3);
  }
  pool(g, cx, H - 7, 2.6, '255,120,30', 0.25);
  // 龜裂的岩板：每塊略微不同的黑，縫隙發光
  const N = 9;
  const M = 11;
  const pt: Array<Array<[number, number]>> = [];
  for (let j = 0; j <= M; j++) {
    pt.push([]);
    for (let i = 0; i <= N; i++) pt[j].push([X0 + (i / N) * W + (rnd() - 0.5) * 0.75, H + (j / M) * (Z0 + D - H) + (j === 0 || j === M ? 0 : (rnd() - 0.5) * 0.7)]);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const q = [pt[j][i], pt[j][i + 1], pt[j + 1][i + 1], pt[j + 1][i]];
    const v = 14 + Math.floor(rnd() * 14);
    b.fillStyle = `rgb(${v + 8},${v},${v - 1})`;
    b.beginPath();
    q.forEach(([x, z]) => b.lineTo(x, z));
    b.fill();
    for (const [p0, p1] of [[q[0], q[1]], [q[1], q[2]]]) {
      if (rnd() < 0.24) continue;
      const a = (0.2 + rnd() * 0.55) * (1 - j * 0.045);
      const mx = (p0[0] + p1[0]) / 2 + (rnd() - 0.5) * 0.25;
      const mz = (p0[1] + p1[1]) / 2 + (rnd() - 0.5) * 0.25;
      neon(g, () => { g.moveTo(p0[0], p0[1]); g.lineTo(mx, mz); g.lineTo(p1[0], p1[1]); }, rnd() < 0.3 ? '255,170,40' : '255,80,14', 0.026, a, 0.9);
    }
  }
  speckle(b, rnd, H, 4200, 'rgba(255,190,150,0.05)', 'rgba(0,0,0,0.2)');
  // 太陽石
  const sx = -0.6;
  const sz = 3.0;
  b.fillStyle = 'rgba(14,8,8,0.86)';
  b.beginPath();
  b.arc(sx, sz, 1.95, 0, Math.PI * 2);
  b.fill();
  for (const [r, a] of [[1.9, 0.6], [1.45, 0.45], [0.75, 0.55]] as const) neon(g, () => g.arc(sx, sz, r, 0, Math.PI * 2), rgbOf(R), 0.035, a);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    neon(g, () => {
      g.moveTo(sx + Math.cos(a - 0.1) * 1.47, sz + Math.sin(a - 0.1) * 1.47);
      g.lineTo(sx + Math.cos(a) * 1.82, sz + Math.sin(a) * 1.82);
      g.lineTo(sx + Math.cos(a + 0.1) * 1.47, sz + Math.sin(a + 0.1) * 1.47);
    }, rgbOf(L), 0.024, 0.5, 0.6);
    if (i % 2 === 0) neon(g, () => { const c = Math.cos(a + 0.2); const s = Math.sin(a + 0.2); g.rect(sx + c * 1.1 - 0.13, sz + s * 1.1 - 0.13, 0.26, 0.26); }, rgbOf(R), 0.02, 0.4, 0.5);
  }
  paintCommon(b, g, def, { left: L, right: R, accent: GOLD, magnet: L, plate: 'rgba(12,5,4,0.8)', lane: '#120806', stripe: 'rgba(255,90,31,0.14)' });
  return { base, glow };
}

export const lavaTempleSkin: Skin = {
  left: L, right: R, accent: GOLD, lane: 0xff8a3a, magnet: L,
  fog: 0x140402, hemi: [0xff9a6a, 0x3a0a04, 0.4], key: 0xffeedd,
  lamps: [24, 22, 9], bottomLamp: 0xff5a1a,
  wall: 0x4a2a20, body: 0x1c0e0a, gate: L,
  // 擋板用玉石綠，在一片紅色裡最好認
  flipper: { rubber: 0x10b88c, glow: 0x008a62, top: 0xd6f0e2, topGlow: 0x50b090 },
  drop: { color: 0xd8902c, glow: 0xff7a08 },
  trail: [1.25, 0.6, 0.18], bulb: 0xffa040,
  sign: [['LAVA', L], ['TEMPLE', R]],
  wet: { min: 0.1, max: 0.3, wobble: 1.3, tint: 0xffd8c0 },
  env: 0x0c0403,
  art,
  backdrop(k) {
    const lava = ground(k, -15, `
      float n1 = fbm(p * 0.13 + vec2(uTime * 0.018, uTime * 0.03));
      float m1 = fbm(p * 0.34 - vec2(uTime * 0.02, uTime * 0.045) + n1 * 2.4);
      float v = abs(m1 - 0.5) * 2.0 + (n1 - 0.36) * 1.5;
      float hot2 = smoothstep(0.34, 0.02, v);
      col = vec3(0.022, 0.007, 0.006) * (0.6 + n1);
      col += vec3(0.34, 0.042, 0.005) * hot2 + vec3(0.34, 0.12, 0.015) * pow(hot2, 5.0);
      col *= 0.85 + 0.15 * sin(uTime * 0.8 + p.x * 0.1) + uHot * 0.35;`, [30, 64]);
    // 冒出熔岩的玄武岩柱：下半被熔岩照紅
    const basalt = foggy(k, { fogRange: [30, 64], top: 1, side: 0.3, flat: true, glow: 'col += vec3(0.85, 0.16, 0.02) * exp(-(vWp.y + 15.0) * 0.55) * (1.0 - up);' });
    const list: THREE.Matrix4[] = [];
    const tint: THREE.Color[] = [];
    for (let c = 0; c < 46; c++) {
      const s = c % 2 ? -1 : 1;
      const x = s * (10 + k.rnd() * 26);
      const z = -46 + k.rnd() * 62;
      const n = 3 + Math.floor(k.rnd() * 7);
      for (let i = 0; i < n; i++) {
        const h = 1.2 + k.rnd() * 6.5;
        list.push(xform([x + (k.rnd() - 0.5) * 3.4, -15.5 + h / 2, z + (k.rnd() - 0.5) * 3.4], [0, k.rnd() * 3, 0], [0.95, h, 0.95]));
        tint.push(new THREE.Color(0x4a3a38).multiplyScalar(0.14 + k.rnd() * 0.16));
      }
    }
    scatter(k, new THREE.CylinderGeometry(1, 1, 1, 6), basalt, list, tint);
    // 神殿石柱與火盆
    const stone = new THREE.MeshStandardMaterial({ color: 0x5a3a2c, roughness: 0.85 });
    const flame = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    const flames: THREE.Mesh[] = [];
    const fg = new THREE.ConeGeometry(0.3, 1, 8);
    fg.translate(0, 0.5, 0);
    // 火焰：底部亮黃、尖端暗紅
    const fc = new Float32Array(fg.attributes.position.count * 3);
    for (let i = 0; i < fg.attributes.position.count; i++) {
      const y = fg.attributes.position.getY(i);
      fc.set(y > 0.5 ? [1.1, 0.12, 0.02] : [1.7, 0.75, 0.16], i * 3);
    }
    fg.setAttribute('color', new THREE.BufferAttribute(fc, 3));
    const fire = (x: number, y: number, z: number, s: number) => {
      const m = new THREE.Mesh(fg, flame);
      m.position.set(x, y, z);
      m.scale.setScalar(s);
      m.userData.s = s;
      k.scene.add(m);
      flames.push(m);
    };
    for (const s of [-1, 1]) {
      for (const [x, z, h] of [[5.6, -11.5, 1.9], [6.35, -10.1, 1.2], [4.35, -12.45, 1.35]] as const) {
        k.batch.add(stone, new THREE.BoxGeometry(0.95, 0.22, 0.95), at(s * x, 0.1, z), true);
        k.batch.add(stone, new THREE.CylinderGeometry(0.3, 0.38, h, 8), at(s * x, h / 2, z), true);
        k.batch.add(stone, new THREE.CylinderGeometry(0.52, 0.3, 0.3, 8), at(s * x, h + 0.1, z), true);
        fire(s * x, h + 0.2, z, 0.95);
      }
      for (let i = 0; i < 4; i++) {
        const z = -13 + i * 7.4;
        k.batch.add(stone, new THREE.CylinderGeometry(0.75, 1.0, 13, 10), at(s * 10.2, -9.5, z));
        k.batch.add(stone, new THREE.BoxGeometry(2.4, 0.5, 2.4), at(s * 10.2, -2.9, z));
        fire(s * 10.2, -2.7, z, 1.5);
      }
    }
    const embers = particles(k, { count: 300, box: [26, -15, 6, -40, 16], hole: 7.2, rise: 2.4, sway: 0.7, size: [0.08, 0.24], colors: [0xff7a20, 0xffb040, 0xff4010], gain: 1.5, twinkle: 0.6 });
    return ({ t, hot }) => {
      lava.uniforms.uTime.value = t;
      lava.uniforms.uHot.value = hot ? 1 : 0;
      embers.uniforms.uTime.value = t;
      flames.forEach((f, i) => {
        const s = f.userData.s as number;
        f.scale.set(s * (0.9 + 0.12 * Math.sin(t * 13 + i * 2)), s * (0.95 + 0.22 * Math.sin(t * 9 + i * 1.7) + 0.1 * Math.sin(t * 23 + i)), s * (0.9 + 0.12 * Math.cos(t * 11 + i)));
        f.rotation.z = Math.sin(t * 5 + i) * 0.1;
      });
    };
  },
  bumper(k, b, i, group, rims) {
    // 小火山：山壁裂縫發光，頂端是熔岩池
    const rnd = makeRnd(50 + i * 13);
    const tex = k.own(canvasTex(256, 128, (x) => {
      x.fillStyle = '#0a0a0a';
      x.fillRect(0, 0, 256, 128);
      x.lineCap = 'round';
      for (let q = 0; q < 13; q++) {
        let px = q * 20 + rnd() * 10;
        x.strokeStyle = '#fff';
        x.lineWidth = 5 + rnd() * 4;
        x.beginPath();
        x.moveTo(px, 0);
        for (let y = 18; y < 60 + rnd() * 66; y += 18) {
          px += (rnd() - 0.5) * 16;
          x.lineTo(px, y);
        }
        x.stroke();
      }
    }));
    const body = new THREE.MeshStandardMaterial({ color: 0x4a2c22, emissive: b.neon, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.85, flatShading: true });
    const geo = new THREE.CylinderGeometry(b.r * 0.55, b.r * 1.0, 0.95, 18, 4, true);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const a = Math.round((Math.atan2(p.getZ(j), p.getX(j)) / Math.PI) * 9);
      const w = 1 + Math.sin(a * 2.7 + i) * 0.045 + Math.sin(a * 5.1) * 0.03;
      p.setX(j, p.getX(j) * w);
      p.setZ(j, p.getZ(j) * w);
    }
    geo.computeVertexNormals();
    const cone = new THREE.Mesh(geo, body);
    cone.position.y = 0.48;
    cone.castShadow = true;
    group.add(cone);
    const pit = k.own(canvasTex(128, 128, (x) => {
      const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
      gr.addColorStop(0, '#fff');
      gr.addColorStop(0.6, '#e8a860');
      gr.addColorStop(1, '#7a2a10');
      x.fillStyle = gr;
      x.fillRect(0, 0, 128, 128);
      x.fillStyle = 'rgba(40,10,4,0.55)';
      for (let q = 0; q < 9; q++) {
        x.beginPath();
        x.ellipse(rnd() * 128, rnd() * 128, 5 + rnd() * 12, 3 + rnd() * 6, rnd() * 3, 0, 7);
        x.fill();
      }
    }));
    const cap = new THREE.MeshBasicMaterial({ map: pit, color: b.neon });
    const lid = new THREE.Mesh(new THREE.CircleGeometry(b.r * 0.55, 28), cap);
    lid.rotation.x = -Math.PI / 2;
    lid.position.y = 0.9;
    group.add(lid);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.55, 0.045, 6, 28), rims);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.95;
    group.add(rim);
    return { body, cap, capColor: new THREE.Color(b.neon).multiplyScalar(1.5), skirtY: 0.42 };
  }
};
