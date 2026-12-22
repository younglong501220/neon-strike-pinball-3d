// 選單用的檯面縮圖：底圖再疊上牆、彈跳柱、坡道、擋板的簡圖（純 2D，不需要 3D 顯示）。
import type { TableDef } from '../tables/types';
import { drawPlayfieldCanvas, FLOOR } from './playfield';
import { compositeArt } from './skins/kit';
import { SKINS } from './skins';
import { hasNewLook, loadLook } from './createView';

const cache = new Map<string, string>();

const hex = (n: number, a = 1) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;

export function tableThumbnail(def: TableDef, w = 150): string {
  const fresh = hasNewLook(def.id) && loadLook(def.id) === 'new';
  const key = def.id + (fresh ? ':new' : '');
  const hit = cache.get(key);
  if (hit) return hit;
  const h = Math.round(w * (FLOOR.d / FLOOR.w));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  try {
    ctx.drawImage(fresh ? compositeArt(SKINS[def.id].art(def, 512)) : drawPlayfieldCanvas(def), 0, 0, w, h);
  } catch {
    ctx.fillStyle = def.theme.floor[0];
    ctx.fillRect(0, 0, w, h);
  }
  const s = w / FLOOR.w;
  const px = (x: number) => (x - FLOOR.x0) * s;
  const pz = (z: number) => (z - FLOOR.z0) * s;
  const t = def.theme;

  ctx.lineCap = 'round';
  // 牆
  ctx.strokeStyle = hex(t.guide, 0.9);
  ctx.lineWidth = Math.max(1.2, s * 0.14);
  for (const wl of def.walls) {
    ctx.beginPath();
    ctx.moveTo(px(wl.a[0]), pz(wl.a[1]));
    ctx.lineTo(px(wl.b[0]), pz(wl.b[1]));
    ctx.stroke();
  }
  const a = def.arch;
  ctx.beginPath();
  ctx.arc(px(a.cx), pz(a.cz), a.r * s, Math.PI, 2 * Math.PI);
  ctx.stroke();

  // 坡道
  for (const r of def.ramps) {
    ctx.strokeStyle = hex(r.color, 0.95);
    ctx.lineWidth = Math.max(2, s * 0.32);
    ctx.beginPath();
    r.path.forEach((p, i) => (i ? ctx.lineTo(px(p[0]), pz(p[2])) : ctx.moveTo(px(p[0]), pz(p[2]))));
    ctx.stroke();
  }

  // 彈跳柱
  for (const b of def.bumpers) {
    ctx.fillStyle = hex(t.neonA, 0.95);
    ctx.beginPath();
    ctx.arc(px(b.x), pz(b.z), Math.max(2.5, b.r * s), 0, Math.PI * 2);
    ctx.fill();
  }
  // 三標
  ctx.fillStyle = hex(t.accent, 0.95);
  for (const bank of def.dropBanks) {
    for (const tg of bank.targets) {
      ctx.fillRect(px(tg[0]) - 2, pz(tg[1]) - 2, 4, 4);
    }
  }
  // 鎖球洞、磁鐵
  for (const sc of def.saucers) {
    ctx.strokeStyle = '#7cff6b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px(sc.x), pz(sc.z), Math.max(3, 0.48 * s), 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const m of def.magnets) {
    ctx.strokeStyle = '#ff6bff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px(m.x), pz(m.z), m.r * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 擋板
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, s * 0.35);
  for (const f of def.flippers) {
    const ang = f.rest;
    const ex = f.pivot[0] + Math.cos(ang) * f.len * f.dir;
    const ez = f.pivot[1] - Math.sin(ang) * f.len * f.dir;
    ctx.beginPath();
    ctx.moveTo(px(f.pivot[0]), pz(f.pivot[1]));
    ctx.lineTo(px(ex), pz(ez));
    ctx.stroke();
  }
  let url = '';
  try {
    url = c.toDataURL('image/jpeg', 0.82);
  } catch {
    url = '';
  }
  cache.set(key, url);
  return url;
}
