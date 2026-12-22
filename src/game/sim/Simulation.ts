import * as CANNON from 'cannon-es';
import type { TableDef, FlipperDef, P2 } from '../tables/types';
import { samplePath, pathAt, type SampledPath } from './path';

// 彈珠台物理：只管球、擋板、機關怎麼動，不畫圖、不計分。
// 發生的事（撞凸塊、過坡道、進洞……）透過 hooks 交給規則（Rules）處理。

export const BALL_RADIUS = 0.42;
export const PLUNGER_SPAWN = { x: 5.35, z: 9.0 };
export const PLUNGER_REST_Z = 9.75;
const MAX_BALLS = 6;
const FIXED_DT = 1 / 120;
const DRAIN_Z = 11.45;
const Y_AXIS = new CANNON.Vec3(0, 1, 0);

export type BallState = 'idle' | 'play' | 'ramp' | 'saucer' | 'magnet' | 'locked';

export interface Ball {
  id: number;
  body: CANNON.Body;
  state: BallState;
  inWorld: boolean;
  inShooter: boolean;
  /** 坡道、鎖球洞、磁鐵用 */
  mechIdx: number;
  rampS: number;
  rampSpeed: number;
  holdT: number;
  holdStart: P2;
  /** 畫面用位置 */
  x: number;
  y: number;
  z: number;
  spin: number;
  age: number;
  stuck: number;
  prevX: number;
  prevZ: number;
  /** 上一小步的畫面位置（畫面在兩小步之間補位置用，不影響物理） */
  lx: number;
  ly: number;
  lz: number;
  cooldown: Map<string, number>;
}

export interface FlipperState {
  def: FlipperDef;
  body: CANNON.Body;
  angle: number;
  /** 上一小步的角度（畫面補間用） */
  prevAngle: number;
}

export interface DropTargetState {
  body: CANNON.Body;
  down: boolean;
  /** 0 = 立起、1 = 完全倒下（畫面動畫） */
  drop: number;
  x: number;
  z: number;
}

export interface FxEvent {
  kind: 'spark' | 'shake' | 'sound' | 'flash' | 'popup';
  x?: number;
  z?: number;
  nx?: number;
  nz?: number;
  color?: number;
  amount?: number;
  name?: string;
  id?: string;
}

export interface SimHooks {
  bumper(id: string): void;
  sling(id: string): void;
  dropTarget(bankId: string, index: number, allDown: boolean): void;
  spinner(id: string): void;
  rollover(id: string): void;
  rampEnter(id: string): void;
  rampMade(id: string): void;
  orbit(id: string): void;
  /** 球掉進洞：回傳要停多久後吐出；回傳 'lock' 表示鎖住這顆球 */
  saucer(id: string): number | 'lock';
  magnetArmed(id: string): boolean;
  magnetGrab(id: string): void;
  kickback(id: string): boolean;
  launched(): void;
  drain(): void;
  flipperPressed(side: 'left' | 'right'): void;
}

export class Simulation {
  readonly def: TableDef;
  readonly world: CANNON.World;
  readonly balls: Ball[] = [];
  readonly flippers: FlipperState[] = [];
  readonly drops: DropTargetState[][] = [];
  readonly spinnerAngle: number[] = [];
  readonly spinnerOmega: number[] = [];
  readonly ramps: SampledPath[] = [];
  readonly bumperFlash: number[] = [];
  readonly slingFlash: number[] = [];
  readonly saucerCooldown: number[] = [];
  readonly magnetActive: number[] = [];
  readonly fx: FxEvent[] = [];
  keys = { left: false, right: false, down: false };
  plungerCharge = 0;
  charging = false;
  gateClosed = false;
  time = 0;
  /** 最近一次觸發事件的位置（規則用來顯示得分） */
  hx = 0;
  hz = 0;
  hooks: SimHooks;

  private ballMat = new CANNON.Material('ball');
  private bumperBodies: CANNON.Body[] = [];
  private gateBody: CANNON.Body;
  private ballByBody = new Map<number, Ball>();
  private pendingBumper: Array<{ ball: Ball; idx: number }> = [];
  private pendingSling: Array<{ ball: Ball; idx: number }> = [];
  private pendingDrop: Array<{ bank: number; idx: number }> = [];
  private pendingAutoLaunch: number[] = [];
  private pendingServe: Array<{ t: number; auto: boolean }> = [];
  private acc = 0;
  private spinnerHalf: number[] = [];
  private tmp = [0, 0, 0, 0, 0, 0];

