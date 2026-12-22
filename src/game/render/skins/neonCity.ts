import * as THREE from 'three';
import type { TableDef } from '../../tables/types';
import { FLOOR } from '../playfield';
import { artCanvases, capDisc, capTexture, hdr, makeRnd, neon, paintCommon, pool, torus, type Skin, type SkinArt } from './kit';
import { cityTowers, cornerTowers, makeStreets, makeTowers } from './towers';

// 霓虹都市：雨後的城市街道，機台浮在夜城上空。

const CYAN = '0,229,255';
const PINK = '255,46,196';
const AMBER = '255,190,40';
const ORANGE = '255,123,0';

function art(def: TableDef, width: number): SkinArt {
  const { base, glow, b, g } = artCanvases(width);
  const rnd = makeRnd(20261222);
  const X0 = FLOOR.x0;
  const Z0 = FLOOR.z0;
  const HORIZON = -1.7;

  // ---- 夜空
  const sky = b.createLinearGradient(0, Z0, 0, HORIZON);
  sky.addColorStop(0, '#07061c');
  sky.addColorStop(0.45, '#1a0b3f');
  sky.addColorStop(0.8, '#4a1260');
  sky.addColorStop(1, '#7d1c68');
  b.fillStyle = sky;
  b.fillRect(X0, Z0, FLOOR.w, HORIZON - Z0);

  // 月亮：在彈跳柱後面當背景
  const moon = b.createLinearGradient(0, -8.6, 0, -2.6);
  moon.addColorStop(0, '#ffb35c');
  moon.addColorStop(0.5, '#ff4f8b');
  moon.addColorStop(1, '#7a1f8a');
  b.save();
  b.globalAlpha = 0.62;
  b.fillStyle = moon;
  b.beginPath();
  b.arc(-0.2, -5.7, 2.95, 0, Math.PI * 2);
  b.fill();
  b.restore();
  pool(g, -0.2, -5.7, 4.4, '255,70,140', 0.1);

  // ---- 三層大樓
  const layers = [
    { top: '#2c1454', bot: '#5a1c70', hMin: 2.6, hMax: 6.4, wMin: 0.7, wMax: 1.3, lit: 0.25, a: 0.8 },
    { top: '#140c36', bot: '#31145a', hMin: 1.6, hMax: 4.6, wMin: 0.7, wMax: 1.5, lit: 0.42, a: 0.95 },
    { top: '#080720', bot: '#150c38', hMin: 0.7, hMax: 2.5, wMin: 0.8, wMax: 1.7, lit: 0.5, a: 1 }
  ];
  const winCols = ['255,214,130', '120,235,255', '255,140,220'];
  layers.forEach((L, li) => {
    let x = X0 - 0.3;
    while (x < X0 + FLOOR.w) {
      const w = L.wMin + rnd() * (L.wMax - L.wMin);
      // 中間矮、兩側高，月亮才露得出來
      const side = Math.min(1, Math.abs(x + w / 2 + 0.2) / 4.6);
      const h = L.hMin + (L.hMax - L.hMin) * (0.25 + 0.75 * side) * (0.55 + rnd() * 0.45);
      const z = HORIZON - h;
      const gr = b.createLinearGradient(0, z, 0, HORIZON);
      gr.addColorStop(0, L.top);
      gr.addColorStop(1, L.bot);
      b.globalAlpha = L.a;
      b.fillStyle = gr;
      b.fillRect(x, z, w, h);
      if (rnd() < 0.4) b.fillRect(x + w * 0.46, z - 0.5, w * 0.08, 0.5);
      b.globalAlpha = 1;
      const col = winCols[Math.floor(rnd() * 3)];
      const cw = 0.17;
      const ch = 0.24;
      for (let wx = x + 0.12; wx < x + w - 0.16; wx += cw) {
        for (let wz = z + 0.16; wz < HORIZON - 0.12; wz += ch) {
          if (rnd() > L.lit) continue;
          const al = (0.16 + rnd() * 0.42) * (0.45 + li * 0.25);
          g.fillStyle = `rgba(${col},${al})`;
          g.fillRect(wx, wz, 0.085, 0.12);
        }
      }
      // 樓頂霓虹邊
      if (li > 0 && rnd() < 0.45) {
        const c = rnd() < 0.5 ? CYAN : PINK;
        neon(g, () => { g.moveTo(x + 0.05, z); g.lineTo(x + w - 0.05, z); }, c, 0.035, 0.6);
      }
      x += w + 0.04;
    }
  });

  // ---- 濕的街道
  const road = b.createLinearGradient(0, HORIZON, 0, Z0 + FLOOR.d);
  road.addColorStop(0, '#2b1048');
  road.addColorStop(0.18, '#150f36');
  road.addColorStop(0.6, '#0c0f2b');
  road.addColorStop(1, '#070a1e');
  b.fillStyle = road;
  b.fillRect(X0, HORIZON, FLOOR.w, Z0 + FLOOR.d - HORIZON);
  // 柏油顆粒
  for (let i = 0; i < 5200; i++) {
    const z = HORIZON + rnd() * (Z0 + FLOOR.d - HORIZON);
    b.fillStyle = rnd() < 0.5 ? 'rgba(170,180,255,0.05)' : 'rgba(0,0,0,0.12)';
    b.fillRect(X0 + rnd() * FLOOR.w, z, 0.03 + rnd() * 0.05, 0.02 + rnd() * 0.03);
  }
  // 大樓燈光在濕地上的長倒影
  for (let i = 0; i < 46; i++) {
    const x = X0 + rnd() * FLOOR.w;
    const len = 1.2 + rnd() * 3.6;
    const w = 0.05 + rnd() * 0.22;
    const c = [CYAN, PINK, '255,150,90', '150,110,255'][Math.floor(rnd() * 4)];
    const gr = g.createLinearGradient(0, HORIZON, 0, HORIZON + len);
    gr.addColorStop(0, `rgba(${c},${0.1 + rnd() * 0.12})`);
    gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr;
    g.fillRect(x, HORIZON, w, len);
  }
  neon(g, () => { g.moveTo(X0, HORIZON); g.lineTo(X0 + FLOOR.w, HORIZON); }, PINK, 0.035, 0.75);

  // 馬路透視線
  const vx = -0.6;
  const vz = HORIZON - 0.6;
  b.lineCap = 'butt';
  for (const [dx, col, w, dash] of [
    [-6.4, 'rgba(150,170,255,0.22)', 0.06, false], [5.2, 'rgba(150,170,255,0.22)', 0.06, false],
    [-2.6, 'rgba(255,214,130,0.2)', 0.07, true], [2.4, 'rgba(255,214,130,0.2)', 0.07, true]
  ] as const) {
    b.strokeStyle = col;
    b.lineWidth = w;
    b.setLineDash(dash ? [0.75, 0.55] : []);
    b.beginPath();
    b.moveTo(vx + dx * 0.05, vz + 0.65);
    b.lineTo(vx + dx, 12);
    b.stroke();
  }
  b.setLineDash([]);

  paintCommon(b, g, def, {
    left: 0x00e5ff, right: 0xff2ec4, accent: 0xffbe28, magnet: 0xff2ec4, keepLane: true,
    trails: [
      { pts: [[0.55, 7.3], [-1.9, 4.6], [-2.45, 1.0]], rgb: CYAN, a: 0.42 },
      { pts: [[-1.8, 7.3], [0.7, 4.6], [1.2, 1.0]], rgb: PINK, a: 0.42 },
      { pts: [[1.0, 7.0], [-3.7, 4.4], [-4.6, 0.95]], rgb: AMBER, a: 0.26 },
      { pts: [[-2.2, 7.0], [1.2, 3.2], [2.75, 0.35]], rgb: ORANGE, a: 0.24 }
    ]
  });
  return { base, glow };
}

