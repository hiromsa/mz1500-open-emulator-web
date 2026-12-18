import { SioSignal, type Z80Sio } from '../io/Z80Sio';
import { QuickDiskImage } from './QuickDiskImage';

const RestorePeriodSeconds = 100e-6;
const EndPeriodSeconds = 1.0;

export interface QuickDiskState {
  currentT: number;
  restoreEventT: number;
  endEventT: number;
  bufferPtr: number;
  writePtr: number;
  firstData: boolean;
  sendBreak: boolean;
  wrga: boolean;
  mton: boolean;
  sync: boolean;
  motorOn: boolean;
  accessed: boolean;
  isInserted: boolean;
  isProtected: boolean;
  isHome: boolean;
  fileName: string | null;
}

/**
 * クイックディスクドライブ (MZ-1E14) エミュレーション。
 */
export class QuickDisk {
  private readonly sio: Z80Sio;
  private readonly cpuClockHz: number;

  readonly image = new QuickDiskImage();

  private currentT = 0;
  private restoreEventT = -1;
  private endEventT = -1;

  private bufferPtr = 0;
  private writePtr = 0;
  private firstData = true;
  private sendBreak = true;

  private wrga = true;
  private mton = true;
  private sync = false;

  private motorOn = false;
  private accessed = false;

  isInserted = false;
  isProtected = false;
  isHome = true;
  fileName: string | null = null;

  constructor(sio: Z80Sio, cpuClockHz: number) {
    this.sio = sio;
    this.cpuClockHz = cpuClockHz;
    this.image.clear();

    sio.onRtsChanged = (channel, isHigh) => {
      if (channel === 0) this.writeRtsa(isHigh);
    };
    sio.onDtrChanged = (channel, isHigh) => {
      if (channel === 1) this.writeMton(isHigh);
    };
    sio.onSyncOutputChanged = (channel, isHigh) => {
      if (channel === 0) this.writeSync(isHigh);
    };
    sio.onReceiveDrained = (channel) => {
      if (channel === 0) this.sendData();
    };
    sio.onDataSent = (channel, data) => {
      if (channel === 0) this.writeReceivedData(data);
    };
    sio.onBreakOutputChanged = (channel, on) => {
      if (channel === 0) this.writeReceivedBreak(on);
    };
  }

  get isMotorOn(): boolean {
    return this.motorOn;
  }

  get isActiveIo(): boolean {
    return this.motorOn && !this.mton;
  }

  get isReading(): boolean {
    return this.motorOn && this.wrga;
  }

  get isWriting(): boolean {
    return this.motorOn && !this.wrga;
  }

  setProtected(value: boolean): void {
    this.setProtect(value);
  }

  reset(): void {
    this.wrga = true;
    this.mton = true;
    this.sync = false;
    this.motorOn = false;
    this.accessed = false;
    this.restoreEventT = -1;
    this.endEventT = -1;

    this.setInsert(this.isInserted);
    this.setProtect(this.isProtected);
    this.setHome(true);
  }

  advanceTo(tState: number): void {
    while (true) {
      let earliest = Infinity;
      let isRestore = false;
      if (this.restoreEventT >= 0 && this.restoreEventT < earliest) {
        earliest = this.restoreEventT;
        isRestore = true;
      }
      if (this.endEventT >= 0 && this.endEventT < earliest) {
        earliest = this.endEventT;
        isRestore = false;
      }

      if (earliest > tState) {
        break;
      }

      this.currentT = earliest;
      if (isRestore) {
        this.restoreEventT = -1;
        this.restore();
      } else {
        this.endEventT = -1;
        this.endOfDisk();
      }
    }

    this.currentT = tState;
  }

  openDisk(imageData: Uint8Array, isTapeImage: boolean, fileName: string | null = null): void {
    this.closeDisk();

    if (isTapeImage) {
      this.image.loadMzt(imageData);
    } else {
      this.image.loadQdf(imageData);
    }

    this.fileName = fileName;
    this.bufferPtr = 0;
    this.setInsert(true);
    this.setHome(true);
  }

  closeDisk(): void {
    this.releaseDisk();
    this.setInsert(false);
    this.setProtect(false);
    this.setHome(true);
    this.restoreEventT = -1;
    this.endEventT = -1;
  }

  releaseDisk(): void {
    this.image.clear();
    this.fileName = null;
    this.bufferPtr = 0;
    this.writePtr = 0;
    this.firstData = true;
    this.sendBreak = true;
  }

  exportQdfBytes(): Uint8Array {
    return this.image.saveQdf();
  }

  exportMztBytes(): Uint8Array {
    return this.image.saveMzt();
  }

  readAccessLamp(): boolean {
    const wasAccessed = this.accessed;
    this.accessed = false;
    return wasAccessed;
  }

  private writeRtsa(next: boolean): void {
    if (this.wrga && !next) {
      this.firstData = true;
      this.writePtr = 0;
    } else if (!this.wrga && next) {
      this.writeCrc();
    }
    this.wrga = next;
  }

  private writeMton(next: boolean): void {
    if (this.mton && !next) {
      if (this.motorOn && this.wrga) {
        this.sendData();
        this.registerEndEvent();
      } else {
        this.motorOn = true;
        this.registerRestoreEvent();
        this.cancelEndEvent();
      }
    } else if (!this.mton && next) {
      this.setHome(true);
    }
    this.mton = next;
  }

  private writeSync(next: boolean): void {
    this.sync = next;
    if (this.sync) {
      if (!this.wrga) {
        this.writeCrc();
        this.wrga = true;
      }
      this.sendData();
    }
  }