  constructor(def: TableDef, hooks: SimHooks) {
    this.def = def;
    this.hooks = hooks;
    const world = new CANNON.World();
    world.gravity.set(0, -28.0, 11.8);
    world.broadphase = new CANNON.NaiveBroadphase();
    (world.solver as CANNON.GSSolver).iterations = 15;
    this.world = world;

    const floorMat = new CANNON.Material('floor');
    const wallMat = new CANNON.Material('wall');
    const bumperMat = new CANNON.Material('bumper');
    const flipperMat = new CANNON.Material('flipper');
    const ballMat = this.ballMat;
    world.addContactMaterial(new CANNON.ContactMaterial(ballMat, floorMat, { friction: 0.008, restitution: 0.08 }));
    world.addContactMaterial(new CANNON.ContactMaterial(ballMat, wallMat, { friction: 0.02, restitution: 0.62 }));
    world.addContactMaterial(new CANNON.ContactMaterial(ballMat, bumperMat, { friction: 0, restitution: 1.2 }));
    world.addContactMaterial(new CANNON.ContactMaterial(ballMat, flipperMat, { friction: 0.04, restitution: 0.55 }));
    world.addContactMaterial(new CANNON.ContactMaterial(ballMat, ballMat, { friction: 0.01, restitution: 0.85 }));

    const floor = new CANNON.Body({ mass: 0, material: floorMat });
    floor.addShape(new CANNON.Plane());
    floor.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    world.addBody(floor);
    const glass = new CANNON.Body({ mass: 0, material: floorMat });
    glass.addShape(new CANNON.Plane());
    glass.position.set(0, 1.15, 0);
    glass.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
    world.addBody(glass);

    const addBox = (x: number, z: number, len: number, thick: number, h: number, yaw: number, mat: CANNON.Material) => {
      const body = new CANNON.Body({ mass: 0, material: mat });
      body.addShape(new CANNON.Box(new CANNON.Vec3(len / 2, h / 2, thick / 2)));
      body.position.set(x, h / 2, z);
      if (yaw) body.quaternion.setFromAxisAngle(Y_AXIS, yaw);
      world.addBody(body);
      return body;
    };

    for (const w of def.walls) {
      const dx = w.b[0] - w.a[0];
      const dz = w.b[1] - w.a[1];
      const len = Math.hypot(dx, dz);
      const t = w.t ?? 0.2;
      addBox((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2, len + t * 0.5, t, w.h ?? 1.1, Math.atan2(-dz, dx), wallMat);
    }
    const arch = def.arch;
    for (let i = 0; i < arch.segments; i++) {
      const th = ((i + 0.5) / arch.segments) * Math.PI;
      const rm = arch.r + arch.thick / 2;
      addBox(Math.cos(th) * rm + arch.cx, arch.cz - Math.sin(th) * rm, 1.15, arch.thick, 1.25, th - Math.PI / 2, wallMat);
    }

    // 發射道單向閘門
    this.gateBody = new CANNON.Body({ mass: 0, material: wallMat });
    this.gateBody.addShape(new CANNON.Box(new CANNON.Vec3(0.15, 0.55, 2.1)));
    this.gateBody.position.set(4.65, 0.55, -7.85);

    // 擋板
    for (const f of def.flippers) {
      const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: flipperMat });
      body.addShape(new CANNON.Box(new CANNON.Vec3(f.len / 2, 0.5, f.len > 2 ? 0.23 : 0.2)), new CANNON.Vec3(f.dir * (f.len / 2 - 0.15), 0, 0));
      body.position.set(f.pivot[0], 0.5, f.pivot[1]);
      body.quaternion.setFromAxisAngle(Y_AXIS, f.rest);
      world.addBody(body);
      this.flippers.push({ def: f, body, angle: f.rest, prevAngle: f.rest });
    }

