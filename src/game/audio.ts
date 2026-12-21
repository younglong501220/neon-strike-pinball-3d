export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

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

  public playFlipper(): void {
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

  public play(name: string): void {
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
    }
  }
}
