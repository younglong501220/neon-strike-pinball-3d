import type { SimHooks, Simulation } from '../sim/Simulation';
import { MISSIONS, type GoalKind, type MissionSet } from './missions';
import type { TableDef } from '../tables/types';

// 計分與玩法規則。
// 坡道、環形軌道連續打中有連擊加倍；頂端通道全亮 → 獎勵倍數 +1、磁鐵待命；
// 打倒三個標靶 → 亮起鎖球與出口回彈；鎖滿 3 顆 → 三球齊發（多球），坡道與軌道變成大獎。
// 任務模式：依序完成檯面的任務，全部完成進入終極任務（限時、得分加倍），之後再來一輪。

export type GameMode = 'mission' | 'classic';

export interface MissionStatus {
  index: number;
  total: number;
  name: string;
  desc: string;
  progress: number;
  count: number;
  round: number;
  done: boolean[];
}

export interface GameStats {
  missionsDone: number;
  wizards: number;
  jackpots: number;
  bestCombo: number;
  ramps: number;
  multiballs: number;
  superJackpots: number;
  maxMultiplier: number;
}

export interface RulesStatus {
  mode: GameMode;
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
  mission: MissionStatus | null;
  wizard: { name: string; desc: string; left: number } | null;
}

export interface RulesCallbacks {
  onScore(score: number, animate: boolean): void;
  onBanner(text: string | null, kind?: 'info' | 'big'): void;
  onBall(ball: number, total: number): void;
  onGameOver(score: number, stats: GameStats): void;
  onSound(name: string): void;
}

const BALLS_PER_GAME = 3;
const BALL_SAVE_SEC = 8;
const MB_SAVE_SEC = 12;
const WIZARD_MULT = 3;

export class Rules implements SimHooks {
  sim!: Simulation;
  mode: GameMode = 'mission';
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
  gameOver = true;
  bonus = 0;
  // 任務
  missionIdx = 0;
  missionProgress = 0;
  round = 1;
  wizardUntil = 0;
  stats: GameStats = { missionsDone: 0, wizards: 0, jackpots: 0, bestCombo: 0, ramps: 0, multiballs: 0, superJackpots: 0, maxMultiplier: 1 };
  deferred: Array<{ when: () => boolean; run: () => void }> = [];
  private bannerUntil = 0;
  private cb: RulesCallbacks;
  private set: MissionSet | null;

  private def: TableDef;

  constructor(cb: RulesCallbacks, def: TableDef) {
    this.cb = cb;
    this.def = def;
    this.set = MISSIONS[def.id] ?? null;
    this.lanes = def.rollovers.map(() => false);
  }

  attach(sim: Simulation) {
    this.sim = sim;
  }

  get now() {
    return this.sim.time;
  }

  get wizardActive() {
    return this.wizardUntil > 0;
  }

  startGame(mode: GameMode = this.mode) {
    this.mode = this.set ? mode : 'classic';
    this.score = 0;
    this.ball = 1;
    this.multiplier = 1;
    this.lanes = this.def.rollovers.map(() => false);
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
    this.missionIdx = 0;
    this.missionProgress = 0;
    this.round = 1;
    this.wizardUntil = 0;
    this.stats = { missionsDone: 0, wizards: 0, jackpots: 0, bestCombo: 0, ramps: 0, multiballs: 0, superJackpots: 0, maxMultiplier: 1 };
    this.deferred.length = 0;
    this.sim.resetAll();
    this.cb.onScore(0, false);
    this.cb.onBall(1, BALLS_PER_GAME);
    this.serveNext();
    if (this.mode === 'mission' && this.set) {
      const m = this.set.missions[0];
      this.banner(`任務 1：${m.name} — ${m.desc}`, 'big', 3.5);
    }
  }

  private serveNext() {
    this.ballSaveArmed = true;
    this.ballSaveUntil = 0;
    this.sim.serveBall(false);
    if (this.mode === 'classic' || this.ball > 1) this.banner(`第 ${this.ball} 球 · 按住 S／▼ 或空白鍵蓄力發射`);
  }

  /** 加分；animate 時在得分位置跳出數字 */
  add(points: number, animate = true) {
    if (this.gameOver) return;
    const pts = Math.round(this.wizardActive ? points * WIZARD_MULT : points);
    this.score += pts;
    this.cb.onScore(this.score, animate);
    if (animate && pts >= 1000) {
      this.sim.fx.push({ kind: 'popup', x: this.sim.hx, z: this.sim.hz, name: '+' + pts.toLocaleString(), color: pts >= 20000 ? 0xff2ec4 : 0xffd166 });
    }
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
    if (this.wizardActive && this.now > this.wizardUntil) this.endWizard();
  }

