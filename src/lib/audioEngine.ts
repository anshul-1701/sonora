import { EqBand, EqPreset } from '../types/music';

export const EQ_BANDS_DEFAULT: EqBand[] = [
  { id: '60', label: '60 Hz', frequency: 60, type: 'lowshelf', gain: 0 },
  { id: '230', label: '230 Hz', frequency: 230, type: 'peaking', gain: 0 },
  { id: '910', label: '910 Hz', frequency: 910, type: 'peaking', gain: 0 },
  { id: '3600', label: '3.6 kHz', frequency: 3600, type: 'peaking', gain: 0 },
  { id: '14000', label: '14 kHz', frequency: 14000, type: 'highshelf', gain: 0 },
];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Flat Reference', gains: [0, 0, 0, 0, 0] },
  { id: 'warm_vinyl', name: 'Warm Vinyl', gains: [3.5, 2, -0.5, -1, 1.5] },
  { id: 'bass_boost', name: 'Deep Bass', gains: [6.5, 4, 0, 1, 1.5] },
  { id: 'vocal_clarity', name: 'Vocal Clarity', gains: [-2, -1, 3.5, 4.5, 2] },
  { id: 'acoustic', name: 'Acoustic Studio', gains: [2, 1.5, 1, 2.5, 3.5] },
  { id: 'late_night', name: 'Late Night', gains: [3, 1.5, -1.5, 1, -2] },
  { id: 'electronic', name: 'Electronic', gains: [5.5, 2, -2, 3, 5] },
];

class WebAudioEqualizer {
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private preamp: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private connectedElement: HTMLAudioElement | null = null;
  private enabled = true;
  private gains: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  private preampDb = 0;

  public attach(audioEl: HTMLAudioElement): void {
    if (this.connectedElement === audioEl && this.ctx) {
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }

    if (!this.source) {
      this.source = this.ctx.createMediaElementSource(audioEl);
      this.preamp = this.ctx.createGain();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -6;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.15;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;

      this.filters = EQ_BANDS_DEFAULT.map((band, index) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = band.type;
        filter.frequency.value = band.frequency;
        filter.Q.value = 1.1;
        filter.gain.value = this.enabled ? this.gains[index] : 0;
        return filter;
      });

      // Chain: source -> preamp -> filters[0..4] -> compressor -> analyser -> destination
      let node: AudioNode = this.source;
      node.connect(this.preamp);
      node = this.preamp;
      for (const filter of this.filters) {
        node.connect(filter);
        node = filter;
      }
      node.connect(this.compressor);
      this.compressor.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.connectedElement = audioEl;
      this.applyPreamp();
    }
  }

  public async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore resume failure before gesture
      }
    }
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    this.filters.forEach((filter, idx) => {
      filter.gain.value = this.enabled ? this.gains[idx] : 0;
    });
    this.applyPreamp();
  }

  public setGains(nextGains: [number, number, number, number, number]): void {
    this.gains = [...nextGains] as [number, number, number, number, number];
    this.filters.forEach((filter, idx) => {
      filter.gain.value = this.enabled ? this.gains[idx] : 0;
    });
  }

  public setPreampDb(dbValue: number): void {
    this.preampDb = Math.max(-12, Math.min(12, dbValue));
    this.applyPreamp();
  }

  private applyPreamp(): void {
    if (!this.preamp) return;
    const activeDb = this.enabled ? this.preampDb : 0;
    this.preamp.gain.value = Math.pow(10, activeDb / 20);
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public getBinCount(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 32;
  }
}

export const audioEqualizer = new WebAudioEqualizer();
