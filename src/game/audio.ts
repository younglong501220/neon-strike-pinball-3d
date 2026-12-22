/** 每張檯面新版外觀的撞擊聲調整：喀聲音高、咚聲音高、餘音的音高／長度／音量 */
interface HitKit {
  click: number;
  thump: number;
  ring: [number, number, number];
}

const HIT_KITS: Record<string, HitKit> = {
  'neon-city': { click: 1, thump: 1, ring: [1040, 0.2, 0.07] },
  'space-station': { click: 1.25, thump: 1.15, ring: [1480, 0.34, 0.06] },
  'deep-sea': { click: 0.45, thump: 0.8, ring: [430, 0.3, 0.09] },
  'lava-temple': { click: 0.6, thump: 0.72, ring: [260, 0.18, 0.08] },
  'haunted-castle': { click: 0.75, thump: 0.85, ring: [330, 0.4, 0.07] },
  jungle: { click: 0.55, thump: 1.3, ring: [210, 0.14, 0.12] },
  'ice-field': { click: 1.5, thump: 1.1, ring: [2350, 0.42, 0.05] },
  'steam-factory': { click: 0.9, thump: 0.9, ring: [690, 0.36, 0.08] }
};

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private kit: HitKit | null = null;
  private noiseBuf: AudioBuffer | null = null;

  /** 新版外觀用比較像真實機台的撞擊聲；null = 原版音效 */
  public setKit(tableId: string | null): void {
    this.kit = tableId ? HIT_KITS[tableId] ?? HIT_KITS['neon-city'] : null;
  }

  /** 撞擊聲：短噪音（喀）加低頻衰減（咚），依位置分左右聲道 */
  private playHit(o: { click?: [number, number, number]; thump?: [number, number, number, number]; ring?: [number, number, number]; pan?: number }): void {
    if (this.muted || !this.ctx) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      let out: AudioNode = ctx.destination;
      if (o.pan && typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.value = o.pan;
        p.connect(ctx.destination);
        out = p;
      }
      const env = (vol: number, dur: number) => {
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        g.connect(out);
        return g;
      };
      if (o.click) {
        const [freq, dur, vol] = o.click;
        if (!this.noiseBuf) {
          this.noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
          const d = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = freq;
        f.Q.value = 0.9;
        src.connect(f);
        f.connect(env(vol, dur));
        src.start(now);
        src.stop(now + dur);
      }
      if (o.thump) {
        const [f0, f1, dur, vol] = o.thump;
        const osc = ctx.createOscillator();
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + dur * 0.7);
        osc.connect(env(vol, dur));
        osc.start(now);
        osc.stop(now + dur);
      }
      if (o.ring) {
        const [freq, dur, vol] = o.ring;
        for (const k of [1, 2.76]) {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq * k;
          osc.connect(env(vol / k, dur / k));
          osc.start(now);
          osc.stop(now + dur);
        }
      }
    } catch {
      // Ignore transient Web Audio scheduling errors
    }
  }

  private playKitHit(k: HitKit, name: string, pan: number): boolean {
    const v = 0.94 + Math.random() * 0.12;
    const c = (f: number, d: number, vol: number): [number, number, number] => [f * k.click, d, vol];
    const t = (a: number, b: number, d: number, vol: number): [number, number, number, number] => [a * k.thump, b * k.thump, d, vol];
    const [rf, rd, rv] = k.ring;
    switch (name) {
      case 'bumper': this.playHit({ click: c(2600, 0.04, 0.3), thump: t(190 * v, 62, 0.16, 0.34), ring: [rf * v, rd, rv], pan }); return true;
      case 'sling': this.playHit({ click: c(3400, 0.03, 0.26), thump: t(260 * v, 95, 0.09, 0.22), pan }); return true;
      case 'drop': this.playHit({ click: c(1500, 0.05, 0.3), thump: t(150, 70, 0.12, 0.26), ring: [rf * 0.6, rd * 0.6, rv * 0.7], pan }); return true;
      case 'kickback': this.playHit({ click: c(1800, 0.05, 0.28), thump: t(130, 55, 0.2, 0.34), pan }); return true;
      case 'saucer': this.playHit({ click: c(900, 0.06, 0.22), thump: t(120, 48, 0.26, 0.32), pan }); return true;
      default: return false;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public ensure(): void {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore audio initialization errors in restricted environments
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore transient Web Audio scheduling errors
    }
  }

  public playFlipper(pan = 0): void {
    if (this.kit) {
      this.playHit({ click: [2100, 0.028, 0.26], thump: [150, 58, 0.075, 0.26], pan });
      return;
    }
    this.playTone(210, 95, 0.065, 'triangle', 0.12);
  }

  public playBumper(): void {
    this.playTone(640, 1260, 0.11, 'sine', 0.16);
    this.playTone(320, 640, 0.09, 'square', 0.05);
  }

  public playLaunch(): void {
    this.playTone(150, 520, 0.18, 'sawtooth', 0.12);
  }

  public playDrain(): void {
    this.playTone(280, 65, 0.35, 'sawtooth', 0.14);
  }

  public playSling(): void {
    this.playTone(520, 260, 0.07, 'square', 0.07);
  }

  public playDrop(): void {
    this.playTone(900, 300, 0.12, 'square', 0.08);
  }

  public playSpin(): void {
    this.playTone(1500, 1400, 0.025, 'triangle', 0.04);
  }

  public playRollover(): void {
    this.playTone(1200, 1800, 0.08, 'sine', 0.09);
  }

  public playRampIn(): void {
    this.playTone(300, 900, 0.35, 'sawtooth', 0.06);
  }

  public playRampOut(): void {
    this.playTone(880, 1320, 0.12, 'triangle', 0.1);
    this.playTone(1320, 1760, 0.12, 'triangle', 0.06);
  }

  public playSaucer(): void {
    this.playTone(200, 90, 0.22, 'sine', 0.16);
  }

  public playKick(): void {
    this.playTone(110, 420, 0.14, 'square', 0.1);
  }

  public playMagnet(): void {
    this.playTone(60, 240, 0.9, 'sawtooth', 0.07);
  }

  /** 連續音階（大獎、多球） */
  private arpeggio(notes: number[], step: number, type: OscillatorType, vol: number): void {
    if (this.muted || !this.ctx) return;
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f * 1.01, step * 1.6, type, vol), i * step * 1000);
    });
  }

  public playAward(): void {
    this.arpeggio([523, 659, 784, 1047], 0.07, 'square', 0.07);
  }

  public playLock(): void {
    this.arpeggio([392, 523, 659], 0.09, 'triangle', 0.12);
  }

  public playJackpot(): void {
    this.arpeggio([523, 659, 784, 1047, 1319, 1568], 0.06, 'square', 0.09);
  }

  public playMultiball(): void {
    this.arpeggio([262, 330, 392, 523, 392, 523, 659, 784, 1047], 0.08, 'sawtooth', 0.07);
  }

  public play(name: string, pan = 0): void {
    if (this.kit && this.playKitHit(this.kit, name, pan)) return;
    switch (name) {
      case 'bumper': return this.playBumper();
      case 'sling': return this.playSling();
      case 'drop': return this.playDrop();
      case 'spin': return this.playSpin();
      case 'rollover': return this.playRollover();
      case 'rampIn': return this.playRampIn();
      case 'rampOut': return this.playRampOut();
      case 'saucer': return this.playSaucer();
      case 'kickback': return this.playKick();
      case 'magnet': return this.playMagnet();
      case 'launch': return this.playLaunch();
      case 'drain': return this.playDrain();
      case 'award':
      case 'bank': return this.playAward();
      case 'lock': return this.playLock();
      case 'jackpot': return this.playJackpot();
      case 'multiball': return this.playMultiball();
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.noiseBuf = null;
    }
  }
}
