import type { TableDef } from './types';
import {
  frameWalls, mouthWalls, ORBIT_GUIDE, MAIN_FLIPPERS, UPPER_LEFT_FLIPPER, SLINGS, KICKBACK, LANE_X,
  RAMP_TO_LEFT_INLANE, commonInserts, lockInserts
} from './base';

// 深海遺跡：一條在頂端繞一圈的「漩渦坡道」、三顆珊瑚凸塊、上方三標、
// 中央漩渦磁鐵（把球往上甩向三標）、右側沉船凹槽（鎖球洞）、右側旋轉片、左上小擋板。

export const deepSea: TableDef = {
  id: 'deep-sea',
  name: '深海遺跡',
  nameEn: 'DEEP SEA RUINS',
  theme: {
    floor: ['#05263a', '#03192b', '#020f1c'],
    neonA: 0x00c2a8,
    neonB: 0x4fc3ff,
    accent: 0xffc857,
    wall: 0x163a4f,
    guide: 0x1f5f7a,
    sky: 0x010c16,
    motif: 'ocean'
  },
  walls: [...frameWalls(), ...mouthWalls(-2.45), ...mouthWalls(1.2), ORBIT_GUIDE],
  arch: { cx: 0, cz: -6.0, r: 5.9, thick: 0.5, segments: 22 },
  flippers: [...MAIN_FLIPPERS, UPPER_LEFT_FLIPPER],
  bumpers: [
    { id: 'b1', x: -2.6, z: -6.0, r: 0.8, color: 0x8c1f3a, neon: 0xff6b8b },
    { id: 'b2', x: -0.5, z: -7.2, r: 0.8, color: 0x0a6b5e, neon: 0x00f5d4 },
    { id: 'b3', x: 1.5, z: -6.0, r: 0.8, color: 0x8c5a12, neon: 0xffb347 }
  ],
  slings: SLINGS,
  dropBanks: [{ id: 'bank', targets: [[-1.5, -4.1], [-0.7, -4.1], [0.1, -4.1]], yaw: 0, width: 0.72 }],
  spinners: [{ id: 'spin', x: 3.6, z: -2.0, width: 1.6 }],
  rollovers: ['D', 'E', 'E', 'P'].map((label, i) => ({ id: 'lane' + i, x: LANE_X[i], z: -9.2, label, group: 'top' })),
  ramps: [
    {
      id: 'rampL',
      label: '漩渦坡道',
      entry: { x: -2.45, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [-2.45, 0.42, -2.4],
        [-2.4, 1.3, -4.4],
        [-1.6, 2.2, -6.6],
        [-1.4, 2.4, -7.3],
        [-0.2, 2.6, -8.4],
        [1.0, 2.8, -7.2],
        [-0.2, 3.0, -6.0],
        [-1.5, 3.1, -7.2],
        [-3.2, 2.8, -8.2],
        [-5.0, 2.5, -6.0],
        [-5.4, 2.2, -3.0],
        ...RAMP_TO_LEFT_INLANE
      ],
      color: 0x00f5d4
    }
  ],
  saucers: [{ id: 'lock', x: 1.2, z: -2.3, kick: [0, 1], kickSpeed: 14 }],
  magnets: [{ id: 'mag', x: -0.7, z: -1.3, r: 0.85 }],
  kickbacks: [KICKBACK],
  orbits: [{ id: 'orbit', x0: -1.8, x1: 1.2, zMax: -10.85 }],
  inserts: [
    { id: 'arrow-rampL', x: -2.45, z: 0.1, size: 0.7, shape: 'arrow', color: 0x00f5d4 },
    { id: 'arrow-orbit', x: -4.6, z: -0.3, size: 0.5, shape: 'arrow', color: 0xffc857 },
    { id: 'lock-light', x: 1.2, z: -0.5, size: 0.5, shape: 'arrow', color: 0xffc857 },
    ...lockInserts(1.2, 0.6, 0x7cff6b),
    { id: 'magnet-light', x: -0.7, z: 0.15, size: 0.28, shape: 'circle', color: 0x4fc3ff },
    { id: 'bank-light', x: -0.7, z: -2.75, size: 0.3, shape: 'arrow', color: 0xff7b00 },
    ...commonInserts(0xffc857, 0x00f5d4)
  ],
  hints: { lock: '射右側沉船凹槽', bank: '上方三標' }
};
