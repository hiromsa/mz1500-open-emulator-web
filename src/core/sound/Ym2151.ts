import type { IoPortDevice } from '../io/IoDevices';
import { OpmEngine } from './fm/OpmEngine';
import type { ISoundChip } from './ISoundChip';

const ChipClockScale = 1048576; // 1 << 20
const VolumeFixedBits = 14;
const VolumeUnity = 1 << VolumeFixedBits;

function computeChipClocksPerSample(clockHz: number, rateHz: number): number {
  return Math.floor((clockHz * ChipClockScale + Math.floor(rateHz / 2)) / rateHz);
}

export interface Ym2151State {
  address: number;
  chipClockHzValue: number;
  busyStartTState: number;
  busy: boolean;
  irq: boolean;
  registerWritten: number[];
  registerData: number[];
  keyOnMasks: number[];
}

/**
 * MZ-1500 オプション YM2151 (OPM) FM サウンドボード (I/O 0708h / 0709h)。
 * ymfm OPM エンジン (BSD 3-Clause) を内蔵。
 */
export class Ym2151 implements ISoundChip {
  static readonly ReferenceClockHz = 4_000_000;
  static readonly StandardClockHz = 3_579_545;

  readonly name = 'YM2151 (OPM)';

  private readonly opm = new OpmEngine();
  private readonly busyTStates: number;
  private readonly registerWritten = new Uint8Array(0x100);
  private readonly registerData = new Uint8Array(0x100);
  private readonly keyOnMasks = new Uint8Array(8);

  private address = 0;
  private clockProvider: (() => number) | null = null;
  private chipClockHzValue: number = Ym2151.ReferenceClockHz;
  private sampleRateHz = 0;
  private chipClockAccum = 0;
  private chipClocksPerSample = 0;
  private nativeClockAccum = 0;
  private prevLeft = 0;
  private prevRight = 0;
  private currLeft = 0;
  private currRight = 0;
  private volumeFixed = VolumeUnity;
  private busyStartTState = 0;
  private busy = false;
  private irq = false;

  enabled = true;
  onIrqChanged: ((irq: boolean) => void) | null = null;

  constructor(cpuClockHz: number) {
    this.busyTStates = Math.ceil((cpuClockHz * 8.0) / 1_000_000.0);
  }

  get chipClockHz(): number {
    return this.chipClockHzValue;
  }

  get busyPeriodTStates(): number {
    return this.busyTStates;
  }

  setOutputVolume(gain: number): void {
    const clamped = Math.min(1, Math.max(0, gain));
    this.volumeFixed = Math.round(clamped * VolumeUnity);
  }

  setClockProvider(provider: () => number): void {
    this.clockProvider = provider;
  }

  setChipClock(clockHz: number): boolean {
    if (clockHz <= 0) {
      return false;
    }
    this.chipClockHzValue = clockHz;
    if (this.sampleRateHz > 0) {
      this.chipClocksPerSample = computeChipClocksPerSample(clockHz, this.sampleRateHz);
    }
    return true;
  }

  writeAddress(value: number): void {
    this.address = value & 0xff;
  }

  writeData(value: number): void {
    this.setRegister(this.address, value & 0xff);
    this.updateInterrupt();
    this.busy = true;
    this.busyStartTState = this.clockProvider?.() ?? 0;
  }

  readStatus(): number {
    this.updateInterrupt();
    let status = this.opm.status;
    if (this.busy) {
      const elapsed = (this.clockProvider?.() ?? 0) - this.busyStartTState;
      if (elapsed < this.busyTStates) {
        status |= 0x80;
      }
      this.busy = false;
    }
    return status;
  }

  tryGetRegister(register: number): number | null {
    if (register < 0 || register >= 0x100 || this.registerWritten[register] === 0) {
      return null;
    }
    return this.registerData[register];
  }

  setChannelMuted(channel: number, muted: boolean): void {
    this.opm.setChannelMuted(channel, muted);
  }

  isChannelMuted(channel: number): boolean {
    return this.opm.isChannelMuted(channel);
  }

  getChannelLevel(channel: number): number {
    return this.enabled ? this.opm.getChannelLevel(channel) : 0;
  }

  advanceChipClocks(clocks: number): void {
    if (clocks > 0) {
      this.opm.advanceTimers(clocks);
      this.updateInterrupt();
    }
  }

  initialize(sampleRateHz: number): void {
    this.sampleRateHz = sampleRateHz;
    this.chipClocksPerSample = computeChipClocksPerSample(this.chipClockHzValue, sampleRateHz);
    this.chipClockAccum = 0;
    this.nativeClockAccum = 0;
    this.prevLeft = 0;
    this.prevRight = 0;
    this.currLeft = 0;
    this.currRight = 0;
    this.opm.reset();
  }

