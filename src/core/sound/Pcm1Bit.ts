import type { ISoundChip } from './ISoundChip';

export interface Pcm1BitState {
  signal: boolean;
  signalChanges: number;
  lastSignalChangeT: number;
}

/**
 * MZ-1500 BEEP / テープ音声モニター用の 1bit PCM 音源。
 * CPU T-state 精度のデューティ積分 + 10Hz DC ブロッカー + 2.5kHz スピーカ LPF。
 */
export class Pcm1Bit implements ISoundChip {
  readonly name = '1-Bit PCM (BEEP)';

  private readonly clockHz: number;
  private readonly peakAmplitude: number;
  private readonly staticThresholdTStates: number;
  private readonly dcCutHz: number;
  private readonly speakerLpfHz: number;

  leftGain: number;
  rightGain: number;
  signal = false;
  signalChanges = 0;

  private tStatesPerSample = 1.0;
  private samplesRendered = 0;
  private integratedT = 0;
  private positiveT = 0;
  private negativeT = 0;
  private lastSignalChangeT = -Infinity;
  private lastLevelLeft = 0;
  private lastLevelRight = 0;

  private dcFilterR = 1.0;
  private prevDcInputLeft = 0;
  private prevDcOutputLeft = 0;
  private prevDcInputRight = 0;
  private prevDcOutputRight = 0;

  private lpfAlpha = 1.0;
  private lpfLeft = 0;
  private lpfRight = 0;
  private monitorMuted = false;
  private monitorLevel = 0;

  constructor(
    clockHz: number,
    peakAmplitude = 8000,
    staticThresholdTStates = 119472,
    leftGain = 1.0,
    rightGain = 1.0,
    dcCutHz = 10.0,
    speakerLpfHz = 2500.0,
  ) {
    this.clockHz = clockHz;
    this.peakAmplitude = peakAmplitude;
    this.staticThresholdTStates = staticThresholdTStates;
    this.leftGain = leftGain;
    this.rightGain = rightGain;
    this.dcCutHz = dcCutHz;
    this.speakerLpfHz = speakerLpfHz;
  }

  setMonitorMuted(muted: boolean): void {
    this.monitorMuted = muted;
  }

  get isMonitorMuted(): boolean {
    return this.monitorMuted;
  }

  getOutputLevel(): number {
    return this.monitorLevel;
  }

  setSignal(level: boolean, tState: number): void {
    if (level === this.signal) {
      return;
    }
    this.integrateTo(tState);
    this.signal = level;
    this.lastSignalChangeT = tState;
    this.signalChanges++;
  }

  skipTo(tState: number): void {
    if (this.tStatesPerSample > 0) {
      this.samplesRendered = Math.floor(tState / this.tStatesPerSample + 1e-9);
    }
    this.integratedT = tState;
    this.positiveT = 0;
    this.negativeT = 0;
    this.lastSignalChangeT = -Infinity;
    this.lastLevelLeft = 0;
    this.lastLevelRight = 0;
    this.prevDcInputLeft = 0;
    this.prevDcOutputLeft = 0;
    this.prevDcInputRight = 0;
    this.prevDcOutputRight = 0;
    this.lpfLeft = 0;
    this.lpfRight = 0;
    this.monitorLevel = 0;
  }

  reset(): void {
    this.samplesRendered = 0;
    this.integratedT = 0;
    this.positiveT = 0;
    this.negativeT = 0;
    this.lastSignalChangeT = -Infinity;
    this.lastLevelLeft = 0;
    this.lastLevelRight = 0;
    this.signal = false;
    this.signalChanges = 0;
    this.prevDcInputLeft = 0;
    this.prevDcOutputLeft = 0;
    this.prevDcInputRight = 0;
    this.prevDcOutputRight = 0;
    this.lpfLeft = 0;
    this.lpfRight = 0;
    this.monitorLevel = 0;
  }

