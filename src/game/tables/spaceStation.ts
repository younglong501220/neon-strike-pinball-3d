import type { TableDef } from './types';
import {
  frameWalls, mouthWalls, ORBIT_GUIDE, MAIN_FLIPPERS, SLINGS, KICKBACK, LANE_X,
  RAMP_TO_LEFT_INLANE, RAMP_TO_RIGHT_INLANE, commonInserts, lockInserts
} from './base';

// 星際太空站：兩條交叉的軌道坡道（左坡道高高越過頂端回右側、右坡道從低處繞回左側）、
// 四顆「行星」凸塊、中央上方三標、右上對接艙（鎖球洞）、右側小擋板往左上打。

export const spaceStation: TableDef = {
  id: 'space-station',
  name: '星際太空站',
  nameEn: 'SPACE STATION',
  theme: {
    floor: ['#0a0b2e', '#070824', '#04051a'],
    neonA: 0x7b5cff,
    neonB: 0x4dd6ff,
    accent: 0xffd166,
    wall: 0x1f2552,
    guide: 0x3a3f8f,
    sky: 0x020414,
    motif: 'space'
  },
  walls: [
    ...frameWalls(),
    ...mouthWalls(-2.45),
    ...mouthWalls(1.2),
    ORBIT_GUIDE,
    // 左軌道出口的導流板：把球導回左側入口道
    { a: [-5.9, 0.3], b: [-4.55, 1.05], t: 0.2, kind: 'guide' }
  ],
  arch: { cx: 0, cz: -6.0, r: 5.9, thick: 0.5, segments: 22 },
  flippers: [
    ...MAIN_FLIPPERS,
    { id: 'UR', pivot: [4.05, 1.0], dir: -1, rest: 0.45, active: -0.5, len: 1.6, key: 'right' }
  ],
  bumpers: [
    { id: 'b1', x: -2.4, z: -6.8, r: 0.7, color: 0x1a3a8c, neon: 0x4dd6ff },
    { id: 'b2', x: 0.9, z: -7.1, r: 0.7, color: 0x3b1f8c, neon: 0x9b7bff },
    { id: 'b3', x: 2.5, z: -5.4, r: 0.7, color: 0x8c1f6a, neon: 0xff6bd6 },
    { id: 'b4', x: -0.7, z: -5.75, r: 0.7, color: 0x8c6a1a, neon: 0xffd166 }
  ],
  slings: SLINGS,
  dropBanks: [{ id: 'bank', targets: [[-1.5, -3.95], [-0.7, -3.95], [0.1, -3.95]], yaw: 0, width: 0.72 }],
  spinners: [{ id: 'spin', x: -4.6, z: -1.4, width: 2.2 }],
  rollovers: ['S', 'T', 'A', 'R'].map((label, i) => ({ id: 'lane' + i, x: LANE_X[i], z: -9.2, label, group: 'top' })),
  ramps: [
    {
      id: 'rampL',
      label: '軌道環',
      entry: { x: -2.45, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [-2.45, 0.42, -2.4],
        [-2.6, 1.3, -4.4],
        [-2.5, 2.3, -6.9],
        [-1.0, 3.0, -8.7],
        [1.2, 3.0, -8.7],
        [3.0, 2.8, -7.2],
        [4.1, 2.5, -4.8],
        [4.15, 2.0, -1.5],
        ...RAMP_TO_RIGHT_INLANE
      ],
      color: 0x4dd6ff
    },
    {
      id: 'rampR',
      label: '對接通道',
      entry: { x: 1.2, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [1.2, 0.42, -2.4],
        [1.35, 1.2, -4.2],
        [1.0, 1.9, -6.0],
        [-0.8, 2.1, -7.2],
        [-3.4, 2.1, -6.4],
        [-5.1, 2.0, -4.0],
        ...RAMP_TO_LEFT_INLANE
      ],
      color: 0x9b7bff
    }
  ],
  saucers: [{ id: 'lock', x: 3.5, z: -3.3, kick: [-0.6, 1], kickSpeed: 14 }],
  magnets: [],
  kickbacks: [KICKBACK],
  orbits: [{ id: 'orbit', x0: -1.8, x1: 1.2, zMax: -10.85 }],
  inserts: [
    { id: 'arrow-rampL', x: -2.45, z: 0.1, size: 0.7, shape: 'arrow', color: 0x4dd6ff },
    { id: 'arrow-rampR', x: 1.2, z: 0.1, size: 0.7, shape: 'arrow', color: 0x9b7bff },
    { id: 'arrow-orbit', x: -4.95, z: -0.7, size: 0.5, shape: 'arrow', color: 0xffd166 },
    { id: 'lock-light', x: 3.0, z: -2.1, size: 0.5, shape: 'arrow', color: 0xffd166, rot: -0.43 },
    ...lockInserts(2.95, -0.9, 0x7cff6b),
    { id: 'bank-light', x: -0.7, z: -2.0, size: 0.45, shape: 'arrow', color: 0xff7b00 },
    ...commonInserts(0xffd166, 0x4dd6ff)
  ],
  hints: { lock: '射右上的對接艙', bank: '中央上方三標' }
};
