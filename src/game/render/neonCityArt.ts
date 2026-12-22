import type { TableDef } from '../tables/types';
import { FLOOR } from './playfield';

// 霓虹都市（新版）的檯面畫：雨後的城市街道。
// base 是一般顏色，glow 是「自己會發光」的部分，兩張疊在一起用。

export interface CityArt {
  base: HTMLCanvasElement;
  glow: HTMLCanvasElement;
}

type Pt = [number, number];

const CYAN = '0,229,255';
const PINK = '255,46,196';
const AMBER = '255,190,40';
const ORANGE = '255,123,0';

function makeCanvas(w: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round((w * FLOOR.d) / FLOOR.w);
  const ctx = c.getContext('2d')!;
  // 之後一律用檯面座標（x、z）畫圖
  const s = w / FLOOR.w;
  ctx.setTransform(s, 0, 0, s, -FLOOR.x0 * s, -FLOOR.z0 * s);
  return [c, ctx];
}

/** 霓虹線：外圈淡淡的光暈加中間亮線 */
function neon(ctx: CanvasRenderingContext2D, path: () => void, rgb: string, w: number, a = 1, spread = 1) {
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

function pool(ctx: CanvasRenderingContext2D, x: number, z: number, r: number, rgb: string, a: number) {
  const g = ctx.createRadialGradient(x, z, 0, x, z, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.45, `rgba(${rgb},${a * 0.38})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, z - r, r * 2, r * 2);
}

export function drawCityArt(def: TableDef, width: number): CityArt {
  const [base, b] = makeCanvas(width);
  const [glow, g] = makeCanvas(width);
  let seed = 20261222;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const X0 = FLOOR.x0;
  const Z0 = FLOOR.z0;
  const HORIZON = -1.7;

  g.fillStyle = '#000';
  g.fillRect(X0, Z0, FLOOR.w, FLOOR.d);
  g.globalCompositeOperation = 'lighter';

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

  // ---- 射擊路線：從擋板到坡道、環形軌道、三標的車燈軌跡
  const trail = (p: [Pt, Pt, Pt], rgb: string, a: number) => {
    for (const off of [-0.13, 0.13]) {
      neon(g, () => {
        g.moveTo(p[0][0] + off, p[0][1]);
        g.quadraticCurveTo(p[1][0] + off, p[1][1], p[2][0] + off, p[2][1]);
      }, rgb, 0.03, a, 0.8);
    }
  };
  trail([[0.55, 7.3], [-1.9, 4.6], [-2.45, 1.0]], CYAN, 0.42);
  trail([[-1.8, 7.3], [0.7, 4.6], [1.2, 1.0]], PINK, 0.42);
  trail([[1.0, 7.0], [-3.7, 4.4], [-4.6, 0.95]], AMBER, 0.26);
  trail([[-2.2, 7.0], [1.2, 3.2], [2.75, 0.35]], ORANGE, 0.24);

  // ---- 磁鐵外圈
  for (const m of def.magnets) {
    neon(g, () => g.arc(m.x, m.z, m.r + 0.32, 0, Math.PI * 2), PINK, 0.04, 0.75);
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
  b.fillStyle = 'rgba(5,5,18,0.72)';
  b.beginPath();
  b.roundRect(-2.62, 5.12, 3.84, 0.96, 0.46);
  b.fill();
  neon(g, () => g.roundRect(-2.62, 5.12, 3.84, 0.96, 0.46), AMBER, 0.028, 0.5);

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
    const c = `${(bp.neon >> 16) & 255},${(bp.neon >> 8) & 255},${bp.neon & 255}`;
    b.fillStyle = 'rgba(4,3,16,0.6)';
    b.beginPath();
    b.arc(bp.x, bp.z, bp.r + 0.22, 0, Math.PI * 2);
    b.fill();
    pool(g, bp.x, bp.z, bp.r * 2.1, c, 0.42);
  }
  for (const w of def.walls) {
    if (w.kind !== 'guide') continue;
    const c = (w.a[0] + w.b[0]) / 2 < -0.6 ? CYAN : PINK;
    neon(g, () => { g.moveTo(w.a[0], w.a[1]); g.lineTo(w.b[0], w.b[1]); }, c, 0.12, 0.5, 0.75);
  }
  for (const s of def.slings) {
    const c = s.n[0] > 0 ? CYAN : PINK;
    pool(g, (s.a[0] + s.b[0]) / 2 + s.n[0] * 0.3, (s.a[1] + s.b[1]) / 2, 1.7, c, 0.2);
  }
  // 兩側燈管
  for (const [x, c] of [[-5.9, CYAN], [4.45, PINK]] as const) {
    const dir = x < 0 ? 1 : -1;
    const gr = g.createLinearGradient(x, 0, x + dir * 1.7, 0);
    gr.addColorStop(0, `rgba(${c},0.3)`);
    gr.addColorStop(0.3, `rgba(${c},0.1)`);
    gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr;
    g.fillRect(Math.min(x, x + dir * 1.7), -6, 1.7, 18);
  }

  // ---- 發射道
  b.fillStyle = '#0a0a1c';
  b.fillRect(4.7, -6, 1.3, 18);
  for (let i = 0; i < 11; i++) {
    const z = 7.6 - i * 1.15;
    neon(g, () => { g.moveTo(5.08, z + 0.24); g.lineTo(5.37, z); g.lineTo(5.66, z + 0.24); }, AMBER, 0.045, 0.3 + i * 0.035, 0.6);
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
  b.strokeStyle = 'rgba(255,46,196,0.13)';
  b.lineWidth = 0.2;
  for (let i = -4; i < 14; i++) {
    b.beginPath();
    b.moveTo(-4 + i * 0.55, 12.2);
    b.lineTo(-2.4 + i * 0.55, 9.2);
    b.stroke();
  }
  b.restore();

  return { base, glow };
}

/** 選單縮圖用：兩張疊成一張 */
export function drawCityComposite(def: TableDef): HTMLCanvasElement {
  const { base, glow } = drawCityArt(def, 512);
  const ctx = base.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glow, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return base;
}
