import type { TableDef, WallDef } from './types';

// 霓虹都市：原本 NEON STRIKE 檯面的重做版。
// 左右兩條立體坡道（左坡道回左側入口、右坡道回右側入口）、
// 頂端 N-E-O-N 四條通道、三顆彈跳凸塊、左側環形軌道與旋轉片、
// 中央鎖球洞、右側三連可擊倒標靶、中央磁鐵、左上小擋板、左出口回彈。

const LANE_POSTS = [-2.8, -1.5, -0.2, 1.1, 2.4];

const walls: WallDef[] = [
  // 外框
  { a: [-6.15, -6.0], b: [-6.15, 11.5], t: 0.5, h: 1.25, kind: 'wall' },
  { a: [6.15, -6.0], b: [6.15, 11.5], t: 0.5, h: 1.25, kind: 'wall' },
  // 發射道內牆與底
  { a: [4.65, -5.8], b: [4.65, 11.6], t: 0.3, h: 1.15, kind: 'wall' },
  { a: [4.6, 11.4], b: [6.2, 11.4], t: 0.4, h: 1.2, kind: 'wall' },
  // 左環形軌道導軌
  { a: [-4.35, -6.4], b: [-4.35, -3.4], t: 0.2, kind: 'guide' },
  // 左坡道入口
  { a: [-3.2, -2.95], b: [-3.2, -1.3], t: 0.2, kind: 'guide' },
  { a: [-1.7, -2.95], b: [-1.7, -1.3], t: 0.2, kind: 'guide' },
  { a: [-3.2, -2.95], b: [-1.7, -2.95], t: 0.2, kind: 'guide' },
  // 右坡道入口
  { a: [0.45, -2.95], b: [0.45, -1.3], t: 0.2, kind: 'guide' },
  { a: [1.95, -2.95], b: [1.95, -1.3], t: 0.2, kind: 'guide' },
  { a: [0.45, -2.95], b: [1.95, -2.95], t: 0.2, kind: 'guide' },
  // 頂端通道柱
  ...LANE_POSTS.map((x): WallDef => ({ a: [x, -10.0], b: [x, -8.45], t: 0.16, h: 0.9, kind: 'post' })),
  // 左下：出口／入口隔板、斜導軌、擋板下方
  { a: [-4.85, 4.0], b: [-4.85, 7.0], t: 0.15, kind: 'guide' },
  { a: [-4.85, 7.0], b: [-3.45, 8.4], t: 0.3, kind: 'guide' },
  { a: [-3.45, 8.4], b: [-2.55, 11.6], t: 0.3, kind: 'guide' },
  // 左彈弓背面
  { a: [-3.55, 4.6], b: [-3.55, 6.3], t: 0.2, kind: 'guide' },
  { a: [-3.55, 6.3], b: [-2.35, 7.35], t: 0.2, kind: 'guide' },
  // 右下
  { a: [3.45, 4.0], b: [3.45, 7.0], t: 0.15, kind: 'guide' },
  { a: [3.45, 7.0], b: [2.2, 8.4], t: 0.3, kind: 'guide' },
  { a: [2.2, 8.4], b: [1.3, 11.6], t: 0.3, kind: 'guide' },
  { a: [2.3, 4.6], b: [2.3, 6.3], t: 0.2, kind: 'guide' },
  { a: [2.3, 6.3], b: [1.1, 7.35], t: 0.2, kind: 'guide' }
];

