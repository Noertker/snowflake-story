/**
 * Synthesized Web Audio SFX engine for "Snowflake and the Prisoners".
 * Zero external audio assets — all sounds are procedurally generated and
 * safely guarded against autoplay restrictions or unavailable Web Audio APIs.
 */

class GameAudioEngine {
  public muted = false;

  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastSawTickMs = 0;

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const duration = 0.6;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    peakGain: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    q = 1.0
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(Math.max(40, startFreq), startTime);
    if (endFreq !== startFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  /** Bouncy pop + whoosh for throwing Marshy's Cookie Bombs */
  public playCookieThrow(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      this.playTone(ctx, "triangle", 260, 620, now, 0.11, 0.16);
      this.playNoise(ctx, now, 0.12, 0.08, "bandpass", 900, 2200, 1.8);
    } catch {
      // Safe fallback
    }
  }

  /** Juicy cartoon explosion + cookie crunch */
  public playCookieBoom(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Low cartoon punch
      this.playTone(ctx, "sine", 160, 42, now, 0.28, 0.24);
      this.playTone(ctx, "triangle", 220, 65, now, 0.2, 0.14);
      // Crunchy blast noise
      this.playNoise(ctx, now, 0.32, 0.2, "lowpass", 1600, 240, 0.8);
      // Crispy chocolate-chip crackle
      this.playNoise(ctx, now + 0.03, 0.14, 0.1, "bandpass", 2800, 1400, 2.5);
    } catch {
      // Safe fallback
    }
  }

  /** Metallic buzz-saw scrape while sawing or pulling cell bars */
  public playSawTick(): void {
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (nowMs - this.lastSawTickMs < 95) return;
    this.lastSawTickMs = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const pitchJitter = 0.92 + Math.random() * 0.18;
      this.playTone(ctx, "sawtooth", 310 * pitchJitter, 470 * pitchJitter, now, 0.065, 0.075);
      this.playNoise(ctx, now, 0.065, 0.06, "bandpass", 2600, 3400, 3.2);
    } catch {
      // Safe fallback
    }
  }

  /** Clanging jail bars snapping open! */
  public playBarBreak(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Metallic clang harmonics
      this.playTone(ctx, "square", 720, 480, now, 0.14, 0.12);
      this.playTone(ctx, "triangle", 1180, 860, now + 0.02, 0.22, 0.13);
      this.playTone(ctx, "sine", 1640, 1320, now + 0.04, 0.28, 0.1);
      // Snap crunch
      this.playNoise(ctx, now, 0.16, 0.14, "highpass", 1400, 800, 1.2);
      // Cheerful release chime
      this.playTone(ctx, "triangle", 523.25, 783.99, now + 0.12, 0.2, 0.11);
    } catch {
      // Safe fallback
    }
  }

  /** Magical royal chime arpeggio for Olive's Crown */
  public playCrownPickup(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((freq, i) => {
        const t = now + i * 0.065;
        this.playTone(ctx, "triangle", freq, freq * 1.01, t, 0.28, 0.14);
        this.playTone(ctx, "sine", freq * 2, freq * 2, t, 0.18, 0.05);
      });
    } catch {
      // Safe fallback
    }
  }

  /** Friendly heroic chime when shouting the truth to Voyage */
  public playTalkShout(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      this.playTone(ctx, "triangle", 440, 554.37, now, 0.11, 0.14);
      this.playTone(ctx, "triangle", 554.37, 659.25, now + 0.09, 0.16, 0.15);
      this.playTone(ctx, "sine", 880, 880, now + 0.16, 0.2, 0.11);
    } catch {
      // Safe fallback
    }
  }

  /** Whooshing ocean/sky wind boost for Ship Turbo & Voyage Pull */
  public playVoyageTurbo(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      this.playNoise(ctx, now, 0.42, 0.16, "bandpass", 420, 1900, 1.4);
      this.playTone(ctx, "sine", 240, 640, now, 0.3, 0.12);
      this.playTone(ctx, "triangle", 480, 960, now + 0.08, 0.25, 0.09);
    } catch {
      // Safe fallback
    }
  }

  /** Sparkling bell chime for Truth Rings & Wind Rings */
  public playRingCollect(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      this.playTone(ctx, "sine", 880, 880, now, 0.18, 0.14);
      this.playTone(ctx, "triangle", 1318.51, 1318.51, now + 0.06, 0.24, 0.13);
      this.playTone(ctx, "sine", 1760, 1760, now + 0.12, 0.26, 0.08);
    } catch {
      // Safe fallback
    }
  }

  /** Cartoon boink when bumped by guards, cameras, rocks, or magic orbs */
  public playHurt(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      this.playTone(ctx, "sawtooth", 300, 120, now, 0.18, 0.13);
      this.playTone(ctx, "sine", 240, 95, now + 0.03, 0.22, 0.16);
    } catch {
      // Safe fallback
    }
  }

  /** Triumphant multi-note fanfare for clearing a level or winning! */
  public playVictory(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const fanfare: Array<[number, number, number]> = [
        [523.25, 0.0, 0.14], // C5
        [659.25, 0.12, 0.14], // E5
        [783.99, 0.24, 0.14], // G5
        [1046.5, 0.36, 0.36], // C6
        [783.99, 0.56, 0.14], // G5
        [1046.5, 0.68, 0.52], // C6 hold
      ];
      for (const [freq, delay, dur] of fanfare) {
        const t = now + delay;
        this.playTone(ctx, "triangle", freq, freq, t, dur, 0.15);
        this.playTone(ctx, "sine", freq * 0.5, freq * 0.5, t, dur, 0.08);
      }
    } catch {
      // Safe fallback
    }
  }
}

export const gameAudio = new GameAudioEngine();
