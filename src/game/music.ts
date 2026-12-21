// 背景音樂：單一播放器，切歌時淡入淡出。
// 模式：依檯面（開場放標題曲、每張檯面各一首、多球和終極任務換成多球曲）／只播標題曲／全部輪播／關閉。
// 手機瀏覽器要等玩家第一次點擊或按鍵才准出聲，所以每次點擊都會試著補播。
import { gamePause } from '../pauseControl';

export type MusicMode = 'table' | 'title' | 'shuffle' | 'off';

export interface TrackInfo {
  id: string;
  file: string;
  title: string;
  label: string;
}

export const TRACKS: TrackInfo[] = [
  { id: 'title', file: 'title.mp3', title: 'Chrome Ball Velocity', label: '標題' },
  { id: 'neon-city', file: 'neon-city.mp3', title: '午夜的终点线', label: '霓虹都市' },
  { id: 'space-station', file: 'space-station.mp3', title: 'Orbital Docking Sequence', label: '星際太空站' },
  { id: 'deep-sea', file: 'deep-sea.mp3', title: 'Below the Pressure Line', label: '深海遺跡' },
  { id: 'lava-temple', file: 'lava-temple.mp3', title: 'Magma Core Descent', label: '熔岩神殿' },
  { id: 'haunted-castle', file: 'haunted-castle.mp3', title: "The Phantom's Toll", label: '幽靈古堡' },
  { id: 'jungle', file: 'jungle.mp3', title: 'Emerald Playfield', label: '叢林探險' },
  { id: 'ice-field', file: 'ice-field.mp3', title: 'Glacier Drift', label: '極光冰原' },
  { id: 'steam-factory', file: 'steam-factory.mp3', title: 'Piston Overdrive', label: '蒸汽工廠' },
  { id: 'multiball', file: 'multiball.mp3', title: 'Maximum Tilt', label: '多球' }
];

export const MUSIC_MODES: { id: MusicMode; name: string; desc: string }[] = [
  { id: 'table', name: '依檯面', desc: '每張檯面各一首，多球時換成多球曲' },
  { id: 'title', name: '只放標題曲', desc: '整場都放標題曲' },
  { id: 'shuffle', name: '全部輪播', desc: '10 首隨機輪流播' },
  { id: 'off', name: '關閉', desc: '不放背景音樂' }
];

const PREF_KEY = 'neon-strike-3d-save-v1:bgm';
const FADE_SEC = 1.2;

interface Deck {
  el: HTMLAudioElement;
  gain: GainNode | null;
  track: string | null;
  level: number; // 0..1 目前淡入程度
  target: number;
}

type Listener = () => void;

class MusicPlayer {
  mode: MusicMode = 'table';
  volume = 0.6;
  private sceneTable: string | null = null;
  private intense = false;
  private decks: Deck[] = [];
  private active = 0;
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private shuffleOrder: string[] = [];
  private shuffleIdx = 0;
  private holdPaused = false;
  private listeners = new Set<Listener>();
  private started = false;

