import type { TableDef } from './types';
import {
  frameWalls, mouthWalls, ORBIT_GUIDE, MAIN_FLIPPERS, UPPER_LEFT_FLIPPER, SLINGS, KICKBACK, LANE_X,
  RAMP_TO_LEFT_INLANE, RAMP_TO_RIGHT_INLANE, commonInserts, lockInserts
} from './base';

// 幽靈古堡：繞著尖塔轉一圈的「螺旋塔」坡道、短短的「密道」坡道、三顆南瓜燈凸塊、
// 上方墓碑三標、中央幽靈之手（磁鐵）、右上棺材（鎖球洞）、左側旋轉片、左上小擋板。

export const hauntedCastle: TableDef = {
  id: 'haunted-castle',
  name: '幽靈古堡',
  nameEn: 'HAUNTED CASTLE',
  theme: {
    floor: ['#1a0f2e', '#120a22', '#0a0614'],
    neonA: 0xb36bff,
    neonB: 0x7dff9b,
    accent: 0xffa53d,
    wall: 0x2c1f45,
    guide: 0x4a2f70,
    sky: 0x07040e,
    motif: 'haunted'
  },
  walls: [...frameWalls(), ...mouthWalls(-2.45), ...mouthWalls(1.2), ORBIT_GUIDE],
  arch: { cx: 0, cz: -6.0, r: 5.9, thick: 0.5, segments: 22 },
  flippers: [...MAIN_FLIPPERS, UPPER_LEFT_FLIPPER],
  bumpers: [
    { id: 'b1', x: -2.2, z: -6.6, r: 0.75, color: 0x8c4a0a, neon: 0xffa53d },
    { id: 'b2', x: 0.5, z: -7.2, r: 0.75, color: 0x8c4a0a, neon: 0xffc06b },
    { id: 'b3', x: 2.2, z: -5.8, r: 0.75, color: 0x8c4a0a, neon: 0xff8a1f }
  ],
  slings: SLINGS,
  dropBanks: [{ id: 'bank', targets: [[-1.5, -4.0], [-0.7, -4.0], [0.1, -4.0]], yaw: 0, width: 0.72 }],
  spinners: [{ id: 'spin', x: -4.6, z: -1.4, width: 2.2 }],
  rollovers: ['幽', '靈', '古', '堡'].map((label, i) => ({ id: 'lane' + i, x: LANE_X[i], z: -9.2, label, group: 'top' })),
  ramps: [
    {
      id: 'rampL',
      label: '螺旋塔',
      entry: { x: -2.45, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [-2.45, 0.42, -2.4],
        [-2.5, 1.3, -4.4],
        [-2.1, 2.2, -6.4],
        [-0.9, 2.6, -7.5],
        [-1.8, 2.8, -8.6],
        [-2.9, 3.0, -7.6],
        [-1.8, 3.2, -6.6],
        [-0.8, 3.4, -7.6],
        [-1.9, 3.4, -9.0],
        [-4.0, 3.0, -8.0],
        [-5.2, 2.6, -5.6],
        [-5.4, 2.2, -2.6],
        ...RAMP_TO_LEFT_INLANE
      ],
      color: 0xb36bff
    },
    {
      id: 'rampR',
      label: '密道',
      entry: { x: 1.2, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [1.2, 0.42, -2.4],
        [1.6, 1.2, -4.3],
        [2.6, 1.9, -5.6],
        [3.7, 2.0, -5.2],
        [4.15, 1.8, -2.6],
        ...RAMP_TO_RIGHT_INLANE
      ],
      color: 0x7dff9b
    }
  ],
  saucers: [{ id: 'lock', x: 3.5, z: -3.3, kick: [-0.6, 1], kickSpeed: 14 }],
  magnets: [{ id: 'mag', x: -0.7, z: -1.3, r: 0.85 }],
  kickbacks: [KICKBACK],
  orbits: [{ id: 'orbit', x0: -1.8, x1: 1.2, zMax: -10.85 }],
  inserts: [
    { id: 'arrow-rampL', x: -2.45, z: 0.1, size: 0.7, shape: 'arrow', color: 0xb36bff },
    { id: 'arrow-rampR', x: 1.2, z: 0.1, size: 0.7, shape: 'arrow', color: 0x7dff9b },
    { id: 'arrow-orbit', x: -4.6, z: -0.3, size: 0.5, shape: 'arrow', color: 0xffa53d },
    { id: 'lock-light', x: 3.0, z: -2.1, size: 0.5, shape: 'arrow', color: 0xffa53d, rot: -0.43 },
    ...lockInserts(2.95, -0.9, 0x7dff9b),
    { id: 'magnet-light', x: -0.7, z: 0.15, size: 0.28, shape: 'circle', color: 0x7dff9b },
    { id: 'bank-light', x: -0.7, z: -2.7, size: 0.3, shape: 'arrow', color: 0xff7b00 },
    ...commonInserts(0xffa53d, 0x7dff9b)
  ],
  hints: { lock: '射右上的棺材', bank: '上方墓碑三標' }
};
