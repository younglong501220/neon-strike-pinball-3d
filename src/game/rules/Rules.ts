import type { SimHooks, Simulation } from '../sim/Simulation';

// 計分與玩法規則（第一階段：霓虹都市）。
// 坡道、環形軌道連續打中有連擊加倍；N-E-O-N 通道全亮 → 獎勵倍數 +1、磁鐵待命；
// 打倒三個標靶 → 亮起鎖球與出口回彈；鎖滿 3 顆 → 三球齊發（多球），坡道與軌道變成大獎。

export interface RulesStatus {
  score: number;
  ball: number;
  ballsTotal: number;
  multiplier: number;
  lanes: boolean[];
  lockLit: boolean;
  locks: number;
  multiball: boolean;
  jackpotValue: number;
  superLit: boolean;
  kickbackLit: boolean;
  ballSave: number;
  magnetArmed: boolean;
  combo: number;
  gameOver: boolean;
  ballsInPlay: number;
}

export interface RulesCallbacks {
  onScore(score: number, animate: boolean): void;
  onBanner(text: string | null, kind?: 'info' | 'big'): void;
  onBall(ball: number, total: number): void;
  onGameOver(score: number): void;
  onSound(name: string): void;
}

const BALLS_PER_GAME = 3;
const BALL_SAVE_SEC = 8;
const MB_SAVE_SEC = 12;

export class Rules implements SimHooks {
  sim!: Simulation;
  score = 0;
  ball = 1;
  multiplier = 1;
  lanes = [false, false, false, false];
  lockLit = false;
  locks = 0;
  multiball = false;
  jackpotValue = 25000;
  jackpots = 0;
  superLit = false;
  kickbackLit = true;
  ballSaveUntil = 0;
  ballSaveArmed = true;
  magnetReady = false;
  combo = 0;
  comboUntil = 0;
  gameOver = false;
  bonus = 0;
  private bannerUntil = 0;
  private cb: RulesCallbacks;

  constructor(cb: RulesCallbacks) {
    this.cb = cb;
  }

  attach(sim: Simulation) {
    this.sim = sim;
  }

  get now() {
    return this.sim.time;
  }

  startGame() {
    this.score = 0;
    this.ball = 1;
    this.multiplier = 1;
    this.lanes = [false, false, false, false];
    this.lockLit = false;
    this.locks = 0;
    this.multiball = false;
    this.jackpots = 0;
    this.jackpotValue = 25000;
    this.superLit = false;
    this.kickbackLit = true;
    this.magnetReady = false;
    this.combo = 0;
    this.gameOver = false;
    this.bonus = 0;
    this.sim.resetAll();
    this.cb.onScore(0, false);
    this.cb.onBall(1, BALLS_PER_GAME);
    this.serveNext();
  }

  private serveNext() {
    this.ballSaveArmed = true;
    this.ballSaveUntil = 0;
    this.sim.serveBall(false);
    this.banner(`第 ${this.ball} 球 · 按住 S／▼ 蓄力發射`);
  }

  add(points: number, animate = true) {
    if (this.gameOver) return;
    this.score += points;
    this.cb.onScore(this.score, animate);
  }

  banner(text: string, kind: 'info' | 'big' = 'info', sec = 2.2) {
    this.bannerUntil = this.now + sec;
    this.cb.onBanner(text, kind);
  }

  /** 每一幀由引擎呼叫 */
  tick() {
    if (this.bannerUntil && this.now > this.bannerUntil) {
      this.bannerUntil = 0;
      this.cb.onBanner(null);
    }
    if (this.combo && this.now > this.comboUntil) this.combo = 0;
  }