    // 凸塊
    def.bumpers.forEach((b, idx) => {
      const body = new CANNON.Body({ mass: 0, material: bumperMat });
      body.addShape(new CANNON.Cylinder(b.r, b.r, 1.2, 20));
      body.position.set(b.x, 0.6, b.z);
      world.addBody(body);
      this.bumperBodies.push(body);
      this.bumperFlash.push(0);
      let last = 0;
      body.addEventListener('collide', (e: { body: CANNON.Body }) => {
        const ball = this.ballByBody.get(e.body.id);
        if (!ball || this.time - last < 0.06) return;
        last = this.time;
        this.pendingBumper.push({ ball, idx });
      });
    });

    // 彈弓
    def.slings.forEach((s, idx) => {
      const dx = s.b[0] - s.a[0];
      const dz = s.b[1] - s.a[1];
      const len = Math.hypot(dx, dz);
      const body = addBox((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, len, 0.24, 1.0, Math.atan2(-dz, dx), wallMat);
      this.slingFlash.push(0);
      let last = 0;
      body.addEventListener('collide', (e: { body: CANNON.Body }) => {
        const ball = this.ballByBody.get(e.body.id);
        if (!ball || this.time - last < 0.12) return;
        last = this.time;
        this.pendingSling.push({ ball, idx });
      });
    });

    // 可擊倒標靶
    def.dropBanks.forEach((bank, bi) => {
      const list: DropTargetState[] = [];
      bank.targets.forEach((t, ti) => {
        const body = new CANNON.Body({ mass: 0, material: wallMat });
        body.addShape(new CANNON.Box(new CANNON.Vec3(bank.width / 2, 0.5, 0.13)));
        body.position.set(t[0], 0.5, t[1]);
        body.quaternion.setFromAxisAngle(Y_AXIS, bank.yaw);
        world.addBody(body);
        const st: DropTargetState = { body, down: false, drop: 0, x: t[0], z: t[1] };
        body.addEventListener('collide', (e: { body: CANNON.Body }) => {
          if (st.down || !this.ballByBody.has(e.body.id)) return;
          st.down = true;
          this.pendingDrop.push({ bank: bi, idx: ti });
        });
        list.push(st);
      });
      this.drops.push(list);
    });

    def.spinners.forEach(() => {
      this.spinnerAngle.push(0);
      this.spinnerOmega.push(0);
      this.spinnerHalf.push(0);
    });
    def.ramps.forEach((r) => this.ramps.push(samplePath(r.path)));
    def.saucers.forEach(() => this.saucerCooldown.push(0));
    def.magnets.forEach(() => this.magnetActive.push(0));

    for (let i = 0; i < MAX_BALLS; i++) {
      const body = new CANNON.Body({ mass: 1, material: ballMat, linearDamping: def.physics?.damping ?? 0.015, angularDamping: 0.02 });
      body.addShape(new CANNON.Sphere(BALL_RADIUS));
      const ball: Ball = {
        id: i, body, state: 'idle', inWorld: false, inShooter: false, mechIdx: -1,
        rampS: 0, rampSpeed: 0, holdT: 0, holdStart: [0, 0],
        x: 0, y: -10, z: 0, spin: 0, age: 0, stuck: 0, prevX: 0, prevZ: 0, lx: 0, ly: -10, lz: 0, cooldown: new Map()
      };
      this.ballByBody.set(body.id, ball);
      this.balls.push(ball);
    }
  }

  // ---------------------------------------------------------------- 球的進出
  private addToWorld(ball: Ball) {
    if (!ball.inWorld) {
      this.world.addBody(ball.body);
      ball.inWorld = true;
    }
  }

  private removeFromWorld(ball: Ball) {
    if (ball.inWorld) {
      this.world.removeBody(ball.body);
      ball.inWorld = false;
    }
  }

  /** 檯面上還在動的球（不含鎖住的） */
  activeCount(): number {
    return this.balls.filter((b) => b.state !== 'idle' && b.state !== 'locked').length;
  }