  initialize(sampleRateHz: number): void {
    this.tStatesPerSample = this.clockHz / sampleRateHz;
    this.dcFilterR =
      this.dcCutHz > 0 ? Math.exp((-2.0 * Math.PI * this.dcCutHz) / sampleRateHz) : 1.0;
    this.lpfAlpha =
      this.speakerLpfHz > 0
        ? 1.0 - Math.exp((-2.0 * Math.PI * this.speakerLpfHz) / sampleRateHz)
        : 1.0;
  }

  mix(buffer: Int32Array, sampleCount: number): void {
    let batchPeak = 0;
    for (let i = 0; i < sampleCount; i++) {
      const windowEnd = (this.samplesRendered + 1) * this.tStatesPerSample;
      this.integrateTo(windowEnd);
      this.samplesRendered++;

      if (windowEnd - this.lastSignalChangeT < this.staticThresholdTStates) {
        const total = this.positiveT + this.negativeT;
        const level =
          total > 0
            ? (this.peakAmplitude * (this.positiveT - this.negativeT)) / total
            : this.signal
              ? this.peakAmplitude
              : -this.peakAmplitude;
        this.lastLevelLeft = Math.trunc(level * this.leftGain);
        this.lastLevelRight = Math.trunc(level * this.rightGain);
      } else {
        if (this.lastLevelLeft > 0) this.lastLevelLeft--;
        else if (this.lastLevelLeft < 0) this.lastLevelLeft++;

        if (this.lastLevelRight > 0) this.lastLevelRight--;
        else if (this.lastLevelRight < 0) this.lastLevelRight++;
      }

      this.positiveT = 0;
      this.negativeT = 0;

      // Left DC block + LPF
      let dcLeft = this.lastLevelLeft;
      if (this.dcFilterR < 1.0) {
        const out =
          this.lastLevelLeft - this.prevDcInputLeft + this.dcFilterR * this.prevDcOutputLeft;
        this.prevDcInputLeft = this.lastLevelLeft;
        this.prevDcOutputLeft = out;
        dcLeft = Math.round(out);
      }
      let outLeft = dcLeft;
      if (this.lpfAlpha < 1.0) {
        this.lpfLeft += this.lpfAlpha * (dcLeft - this.lpfLeft);
        outLeft = Math.round(this.lpfLeft);
      }

      // Right DC block + LPF
      let dcRight = this.lastLevelRight;
      if (this.dcFilterR < 1.0) {
        const out =
          this.lastLevelRight - this.prevDcInputRight + this.dcFilterR * this.prevDcOutputRight;
        this.prevDcInputRight = this.lastLevelRight;
        this.prevDcOutputRight = out;
        dcRight = Math.round(out);
      }
      let outRight = dcRight;
      if (this.lpfAlpha < 1.0) {
        this.lpfRight += this.lpfAlpha * (dcRight - this.lpfRight);
        outRight = Math.round(this.lpfRight);
      }

      if (!this.monitorMuted) {
        buffer[2 * i] += outLeft;
        buffer[2 * i + 1] += outRight;
        const peak = Math.max(Math.abs(outLeft), Math.abs(outRight));
        if (peak > batchPeak) {
          batchPeak = peak;
        }
      }
    }

    this.monitorLevel =
      this.monitorMuted || this.peakAmplitude <= 0
        ? 0
        : Math.min(1, Math.max(0, batchPeak / this.peakAmplitude));
  }

  private integrateTo(tState: number): void {
    if (tState <= this.integratedT) {
      return;
    }
    const delta = tState - this.integratedT;
    if (this.signal) {
      this.positiveT += delta;
    } else {
      this.negativeT += delta;
    }
    this.integratedT = tState;
  }

  exportState(): Pcm1BitState {
    return {
      signal: this.signal,
      signalChanges: this.signalChanges,
      lastSignalChangeT: Number.isFinite(this.lastSignalChangeT) ? this.lastSignalChangeT : -1,
    };
  }

  importState(s: Pcm1BitState, tState: number): void {
    this.signal = s.signal;
    this.signalChanges = s.signalChanges;
    this.skipTo(tState);
    this.lastSignalChangeT = s.lastSignalChangeT < 0 ? -Infinity : s.lastSignalChangeT;
  }
}