  status(): RulesStatus {
    let mission: MissionStatus | null = null;
    if (this.mode === 'mission' && this.set && !this.wizardActive && this.missionIdx < this.set.missions.length) {
      const m = this.set.missions[this.missionIdx];
      mission = {
        index: this.missionIdx,
        total: this.set.missions.length,
        name: m.name,
        desc: m.desc,
        progress: this.missionProgress,
        count: this.missionTarget(),
        round: this.round,
        done: this.set.missions.map((_, i) => i < this.missionIdx)
      };
    }
    return {
      mode: this.mode,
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
      ballsInPlay: this.sim.activeCount(),
      mission,
      wizard:
        this.wizardActive && this.set
          ? { name: this.set.wizard.name, desc: this.set.wizard.desc, left: Math.max(0, this.wizardUntil - this.now) }
          : null
    };
  }

  // ------------------------------------------------------------ 任務
  private missionTarget(): number {
    if (!this.set) return 1;
    const m = this.set.missions[this.missionIdx];
    // 第二輪起數量加一些（連擊、多球除外）
    if (this.round > 1 && m.kind !== 'combo' && m.kind !== 'multiball') return m.count + this.round - 1;
    return m.count;
  }

  private count(kind: GoalKind, n = 1) {
    if (this.mode !== 'mission' || !this.set || this.wizardActive || this.gameOver) return;
    if (this.missionIdx >= this.set.missions.length) return;
    const m = this.set.missions[this.missionIdx];
    if (m.kind !== kind) return;
    if (kind === 'combo') this.missionProgress = Math.max(this.missionProgress, n);
    else this.missionProgress += n;
    const target = this.missionTarget();
    if (this.missionProgress >= target) {
      this.completeMission();
    } else if (kind !== 'combo') {
      this.banner(`任務「${m.name}」${this.missionProgress}／${target}`);
    }
  }

  private completeMission() {
    if (!this.set) return;
    const m = this.set.missions[this.missionIdx];
    const award = 25000 * (this.missionIdx + 1) * this.round;
    this.add(award);
    this.stats.missionsDone += 1;
    this.cb.onSound('award');
    this.sim.fx.push({ kind: 'shake', amount: 0.25 });
    this.missionIdx += 1;
    this.missionProgress = 0;
    if (this.missionIdx >= this.set.missions.length) {
      this.banner(`任務完成：${m.name} +${award.toLocaleString()}！全部完成，終極任務來了…`, 'big', 3);
      const t0 = this.now;
      this.deferred.push({ when: () => this.sim.time - t0 > 2.5, run: () => this.startWizard() });
    } else {
      const next = this.set.missions[this.missionIdx];
      this.banner(`任務完成：${m.name} +${award.toLocaleString()}！下一個：${next.name}`, 'big', 3.5);
    }
  }

  private startWizard() {
    if (!this.set || this.gameOver) return;
    this.wizardUntil = this.now + this.set.wizard.seconds;
    this.ballSaveUntil = this.now + 12;
    this.kickbackLit = true;
    this.banner(`★ 終極任務：${this.set.wizard.name} ★ ${this.set.wizard.desc}`, 'big', 3.5);
    this.cb.onSound('multiball');
    this.sim.fx.push({ kind: 'shake', amount: 0.4 });
  }

  private endWizard() {
    if (!this.set) return;
    this.wizardUntil = 0;
    const award = 250000 * this.round;
    this.add(award);
    this.stats.wizards += 1;
    this.round += 1;
    this.missionIdx = 0;
    this.missionProgress = 0;
    this.cb.onSound('jackpot');
    this.banner(`終極任務結束 +${award.toLocaleString()}！第 ${this.round} 輪任務開始，目標加大`, 'big', 3.5);
  }