  /** 放一顆球到發射道；auto = 自動發射 */
  serveBall(auto: boolean, delay = 0): Ball | null {
    const ball = this.balls.find((b) => b.state === 'idle');
    if (!ball) return null;
    ball.state = 'play';
    ball.inShooter = true;
    ball.age = 0;
    ball.stuck = 0;
    ball.cooldown.clear();
    const b = ball.body;
    b.position.set(PLUNGER_SPAWN.x, BALL_RADIUS, PLUNGER_SPAWN.z);
    b.velocity.set(0, 0, 0);
    b.angularVelocity.set(0, 0, 0);
    this.addToWorld(ball);
    this.syncBall(ball);
    this.setGate(false);
    if (auto) this.pendingAutoLaunch.push(this.time + 0.35 + delay);
    return ball;
  }

  /** 把鎖住的球數換成場上的球（多球開始時用） */
  releaseLocked(count: number, startDelay = 0.6) {
    let n = 0;
    for (const b of this.balls) {
      if (n >= count) break;
      if (b.state === 'locked') {
        b.state = 'idle';
        n++;
      }
    }
    for (let i = 0; i < n; i++) this.queueServe(true, startDelay + i * 1.0);
  }

  /** 排隊放球：發射道空出來才放下一顆 */
  queueServe(auto: boolean, delay = 0) {
    this.pendingServe.push({ t: this.time + delay, auto });
  }

  lockBall(ball: Ball) {
    this.removeFromWorld(ball);
    ball.state = 'locked';
    ball.y = -10;
  }

  resetAll() {
    for (const b of this.balls) {
      this.removeFromWorld(b);
      b.state = 'idle';
      b.y = -10;
    }
    this.pendingAutoLaunch.length = 0;
    this.pendingServe.length = 0;
    this.pendingBumper.length = 0;
    this.pendingSling.length = 0;
    this.plungerCharge = 0;
    this.charging = false;
    this.drops.forEach((_, i) => this.resetBank(i));
  }

  resetBank(bankIdx: number) {
    for (const t of this.drops[bankIdx]) {
      if (t.down) {
        t.down = false;
        this.world.addBody(t.body);
      }
    }
  }

  private setGate(closed: boolean) {
    if (closed === this.gateClosed) return;
    this.gateClosed = closed;
    if (closed) this.world.addBody(this.gateBody);
    else this.world.removeBody(this.gateBody);
  }

  private shooterBalls(): Ball[] {
    return this.balls.filter((b) => b.state === 'play' && b.inWorld && b.body.position.x > 4.65 && b.body.position.z > 6.0);
  }

  hasBallInShooter(): boolean {
    return this.shooterBalls().length > 0;
  }

  // ---------------------------------------------------------------- 操作
  setFlipper(side: 'left' | 'right', pressed: boolean) {
    if (pressed && !this.keys[side]) this.hooks.flipperPressed(side);
    this.keys[side] = pressed;
  }

  setPlunger(down: boolean) {
    this.keys.down = down;
    if (down) {
      if (this.hasBallInShooter()) this.charging = true;
    } else if (this.charging) {
      this.charging = false;
      const eff = Math.max(0.28, this.plungerCharge);
      for (const b of this.shooterBalls()) {
        b.body.velocity.set((Math.random() - 0.5) * 0.25, 0, -(24.5 + eff * 22));
      }
      this.fx.push({ kind: 'sound', name: 'launch' });
      this.plungerCharge = 0;
    }
  }

  /** 這一幀落在兩個物理小步之間的哪裡（0～1），畫面補間用 */
  get alpha(): number {
    return Math.min(1, this.acc / FIXED_DT);
  }

