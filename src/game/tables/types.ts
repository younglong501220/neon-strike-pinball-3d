// 檯面資料格式：每張主題檯面只描述「東西放在哪裡」，物理（sim）與畫面（render）都讀同一份資料。
// 座標：x 左右、z 上下（z 越小越靠檯面頂端），y 高度。球半徑 0.42。

export type P2 = [number, number]; // [x, z]
export type P3 = [number, number, number]; // [x, y, z]

export interface TableTheme {
  /** 檯面底色（上、中、下） */
  floor: [string, string, string];
  /** 主霓虹色、副霓虹色、強調色 */
  neonA: number;
  neonB: number;
  accent: number;
  /** 牆與導軌顏色 */
  wall: number;
  guide: number;
  /** 場景背景與霧 */
  sky: number;
  /** 檯面圖案種類 */
  motif: 'city' | 'space' | 'ocean' | 'lava' | 'haunted' | 'jungle' | 'ice' | 'steam';
}

export interface WallDef {
  a: P2;
  b: P2;
  /** 厚度，預設 0.2 */
  t?: number;
  /** 高度，預設 1.1 */
  h?: number;
  kind?: 'wall' | 'guide' | 'post';
}

export interface FlipperDef {
  id: string;
  pivot: P2;
  /** 1 = 擋板往右延伸（左擋板），-1 = 往左延伸 */
  dir: 1 | -1;
  rest: number;
  active: number;
  len: number;
  key: 'left' | 'right';
}

export interface BumperDef {
  id: string;
  x: number;
  z: number;
  r: number;
  color: number;
  neon: number;
}

export interface SlingDef {
  id: string;
  /** 彈弓的橡皮面（兩端點）與朝向檯面中央的法線 */
  a: P2;
  b: P2;
  n: P2;
}

export interface DropBankDef {
  id: string;
  targets: P2[];
  /** 標靶面朝的方向（y 軸旋轉，0 = 面向 +z，也就是面向擋板） */
  yaw: number;
  width: number;
}

export interface SpinnerDef {
  id: string;
  x: number;
  z: number;
  width: number;
}

export interface RolloverDef {
  id: string;
  x: number;
  z: number;
  label: string;
  group: string;
}

export interface RampDef {
  id: string;
  label: string;
  /** 入口：中心 x、捕捉線 z、寬度、斜坡區深度（往 +z 延伸） */
  entry: { x: number; z: number; w: number; depth: number };
  /** 立體軌道的控制點（第一點在入口、最後一點落地） */
  path: P3[];
  color: number;
}

export interface SaucerDef {
  id: string;
  x: number;
  z: number;
  kick: P2;
  kickSpeed: number;
}

export interface MagnetDef {
  id: string;
  x: number;
  z: number;
  r: number;
}

export interface KickbackDef {
  id: string;
  /** 感應區（x 範圍、z 範圍） */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** 往上打回去的位置 */
  px: number;
}

export interface OrbitDef {
  id: string;
  x0: number;
  x1: number;
  zMax: number;
}

export interface InsertDef {
  /** 檯面上的燈：在哪、多大、什麼形狀、代表什麼 */
  id: string;
  x: number;
  z: number;
  size: number;
  shape: 'arrow' | 'circle' | 'diamond' | 'text';
  rot?: number;
  color: number;
  text?: string;
}

export interface TableDef {
  id: string;
  name: string;
  nameEn: string;
  theme: TableTheme;
  walls: WallDef[];
  arch: { cx: number; cz: number; r: number; thick: number; segments: number };
  flippers: FlipperDef[];
  bumpers: BumperDef[];
  slings: SlingDef[];
  dropBanks: DropBankDef[];
  spinners: SpinnerDef[];
  rollovers: RolloverDef[];
  ramps: RampDef[];
  saucers: SaucerDef[];
  magnets: MagnetDef[];
  kickbacks: KickbackDef[];
  orbits: OrbitDef[];
  inserts: InsertDef[];
  /** 物理微調：球的阻力（冰面較滑） */
  physics?: { damping?: number };
  /** 提示文字：鎖球洞在哪、三標在哪 */
  hints: { lock: string; bank: string };
}
