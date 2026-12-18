import type { MemoryMappedDevice } from './IoDevices';

export interface I8255State {
  writeRegister: [number, number, number];
  readRegister: [number, number, number];
  readMask: [number, number, number];
}

/**
 * Intel 8255 PPI (E000h-E003h)。
 * Port A: キーボード列ストローブ (出力)
 * Port B: キーボード行データ (入力)
 * Port C: システム制御信号 (BEEP ゲート, CMT, V-BLANK, 556 ブリンク等)
 */
export class I8255 implements MemoryMappedDevice {
  private readonly writeRegister = new Uint8Array(3);
  private readonly readRegister = new Uint8Array(3);
  private readonly readMask = new Uint8Array(3);

  onPortAWritten: ((value: number) => void) | null = null;
  onPortCWritten: ((value: number) => void) | null = null;
  portBDataSource: (() => number) | null = null;
  portCReading: (() => void) | null = null;

  constructor() {
    this.reset();
  }

  handlesAddress(address: number): boolean {
    const addr = address & 0xffff;
    return addr >= 0xe000 && addr <= 0xe003;
  }

  reset(): void {
    this.readMask.fill(0xff);
    this.readRegister.fill(0);
  }

  read(address: number): number {
    const port = address & 3;
    if (port > 2) {
      return 0xff;
    }

    if (port === 1 && this.portBDataSource !== null) {
      this.readRegister[1] = this.portBDataSource() & 0xff;
    } else if (port === 2) {
      this.portCReading?.();
    }

    return (
      ((this.readRegister[port] & this.readMask[port]) |
        (this.writeRegister[port] & ~this.readMask[port])) &
      0xff
    );
  }

  write(address: number, value: number): void {
    const port = address & 3;
    const val = value & 0xff;
    switch (port) {
      case 0:
        this.writeRegister[0] = val;
        this.onPortAWritten?.(val);
        break;
      case 1:
        this.writeRegister[1] = val;
        break;
      case 2:
        this.writeRegister[2] = val;
        this.onPortCWritten?.(val);
        break;
      default:
        this.writeControl(val);
        break;
    }
  }

  private writeControl(value: number): void {
    if ((value & 0x80) !== 0) {
      // モード設定 (Mode 0)
      this.readMask[0] = (value & 0x10) !== 0 ? 0xff : 0x00;
      this.readMask[1] = (value & 0x02) !== 0 ? 0xff : 0x00;
      this.readMask[2] = ((value & 0x08) !== 0 ? 0xf0 : 0x00) | ((value & 0x01) !== 0 ? 0x0f : 0x00);
    } else {
      // Port C ビットセット/リセットコマンド
      const bit = (value >> 1) & 7;
      if ((value & 1) !== 0) {
        this.writeRegister[2] |= 1 << bit;
      } else {
        this.writeRegister[2] &= ~(1 << bit);
      }
      this.onPortCWritten?.(this.writeRegister[2]);
    }
  }

  setPortBInput(data: number): void {
    this.readRegister[1] = data & 0xff;
  }

  /** V-BLANK 入力 (Port C bit 7, ブランキング中 Low) */
  setVBlank(blanking: boolean): void {
    this.setPortCInput(0x80, blanking ? 0x00 : 0x80);
  }

  /** 556 タイマ出力 (Port C bit 6) */
  setBlink(on: boolean): void {
    this.setPortCInput(0x40, on ? 0x40 : 0x00);
  }

  /** CMT モータリモート (Port C bit 4) */
  setMotorRemote(on: boolean): void {
    this.setPortCInput(0x10, on ? 0x10 : 0x00);
  }

  /** CMT EAR 入力 (Port C bit 5) */
  setEar(high: boolean): void {
    this.setPortCInput(0x20, high ? 0x20 : 0x00);
  }

  private setPortCInput(mask: number, data: number): void {
    this.readRegister[2] = ((this.readRegister[2] & ~mask) | (data & mask)) & 0xff;
  }

  exportState(): I8255State {
    return {
      writeRegister: [this.writeRegister[0], this.writeRegister[1], this.writeRegister[2]],
      readRegister: [this.readRegister[0], this.readRegister[1], this.readRegister[2]],
      readMask: [this.readMask[0], this.readMask[1], this.readMask[2]],
    };
  }

  importState(s: I8255State): void {
    this.writeRegister.set(s.writeRegister);
    this.readRegister.set(s.readRegister);
    this.readMask.set(s.readMask);
  }
}