  // ---------------------------------------------------------------- 主迴圈
  step(dt: number) {
    this.time += dt;
    if (this.charging && this.hasBallInShooter()) {
      this.plungerCharge = Math.min(1, this.plungerCharge + dt * 1.15);
    }
    for (let i = this.pendingAutoLaunch.length - 1; i >= 0; i--) {
      if (this.time >= this.pendingAutoLaunch[i]) {
        this.pendingAutoLaunch.splice(i, 1);
        const shooter = this.shooterBalls();
        if (shooter.length) {
          // 一次只發一顆，其他排隊
          const b = shooter.sort((p, q) => q.body.position.z - p.body.position.z)[0];
          b.body.velocity.set((Math.random() - 0.5) * 0.2, 0, -44);
          this.fx.push({ kind: 'sound', name: 'launch' });
        }
      }
    }

    if (this.pendingServe.length && this.time >= this.pendingServe[0].t) {
      const laneBusy = this.balls.some((b) => b.state === 'play' && b.inShooter);
      if (!laneBusy) {
        const s = this.pendingServe.shift()!;
        this.serveBall(s.auto);
      }
    }

    this.acc += dt;
    let n = 0;
    while (this.acc >= FIXED_DT && n < 8) {
      this.substep(FIXED_DT);
      this.acc -= FIXED_DT;
      n++;
    }
    if (n === 8) this.acc = 0;

    // 視覺用的衰減
    for (let i = 0; i < this.bumperFlash.length; i++) this.bumperFlash[i] = Math.max(0, this.bumperFlash[i] - dt * 4.2);
    for (let i = 0; i < this.slingFlash.length; i++) this.slingFlash[i] = Math.max(0, this.slingFlash[i] - dt * 6);
    for (const bank of this.drops) for (const t of bank) t.drop += ((t.down ? 1 : 0) - t.drop) * Math.min(1, dt * 14);
    for (let i = 0; i < this.saucerCooldown.length; i++) this.saucerCooldown[i] = Math.max(0, this.saucerCooldown[i] - dt);
  }

  private updateFlipper(f: FlipperState, dt: number) {
    const pressed = this.keys[f.def.key];
    const target = pressed ? f.def.active : f.def.rest;
    const diff = target - f.angle;
    if (Math.abs(diff) < 0.0005) {
      f.angle = target;
      f.body.angularVelocity.set(0, 0, 0);
      f.body.quaternion.setFromAxisAngle(Y_AXIS, f.angle);
      return;
    }
    const speed = pressed ? 24 : 14;
    const delta = Math.max(-speed * dt, Math.min(speed * dt, diff));
    f.body.angularVelocity.set(0, delta / dt, 0);
    f.angle += delta;
    f.body.quaternion.setFromAxisAngle(Y_AXIS, f.angle);
  }

  private substep(dt: number) {
    for (const f of this.flippers) {
      f.prevAngle = f.angle;
      this.updateFlipper(f, dt);
    }
    for (const b of this.balls) {
      b.lx = b.x;
      b.ly = b.y;
      b.lz = b.z;
      if (b.inWorld) {
        b.prevX = b.body.position.x;
        b.prevZ = b.body.position.z;
      }
    }
    this.world.step(dt);

    // 凸塊：把球彈開
    while (this.pendingBumper.length) {
      const { ball, idx } = this.pendingBumper.shift()!;
      const bd = this.def.bumpers[idx];
      const v = ball.body.velocity;
      const dx = ball.body.position.x - bd.x;
      const dz = ball.body.position.z - bd.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d;
      const nz = dz / d;
      const jitter = (Math.random() - 0.5) * 0.12;
      const sp = Math.min(28, Math.max(16.5, Math.hypot(v.x, v.z) * 1.12 + 4.5));
      v.x = (nx - nz * jitter) * sp;
      v.z = (nz + nx * jitter) * sp;
      this.bumperFlash[idx] = 1;
      this.fx.push({ kind: 'spark', x: bd.x + nx * bd.r, z: bd.z + nz * bd.r, nx, nz, color: bd.neon });
      this.fx.push({ kind: 'shake', amount: 0.14 });
      this.fx.push({ kind: 'sound', name: 'bumper' });
      this.hx = bd.x;
      this.hz = bd.z;
      this.hooks.bumper(bd.id);
    }
    // 彈弓
    while (this.pendingSling.length) {
      const { ball, idx } = this.pendingSling.shift()!;
      const s = this.def.slings[idx];
      const v = ball.body.velocity;
      const along = v.x * -s.n[1] + v.z * s.n[0];
      v.x = s.n[0] * 17 + -s.n[1] * along * 0.4;
      v.z = s.n[1] * 17 + s.n[0] * along * 0.4;
      this.slingFlash[idx] = 1;
      this.fx.push({ kind: 'spark', x: ball.body.position.x, z: ball.body.position.z, nx: s.n[0], nz: s.n[1], color: 0xffffff });
      this.fx.push({ kind: 'sound', name: 'sling' });
      this.hx = ball.body.position.x;
      this.hz = ball.body.position.z;
      this.hooks.sling(s.id);
    }
    // 標靶倒下
    while (this.pendingDrop.length) {
      const { bank, idx } = this.pendingDrop.shift()!;
      const t = this.drops[bank][idx];
      this.world.removeBody(t.body);
      const allDown = this.drops[bank].every((d) => d.down);
      this.fx.push({ kind: 'sound', name: 'drop' });
      this.fx.push({ kind: 'spark', x: t.x, z: t.z, nx: -1, nz: 0, color: 0xff7b00 });
      this.hx = t.x - 0.8;
      this.hz = t.z;
      this.hooks.dropTarget(this.def.dropBanks[bank].id, idx, allDown);
    }

    for (const ball of this.balls) {
      if (ball.state === 'idle' || ball.state === 'locked') continue;
      ball.age += dt;
      if (ball.inWorld) this.updateBallInWorld(ball, dt);
      else this.updateBallOffWorld(ball, dt);
      for (const [k, v] of ball.cooldown) {
        if (v <= dt) ball.cooldown.delete(k);
        else ball.cooldown.set(k, v - dt);
      }
    }

    // 旋轉片
    for (let i = 0; i < this.spinnerAngle.length; i++) {
      this.spinnerOmega[i] *= Math.pow(0.35, dt);
      if (this.spinnerOmega[i] < 0.6) this.spinnerOmega[i] = 0;
      this.spinnerAngle[i] += this.spinnerOmega[i] * dt;
      const half = Math.floor(this.spinnerAngle[i] / Math.PI);
      if (half > this.spinnerHalf[i]) {
        this.spinnerHalf[i] = half;
        this.fx.push({ kind: 'sound', name: 'spin' });
        this.hx = this.def.spinners[i].x;
        this.hz = this.def.spinners[i].z;
        this.hooks.spinner(this.def.spinners[i].id);
      }
    }

    // 發射道：球離開後關上閘門
    const anyInLane = this.balls.some((b) => b.state === 'play' && b.inShooter);
    if (!anyInLane && !this.gateClosed && this.pendingAutoLaunch.length === 0 && this.pendingServe.length === 0) this.setGate(true);
  }