const L = 0x00c4f5;
const R = 0xff2ab8;

export const neonCitySkin: Skin = {
  left: L, right: R, accent: 0xffa51f, lane: 0xff5ad0, magnet: 0xff4dff,
  fog: 0x0a0620, hemi: [0x5a6cff, 0x1a0828, 0.42], key: 0xdfe6ff,
  lamps: [26, 28, 8], bottomLamp: 0xff8a3c,
  wall: 0x23264a, body: 0x0d0e1f, gate: R,
  flipper: { rubber: 0xff7a14, glow: 0xff6a00, top: 0xffe2b8, topGlow: 0xffc070 },
  drop: { color: 0xffa04a, glow: 0xff6a00 },
  trail: [0.35, 0.75, 1.25], bulb: 0xffb347,
  sign: [['NEON', R], ['CITY', L]],
  wet: { min: 0.16, max: 0.42, wobble: 1, tint: 0xffffff },
  art,
  backdrop(k) {
    const city = makeTowers(cityTowers(k.rnd), 0.62, 0.36, k.fog, [30, 66]);
    const corners = makeTowers(cornerTowers(k.rnd), 0.13, 1.15, k.fog, [200, 300]);
    k.scene.add(city, corners);
    const mats = [city.material as THREE.ShaderMaterial, corners.material as THREE.ShaderMaterial];
    const streets = makeStreets(k.rnd, k.fog);
    k.scene.add(streets.group);
    return ({ t }) => {
      for (const m of mats) m.uniforms.uTime.value = t;
      streets.time.value = t;
    };
  },
  bumper(k, b, i, group, rims) {
    // 三棟圓形霓虹大樓：窗戶、鍍鉻壓環、發光圓頂
    const wc = document.createElement('canvas');
    wc.width = 256;
    wc.height = 64;
    const wx = wc.getContext('2d')!;
    wx.fillStyle = '#1a1a1a';
    wx.fillRect(0, 0, 256, 64);
    for (let c = 0; c < 16; c++) for (let j = 0; j < 3; j++) {
      wx.fillStyle = (c * 7 + j * 5) % 4 === 0 ? '#555' : '#fff';
      wx.fillRect(c * 16 + 3, j * 20 + 5, 10, 13);
    }
    const win = k.own(new THREE.CanvasTexture(wc));
    win.wrapS = THREE.RepeatWrapping;
    const body = new THREE.MeshStandardMaterial({ color: hdr(b.neon, 0.16), emissive: b.neon, emissiveMap: win, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4 });
    const cm = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.86, b.r * 0.92, 0.78, 36, 1, true), body);
    cm.position.y = 0.4;
    cm.castShadow = true;
    group.add(cm);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.9, b.r, 0.16, 40), new THREE.MeshStandardMaterial({ color: 0x0d0e1f, roughness: 0.42, metalness: 0.8 }));
    top.position.y = 0.9;
    top.castShadow = true;
    group.add(top);
    torus(group, rims, b.r * 0.9, 0.05, 1.0);
    const cap = capDisc(k, group, b.r * 0.86, 0.99, capTexture((x) => {
      if (i % 3 === 0) [[14, -70], [-40, 12], [-6, 12], [-16, 70], [42, -16], [6, -16]].forEach(([a, c]) => x.lineTo(a, c));
      else if (i % 3 === 1) for (let n = 0; n < 10; n++) x.lineTo(Math.sin((n * Math.PI) / 5) * (n % 2 ? 29 : 70), -Math.cos((n * Math.PI) / 5) * (n % 2 ? 29 : 70));
      else {
        x.arc(-4, 0, 62, -Math.PI * 0.32, Math.PI * 0.32, true);
        x.arc(20, 0, 50, Math.PI * 0.36, -Math.PI * 0.36, false);
      }
      x.closePath();
      x.fill();
    }), hdr(b.neon, 1));
    return { body, cap };
  }
};