  private writeReceivedData(data: number): void {
    if (!this.isWriting) {
      return;
    }

    if (this.firstData) {
      this.bufferPtr = this.image.writeEntry(this.bufferPtr, QuickDiskImage.DataSync);
      this.bufferPtr = this.image.writeEntry(this.bufferPtr, QuickDiskImage.DataSync);
      this.firstData = false;
    }

    this.bufferPtr = this.image.writeEntry(this.bufferPtr, data & 0xffff);
    this.writePtr = this.bufferPtr;
    this.accessed = true;
    this.updateEndEvent();
  }

  private writeReceivedBreak(on: boolean): void {
    if (!on || !this.isWriting) {
      return;
    }

    this.writeCrc();
    this.bufferPtr = this.image.writeEntry(this.bufferPtr, QuickDiskImage.DataBreak);
    this.firstData = true;
    this.writePtr = 0;
    this.accessed = true;
    this.updateEndEvent();
  }

  private updateEndEvent(): void {
    if (this.bufferPtr < QuickDiskImage.BufferSize) {
      this.registerEndEvent();
    } else {
      this.cancelEndEvent();
      this.endOfDisk();
    }
  }

  private sendData(): void {
    if (!this.isReading || this.restoreEventT >= 0) {
      return;
    }

    while (true) {
      if (
        this.bufferPtr < QuickDiskImage.BufferSize &&
        this.image.buffer[this.bufferPtr] !== QuickDiskImage.DataEmpty
      ) {
        if (this.image.buffer[this.bufferPtr] === QuickDiskImage.DataBreak) {
          if (this.sendBreak) {
            this.sio.writeSignal(SioSignal.Break, 0, 1, 1);
            this.sendBreak = false;
          }
          if (!this.sync) {
            return;
          }
          this.bufferPtr++;
          continue;
        }

        this.sio.receiveByte(0, this.image.buffer[this.bufferPtr++] & 0xff);
        this.sendBreak = true;
        this.accessed = true;
        this.registerEndEvent();
        return;
      } else {
        this.cancelEndEvent();
        this.endOfDisk();
        return;
      }
    }
  }

  private writeCrc(): void {
    if (!this.wrga && this.writePtr !== 0) {
      this.bufferPtr = this.writePtr;
      this.bufferPtr = this.image.writeEntry(this.bufferPtr, QuickDiskImage.DataCrc);
      this.bufferPtr = this.image.writeEntry(this.bufferPtr, QuickDiskImage.DataCrc);
      this.bufferPtr = this.image.writeEntry(this.bufferPtr, QuickDiskImage.DataSync);
      this.bufferPtr = this.image.writeEntry(this.bufferPtr, QuickDiskImage.DataSync);
      this.bufferPtr = this.image.writeEntry(this.bufferPtr, QuickDiskImage.DataBreak);
      this.bufferPtr--;
    }
    this.writePtr = 0;
  }

  private restore(): void {
    this.setHome(false);
    this.bufferPtr = 0;
    this.firstData = true;
    this.sendBreak = true;
    this.sendData();
  }

  private endOfDisk(): void {
    this.writeCrc();
    if (this.mton || !this.wrga) {
      this.motorOn = false;
    } else {
      this.registerRestoreEvent();
    }
    this.setHome(true);
  }

  private setInsert(value: boolean): void {
    this.sio.writeSignal(SioSignal.Dcd, 0, value ? 0 : 1, 1);
    this.isInserted = value;
  }

  private setProtect(value: boolean): void {
    this.sio.writeSignal(SioSignal.Cts, 0, value ? 1 : 0, 1);
    this.isProtected = value;
  }

  private setHome(value: boolean): void {
    if (this.isHome !== value) {
      this.sio.writeSignal(SioSignal.Dcd, 1, value ? 1 : 0, 1);
      this.isHome = value;
    }
  }

  private registerRestoreEvent(): void {
    if (this.restoreEventT < 0) {
      this.restoreEventT = this.currentT + RestorePeriodSeconds * this.cpuClockHz;
    }
  }

  private registerEndEvent(): void {
    this.endEventT = this.currentT + EndPeriodSeconds * this.cpuClockHz;
  }

  private cancelEndEvent(): void {
    this.endEventT = -1;
  }

  exportState(): QuickDiskState {
    return {
      currentT: this.currentT,
      restoreEventT: this.restoreEventT,
      endEventT: this.endEventT,
      bufferPtr: this.bufferPtr,
      writePtr: this.writePtr,
      firstData: this.firstData,
      sendBreak: this.sendBreak,
      wrga: this.wrga,
      mton: this.mton,
      sync: this.sync,
      motorOn: this.motorOn,
      accessed: this.accessed,
      isInserted: this.isInserted,
      isProtected: this.isProtected,
      isHome: this.isHome,
      fileName: this.fileName,
    };
  }

  importState(s: QuickDiskState): void {
    this.currentT = s.currentT;
    this.restoreEventT = s.restoreEventT;
    this.endEventT = s.endEventT;
    this.bufferPtr = s.bufferPtr;
    this.writePtr = s.writePtr;
    this.firstData = s.firstData;
    this.sendBreak = s.sendBreak;
    this.wrga = s.wrga;
    this.mton = s.mton;
    this.sync = s.sync;
    this.motorOn = s.motorOn;
    this.accessed = s.accessed;
    this.isInserted = s.isInserted;
    this.isProtected = s.isProtected;
    this.isHome = s.isHome;
    this.fileName = s.fileName;
  }
}