  private cd(ball: Ball, key: string, sec: number): boolean {
    if (ball.cooldown.has(key)) return false;
    ball.cooldown.set(key, sec);
    return true;
  }

  private updateBallInWorld(ball: Ball, dt: number) {
    const p = ball.body.position;
    const v = ball.body.velocity;
    if (p.y < BALL_RADIUS) p.y = BALL_RADIUS;
    if (v.y > 2.5) v.y = 2.5;
    const sp2 = v.x * v.x + v.z * v.z;
    if (sp2 > 48 * 48) {
      const k = 48 / Math.sqrt(sp2);
      v.x *= k;
      v.z *= k;
    }

    if (ball.inShooter && p.x < 4.25) {
      ball.inShooter = false;
      ball.age = 0;
      this.hooks.launched();
    }

    // 坡道
    for (let i = 0; i < this.def.ramps.length; i++) {
      const e = this.def.ramps[i].entry;
      if (Math.abs(p.x - e.x) > e.w / 2) continue;
      if (p.z > e.z && p.z < e.z + e.depth) {
        v.z += 30 * dt; // 斜坡：慢的球會滑回來
      }
      if (ball.prevZ >= e.z && p.z < e.z && v.z < 0) {
        const speed = Math.min(22, Math.max(12, Math.hypot(v.x, v.z) * 0.9));
        this.removeFromWorld(ball);
        ball.state = 'ramp';
        ball.mechIdx = i;
        ball.rampS = 0;
        ball.rampSpeed = speed;
        this.fx.push({ kind: 'sound', name: 'rampIn' });
        this.hooks.rampEnter(this.def.ramps[i].id);
        this.syncBall(ball);
        return;
      }
    }

    // 鎖球洞
    for (let i = 0; i < this.def.saucers.length; i++) {
      const s = this.def.saucers[i];
      if (this.saucerCooldown[i] > 0) continue;
      if (Math.hypot(p.x - s.x, p.z - s.z) < 0.48) {
        this.removeFromWorld(ball);
        ball.state = 'saucer';
        ball.mechIdx = i;
        ball.holdStart = [p.x, p.z];
        ball.holdT = 0;
        this.fx.push({ kind: 'sound', name: 'saucer' });
        this.hx = s.x;
        this.hz = s.z;
        const r = this.hooks.saucer(s.id);
        if (r === 'lock') {
          this.lockBall(ball);
          this.saucerCooldown[i] = 1.2;
        } else {
          ball.holdT = r;
        }
        this.syncBall(ball);
        return;
      }
    }

    // 磁鐵
    for (let i = 0; i < this.def.magnets.length; i++) {
      const m = this.def.magnets[i];
      if (Math.hypot(p.x - m.x, p.z - m.z) < m.r && this.hooks.magnetArmed(m.id)) {
        this.removeFromWorld(ball);
        ball.state = 'magnet';
        ball.mechIdx = i;
        ball.holdT = 1.1;
        ball.holdStart = [p.x, p.z];
        this.magnetActive[i] = 1;
        this.fx.push({ kind: 'sound', name: 'magnet' });
        this.hx = m.x;
        this.hz = m.z;
        this.hooks.magnetGrab(m.id);
        return;
      }
    }

    // 出口回彈
    for (const k of this.def.kickbacks) {
      if (p.x > k.x0 && p.x < k.x1 && p.z > k.z0 && p.z < k.z1 && v.z > 0 && this.cd(ball, k.id, 1)) {
        this.hx = k.px;
        this.hz = k.z0;
        if (this.hooks.kickback(k.id)) {
          p.x = k.px;
          v.set(0.25, 0, -33);
          this.fx.push({ kind: 'sound', name: 'kickback' });
          this.fx.push({ kind: 'spark', x: k.px, z: p.z, nx: 0, nz: -1, color: 0x00f5d4 });
          this.fx.push({ kind: 'shake', amount: 0.2 });
        }
      }
    }

    // 頂端通道
    for (const r of this.def.rollovers) {
      if (Math.hypot(p.x - r.x, p.z - r.z) < 0.45 && this.cd(ball, r.id, 0.8)) {
        this.fx.push({ kind: 'sound', name: 'rollover' });
        this.hx = r.x;
        this.hz = r.z;
        this.hooks.rollover(r.id);
      }
    }

    // 旋轉片
    for (let i = 0; i < this.def.spinners.length; i++) {
      const s = this.def.spinners[i];
      if (Math.abs(p.x - s.x) < s.width / 2 && (ball.prevZ - s.z) * (p.z - s.z) < 0) {
        this.spinnerOmega[i] = Math.min(60, this.spinnerOmega[i] + Math.abs(v.z) * 2.2);
      }
    }

    // 環形軌道
    for (const o of this.def.orbits) {
      if (p.z < o.zMax && p.x > o.x0 && p.x < o.x1 && ball.age > 1.8 && this.cd(ball, o.id, 1.5)) {
        this.hx = p.x;
        this.hz = p.z + 1.5;
        this.hooks.orbit(o.id);
      }
    }

    // 卡住時推一下
    // （擋板區除外，那裡停住通常是玩家在托球）
    if (!ball.inShooter && p.z < 7.0) {
      if (Math.hypot(v.x, v.z) < 0.12) {
        ball.stuck += dt;
        if (ball.stuck > 2.2) {
          v.set((Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 2), 0, Math.random() < 0.5 ? -3 : 4);
          ball.stuck = 0;
        }
      } else ball.stuck = 0;
    }

    // 漏球
    if (p.z > DRAIN_Z && p.x < 4.5) {
      this.removeFromWorld(ball);
      ball.state = 'idle';
      ball.y = -10;
      this.fx.push({ kind: 'sound', name: 'drain' });
      this.hooks.drain();
      return;
    }
    this.syncBall(ball);
  }

