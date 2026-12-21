import type { TableDef } from './types';
import {
  frameWalls, mouthWalls, ORBIT_GUIDE, MAIN_FLIPPERS, SLINGS, KICKBACK, LANE_X,
  RAMP_TO_RIGHT_INLANE, commonInserts, lockInserts
} from './base';

// 叢林探險：一條越過頂端的「藤蔓滑道」、左右兩個旋轉片（雙瀑布）、中央神廟入口（鎖球洞）、
// 上方三標、四顆猴子凸塊（其中一顆巨石擋在右邊）、右側小擋板。

export const jungle: TableDef = {
  id: 'jungle',
  name: '叢林探險',
  nameEn: 'JUNGLE QUEST',
  theme: {
    floor: ['#0c2a14', '#08200f', '#05150a'],
    neonA: 0x7cff4d,
    neonB: 0xffd23d,
    accent: 0xff8a3d,
    wall: 0x24402a,
    guide: 0x3f6b2e,
    sky: 0x030c05,
    motif: 'jungle'
  },
  walls: [
    ...frameWalls(),
    ...mouthWalls(-2.45),
    ORBIT_GUIDE,
    { a: [-5.9, 0.3], b: [-4.55, 1.05], t: 0.2, kind: 'guide' }
  ],
  arch: { cx: 0, cz: -6.0, r: 5.9, thick: 0.5, segments: 22 },
  flippers: [...MAIN_FLIPPERS, { id: 'UR', pivot: [4.05, 1.0], dir: -1, rest: 0.45, active: -0.5, len: 1.6, key: 'right' }],
  bumpers: [
    { id: 'b1', x: -2.3, z: -6.8, r: 0.75, color: 0x6b3a12, neon: 0xffb347 },
    { id: 'b2', x: 0.4, z: -7.2, r: 0.75, color: 0x2e6b12, neon: 0x7cff4d },
    { id: 'b3', x: 2.4, z: -6.0, r: 0.75, color: 0x6b5a12, neon: 0xffd23d },
    { id: 'b4', x: 1.2, z: -3.0, r: 0.6, color: 0x4a4a4a, neon: 0xc8c8a0 }
  ],
  slings: SLINGS,
  dropBanks: [{ id: 'bank', targets: [[-1.5, -4.6], [-0.7, -4.6], [0.1, -4.6]], yaw: 0, width: 0.72 }],
  spinners: [
    { id: 'spin', x: -4.6, z: -1.4, width: 2.2 },
    { id: 'spin2', x: 3.4, z: -2.2, width: 1.9 }
  ],
  rollovers: ['叢', '林', '探', '險'].map((label, i) => ({ id: 'lane' + i, x: LANE_X[i], z: -9.2, label, group: 'top' })),
  ramps: [
    {
      id: 'rampL',
      label: '藤蔓滑道',
      entry: { x: -2.45, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [-2.45, 0.42, -2.4],
        [-2.7, 1.3, -4.4],
        [-3.0, 2.2, -6.8],
        [-2.0, 2.8, -8.8],
        [0.4, 3.0, -9.3],
        [2.6, 2.8, -8.2],
        [3.9, 2.4, -5.8],
        [4.15, 2.0, -2.2],
        ...RAMP_TO_RIGHT_INLANE
      ],
      color: 0x7cff4d
    }
  ],
  saucers: [{ id: 'lock', x: -0.7, z: -2.9, kick: [-0.35, 1], kickSpeed: 13 }],
  magnets: [],
  kickbacks: [KICKBACK],
  orbits: [{ id: 'orbit', x0: -1.8, x1: 1.2, zMax: -10.85 }],
  inserts: [
    { id: 'arrow-rampL', x: -2.45, z: 0.1, size: 0.7, shape: 'arrow', color: 0x7cff4d },
    { id: 'arrow-orbit', x: -4.95, z: -0.7, size: 0.5, shape: 'arrow', color: 0xffd23d },
    { id: 'lock-light', x: -0.7, z: -1.6, size: 0.55, shape: 'arrow', color: 0xff8a3d },
    ...lockInserts(-0.7, -0.6, 0x7cff6b),
    { id: 'bank-light', x: 0.6, z: -1.5, size: 0.35, shape: 'arrow', color: 0xff7b00, rot: 0.3 },
    ...commonInserts(0xffd23d, 0x7cff4d)
  ],
  hints: { lock: '射中央的神廟入口', bank: '上方三標' }
};