  constructor() {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw) {
        const p = JSON.parse(raw) as { mode?: MusicMode; volume?: number };
        if (p.mode && MUSIC_MODES.some((m) => m.id === p.mode)) this.mode = p.mode;
        if (typeof p.volume === 'number' && p.volume >= 0 && p.volume <= 1) this.volume = p.volume;
      }
    } catch {
      // 讀不到偏好就用預設
    }
  }

  /** 第一次需要時才建立（掛上點擊解鎖、暫停連動） */
  private init() {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      // iPhone 開靜音鍵時也能聽到音樂
      if (nav.audioSession) nav.audioSession.type = 'playback';
    } catch {
      // 不支援就算了
    }
    for (let i = 0; i < 2; i++) {
      const el = new Audio();
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      el.addEventListener('ended', () => {
        if (this.mode === 'shuffle' && i === this.active) this.nextShuffle();
      });
      this.decks.push({ el, gain: null, track: null, level: 0, target: 0 });
    }
    const unlock = () => this.unlock();
    ['pointerup', 'touchend', 'click', 'keydown'].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
    gamePause.subscribe((p) => {
      this.holdPaused = p;
      this.syncPlayback();
    });
    document.addEventListener('visibilitychange', () => this.syncPlayback());
  }

  /** 接上 Web Audio，用增益調音量（iPhone 的 audio 元素不能直接調音量） */
  private ensureGraph() {
    if (this.ctx) return;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      for (const d of this.decks) {
        const src = ctx.createMediaElementSource(d.el);
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(g).connect(ctx.destination);
        d.gain = g;
        d.el.volume = 1;
      }
      this.ctx = ctx;
    } catch {
      this.ctx = null;
    }
  }

  private unlock() {
    if (!this.started) return;
    this.ensureGraph();
    if (this.ctx && this.ctx.state === 'suspended' && !this.holdPaused && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
    this.syncPlayback();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  private save() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ mode: this.mode, volume: this.volume }));
    } catch {
      // 無法存就算了
    }
  }

  setMode(m: MusicMode) {
    if (m === this.mode) return;
    this.mode = m;
    if (m === 'shuffle') this.reshuffle();
    this.save();
    this.update();
    this.emit();
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    this.save();
    this.applyLevels();
    this.emit();
  }

  /** 目前畫面：tableId 為 null 代表選單或結算；intense 代表多球或終極任務 */
  setScene(tableId: string | null, intense: boolean) {
    if (tableId === this.sceneTable && intense === this.intense && this.started) return;
    this.sceneTable = tableId;
    this.intense = intense;
    this.init();
    this.update();
  }

  nowPlaying(): TrackInfo | null {
    const d = this.decks[this.active];
    if (!d || !d.track || this.mode === 'off') return null;
    return TRACKS.find((t) => t.id === d.track) ?? null;
  }

  private reshuffle() {
    const ids = TRACKS.map((t) => t.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    this.shuffleOrder = ids;
    this.shuffleIdx = 0;
  }

  private nextShuffle() {
    this.shuffleIdx += 1;
    if (this.shuffleIdx >= this.shuffleOrder.length) this.reshuffle();
    this.update(true);
    this.emit();
  }

  private wanted(): string | null {
    switch (this.mode) {
      case 'off':
        return null;
      case 'title':
        return 'title';
      case 'shuffle':
        if (!this.shuffleOrder.length) this.reshuffle();
        return this.shuffleOrder[this.shuffleIdx];
      default:
        if (!this.sceneTable) return 'title';
        if (this.intense) return 'multiball';
        return TRACKS.some((t) => t.id === this.sceneTable) ? this.sceneTable : 'title';
    }
  }

  private update(force = false) {
    if (!this.started) return;
    const want = this.wanted();
    const cur = this.decks[this.active];
    if (!force && cur.track === want && cur.target > 0) {
      cur.el.loop = this.mode !== 'shuffle';
      this.syncPlayback();
      return;
    }
    // 目前那首淡出
    cur.target = 0;
    if (want) {
      const nextIdx = 1 - this.active;
      const d = this.decks[nextIdx];
      const info = TRACKS.find((t) => t.id === want)!;
      if (d.track !== want) {
        d.el.src = `./audio/${info.file}`;
        d.track = want;
        d.level = 0;
      }
      // 多球曲從頭放；檯面曲接著上次停的地方
      if (want === 'multiball' || this.mode === 'shuffle') {
        try {
          d.el.currentTime = 0;
        } catch {
          // 還沒載入時設不了
        }
      }
      d.el.loop = this.mode !== 'shuffle';
      d.target = 1;
      this.active = nextIdx;
    }
    this.syncPlayback();
    this.startFade();
    this.emit();
  }

  /** 依暫停、分頁、目標音量決定哪幾首要真的在播 */
  private syncPlayback() {
    if (!this.started) return;
    const hold = this.holdPaused || document.hidden;
    for (const d of this.decks) {
      const shouldPlay = !hold && d.track !== null && (d.target > 0 || d.level > 0.001);
      if (shouldPlay && d.el.paused) {
        d.el.play().catch(() => {
          // 還沒解鎖，等下一次點擊
        });
      } else if (!shouldPlay && !d.el.paused) {
        d.el.pause();
      }
    }
    if (this.ctx) {
      if (hold && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      else if (!hold && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
  }

  private applyLevels() {
    for (const d of this.decks) {
      const v = d.level * d.level * this.volume;
      if (d.gain) d.gain.gain.value = v;
      else d.el.volume = Math.min(1, v);
    }
  }

  private startFade() {
    if (this.timer !== null) return;
    let last = performance.now();
    this.timer = window.setInterval(() => {
      const now = performance.now();
      const step = Math.min(0.2, (now - last) / 1000) / FADE_SEC;
      last = now;
      let busy = false;
      for (const d of this.decks) {
        if (d.level < d.target) d.level = Math.min(d.target, d.level + step);
        else if (d.level > d.target) d.level = Math.max(d.target, d.level - step);
        if (d.level !== d.target) busy = true;
      }
      this.applyLevels();
      if (!busy) {
        window.clearInterval(this.timer!);
        this.timer = null;
        this.syncPlayback();
      }
    }, 40);
  }
}

export const music = new MusicPlayer();