  private updateBallOffWorld(ball: Ball, dt: number) {
    const out = this.tmp;
    if (ball.state === 'ramp') {
      const path = this.ramps[ball.mechIdx];
      pathAt(path, ball.rampS, out);
      // 下坡加速、上坡減速
      ball.rampSpeed = Math.min(24, Math.max(9, ball.rampSpeed - out[4] * 22 * dt));
      ball.rampS += ball.rampSpeed * dt;
      pathAt(path, ball.rampS, out);
      ball.x = out[0];
      ball.y = Math.max(BALL_RADIUS, out[1] + (ball.rampS < path.total - 0.5 ? 0.12 : 0));
      ball.z = out[2];
      ball.spin += ball.rampSpeed * dt / BALL_RADIUS;
      if (ball.rampS >= path.total) {
        const hl = Math.hypot(out[3], out[5]) || 1;
        const sp = ball.rampSpeed * 0.75;
        ball.body.position.set(out[0], BALL_RADIUS, out[2]);
        ball.body.velocity.set((out[3] / hl) * sp, 0, (out[5] / hl) * sp);
        ball.body.angularVelocity.set(0, 0, 0);
        ball.state = 'play';
        this.addToWorld(ball);
        this.fx.push({ kind: 'sound', name: 'rampOut' });
        this.hx = this.def.ramps[ball.mechIdx].entry.x;
        this.hz = this.def.ramps[ball.mechIdx].entry.z + 1;
        this.hooks.rampMade(this.def.ramps[ball.mechIdx].id);
      }
      return;
    }
    if (ball.state === 'saucer') {
      const s = this.def.saucers[ball.mechIdx];
      const k = 0.25;
      ball.x += (s.x - ball.x) * k;
      ball.z += (s.z - ball.z) * k;
      ball.y += (0.18 - ball.y) * k;
      ball.holdT -= dt;
      if (ball.holdT <= 0) this.kickSaucer(ball);
      return;
    }
    if (ball.state === 'magnet') {
      const m = this.def.magnets[ball.mechIdx];
      ball.x += (m.x - ball.x) * Math.min(1, dt * 9);
      ball.z += (m.z - ball.z) * Math.min(1, dt * 9);
      ball.y = BALL_RADIUS;
      ball.spin += dt * 30;
      ball.holdT -= dt;
      if (ball.holdT <= 0) {
        ball.body.position.set(m.x, BALL_RADIUS, m.z);
        ball.body.velocity.set((Math.random() - 0.5) * 5, 0, -29);
        ball.body.angularVelocity.set(0, 0, 0);
        ball.state = 'play';
        ball.cooldown.set('magnet', 1.5);
        this.magnetActive[ball.mechIdx] = 0;
        this.addToWorld(ball);
        this.fx.push({ kind: 'sound', name: 'kickback' });
        this.fx.push({ kind: 'shake', amount: 0.18 });
      }
    }
  }

