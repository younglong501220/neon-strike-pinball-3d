import type { P3 } from '../tables/types';

// 坡道路徑：用 Catmull-Rom 曲線把控制點變成密集的點，物理與畫面共用。

export interface SampledPath {
  pts: P3[];
  /** 每個點離起點的累積長度 */
  len: number[];
  total: number;
}

function cr(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function samplePath(ctrl: P3[], perSeg = 16): SampledPath {
  const pts: P3[] = [];
  const n = ctrl.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(n - 1, i + 2)];
    for (let s = 0; s < perSeg; s++) {
      const t = s / perSeg;
      pts.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t), cr(p0[2], p1[2], p2[2], p3[2], t)]);
    }
  }
  pts.push([...ctrl[n - 1]] as P3);
  const len = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, len, total: len[len.length - 1] };
}

/** 依走過的距離 s 取得位置與方向（out 長度 6：x,y,z,dx,dy,dz） */
export function pathAt(path: SampledPath, s: number, out: number[]): void {
  const { pts, len, total } = path;
  const d = Math.max(0, Math.min(total, s));
  let lo = 0;
  let hi = len.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (len[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const seg = len[hi] - len[lo] || 1;
  const t = (d - len[lo]) / seg;
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  out[3] = (b[0] - a[0]) / seg;
  out[4] = (b[1] - a[1]) / seg;
  out[5] = (b[2] - a[2]) / seg;
}
