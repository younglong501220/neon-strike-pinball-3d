import * as THREE from 'three';
import type { TableDef } from '../tables/types';

// 用程式畫檯面底圖（不用圖檔）。檯面範圍 x -6.3～6.3、z -12.5～11.9。
export const FLOOR = { x0: -6.3, z0: -12.5, w: 12.6, d: 24.4 };

export function createPlayfieldTexture(def: TableDef, maxAniso: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const px = (x: number) => ((x - FLOOR.x0) / FLOOR.w) * W;
  const pz = (z: number) => ((z - FLOOR.z0) / FLOOR.d) * H;
  const t = def.theme;
  const hex = (n: number, a = 1) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, t.floor[0]);
  bg.addColorStop(0.45, t.floor[1]);
  bg.addColorStop(1, t.floor[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (t.motif === 'city') {
    // 遠方城市天際線
    const baseY = pz(-3.5);
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer === 0 ? 'rgba(60, 40, 120, 0.35)' : 'rgba(20, 16, 60, 0.75)';
      let x = 0;
      let seed = 7 + layer * 13;
      while (x < W) {
        seed = (seed * 9301 + 49297) % 233280;
        const w = 40 + (seed % 70);
        const h = 120 + ((seed >> 3) % (layer === 0 ? 380 : 260));
        ctx.fillRect(x, baseY - h + layer * 60, w - 6, h);
        // 窗戶
        ctx.fillStyle = layer === 0 ? 'rgba(255, 220, 120, 0.12)' : 'rgba(0, 229, 255, 0.18)';
        for (let wy = baseY - h + layer * 60 + 14; wy < baseY + layer * 60 - 10; wy += 22) {
          for (let wx = x + 8; wx < x + w - 14; wx += 14) {
            if (((wx * 7 + wy * 3 + seed) % 5) < 2) ctx.fillRect(wx, wy, 6, 9);
          }
        }
        ctx.fillStyle = layer === 0 ? 'rgba(60, 40, 120, 0.35)' : 'rgba(20, 16, 60, 0.75)';
        x += w;
      }
    }
    // 地平線霓虹
    ctx.strokeStyle = hex(t.neonA, 0.55);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 60);
    ctx.lineTo(W, baseY + 60);
    ctx.stroke();
  }

  // 透視格線（下半部）
  ctx.strokeStyle = hex(t.neonB, 0.09);
  ctx.lineWidth = 2;
  const vx = px(-0.6);
  const vy = pz(-2.0);
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(vx + i * 160, H);
    ctx.stroke();
  }
  for (let k = 1; k < 14; k++) {
    const y = vy + Math.pow(k / 14, 1.8) * (H - vy);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // 中央星芒
  const cx = px(-0.6);
  const cy = pz(3.2);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.strokeStyle = i % 2 ? hex(t.neonB, 0.13) : hex(t.neonA, 0.15);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80);
    ctx.lineTo(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250);
    ctx.stroke();
  }

  // 坡道入口下方的色塊
  for (const r of def.ramps) {
    const g = ctx.createLinearGradient(0, pz(r.entry.z + 3), 0, pz(r.entry.z));
    g.addColorStop(0, hex(r.color, 0));
    g.addColorStop(1, hex(r.color, 0.22));
    ctx.fillStyle = g;
    ctx.fillRect(px(r.entry.x - r.entry.w / 2), pz(r.entry.z), px(r.entry.x + r.entry.w / 2) - px(r.entry.x - r.entry.w / 2), pz(r.entry.z + 3) - pz(r.entry.z));
  }

  // 發射道條紋
  const laneX = px(5.4);
  ctx.fillStyle = hex(t.accent, 0.1);
  ctx.fillRect(laneX - 30, pz(-6), 60, pz(11.4) - pz(-6));
  ctx.strokeStyle = hex(t.accent, 0.35);
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.moveTo(laneX, pz(-5.5));
  ctx.lineTo(laneX, pz(11));
  ctx.stroke();
  ctx.setLineDash([]);

  // 出口區箭頭
  ctx.strokeStyle = hex(t.neonA, 0.3);
  ctx.lineWidth = 6;
  for (let i = 0; i < 3; i++) {
    const y = pz(9.9) + i * 36;
    ctx.beginPath();
    ctx.moveTo(cx - 70, y - 22);
    ctx.lineTo(cx, y);
    ctx.lineTo(cx + 70, y - 22);
    ctx.stroke();
  }

  // 檯面名稱
  ctx.save();
  ctx.translate(px(-0.6), pz(7.6));
  ctx.font = 'bold 44px "Chakra Petch", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = hex(t.neonB, 0.22);
  ctx.fillText(def.nameEn, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

/** 文字貼圖（燈號上的字） */
export function textTexture(text: string, color = '#ffffff', size = 128, font = 'bold 76px "Chakra Petch", Impact, sans-serif'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size * Math.max(1, Math.ceil(text.length / 2));
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
