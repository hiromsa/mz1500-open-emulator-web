import type { SoundMixer } from './SoundMixer';

const MaxBatchSamples = 4096;
const BufferSeconds = 2;

function clampInt16(value: number): number {
  if (value < -32768) return -32768;
  if (value > 32767) return 32767;
  return value;
}

/**
 * マシン T-state タイムラインとオーディオ再生ストリーム (Float32Array リングバッファ) を橋渡しする。
 */
export class SoundSystem {
  static readonly DefaultSampleRate = 48000;

  readonly sampleRate: number;
  private readonly mixer: SoundMixer;
  private readonly tStatesPerSample: number;
  private readonly capacity: number;
  private readonly ring: Float32Array;
  private readonly mixBuffer = new Int32Array(MaxBatchSamples * 2);

  private samplesGenerated = 0;
  private head = 0;
  private storedPairs = 0;
  private wasSuppressed = false;

  droppedSamples = 0;
  masterVolume = 1.0;
  suppressSynthesis = false;

  constructor(
    mixer: SoundMixer,
    cpuClockHz: number,
    sampleRateHz = SoundSystem.DefaultSampleRate,
  ) {
    this.mixer = mixer;
    this.sampleRate = sampleRateHz;
    this.tStatesPerSample = cpuClockHz / sampleRateHz;
    this.capacity = sampleRateHz * BufferSeconds;
    this.ring = new Float32Array(this.capacity * 2);
    this.mixer.initialize(sampleRateHz);
  }

  get availableSamples(): number {
    return this.storedPairs;
  }

  reset(): void {
    this.head = 0;
    this.storedPairs = 0;
    this.droppedSamples = 0;
    this.samplesGenerated = 0;
    this.wasSuppressed = false;
    this.mixer.reset();
  }

  clearOutputBuffer(): void {
    this.head = 0;
    this.storedPairs = 0;
  }

  /**
   * サンプルレート再初期化時などに現在の T-state へ生成済みサンプルカウントを合わせる。
   */
  syncTimelineToTState(tState: number): void {
    this.samplesGenerated = Math.floor(tState / this.tStatesPerSample + 1e-9);
    this.mixer.resyncToTime(tState);
    this.clearOutputBuffer();
  }

  advanceTo(tState: number): void {
    const targetCount = Math.floor(tState / this.tStatesPerSample + 1e-9);
    if (this.suppressSynthesis) {
      if (targetCount > this.samplesGenerated) {
        this.samplesGenerated = targetCount;
      }
      this.wasSuppressed = true;
      return;
    }

    if (this.wasSuppressed) {
      this.wasSuppressed = false;
      this.mixer.resyncToTime(tState);
    }

    while (this.samplesGenerated < targetCount) {
      const batch = Math.min(MaxBatchSamples, targetCount - this.samplesGenerated);
      this.mixer.mix(this.mixBuffer, batch);
      this.pushSamples(this.mixBuffer, batch);
      this.samplesGenerated += batch;
    }
  }

  /**
   * 蓄積済みのステレオサンプルを dest へ読み出す。返り値は読み出した float 数 (偶数)。
   */
  read(dest: Float32Array): number {
    const pairs = Math.min(Math.floor(dest.length / 2), this.storedPairs);
    const floats = pairs * 2;
    const first = Math.min(floats, (this.capacity - this.head) * 2);
    dest.set(this.ring.subarray(this.head * 2, this.head * 2 + first), 0);
    if (floats > first) {
      dest.set(this.ring.subarray(0, floats - first), first);
    }
    this.head = (this.head + pairs) % this.capacity;
    this.storedPairs -= pairs;
    return floats;
  }

  /**
   * 現在のバッファ内サンプルを一括で切り出して Float32Array として返す (AudioWorklet 送信用)。
   */
  drainAll(): Float32Array | null {
    if (this.storedPairs <= 0) {
      return null;
    }
    const out = new Float32Array(this.storedPairs * 2);
    this.read(out);
    return out;
  }

  private pushSamples(source: Int32Array, pairs: number): void {
    if (this.storedPairs + pairs > this.capacity) {
      this.droppedSamples += pairs;
      return;
    }

    const vol = this.masterVolume;
    for (let i = 0; i < pairs; i++) {
      const tail = (this.head + this.storedPairs) % this.capacity;
      const left = (clampInt16(source[2 * i]) / 32768) * vol;
      const right = (clampInt16(source[2 * i + 1]) / 32768) * vol;
      this.ring[tail * 2] = left;
      this.ring[tail * 2 + 1] = right;
      this.storedPairs++;
    }
  }
}