  private kickSaucer(ball: Ball) {
    const i = ball.mechIdx;
    const s = this.def.saucers[i];
    const kl = Math.hypot(s.kick[0], s.kick[1]);
    const kx = s.kick[0] / kl;
    const kz = s.kick[1] / kl;
    ball.body.position.set(s.x + kx * 0.55, BALL_RADIUS, s.z + kz * 0.55);
    ball.body.velocity.set(kx * s.kickSpeed, 0, kz * s.kickSpeed);
    ball.body.angularVelocity.set(0, 0, 0);
    ball.state = 'play';
    this.saucerCooldown[i] = 0.8;
    this.addToWorld(ball);
    this.fx.push({ kind: 'sound', name: 'kickback' });
    this.fx.push({ kind: 'spark', x: s.x, z: s.z, nx: kx, nz: kz, color: 0xffbe0b });
  }

  private syncBall(ball: Ball) {
    if (!ball.inWorld) return;
    const p = ball.body.position;
    ball.x = p.x;
    ball.y = p.y;
    ball.z = p.z;
  }

  // ---------------------------------------------------------------- 測試用
  /** 直接把一顆球放到某處、給速度（測試與除錯用） */
  debugPlace(x: number, z: number, vx: number, vz: number): Ball | null {
    const ball = this.balls.find((b) => b.state === 'idle');
    if (!ball) return null;
    ball.state = 'play';
    ball.inShooter = false;
    ball.age = 5;
    ball.cooldown.clear();
    ball.body.position.set(x, BALL_RADIUS, z);
    ball.body.velocity.set(vx, 0, vz);
    ball.body.angularVelocity.set(0, 0, 0);
    this.addToWorld(ball);
    this.syncBall(ball);
    return ball;
  }
}