  status(): RulesStatus {
    return {
      score: this.score,
      ball: this.ball,
      ballsTotal: BALLS_PER_GAME,
      multiplier: this.multiplier,
      lanes: this.lanes,
      lockLit: this.lockLit,
      locks: this.locks,
      multiball: this.multiball,
      jackpotValue: this.jackpotValue,
      superLit: this.superLit,
      kickbackLit: this.kickbackLit,
      ballSave: Math.max(0, this.ballSaveUntil - this.now),
      magnetArmed: this.magnetReady,
      combo: this.combo,
      gameOver: this.gameOver,
      ballsInPlay: this.sim.activeCount()
    };
  }

  private comboHit(): number {
    if (this.now < this.comboUntil) this.combo += 1;
    else this.combo = 1;
    this.comboUntil = this.now + 3.5;
    return this.combo;
  }

  // ------------------------------------------------------------ SimHooks
  bumper() {
    this.add(500);
    this.bonus += 50;
  }

  sling() {
    this.add(100, false);
  }

  dropTarget(_bank: string, _i: number, allDown: boolean) {
    this.add(1500);
    this.bonus += 300;
    if (allDown) {
      this.add(10000);
      if (!this.multiball) {
        this.lockLit = true;
        this.banner('三標全倒！鎖球亮起 ▶ 射左上方的洞', 'big');
      } else {
        this.banner('三標全倒 +10,000', 'info');
      }
      if (!this.kickbackLit) this.kickbackLit = true;
      this.cb.onSound('bank');
      const sim = this.sim;
      const t0 = this.now;
      const wait = () => sim.time - t0 > 1.4;
      this.deferred.push({ when: wait, run: () => sim.resetBank(0) });
    }
  }

  spinner() {
    this.add(150, false);
  }

  rollover(id: string) {
    const idx = Number(id.replace('lane', ''));
    if (Number.isNaN(idx)) return;
    this.add(this.lanes[idx] ? 500 : 1000);
    this.lanes[idx] = true;
    if (this.lanes.every(Boolean)) {
      this.lanes = [false, false, false, false];
      this.multiplier = Math.min(5, this.multiplier + 1);
      this.magnetReady = true;
      this.add(5000);
      this.banner(`NEON 全亮！獎勵 ${this.multiplier}× · 磁鐵待命`, 'big');
      this.cb.onSound('award');
    }
  }

  rampEnter() {
    // 入口音效由 sim 處理
  }

  rampMade(id: string) {
    const c = this.comboHit();
    this.bonus += 1000;
    if (this.multiball) {
      this.jackpot(id === 'rampL' ? '左坡道' : '右坡道');
      return;
    }
    const pts = 2500 * c;
    this.add(pts);
    this.banner(c > 1 ? `連擊 ×${c}！+${pts.toLocaleString()}` : `坡道 +${pts.toLocaleString()}`);
  }

  orbit() {
    const c = this.comboHit();
    if (this.multiball) {
      this.jackpot('環形軌道');
      return;
    }
    const pts = 2000 * c;
    this.add(pts);
    this.banner(c > 1 ? `軌道連擊 ×${c}！+${pts.toLocaleString()}` : `環形軌道 +${pts.toLocaleString()}`);
  }

  private jackpot(where: string) {
    this.jackpots += 1;
    this.add(this.jackpotValue);
    this.banner(`JACKPOT！${where} +${this.jackpotValue.toLocaleString()}`, 'big', 2.6);
    this.cb.onSound('jackpot');
    this.sim.fx.push({ kind: 'shake', amount: 0.3 });
    this.jackpotValue += 5000;
    if (this.jackpots % 3 === 0 && !this.superLit) {
      this.superLit = true;
      this.banner('超級大獎亮起 ▶ 射左上方的洞', 'big', 2.6);
    }
  }

