import type { WallDef, FlipperDef, SlingDef, KickbackDef, InsertDef, P3 } from './types';

// 各檯面共用的下半部：外框、發射道、出口與入口、彈弓、主擋板、左出口回彈。
// 這部分在霓虹都市已經實測過，新檯面只換上半部。

export const LANE_POSTS = [-2.8, -1.5, -0.2, 1.1, 2.4];
export const LANE_X = [-2.15, -0.85, 0.45, 1.75];

export function frameWalls(): WallDef[] {
  return [
    { a: [-6.15, -6.0], b: [-6.15, 11.5], t: 0.5, h: 1.25, kind: 'wall' },
    { a: [6.15, -6.0], b: [6.15, 11.5], t: 0.5, h: 1.25, kind: 'wall' },
    { a: [4.65, -5.8], b: [4.65, 11.6], t: 0.3, h: 1.15, kind: 'wall' },
    { a: [4.6, 11.4], b: [6.2, 11.4], t: 0.4, h: 1.2, kind: 'wall' },
    ...LANE_POSTS.map((x): WallDef => ({ a: [x, -10.0], b: [x, -8.45], t: 0.16, h: 0.9, kind: 'post' })),
    { a: [-4.85, 4.0], b: [-4.85, 7.0], t: 0.15, kind: 'guide' },
    { a: [-4.85, 7.0], b: [-3.45, 8.4], t: 0.3, kind: 'guide' },
    { a: [-3.45, 8.4], b: [-2.55, 11.6], t: 0.3, kind: 'guide' },
    { a: [-3.55, 4.6], b: [-3.55, 6.3], t: 0.2, kind: 'guide' },
    { a: [-3.55, 6.3], b: [-2.35, 7.35], t: 0.2, kind: 'guide' },
    { a: [3.45, 4.0], b: [3.45, 7.0], t: 0.15, kind: 'guide' },
    { a: [3.45, 7.0], b: [2.2, 8.4], t: 0.3, kind: 'guide' },
    { a: [2.2, 8.4], b: [1.3, 11.6], t: 0.3, kind: 'guide' },
    { a: [2.3, 4.6], b: [2.3, 6.3], t: 0.2, kind: 'guide' },
    { a: [2.3, 6.3], b: [1.1, 7.35], t: 0.2, kind: 'guide' }
  ];
}

/** 坡道入口（或凹槽）三面牆，xc 為中心 */
export function mouthWalls(xc: number): WallDef[] {
  return [
    { a: [xc - 0.75, -2.75], b: [xc - 0.75, -2.05], t: 0.2, kind: 'guide' },
    { a: [xc + 0.75, -2.75], b: [xc + 0.75, -2.05], t: 0.2, kind: 'guide' },
    // 斜屋頂：從上面掉下來的球會滑走，不會停在上面
    ...mouthRoof(xc)
  ];
}

export function mouthRoof(xc: number): WallDef[] {
  return [
    { a: [xc - 0.85, -2.72], b: [xc, -3.3], t: 0.2, kind: 'guide' },
    { a: [xc, -3.3], b: [xc + 0.85, -2.72], t: 0.2, kind: 'guide' }
  ];
}

/** 左環形軌道導軌 */
export const ORBIT_GUIDE: WallDef = { a: [-4.35, -6.4], b: [-4.35, -3.4], t: 0.2, kind: 'guide' };

export const MAIN_FLIPPERS: FlipperDef[] = [
  { id: 'L', pivot: [-3.45, 8.4], dir: 1, rest: -0.46, active: 0.56, len: 2.55, key: 'left' },
  { id: 'R', pivot: [2.2, 8.4], dir: -1, rest: 0.46, active: -0.56, len: 2.55, key: 'right' }
];

export const UPPER_LEFT_FLIPPER: FlipperDef = { id: 'UL', pivot: [-5.5, 1.5], dir: 1, rest: -0.45, active: 0.5, len: 1.7, key: 'left' };

export const SLINGS: SlingDef[] = [
  { id: 'slL', a: [-3.55, 4.6], b: [-2.35, 7.35], n: [0.917, -0.4] },
  { id: 'slR', a: [2.3, 4.6], b: [1.1, 7.35], n: [-0.917, -0.4] }
];

export const KICKBACK: KickbackDef = { id: 'kick', x0: -5.95, x1: -4.95, z0: 9.2, z1: 10.6, px: -5.4 };

/** 左坡道從 x -2.45 入口回到左側入口道 */
export const RAMP_TO_LEFT_INLANE: P3[] = [
  [-5.35, 1.8, 0.0],
  [-4.8, 1.0, 3.2],
  [-4.25, 0.42, 4.8]
];
export const RAMP_TO_RIGHT_INLANE: P3[] = [
  [3.95, 1.5, 1.0],
  [3.3, 0.95, 3.3],
  [2.85, 0.42, 4.8]
];

/** 下半部共用燈號（倍數、出口回彈、救球） */
export function commonInserts(accent: number, save: number): InsertDef[] {
  return [
    { id: 'mult2', x: -2.05, z: 5.6, size: 0.3, shape: 'diamond', color: accent, text: '2×' },
    { id: 'mult3', x: -1.15, z: 5.6, size: 0.3, shape: 'diamond', color: accent, text: '3×' },
    { id: 'mult4', x: -0.25, z: 5.6, size: 0.3, shape: 'diamond', color: accent, text: '4×' },
    { id: 'mult5', x: 0.65, z: 5.6, size: 0.3, shape: 'diamond', color: accent, text: '5×' },
    { id: 'kickback', x: -5.4, z: 8.3, size: 0.32, shape: 'circle', color: save },
    { id: 'save', x: -0.62, z: 10.7, size: 0.42, shape: 'text', color: save, text: 'SAVE' }
  ];
}

export function lockInserts(x: number, z: number, color: number): InsertDef[] {
  return [
    { id: 'lock1', x: x - 0.55, z, size: 0.2, shape: 'circle', color },
    { id: 'lock2', x, z, size: 0.2, shape: 'circle', color },
    { id: 'lock3', x: x + 0.55, z, size: 0.2, shape: 'circle', color }
  ];
}
