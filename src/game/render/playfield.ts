import * as THREE from 'three';
import type { TableDef } from '../tables/types';

// 用程式畫檯面底圖（不用圖檔）。檯面範圍 x -6.3～6.3、z -12.5～11.9。
export const FLOOR = { x0: -6.3, z0: -12.5, w: 12.6, d: 24.4 };

export function createPlayfieldTexture(def: TableDef, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(drawPlayfieldCanvas(def));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

/** 畫出檯面底圖（給 3D 材質，也給選單縮圖） */
export function drawPlayfieldCanvas(def: TableDef): HTMLCanvasElement {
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

  if (t.motif === 'space') {
    // 星空、星雲與一顆行星
    let seed = 11;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 420; i++) {
      const r = rnd() < 0.08 ? 3 : rnd() < 0.3 ? 2 : 1;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`;
      ctx.fillRect(rnd() * W, rnd() * H, r, r);
    }
    const neb = ctx.createRadialGradient(px(-1.5), pz(-6), 20, px(-1.5), pz(-6), 520);
    neb.addColorStop(0, hex(t.neonA, 0.35));
    neb.addColorStop(0.5, hex(t.neonB, 0.12));
    neb.addColorStop(1, hex(t.neonA, 0));
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, W, H);
    const pg = ctx.createRadialGradient(px(2.2), pz(1.6), 10, px(2.6), pz(2.2), 190);
    pg.addColorStop(0, 'rgba(255, 200, 140, 0.45)');
    pg.addColorStop(0.7, 'rgba(120, 60, 160, 0.3)');
    pg.addColorStop(1, 'rgba(20, 10, 40, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px(2.4), pz(2.0), 170, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hex(t.neonB, 0.3);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(px(2.4), pz(2.0), 260, 60, -0.3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (t.motif === 'ocean') {
    // 光線、氣泡、海底遺跡柱子
    for (let i = 0; i < 7; i++) {
      const g = ctx.createLinearGradient(0, 0, 0, H * 0.8);
      g.addColorStop(0, 'rgba(120, 220, 255, 0.12)');
      g.addColorStop(1, 'rgba(120, 220, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      const x = 80 + i * 140;
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 60, 0);
      ctx.lineTo(x + 160, H * 0.8);
      ctx.lineTo(x + 40, H * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    let seed = 23;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    ctx.strokeStyle = 'rgba(180, 240, 255, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H, 3 + rnd() * 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(40, 120, 130, 0.28)';
    for (const [x, h] of [[px(-4.6), 320], [px(-3.2), 220], [px(2.9), 260], [px(3.9), 360]] as const) {
      ctx.fillRect(x - 26, pz(4) - h, 52, h);
      ctx.fillRect(x - 40, pz(4) - h - 18, 80, 18);
    }
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.18)';
    ctx.lineWidth = 3;
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = pz(-1 + k * 1.6) + Math.sin(x / 70 + k) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (t.motif === 'lava') {
    // 熔岩裂縫與神殿石磚
    ctx.strokeStyle = 'rgba(255, 140, 60, 0.12)';
    ctx.lineWidth = 2;
    for (let y = 0; y < H; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      for (let x = (y / 64) % 2 ? 0 : 64; x < W; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 64);
        ctx.stroke();
      }
    }
    let seed = 41;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let c = 0; c < 9; c++) {
      let x = rnd() * W;
      let y = rnd() * H;
      ctx.strokeStyle = 'rgba(255, 110, 30, 0.55)';
      ctx.shadowColor = 'rgba(255, 80, 0, 0.9)';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3 + rnd() * 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        x += (rnd() - 0.5) * 140;
        y += 30 + rnd() * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    const glow = ctx.createRadialGradient(px(-0.6), pz(-5), 30, px(-0.6), pz(-5), 460);
    glow.addColorStop(0, 'rgba(255, 90, 20, 0.3)');
    glow.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  if (t.motif === 'haunted') {
    // 月亮、古堡剪影、蝙蝠、霧
    const moon = ctx.createRadialGradient(px(2.4), pz(-8.2), 10, px(2.4), pz(-8.2), 150);
    moon.addColorStop(0, 'rgba(255, 245, 210, 0.55)');
    moon.addColorStop(0.5, 'rgba(255, 230, 160, 0.18)');
    moon.addColorStop(1, 'rgba(255, 230, 160, 0)');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(20, 8, 36, 0.85)';
    const base = pz(-2.6);
    const towers: Array<[number, number, number]> = [[px(-4.6), 70, 420], [px(-3.2), 120, 300], [px(-1.6), 90, 520], [px(0.2), 150, 360], [px(2.0), 90, 460], [px(3.6), 110, 320]];
    for (const [x, w, h] of towers) {
      ctx.fillRect(x - w / 2, base - h, w, h);
      ctx.beginPath();
      ctx.moveTo(x - w / 2 - 10, base - h);
      ctx.lineTo(x, base - h - 90);
      ctx.lineTo(x + w / 2 + 10, base - h);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 190, 90, 0.35)';
      ctx.fillRect(x - 8, base - h + 60, 16, 26);
      ctx.fillStyle = 'rgba(20, 8, 36, 0.85)';
    }
    ctx.fillStyle = 'rgba(10, 4, 20, 0.7)';
    for (let i = 0; i < 9; i++) {
      const bx = 120 + ((i * 97) % 800);
      const by = 140 + ((i * 53) % 400);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx - 18, by - 16, bx - 34, by - 2);
      ctx.quadraticCurveTo(bx - 18, by - 6, bx, by + 6);
      ctx.quadraticCurveTo(bx + 18, by - 6, bx + 34, by - 2);
      ctx.quadraticCurveTo(bx + 18, by - 16, bx, by);
      ctx.fill();
    }
    const fog = ctx.createLinearGradient(0, pz(0), 0, pz(6));
    fog.addColorStop(0, 'rgba(125, 255, 155, 0)');
    fog.addColorStop(0.5, 'rgba(125, 255, 155, 0.08)');
    fog.addColorStop(1, 'rgba(125, 255, 155, 0)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, W, H);
  } else if (t.motif === 'jungle') {
    // 大片葉子、瀑布、藤蔓
    let seed = 57;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = 60 + rnd() * 90;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * Math.PI * 2);
      ctx.fillStyle = `rgba(${40 + rnd() * 40}, ${110 + rnd() * 60}, ${40 + rnd() * 30}, 0.28)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 60, 20, 0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
      ctx.restore();
    }
    for (const x of [px(-4.6), px(3.4)]) {
      const g = ctx.createLinearGradient(0, pz(-6), 0, pz(1));
      g.addColorStop(0, 'rgba(160, 230, 255, 0.35)');
      g.addColorStop(1, 'rgba(160, 230, 255, 0.05)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 40, pz(-6), 80, pz(1) - pz(-6));
    }
    ctx.strokeStyle = 'rgba(70, 140, 40, 0.45)';
    ctx.lineWidth = 6;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      const x0 = 100 + k * 200;
      ctx.moveTo(x0, 0);
      for (let y = 0; y < pz(-2); y += 20) ctx.lineTo(x0 + Math.sin(y / 60 + k) * 30, y);
      ctx.stroke();
    }
  } else if (t.motif === 'ice') {
    // 極光帶、雪花、冰裂紋
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = k === 1 ? 'rgba(179, 139, 255, 0.22)' : 'rgba(107, 255, 216, 0.22)';
      ctx.lineWidth = 60 - k * 14;
      ctx.beginPath();
      for (let x = -40; x <= W + 40; x += 20) {
        const y = pz(-9 + k * 1.6) + Math.sin(x / 120 + k * 1.3) * 60;
        if (x === -40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    let seed = 71;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    ctx.strokeStyle = 'rgba(232, 246, 255, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = 6 + rnd() * 12;
      for (let a = 0; a < 3; a++) {
        const ang = (a * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(ang) * r, y - Math.sin(ang) * r);
        ctx.lineTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(200, 235, 255, 0.18)';
    ctx.lineWidth = 2;
    for (let c = 0; c < 10; c++) {
      let x = rnd() * W;
      let y = pz(-2) + rnd() * (H - pz(-2));
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rnd() - 0.5) * 120;
        y += (rnd() - 0.5) * 120;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (t.motif === 'steam') {
    // 齒輪、鉚釘鋼板、管線
    const gear = (x: number, y: number, r: number, teeth: number, a: string) => {
      ctx.fillStyle = a;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const ang = (i / (teeth * 2)) * Math.PI * 2;
        const rr = i % 2 ? r : r * 1.18;
        ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(20, 13, 6, 0.9)';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    };
    gear(px(-3.6), pz(-7), 150, 12, 'rgba(180, 120, 50, 0.22)');
    gear(px(2.4), pz(-5.5), 110, 10, 'rgba(180, 140, 70, 0.2)');
    gear(px(-0.6), pz(3.2), 200, 16, 'rgba(160, 110, 40, 0.16)');
    gear(px(3.2), pz(5.5), 80, 8, 'rgba(77, 214, 200, 0.16)');
    ctx.fillStyle = 'rgba(255, 224, 138, 0.18)';
    for (let y = 40; y < H; y += 128) for (let x = 40; x < W; x += 128) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(77, 214, 200, 0.22)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(px(-5.8), pz(6));
    ctx.lineTo(px(-5.8), pz(-4));
    ctx.lineTo(px(-3.6), pz(-4));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px(4.4), pz(6));
    ctx.lineTo(px(4.4), pz(-3));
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

  return canvas;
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
