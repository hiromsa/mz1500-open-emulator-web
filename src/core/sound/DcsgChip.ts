import type { IoPortDevice } from '../io/IoDevices';
import type { ISoundChip } from './ISoundChip';

const NoiseFeedback = 0x10000;
const NoiseDestinationTap = 2;
const NoiseSourceTap = 3;

class DcsgChannelState {
  count = 0;
  period = 1;
  volume = 0;
  signal = false;
}

export interface Sn76489State {
  registers: number[];
  latchIndex: number;
  noiseGenerator: number;
  channels: Array<{ count: number; period: number; volume: number; signal: boolean }>;
}

/**
 * TI SN76489AN (DCSG) 音源エミュレーション (トーン 3ch + ノイズ 1ch)。
 * Common Source Code Project (sn76489an.cpp) / mz1500-open-emulator 準拠。
 */
export class Sn76489An implements ISoundChip {
  readonly name = 'SN76489AN PSG';

  private readonly clockHz: number;
  private readonly peakAmplitude: number;
  private readonly channels: [
    DcsgChannelState,
    DcsgChannelState,
    DcsgChannelState,
    DcsgChannelState,
  ] = [
    new DcsgChannelState(),
    new DcsgChannelState(),
    new DcsgChannelState(),
    new DcsgChannelState(),
  ];
  private readonly registers = new Uint16Array(8);
  private readonly amplitudeTable = new Int32Array(16);
  private readonly mutedChannels = [false, false, false, false];
  private readonly batchPeaks = new Int32Array(4);
  private readonly channelLevels = new Float32Array(4);

  private latchIndex = 0;
  private noiseGenerator = NoiseFeedback;
  private diff = 0;

  leftGain: number;
  rightGain: number;

  constructor(clockHz: number, peakAmplitude = 8000, leftGain = 1.0, rightGain = 1.0) {
    this.clockHz = clockHz;
    this.peakAmplitude = peakAmplitude;
    this.leftGain = leftGain;
    this.rightGain = rightGain;
    this.reset();
  }

  writeData(value: number): void {
    const val = value & 0xff;
    if ((val & 0x80) !== 0) {
      this.latchIndex = (val >> 4) & 7;
      switch (this.latchIndex) {
        case 0:
        case 2:
        case 4:
          this.registers[this.latchIndex] =
            (this.registers[this.latchIndex] & 0x3f0) | (val & 0x0f);
          this.updateTonePeriod(this.latchIndex >> 1);
          break;
        case 1:
        case 3:
        case 5:
        case 7:
          this.registers[this.latchIndex] = val & 0x0f;
          this.channels[this.latchIndex >> 1].volume = this.amplitudeTable[val & 0x0f];
          break;
        case 6: {
          this.registers[6] = val;
          const rate = val & 3;
          this.channels[3].period = rate === 3 ? this.channels[2].period << 1 : 1 << (rate + 5);
          this.noiseGenerator = NoiseFeedback;
          this.channels[3].signal = false;
          break;
        }
      }
    } else {
      switch (this.latchIndex & 7) {
        case 0:
        case 2:
        case 4:
          this.registers[this.latchIndex] =
            (this.registers[this.latchIndex] & 0x0f) | ((val << 4) & 0x3f0);
          this.updateTonePeriod(this.latchIndex >> 1);
          break;
      }
    }
  }

  reset(): void {
    for (let i = 0; i < 4; i++) {
      const ch = this.channels[i];
      ch.count = 0;
      ch.period = 1;
      ch.volume = 0;
      ch.signal = false;
    }
    for (let i = 0; i < 8; i += 2) {
      this.registers[i] = 0;
      this.registers[i + 1] = 0x0f;
    }
    this.latchIndex = 0;
    this.noiseGenerator = NoiseFeedback;
    this.channelLevels.fill(0);
  }

  initialize(sampleRateHz: number): void {
    let amplitude = this.peakAmplitude;
    for (let i = 0; i < 15; i++) {
      this.amplitudeTable[i] = Math.trunc(amplitude);
      amplitude /= 1.258925412; // -2 dB / step
    }
    this.amplitudeTable[15] = 0;
    this.diff = Math.trunc((16.0 * this.clockHz) / sampleRateHz + 0.5);

    // すでに設定済みの減衰レジスタへ新テーブルを反映
    for (let ch = 0; ch < 4; ch++) {
      this.channels[ch].volume = this.amplitudeTable[this.registers[ch * 2 + 1] & 0x0f];
    }
  }