export const neonCity: TableDef = {
  id: 'neon-city',
  name: '霓虹都市',
  nameEn: 'NEON CITY',
  theme: {
    floor: ['#12183b', '#0b102b', '#080b1f'],
    neonA: 0xff2ec4,
    neonB: 0x00e5ff,
    accent: 0xffbe0b,
    wall: 0x2a2f55,
    guide: 0x3b4d91,
    sky: 0x060816,
    motif: 'city'
  },
  walls,
  arch: { cx: 0, cz: -6.0, r: 5.9, thick: 0.5, segments: 22 },
  flippers: [
    { id: 'L', pivot: [-3.45, 8.4], dir: 1, rest: -0.46, active: 0.56, len: 2.55, key: 'left' },
    { id: 'R', pivot: [2.2, 8.4], dir: -1, rest: 0.46, active: -0.56, len: 2.55, key: 'right' },
    { id: 'UL', pivot: [-5.5, 1.5], dir: 1, rest: -0.45, active: 0.5, len: 1.7, key: 'left' }
  ],
  bumpers: [
    { id: 'b1', x: -1.5, z: -6.7, r: 0.85, color: 0x1e5bd8, neon: 0x00e5ff },
    { id: 'b2', x: 1.1, z: -6.7, r: 0.85, color: 0xb5179e, neon: 0xff4dff },
    { id: 'b3', x: -0.2, z: -4.6, r: 0.85, color: 0xd9480f, neon: 0xffd000 }
  ],
  slings: [
    { id: 'slL', a: [-3.55, 4.6], b: [-2.35, 7.35], n: [0.917, -0.4] },
    { id: 'slR', a: [2.3, 4.6], b: [1.1, 7.35], n: [-0.917, -0.4] }
  ],
  dropBanks: [
    { id: 'bank', targets: [[3.95, -0.6], [3.95, 0.2], [3.95, 1.0]], yaw: -Math.PI / 2, width: 0.72 }
  ],
  spinners: [{ id: 'spin', x: -4.6, z: -1.4, width: 2.2 }],
  rollovers: [
    { id: 'lane0', x: -2.15, z: -9.2, label: 'N', group: 'neon' },
    { id: 'lane1', x: -0.85, z: -9.2, label: 'E', group: 'neon' },
    { id: 'lane2', x: 0.45, z: -9.2, label: 'O', group: 'neon' },
    { id: 'lane3', x: 1.75, z: -9.2, label: 'N', group: 'neon' }
  ],
  ramps: [
    {
      id: 'rampL',
      label: '左坡道',
      entry: { x: -2.45, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [-2.45, 0.42, -2.4],
        [-2.65, 1.2, -4.3],
        [-3.3, 2.0, -6.2],
        [-4.3, 2.5, -7.4],
        [-5.25, 2.5, -6.5],
        [-5.4, 2.3, -3.5],
        [-5.35, 1.8, 0.0],
        [-4.8, 1.0, 3.2],
        [-4.25, 0.42, 4.8]
      ],
      color: 0x00e5ff
    },
    {
      id: 'rampR',
      label: '右坡道',
      entry: { x: 1.2, z: -2.4, w: 1.3, depth: 1.5 },
      path: [
        [1.2, 0.42, -2.4],
        [1.45, 1.2, -4.2],
        [2.2, 2.0, -6.0],
        [3.3, 2.5, -6.9],
        [4.1, 2.4, -5.4],
        [4.15, 2.1, -2.4],
        [4.0, 1.6, 0.9],
        [3.3, 0.95, 3.3],
        [2.85, 0.42, 4.8]
      ],
      color: 0xff2ec4
    }
  ],
  saucers: [{ id: 'lock', x: -0.7, z: -2.9, kick: [-0.35, 1], kickSpeed: 13 }],
  magnets: [{ id: 'mag', x: -0.4, z: 1.8, r: 0.95 }],
  kickbacks: [{ id: 'kick', x0: -5.95, x1: -4.95, z0: 9.2, z1: 10.6, px: -5.4 }],
  orbits: [{ id: 'orbit', x0: -1.8, x1: 1.2, zMax: -10.85 }],
  inserts: [
    { id: 'arrow-rampL', x: -2.45, z: 0.1, size: 0.7, shape: 'arrow', color: 0x00e5ff },
    { id: 'arrow-rampR', x: 1.2, z: 0.1, size: 0.7, shape: 'arrow', color: 0xff2ec4 },
    { id: 'arrow-orbit', x: -4.6, z: 0.2, size: 0.55, shape: 'arrow', color: 0xffbe0b },
    { id: 'lock-light', x: -0.7, z: -1.6, size: 0.55, shape: 'arrow', color: 0xffbe0b },
    { id: 'lock1', x: -1.25, z: -0.6, size: 0.2, shape: 'circle', color: 0x7cff6b },
    { id: 'lock2', x: -0.7, z: -0.6, size: 0.2, shape: 'circle', color: 0x7cff6b },
    { id: 'lock3', x: -0.15, z: -0.6, size: 0.2, shape: 'circle', color: 0x7cff6b },
    { id: 'mult2', x: -2.05, z: 5.6, size: 0.3, shape: 'diamond', color: 0xffd166, text: '2×' },
    { id: 'mult3', x: -1.15, z: 5.6, size: 0.3, shape: 'diamond', color: 0xffd166, text: '3×' },
    { id: 'mult4', x: -0.25, z: 5.6, size: 0.3, shape: 'diamond', color: 0xffd166, text: '4×' },
    { id: 'mult5', x: 0.65, z: 5.6, size: 0.3, shape: 'diamond', color: 0xffd166, text: '5×' },
    { id: 'kickback', x: -5.4, z: 8.3, size: 0.32, shape: 'circle', color: 0x00f5d4 },
    { id: 'save', x: -0.62, z: 10.7, size: 0.42, shape: 'text', color: 0x00f5d4, text: 'SAVE' },
    { id: 'magnet-light', x: -0.4, z: 3.15, size: 0.3, shape: 'circle', color: 0xff6bff },
    { id: 'bank-light', x: 3.1, z: 0.2, size: 0.4, shape: 'arrow', color: 0xff7b00, rot: -Math.PI / 2 }
  ],
  hints: { lock: '射中央的鎖球洞', bank: '右側三標' }
};