  private comboHit(): number {
    if (this.now < this.comboUntil) this.combo += 1;
    else this.combo = 1;
    this.comboUntil = this.now + 3.5;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, this.combo);
    if (this.combo > 1) this.count('combo', this.combo);
    return this.combo;
  }

  // ------------------------------------------------------------ SimHooks
  bumper() {
    this.add(500);
    this.bonus += 50;
    this.count('bumper');
  }

  sling() {
    this.add(100, false);
  }

  dropTarget(bank: string, _i: number, allDown: boolean) {
    this.add(1500);
    this.bonus += 300;
    if (allDown) {
      this.add(10000);
      if (!this.multiball) {
        this.lockLit = true;
        this.banner(`三標全倒！鎖球亮起 ▶ ${this.def.hints.lock}`, 'big');
      } else {
        this.banner('三標全倒 +10,000', 'info');
      }
      if (!this.kickbackLit) this.kickbackLit = true;
      this.cb.onSound('bank');
      const t0 = this.now;
      const bi = Math.max(0, this.def.dropBanks.findIndex((b) => b.id === bank));
      this.deferred.push({ when: () => this.sim.time - t0 > 1.4, run: () => this.sim.resetBank(bi) });
      this.count('bank');
    }
  }

  spinner() {
    this.add(150, false);
    this.count('spinner');
  }

  rollover(id: string) {
    const idx = this.def.rollovers.findIndex((r) => r.id === id);
    if (idx < 0) return;
    this.add(this.lanes[idx] ? 500 : 1000);
    this.lanes[idx] = true;
    if (this.lanes.every(Boolean)) {
      this.lanes = this.lanes.map(() => false);
      this.multiplier = Math.min(5, this.multiplier + 1);
      this.stats.maxMultiplier = Math.max(this.stats.maxMultiplier, this.multiplier);
      const hasMagnet = this.def.magnets.length > 0;
      this.magnetReady = hasMagnet;
      this.add(5000);
      const word = this.def.rollovers.map((r) => r.label).join('');
      this.banner(`${word} 全亮！獎勵 ${this.multiplier}×${hasMagnet ? ' · 磁鐵待命' : ''}`, 'big');
      this.cb.onSound('award');
      this.count('lanes');
    }
  }

  rampEnter() {
    // 入口音效由 sim 處理
  }

  rampMade(id: string) {
    const c = this.comboHit();
    this.bonus += 1000;
    this.stats.ramps += 1;
    this.count('ramp');
    if (this.wizardActive) this.add(50000 / WIZARD_MULT);
    if (this.multiball) {
      this.jackpot(this.def.ramps.find((r) => r.id === id)?.label ?? '坡道');
      return;
    }
    this.add(2500 * c);
    if (c > 1) this.banner(`連擊 ×${c}！`);
  }

  orbit() {
    const c = this.comboHit();
    this.count('orbit');
    if (this.wizardActive) this.add(50000 / WIZARD_MULT);
    if (this.multiball) {
      this.jackpot('環形軌道');
      return;
    }
    this.add(2000 * c);
    if (c > 1) this.banner(`軌道連擊 ×${c}！`);
  }

  private jackpot(where: string) {
    this.jackpots += 1;
    this.stats.jackpots += 1;
    this.add(this.jackpotValue);
    this.banner(`JACKPOT！${where} +${this.jackpotValue.toLocaleString()}`, 'big', 2.6);
    this.cb.onSound('jackpot');
    this.sim.fx.push({ kind: 'shake', amount: 0.3 });
    this.jackpotValue += 5000;
    this.count('jackpot');
    if (this.jackpots % 3 === 0 && !this.superLit) {
      this.superLit = true;
      this.banner(`超級大獎亮起 ▶ ${this.def.hints.lock}`, 'big', 2.6);
    }
  }

  saucer(): number | 'lock' {
    this.count('saucer');
    if (this.multiball && this.superLit) {
      const v = this.jackpotValue * 4;
      this.add(v);
      this.superLit = false;
      this.stats.jackpots += 1;
      this.stats.superJackpots += 1;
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
        this.banner(`鎖住第 ${this.locks} 顆球！再打倒${this.def.hints.bank}可再鎖`, 'big');
        this.sim.queueServe(true, 0.6);
        this.ballSaveArmed = true;
      }
      return 'lock';
    }
    this.add(3000);
    if (!this.wizardActive) this.banner(`鎖球洞 +3,000（先打倒${this.def.hints.bank}才會亮）`);
    return 0.9;
  }

  private startMultiball() {
    this.multiball = true;
    this.locks = 0;
    this.jackpots = 0;
    this.superLit = false;
    this.stats.multiballs += 1;
    this.banner('★ 三球齊發 MULTIBALL ★ 打坡道拿大獎！', 'big', 3.2);
    this.cb.onSound('multiball');
    this.sim.fx.push({ kind: 'shake', amount: 0.4 });
    this.sim.releaseLocked(3, 0.8);
    this.ballSaveUntil = this.now + MB_SAVE_SEC;
    this.ballSaveArmed = false;
    this.count('multiball');
  }

  magnetArmed(): boolean {
    return this.magnetReady || this.wizardActive;
  }

  magnetGrab() {
    if (!this.wizardActive) this.magnetReady = false;
    this.add(5000);
    this.count('magnet');
    this.banner('磁鐵吸住！往上甩');
  }

  kickback(): boolean {
    if (!this.kickbackLit) return false;
    this.kickbackLit = this.wizardActive;
    this.banner(`出口回彈！（打倒${this.def.hints.bank}可再亮）`);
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
    const raw = this.bonus;
    const mult = this.multiplier;
    const b = raw * mult;
    this.wizardUntil = 0;
    if (b > 0) this.add(b, false);
    this.bonus = 0;
    this.multiplier = 1;
    this.combo = 0;
    if (this.ball >= BALLS_PER_GAME) {
      this.gameOver = true;
      this.cb.onBanner(null);
      this.cb.onGameOver(this.score, { ...this.stats });
      return;
    }
    this.ball += 1;
    this.cb.onBall(this.ball, BALLS_PER_GAME);
    this.banner(`第 ${this.ball - 1} 球結束 · 獎勵 ${raw.toLocaleString()} × ${mult} = ${b.toLocaleString()}`, 'big', 2.4);
    const t0 = this.now;
    this.deferred.push({ when: () => this.sim.time - t0 > 2.4, run: () => this.serveNext() });
  }

  flipperPressed(side: 'left' | 'right') {
    // 擋板換通道燈（左鍵往左、右鍵往右）
    const l = this.lanes;
    if (l.length < 2) return;
    if (side === 'left') this.lanes = [...l.slice(1), l[0]];
    else this.lanes = [l[l.length - 1], ...l.slice(0, -1)];
  }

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
