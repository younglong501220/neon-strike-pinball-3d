import type { TableDef } from './types';
import {
  frameWalls, mouthWalls, ORBIT_GUIDE, MAIN_FLIPPERS, UPPER_LEFT_FLIPPER, SLINGS, KICKBACK, LANE_X,
  RAMP_TO_RIGHT_INLANE, commonInserts, lockInserts
} from './base';

// 極光冰原：檯面比較滑（球跑得更遠）；「極光迴廊」越過頂端、「冰滑梯」短坡道，都回右側入口；
// 三顆冰晶凸塊、上方冰柱三標、右上冰洞（鎖球洞）、左右兩個小擋板、左側旋轉片。

export const iceField: TableDef = {
  id: 'ice-field',
  name: '極光冰原',
  nameEn: 'AURORA ICE',
  theme: {
    floor: ['#0c2238', '#0a1a2e', '#061222'],
    neonA: 0x6bffd8,
    neonB: 0xb38bff,
    accent: 0xe8f6ff,
    wall: 0x2a4566,
    guide: 0x4a78a8,
    sky: 0x030812,
    motif: 'ice'
  },
  walls: [...frameWalls(), ...mouthWalls(-2.45), ...mouthWalls(1.2), ORBIT_GUIDE],
  arch: { cx: 0, cz: -6.0, r: 5.9, thick: 0.5, segments: 22 },
  flippers: [
    ...MAIN_FLIPPERS,
    UPPER_LEFT_FLIPPER,
    { id: 'UR', pivot: [4.05, 1.0], dir: -1, rest: 0.45, active: -0.5, len: 1.6, key: 'right' }
  ],
  bumpers: [
    { id: 'b1', x: -2.2, z: -6.8, r: 0.75, color: 0x1a5a8c, neon: 0x9be7ff },
    { id: 'b2', x: 0.6, z: -7.2, r: 0.75, color: 0x3a1a8c, neon: 0xb38bff },
    { id: 'b3', x: 2.0, z: -5.6, r: 0.75, color: 0x1a8c6a, neon: 0x6bffd8 }
  ],
  slings: SLINGS,
  dropBanks: [{ id: 'bank', targets: [[-1.5, -4.0], [-0.7, -4.0], [0.1, -4.0]], yaw: 0, width: 0.72 }],
  spinners: [{ id: 'spin', x: -4.6, z: -1.4, width: 2.2 }],
  rollovers: ['極', '光', '冰', '原'].map((label, i) => ({ id: 'lane' + i, x: LANE_X[i], z: -9.2, label, group: 'top' })),
  ramps: [
    {
      id: 'rampL',
      label: '極光迴廊',
      entry: { x: -2.45, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [-2.45, 0.42, -2.4],
        [-2.6, 1.3, -4.4],
        [-2.8, 2.3, -7.0],
        [-1.4, 3.0, -9.0],
        [1.0, 3.2, -9.2],
        [3.0, 3.0, -7.8],
        [4.1, 2.6, -5.0],
        [4.15, 2.0, -1.6],
        ...RAMP_TO_RIGHT_INLANE
      ],
      color: 0x6bffd8
    },
    {
      id: 'rampR',
      label: '冰滑梯',
      entry: { x: 1.2, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [1.2, 0.42, -2.4],
        [1.5, 1.2, -4.3],
        [2.5, 1.8, -5.6],
        [3.5, 1.9, -5.4],
        [3.9, 1.7, -3.2],
        [4.0, 1.6, -0.6],
        ...RAMP_TO_RIGHT_INLANE
      ],
      color: 0xb38bff
    }
  ],
  saucers: [{ id: 'lock', x: 3.5, z: -3.3, kick: [-0.6, 1], kickSpeed: 13 }],
  magnets: [],
  kickbacks: [KICKBACK],
  orbits: [{ id: 'orbit', x0: -1.8, x1: 1.2, zMax: -10.85 }],
  inserts: [
    { id: 'arrow-rampL', x: -2.45, z: 0.1, size: 0.7, shape: 'arrow', color: 0x6bffd8 },
    { id: 'arrow-rampR', x: 1.2, z: 0.1, size: 0.7, shape: 'arrow', color: 0xb38bff },
    { id: 'arrow-orbit', x: -4.6, z: -0.3, size: 0.5, shape: 'arrow', color: 0xe8f6ff },
    { id: 'lock-light', x: 3.0, z: -2.1, size: 0.5, shape: 'arrow', color: 0xe8f6ff, rot: -0.43 },
    ...lockInserts(2.95, -0.9, 0x7cff6b),
    { id: 'bank-light', x: -0.7, z: -2.0, size: 0.45, shape: 'arrow', color: 0xff7b00 },
    ...commonInserts(0xe8f6ff, 0x6bffd8)
  ],
  physics: { damping: 0.004 },
  hints: { lock: '射右上的冰洞', bank: '上方冰柱三標' }
};
