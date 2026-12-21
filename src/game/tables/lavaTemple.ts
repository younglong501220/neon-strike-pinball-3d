import type { TableDef } from './types';
import {
  frameWalls, mouthWalls, ORBIT_GUIDE, MAIN_FLIPPERS, SLINGS, KICKBACK, LANE_X,
  RAMP_TO_LEFT_INLANE, RAMP_TO_RIGHT_INLANE, commonInserts, lockInserts
} from './base';

// 熔岩神殿：高聳的「熔岩瀑布」坡道越過頂端回右側、「神殿階梯」坡道從中間繞回左側、
// 兩組可擊倒標靶（中央石像、右側石柱）、左側火山口（鎖球洞，發球後繞一圈常會掉進去）、左側旋轉片。

export const lavaTemple: TableDef = {
  id: 'lava-temple',
  name: '熔岩神殿',
  nameEn: 'LAVA TEMPLE',
  theme: {
    floor: ['#2a0a06', '#1c0604', '#120302'],
    neonA: 0xff5a1f,
    neonB: 0xffb000,
    accent: 0xffe066,
    wall: 0x4a1c12,
    guide: 0x7a2e14,
    sky: 0x0e0302,
    motif: 'lava'
  },
  walls: [
    ...frameWalls(),
    ...mouthWalls(-2.45),
    ...mouthWalls(1.2),
    ORBIT_GUIDE,
    // 火山口下方的導流板
    { a: [-5.9, 1.4], b: [-4.6, 2.0], t: 0.2, kind: 'guide' }
  ],
  arch: { cx: 0, cz: -6.0, r: 5.9, thick: 0.5, segments: 22 },
  flippers: MAIN_FLIPPERS,
  bumpers: [
    { id: 'b1', x: -1.5, z: -6.7, r: 0.85, color: 0x8c1a0a, neon: 0xff5a1f },
    { id: 'b2', x: 1.1, z: -6.7, r: 0.85, color: 0x8c4a0a, neon: 0xffb000 },
    { id: 'b3', x: -0.2, z: -4.6, r: 0.85, color: 0x5a0a2a, neon: 0xff3d6e }
  ],
  slings: SLINGS,
  dropBanks: [
    { id: 'bank', targets: [[-1.25, -2.4], [-0.6, -2.4], [0.05, -2.4]], yaw: 0, width: 0.6 },
    { id: 'bank2', targets: [[3.95, -0.6], [3.95, 0.2], [3.95, 1.0]], yaw: -Math.PI / 2, width: 0.72 }
  ],
  spinners: [{ id: 'spin', x: -4.6, z: -1.4, width: 2.2 }],
  rollovers: ['F', 'I', 'R', 'E'].map((label, i) => ({ id: 'lane' + i, x: LANE_X[i], z: -9.2, label, group: 'top' })),
  ramps: [
    {
      id: 'rampL',
      label: '熔岩瀑布',
      entry: { x: -2.45, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [-2.45, 0.42, -2.4],
        [-2.7, 1.4, -4.6],
        [-3.2, 2.5, -7.4],
        [-1.8, 3.2, -9.2],
        [0.6, 3.4, -9.4],
        [2.8, 3.0, -8.0],
        [4.1, 2.6, -5.2],
        [4.15, 2.0, -1.6],
        ...RAMP_TO_RIGHT_INLANE
      ],
      color: 0xff5a1f
    },
    {
      id: 'rampR',
      label: '神殿階梯',
      entry: { x: 1.2, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [1.2, 0.42, -2.4],
        [1.35, 1.2, -4.2],
        [0.9, 1.8, -5.8],
        [-1.0, 2.0, -5.7],
        [-3.4, 2.0, -5.0],
        [-5.2, 1.9, -3.4],
        [-5.4, 1.8, -1.2],
        ...RAMP_TO_LEFT_INLANE
      ],
      color: 0xffb000
    }
  ],
  saucers: [{ id: 'lock', x: -5.3, z: 0.6, kick: [1, 0.45], kickSpeed: 14 }],
  magnets: [],
  kickbacks: [KICKBACK],
  orbits: [{ id: 'orbit', x0: -1.8, x1: 1.2, zMax: -10.85 }],
  inserts: [
    { id: 'arrow-rampL', x: -2.45, z: 0.1, size: 0.7, shape: 'arrow', color: 0xff5a1f },
    { id: 'arrow-rampR', x: 1.2, z: 0.1, size: 0.7, shape: 'arrow', color: 0xffb000 },
    { id: 'arrow-orbit', x: -4.6, z: -0.5, size: 0.45, shape: 'arrow', color: 0xffe066 },
    { id: 'lock-light', x: -4.35, z: 1.55, size: 0.45, shape: 'arrow', color: 0xffe066, rot: 0.73 },
    ...lockInserts(-3.9, 2.7, 0x7cff6b),
    { id: 'bank-light', x: -0.6, z: -1.15, size: 0.4, shape: 'arrow', color: 0xff7b00 },
    { id: 'bank-light2', x: 3.1, z: 0.2, size: 0.4, shape: 'arrow', color: 0xff7b00, rot: -Math.PI / 2 },
    ...commonInserts(0xffe066, 0xff5a1f)
  ],
  hints: { lock: '讓球掉進左側火山口', bank: '任一組三標' }
};