  reset(): void {
    this.opm.reset();
    this.registerWritten.fill(0);
    this.registerData.fill(0);
    this.keyOnMasks.fill(0);
    this.chipClockAccum = 0;
    this.nativeClockAccum = 0;
    this.prevLeft = 0;
    this.prevRight = 0;
    this.currLeft = 0;
    this.currRight = 0;
    this.busy = false;
    this.updateInterrupt();
  }

  mix(buffer: Int32Array, sampleCount: number): void {
    if (sampleCount <= 0) {
      return;
    }

    this.opm.clearBatchPeaks();
    for (let i = 0; i < sampleCount; i++) {
      this.chipClockAccum += this.chipClocksPerSample;
      const clocks = Math.floor(this.chipClockAccum / ChipClockScale);
      if (clocks > 0) {
        this.chipClockAccum -= clocks * ChipClockScale;
        this.opm.advanceTimers(clocks);
        this.updateInterrupt();

        this.nativeClockAccum += clocks;
        while (this.nativeClockAccum >= OpmEngine.ChipClocksPerSample) {
          this.nativeClockAccum -= OpmEngine.ChipClocksPerSample;
          this.prevLeft = this.currLeft;
          this.prevRight = this.currRight;
          const next = this.opm.generateSample();
          this.currLeft = next.left;
          this.currRight = next.right;
        }
      }

      const sampleL = this.prevLeft + (((this.currLeft - this.prevLeft) * this.nativeClockAccum) >> 6);
      const sampleR = this.prevRight + (((this.currRight - this.prevRight) * this.nativeClockAccum) >> 6);
      buffer[i * 2] += (sampleL * this.volumeFixed) >> VolumeFixedBits;
      buffer[i * 2 + 1] += (sampleR * this.volumeFixed) >> VolumeFixedBits;
    }

    this.opm.updateChannelLevels();
  }

  private setRegister(register: number, value: number): void {
    if (register >= 0x100) {
      return;
    }
    this.opm.write(register, value);
    this.registerWritten[register] = 1;
    this.registerData[register] = value;
    if (register === 0x08) {
      this.keyOnMasks[value & 7] = (value >> 3) & 0x0f;
    }
  }

  private updateInterrupt(): void {
    const value = this.opm.irqRequested;
    if (value === this.irq) {
      return;
    }
    this.irq = value;
    this.onIrqChanged?.(value);
  }

  exportState(): Ym2151State {
    return {
      address: this.address,
      chipClockHzValue: this.chipClockHzValue,
      busyStartTState: this.busyStartTState,
      busy: this.busy,
      irq: this.irq,
      registerWritten: Array.from(this.registerWritten),
      registerData: Array.from(this.registerData),
      keyOnMasks: Array.from(this.keyOnMasks),
    };
  }

  importState(s: Ym2151State): void {
    this.setChipClock(s.chipClockHzValue);
    this.opm.reset();
    this.registerWritten.fill(0);
    this.registerData.fill(0);
    this.keyOnMasks.fill(0);
    this.prevLeft = 0;
    this.prevRight = 0;
    this.currLeft = 0;
    this.currRight = 0;
    this.chipClockAccum = 0;
    this.nativeClockAccum = 0;

    for (let reg = 0; reg < 0x100; reg++) {
      if (reg === 0x08) {
        continue;
      }
      if (s.registerWritten[reg]) {
        this.setRegister(reg, s.registerData[reg]);
      }
    }
    for (let ch = 0; ch < 8; ch++) {
      const mask = s.keyOnMasks[ch] & 0x0f;
      if (mask !== 0) {
        this.setRegister(0x08, (mask << 3) | ch);
      }
    }

    this.address = s.address & 0xff;
    this.busyStartTState = s.busyStartTState;
    this.busy = s.busy;
    this.irq = s.irq;
    this.onIrqChanged?.(this.irq);
  }
}

/**
 * YM2151 (OPM) I/O ポート (0708h / 0709h、下位 8bit 08h / 09h デコード)。
 */
export class Ym2151Ports implements IoPortDevice {
  private readonly chip: Ym2151;

  constructor(chip: Ym2151) {
    this.chip = chip;
  }

  handlesPort(address: number): boolean {
    const p = address & 0xff;
    return this.chip.enabled && (p === 0x08 || p === 0x09);
  }

  readPort(address: number): number {
    return (address & 0xff) === 0x08 ? 0x00 : this.chip.readStatus();
  }

  writePort(address: number, value: number): void {
    if ((address & 0xff) === 0x08) {
      this.chip.writeAddress(value);
    } else {
      this.chip.writeData(value);
    }
  }
}