  setChannelMuted(channel: number, muted: boolean): void {
    this.mutedChannels[channel & 3] = muted;
  }

  isChannelMuted(channel: number): boolean {
    return this.mutedChannels[channel & 3];
  }

  getChannelLevel(channel: number): number {
    return this.channelLevels[channel & 3];
  }

  getTonePeriod(channel: number): number {
    return this.channels[channel & 3].period;
  }

  getAttenuation(channel: number): number {
    return this.registers[(channel & 3) * 2 + 1];
  }

  mix(buffer: Int32Array, sampleCount: number): void {
    this.batchPeaks.fill(0);
    for (let i = 0; i < sampleCount; i++) {
      let sumLeft = 0;
      let sumRight = 0;

      for (let j = 0; j < 4; j++) {
        const channel = this.channels[j];
        if (this.mutedChannels[j] || channel.volume === 0) {
          continue;
        }

        const previousSignal = channel.signal;
        const previousCount = channel.count;
        channel.count -= this.diff;
        if (channel.count < 0) {
          channel.count += channel.period << 8;
          if (j === 3) {
            this.advanceNoise();
          } else {
            channel.signal = !channel.signal;
          }
        }

        const sample =
          previousSignal !== channel.signal && previousCount < this.diff
            ? Math.trunc((channel.volume * (2 * previousCount - this.diff)) / this.diff)
            : channel.volume;

        if (sample > this.batchPeaks[j]) {
          this.batchPeaks[j] = sample;
        }

        const signed = previousSignal ? sample : -sample;
        sumLeft += Math.trunc(signed * this.leftGain);
        sumRight += Math.trunc(signed * this.rightGain);
      }

      buffer[2 * i] += sumLeft;
      buffer[2 * i + 1] += sumRight;
    }

    this.updateChannelLevels();
  }

  private updateTonePeriod(channel: number): void {
    const period = this.registers[channel * 2];
    this.channels[channel].period = period !== 0 ? period : 0x400;
    if (channel === 2 && (this.registers[6] & 3) === 3) {
      this.channels[3].period = this.channels[2].period << 1;
    }
  }

  private advanceNoise(): void {
    let feedback = (this.noiseGenerator >>> NoiseDestinationTap) & 1;
    if ((this.registers[6] & 4) !== 0) {
      feedback ^= (this.noiseGenerator >>> NoiseSourceTap) & 1;
    }
    this.noiseGenerator >>>= 1;
    if (feedback !== 0) {
      this.noiseGenerator |= NoiseFeedback;
    }
    this.channels[3].signal = (this.noiseGenerator & 1) !== 0;
  }

  private updateChannelLevels(): void {
    const fullScale = this.amplitudeTable[0];
    if (fullScale <= 0) {
      return;
    }
    for (let j = 0; j < 4; j++) {
      this.channelLevels[j] = this.batchPeaks[j] / fullScale;
    }
  }

  exportState(): Sn76489State {
    return {
      registers: Array.from(this.registers),
      latchIndex: this.latchIndex,
      noiseGenerator: this.noiseGenerator,
      channels: this.channels.map((ch) => ({
        count: ch.count,
        period: ch.period,
        volume: ch.volume,
        signal: ch.signal,
      })),
    };
  }

  importState(s: Sn76489State): void {
    this.registers.set(s.registers.slice(0, 8));
    this.latchIndex = s.latchIndex;
    this.noiseGenerator = s.noiseGenerator;
    for (let i = 0; i < 4; i++) {
      Object.assign(this.channels[i], s.channels[i]);
    }
  }
}

/**
 * MZ-1500 PSG I/O ポート (E9h: 左右同時 / F2h: 左 / F3h: 右)。
 */
export class PsgPorts implements IoPortDevice {
  private readonly getLeft: () => Sn76489An;
  private readonly getRight: () => Sn76489An;

  constructor(getLeft: () => Sn76489An, getRight: () => Sn76489An) {
    this.getLeft = getLeft;
    this.getRight = getRight;
  }

  handlesPort(address: number): boolean {
    const p = address & 0xff;
    return p === 0xe9 || p === 0xf2 || p === 0xf3;
  }

  readPort(_address: number): number {
    return 0xff;
  }

  writePort(address: number, value: number): void {
    const val = value & 0xff;
    switch (address & 0xff) {
      case 0xe9:
        this.getLeft().writeData(val);
        this.getRight().writeData(val);
        break;
      case 0xf2:
        this.getLeft().writeData(val);
        break;
      case 0xf3:
        this.getRight().writeData(val);
        break;
    }
  }
}
