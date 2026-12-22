// Warm procedural Web Audio pentatonic engine (guzheng / celesta timbre)
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0]; // C5 D5 E5 G5 A5
const BASS_CHORDS = [130.81, 146.83, 164.81, 196.0, 220.0]; // C3 D3 E3 G3 A3

export class DragonAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private muted = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (this.ctx && this.ctx.state === 'running') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.lowpass = this.ctx.createBiquadFilter();
        this.lowpass.type = 'lowpass';
        this.lowpass.frequency.value = 2600;
        this.lowpass.Q.value = 0.7;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.72;

        this.lowpass.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable
    }
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  public resume(): void {
    if (this.muted) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private playTone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'triangle',
    delay = 0,
    pitchEnd?: number
  ): void {
    if (!this.ctx || !this.lowpass || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (pitchEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, pitchEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  public playStart(): void {
    this.unlock();
    this.playTone(PENTATONIC[0], 0.45, 0.09, 'triangle', 0);
    this.playTone(PENTATONIC[2], 0.55, 0.08, 'sine', 0.08);
    this.playTone(PENTATONIC[4], 0.75, 0.07, 'sine', 0.16);
  }

  public playAmbientNote(noteIndex: number): void {
    const idx = Math.abs(noteIndex) % BASS_CHORDS.length;
    this.playTone(BASS_CHORDS[idx], 1.85, 0.035, 'sine', 0);
    this.playTone(BASS_CHORDS[idx] * 2, 1.35, 0.018, 'triangle', 0.06);
  }

  public playStar(pitchIndex: number, comboStep: number): void {
    const base = PENTATONIC[Math.abs(pitchIndex) % PENTATONIC.length];
    const slightShift = comboStep === 2 ? 1.06 : 1 + (Math.random() * 0.04 - 0.02);
    this.playTone(base * slightShift, 0.42, 0.1, 'triangle', 0);
    this.playTone(base * 2 * slightShift, 0.28, 0.032, 'sine', 0.01);
  }

  public playCombo(): void {
    PENTATONIC.forEach((f, i) => {
      this.playTone(f * 1.5, 0.85, 0.065, 'triangle', i * 0.055);
      this.playTone(f * 2, 0.65, 0.028, 'sine', i * 0.055 + 0.02);
    });
  }

  public playTailGrow(): void {
    this.playTone(392.0, 0.55, 0.07, 'sine', 0);
    this.playTone(587.33, 0.65, 0.065, 'triangle', 0.09);
  }

  public playLantern(): void {
    this.playTone(659.25, 0.5, 0.09, 'triangle', 0);
    this.playTone(783.99, 0.55, 0.085, 'sine', 0.07);
    this.playTone(1046.5, 0.85, 0.07, 'sine', 0.14);
  }

  public playPearl(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, i) => {
      this.playTone(f, 1.05, 0.06, 'sine', i * 0.045);
    });
  }

  public playGaleWarn(): void {
    this.playTone(290, 0.48, 0.04, 'sine', 0, 520);
  }

  public playCloudHit(fatal: boolean): void {
    this.playTone(155, 0.42, 0.16, 'triangle', 0, 62);
    this.playTone(98, 0.36, 0.12, 'sawtooth', 0, 54);
    if (fatal) {
      this.playTone(329.63, 0.65, 0.07, 'sine', 0.18, 293.66);
      this.playTone(220.0, 1.1, 0.08, 'triangle', 0.38, 196.0);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.lowpass = null;
    }
  }
}

export function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported devices
  }
}