  saucer(): number | 'lock' {
    if (this.multiball && this.superLit) {
      const v = this.jackpotValue * 4;
      this.add(v);
      this.superLit = false;
      this.banner(`SUPER JACKPOT！+${v.toLocaleString()}`, 'big', 3);
      this.cb.onSound('jackpot');
      this.sim.fx.push({ kind: 'shake', amount: 0.45 });
      return 1.4;
    }
    if (this.lockLit && !this.multiball) {
      this.lockLit = false;
      this.locks += 1;
      this.add(7500);
      this.cb.onSound('lock');
      if (this.locks >= 3) {
        // 等這顆球真的鎖住後再開始
        const t0 = this.now;
        this.multiball = true;
        this.deferred.push({ when: () => this.sim.time - t0 > 0.4, run: () => this.startMultiball() });
      } else {
        this.banner(`鎖住第 ${this.locks} 顆球！再打倒三標可再鎖`, 'big');
        this.sim.queueServe(true, 0.6);
        this.ballSaveArmed = true;
      }
      return 'lock';
    }
    this.add(3000);
    this.banner('鎖球洞 +3,000（先打倒右側三標才會亮）');
    return 0.9;
  }

  private startMultiball() {
    this.multiball = true;
    this.locks = 0;
    this.jackpots = 0;
    this.superLit = false;
    this.banner('★ 三球齊發 MULTIBALL ★ 打坡道拿大獎！', 'big', 3.2);
    this.cb.onSound('multiball');
    this.sim.fx.push({ kind: 'shake', amount: 0.4 });
    this.sim.releaseLocked(3, 0.8);
    this.ballSaveUntil = this.now + MB_SAVE_SEC;
    this.ballSaveArmed = false;
  }

  magnetArmed(): boolean {
    return this.magnetReady;
  }

  magnetGrab() {
    this.magnetReady = false;
    this.add(5000);
    this.banner('磁鐵吸住！往上甩 +5,000');
  }

  kickback(): boolean {
    if (!this.kickbackLit) return false;
    this.kickbackLit = false;
    this.banner('出口回彈！（打倒三標可再亮）');
    return true;
  }

  launched() {
    if (this.ballSaveArmed) {
      this.ballSaveArmed = false;
      this.ballSaveUntil = this.now + BALL_SAVE_SEC;
    }
  }

  drain() {
    if (this.gameOver) return;
    if (this.now < this.ballSaveUntil) {
      this.sim.queueServe(true, 0.2);
      this.banner('救球！BALL SAVED', 'big', 1.6);
      return;
    }
    const left = this.sim.activeCount();
    if (this.multiball) {
      if (left <= 1) {
        this.multiball = false;
        this.superLit = false;
        this.banner('多球結束', 'info');
      }
      if (left >= 1) return;
    } else if (left >= 1) {
      return;
    }
    this.endOfBall();
  }

  private endOfBall() {
    const b = this.bonus * this.multiplier;
    if (b > 0) this.add(b);
    this.bonus = 0;
    this.multiplier = 1;
    this.combo = 0;
    if (this.ball >= BALLS_PER_GAME) {
      this.gameOver = true;
      this.cb.onBanner(null);
      this.cb.onGameOver(this.score);
      return;
    }
    this.ball += 1;
    this.cb.onBall(this.ball, BALLS_PER_GAME);
    this.banner(`獎勵 ${b.toLocaleString()} 分`, 'info', 1.6);
    // 稍等再放下一顆
    const t0 = this.now;
    this.deferred.push({ when: () => this.sim.time - t0 > 1.2, run: () => this.serveNext() });
  }

  flipperPressed(side: 'left' | 'right') {
    // 擋板換通道燈（左鍵往左、右鍵往右）
    const l = this.lanes;
    if (side === 'left') this.lanes = [l[1], l[2], l[3], l[0]];
    else this.lanes = [l[3], l[0], l[1], l[2]];
  }

  // 延後執行的事
  deferred: Array<{ when: () => boolean; run: () => void }> = [];
  runDeferred() {
    for (let i = this.deferred.length - 1; i >= 0; i--) {
      if (this.deferred[i].when()) {
        const d = this.deferred[i];
        this.deferred.splice(i, 1);
        d.run();
      }
    }
  }
}
