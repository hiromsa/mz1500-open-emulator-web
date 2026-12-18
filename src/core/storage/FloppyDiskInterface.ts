import type { IoPortDevice } from '../io/IoDevices';
import type { Z80InterruptSource } from '../z80/Z80Bus';
import { Mb8876Fdc } from './Mb8876Fdc';

const MotorOnDelaySeconds = 0.56;
const MotorOffDelaySeconds = 1.5;

/**
 * MZ-1E05 フロッピーディスク I/F ボード (I/O ポート D8h-DFh)。
 */
export class FloppyDiskInterface implements IoPortDevice {
  private readonly fdc: Mb8876Fdc;
  private readonly cpuClockHz: number;

  private clockProvider: (() => number) | null = null;
  private currentT = 0;
  private motorEventT = -1.0;
  private pendingMotorOn = false;

  private prevDc = 0;
  private motorOn = false;
  private irqEnabled = false;
  private interruptRequestedValue = false;

  enabled = true;

  constructor(fdc: Mb8876Fdc, cpuClockHz: number) {
    this.fdc = fdc;
    this.cpuClockHz = cpuClockHz;
    this.fdc.onDrqChanged = (active) => {
      if (active && this.irqEnabled) {
        this.interruptRequestedValue = true;
      }
    };
  }

  get interruptRequested(): boolean {
    return this.interruptRequestedValue;
  }

  get isMotorOn(): boolean {
    return this.motorOn;
  }

  setClockProvider(provider: () => number): void {
    this.clockProvider = provider;
  }

  acknowledgeInterrupt(): void {
    this.interruptRequestedValue = false;
  }

  reset(): void {
    this.prevDc = 0;
    this.motorOn = false;
    this.irqEnabled = false;
    this.interruptRequestedValue = false;
    this.motorEventT = -1.0;
    this.pendingMotorOn = false;
    this.currentT = 0;
    this.fdc.setMotor(false);
    this.fdc.reset();
  }

  advanceTo(tState: number): void {
    if (!this.enabled) {
      this.motorEventT = -1.0;
      this.currentT = tState;
      return;
    }

    if (this.motorEventT >= 0 && this.motorEventT <= tState) {
      this.currentT = this.motorEventT;
      this.motorEventT = -1.0;
      this.motorOn = this.pendingMotorOn;
      this.fdc.setMotor(this.motorOn);
    }

    this.currentT = tState;
  }

  handlesPort(address: number): boolean {
    const p = address & 0xff;
    return this.enabled && p >= 0xd8 && p <= 0xdf;
  }

  readPort(address: number): number {
    if (!this.enabled) {
      return 0xff;
    }
    const p = address & 0xff;
    if (p >= 0xd8 && p <= 0xdb) {
      return this.fdc.readRegister(p & 3);
    }
    return 0xff;
  }

  writePort(address: number, value: number): void {
    if (!this.enabled) {
      return;
    }
    const p = address & 0xff;
    const val = value & 0xff;

    if (p >= 0xd8 && p <= 0xdb) {
      this.fdc.writeRegister(p & 3, val);
      return;
    }

    switch (p) {
      case 0xdc: {
        if ((val & 0x04) !== 0) {
          this.fdc.selectDrive(val & 0x03);
        }
        const wasMotorBit = (this.prevDc & 0x80) !== 0;
        const isMotorBit = (val & 0x80) !== 0;
        if (!wasMotorBit && isMotorBit) {
          this.motorEventT = -1.0;
          if (!this.motorOn) {
            this.pendingMotorOn = true;
            this.motorEventT = this.getNowT() + MotorOnDelaySeconds * this.cpuClockHz;
          }
        } else if (wasMotorBit && !isMotorBit) {
          this.motorEventT = -1.0;
          if (this.motorOn) {
            this.pendingMotorOn = false;
            this.motorEventT = this.getNowT() + MotorOffDelaySeconds * this.cpuClockHz;
          }
        }
        this.prevDc = val;
        break;
      }
      case 0xdd:
        this.fdc.selectSide(val & 0x01);
        break;
      case 0xde: {
        const mfm = (val & 0x01) === 0;
        for (let drive = 0; drive < Mb8876Fdc.MaxDrive; drive++) {
          this.fdc.setDriveMfm(drive, mfm);
        }
        break;
      }
      case 0xdf:
        this.irqEnabled = (val & 0x01) !== 0;
        if (!this.irqEnabled) {
          this.interruptRequestedValue = false;
        }
        break;
    }
  }

  private getNowT(): number {
    return this.clockProvider !== null ? Math.max(this.currentT, this.clockProvider()) : this.currentT;
  }
}

export class FloppyInterruptSource implements Z80InterruptSource {
  private readonly floppyInterface: FloppyDiskInterface;

  constructor(floppyInterface: FloppyDiskInterface) {
    this.floppyInterface = floppyInterface;
  }

  get intLineIsActive(): boolean {
    return this.floppyInterface.interruptRequested;
  }

  acknowledgeInterrupt(): number | null {
    this.floppyInterface.acknowledgeInterrupt();
    return null;
  }
}
