import type { TableDef } from './types';
import {
  frameWalls, mouthWalls, ORBIT_GUIDE, MAIN_FLIPPERS, SLINGS, KICKBACK, LANE_X,
  RAMP_TO_LEFT_INLANE, RAMP_TO_RIGHT_INLANE, commonInserts, lockInserts
} from './base';

// 蒸汽工廠：五顆齒輪凸塊、「輸送帶」坡道回左側、「管線」坡道回右側、中央鍋爐（鎖球洞）、
// 右側壓力閥三標、左側旋轉片，左右兩邊都有出口回彈。

export const steamFactory: TableDef = {
  id: 'steam-factory',
  name: '蒸汽工廠',
  nameEn: 'STEAM FACTORY',
  theme: {
    floor: ['#2a1d10', '#1f150b', '#140d06'],
    neonA: 0xffb347,
    neonB: 0x4dd6c8,
    accent: 0xffe08a,
    wall: 0x4a3a24,
    guide: 0x7a5a2e,
    sky: 0x0c0804,
    motif: 'steam'
  },
  walls: [
    ...frameWalls(),
    ...mouthWalls(-2.45),
    ...mouthWalls(1.2),
    ORBIT_GUIDE,
    { a: [-5.9, 0.3], b: [-4.55, 1.05], t: 0.2, kind: 'guide' }
  ],
  arch: { cx: 0, cz: -6.0, r: 5.9, thick: 0.5, segments: 22 },
  flippers: MAIN_FLIPPERS,
  bumpers: [
    { id: 'b1', x: -2.6, z: -6.6, r: 0.6, color: 0x6b4a1a, neon: 0xffb347 },
    { id: 'b2', x: -0.9, z: -7.5, r: 0.6, color: 0x6b5a2a, neon: 0xffe08a },
    { id: 'b3', x: 0.9, z: -7.5, r: 0.6, color: 0x6b4a1a, neon: 0xffb347 },
    { id: 'b4', x: 2.5, z: -6.4, r: 0.6, color: 0x2a5a5a, neon: 0x4dd6c8 },
    { id: 'b5', x: -0.1, z: -5.5, r: 0.6, color: 0x6b5a2a, neon: 0xffe08a }
  ],
  slings: SLINGS,
  dropBanks: [{ id: 'bank', targets: [[3.95, -0.6], [3.95, 0.2], [3.95, 1.0]], yaw: -Math.PI / 2, width: 0.72 }],
  spinners: [{ id: 'spin', x: -4.6, z: -1.4, width: 2.2 }],
  rollovers: ['蒸', '汽', '工', '廠'].map((label, i) => ({ id: 'lane' + i, x: LANE_X[i], z: -9.2, label, group: 'top' })),
  ramps: [
    {
      id: 'rampL',
      label: '輸送帶',
      entry: { x: -2.45, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [-2.45, 0.42, -2.4],
        [-2.6, 1.3, -4.5],
        [-3.4, 2.3, -6.6],
        [-4.6, 2.7, -7.2],
        [-5.4, 2.5, -5.2],
        [-5.45, 2.2, -2.0],
        ...RAMP_TO_LEFT_INLANE
      ],
      color: 0xffb347
    },
    {
      id: 'rampR',
      label: '管線',
      entry: { x: 1.2, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [1.2, 0.42, -2.4],
        [1.35, 1.2, -4.2],
        [2.4, 2.0, -5.6],
        [3.6, 2.2, -4.8],
        [4.15, 2.0, -2.4],
        ...RAMP_TO_RIGHT_INLANE
      ],
      color: 0x4dd6c8
    }
  ],
  saucers: [{ id: 'lock', x: -0.7, z: -2.9, kick: [-0.35, 1], kickSpeed: 13 }],
  magnets: [],
  kickbacks: [KICKBACK, { id: 'kickR', x0: 3.5, x1: 4.5, z0: 9.2, z1: 10.6, px: 4.0 }],
  orbits: [{ id: 'orbit', x0: -1.8, x1: 1.2, zMax: -10.85 }],
  inserts: [
    { id: 'arrow-rampL', x: -2.45, z: 0.1, size: 0.7, shape: 'arrow', color: 0xffb347 },
    { id: 'arrow-rampR', x: 1.2, z: 0.1, size: 0.7, shape: 'arrow', color: 0x4dd6c8 },
    { id: 'arrow-orbit', x: -4.95, z: -0.7, size: 0.5, shape: 'arrow', color: 0xffe08a },
    { id: 'lock-light', x: -0.7, z: -1.6, size: 0.55, shape: 'arrow', color: 0xffe08a },
    ...lockInserts(-0.7, -0.6, 0x7cff6b),
    { id: 'bank-light', x: 3.1, z: 0.2, size: 0.4, shape: 'arrow', color: 0xff7b00, rot: -Math.PI / 2 },
    { id: 'kickback2', x: 4.0, z: 8.3, size: 0.32, shape: 'circle', color: 0x4dd6c8 },
    ...commonInserts(0xffe08a, 0x4dd6c8)
  ],
  hints: { lock: '射中央的鍋爐', bank: '右側壓力閥三標' }
};
