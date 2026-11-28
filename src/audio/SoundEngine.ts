import { SCENE_CONFIG } from '../config/sceneConfig';

export class SoundEngine {
  private context: AudioContext | null = null;
  private initialized = false;

  private readonly unlockHandler = (): void => {
    this.unlock();
  };

  constructor() {
    window.addEventListener('pointerdown', this.unlockHandler, { once: true });
    window.addEventListener('keydown', this.unlockHandler, { once: true });
  }

  public unlock(): void {
    if (!this.context) {
      const AudioCtx =
        window.AudioContext ||
        (Reflect.get(window, 'webkitAudioContext') as typeof AudioContext | undefined);
      if (!AudioCtx) return;
      this.context = new AudioCtx();
    }

    if (this.context.state === 'suspended') {
      void this.context.resume();
    }

    this.initialized = true;
  }

  public playHoverChime(intensity = 1.0): void {
    if (!this.initialized || !this.context || this.context.state !== 'running') {
      return;
    }

    const { baseFrequency, frequencyRange, peakGain, attackSeconds, releaseSeconds } =
      SCENE_CONFIG.audio;
    const now = this.context.currentTime;

    const osc = this.context.createOscillator();
    const gain = this.context.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFrequency + Math.random() * frequencyRange, now);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peakGain * intensity, now + attackSeconds);
    gain.gain.exponentialRampToValueAtTime(0.001, now + releaseSeconds);

    osc.connect(gain);
    gain.connect(this.context.destination);

    osc.start(now);
    osc.stop(now + releaseSeconds);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  public dispose(): void {
    window.removeEventListener('pointerdown', this.unlockHandler);
    window.removeEventListener('keydown', this.unlockHandler);
    if (this.context) {
      void this.context.close();
      this.context = null;
    }
    this.initialized = false;
  }
}
