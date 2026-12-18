import { FloppyDiskImage } from './FloppyDiskImage';
import { FloppyMediaType } from './FloppyMediaType';

const StBusy = 0x01;
const StIndex = 0x02;
const StDrq = 0x02;
const StTrack00 = 0x04;
const StLostData = 0x04;
const StCrcErr = 0x08;
const StSeekErr = 0x10;
const StRecNfnd = 0x10;
const StHeadEng = 0x20;
const StRecType = 0x20;
const StWriteFault = 0x20;
const StWriteP = 0x40;
const StNotReady = 0x80;

const CmdType1 = 1;
const CmdRdSec = 2;
const CmdRdMsec = 3;
const CmdWrSec = 4;
const CmdWrMsec = 5;
const CmdRdAddr = 6;
const CmdRdTrk = 7;
const CmdWrTrk = 8;

const EventSeek = 0;
const EventSeekEnd = 1;
const EventSearch = 2;
const EventDrq = 3;
const EventMulti1 = 4;
const EventMulti2 = 5;
const EventLost = 6;
const EventCount = 7;

const SeekWaitHi = [3000, 6000, 10000, 16000] as const;
const SeekWaitLo = [6000, 12000, 20000, 30000] as const;

export interface FdcDriveSnapshot {
  track: number;
  index: number;
  access: boolean;
  headLoad: boolean;
  idWritten: boolean;
  sectorFound: boolean;
  sectorLength: number;
  sectorIndex: number;
  side: number;
  sideChanged: boolean;
  curPosition: number;
  nextTransPosition: number;
  bytesBefore2ndDrq: number;
  nextAm1Position: number;
  prevClockT: number;
}

export interface Mb8876FdcState {
  currentT: number;
  status: number;
  statusTmp: number;
  cmdreg: number;
  cmdregTmp: number;
  trkreg: number;
  secreg: number;
  datareg: number;
  drvreg: number;
  sidereg: number;
  cmdtype: number;
  nowSearch: boolean;
  nowSeek: boolean;
  sectorChanged: boolean;
  noCommand: number;
  seekTrack: number;
  seekDirectionOut: boolean;
  motorOn: boolean;
  irqActiveValue: boolean;
  drqActiveValue: boolean;
  prevDrqClockT: number;
  eventT: number[];
  eventCmd: number[];
  drives: FdcDriveSnapshot[];
}

class FdcDriveState {
  track = 0;
  index = 0;
  access = false;
  headLoad = false;
  idWritten = false;
  sectorFound = false;
  sectorLength = 0;
  sectorIndex = 0;
  side = 0;
  sideChanged = false;
  curPosition = 0;
  nextTransPosition = 0;
  bytesBefore2ndDrq = 0;
  nextAm1Position = 0;
  prevClockT = 0;

  reset(): void {
    this.track = 0;
    this.index = 0;
    this.access = false;
    this.headLoad = false;
    this.idWritten = false;
    this.sectorFound = false;
    this.sectorLength = 0;
    this.sectorIndex = 0;
    this.side = 0;
    this.sideChanged = false;
    this.curPosition = 0;
    this.nextTransPosition = 0;
    this.bytesBefore2ndDrq = 0;
    this.nextAm1Position = 0;
    this.prevClockT = 0;
  }
}

function clampInt(val: number, min: number, max: number): number {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

/**
 * MB8876 フロッピーディスクコントローラ (WD177x / MB8877 系反転データバス)。
 */
export class Mb8876Fdc {
  static readonly MaxDrive = 4;

  private readonly cpuClockHz: number;
  private readonly drives: FdcDriveState[] = [
    new FdcDriveState(),
    new FdcDriveState(),
    new FdcDriveState(),
    new FdcDriveState(),
  ];
  private readonly disks: FloppyDiskImage[] = [
    new FloppyDiskImage(0),
    new FloppyDiskImage(1),
    new FloppyDiskImage(2),
    new FloppyDiskImage(3),
  ];
  private readonly eventT = new Float64Array(EventCount).fill(-1.0);
  private readonly eventCmd = new Int32Array(EventCount);

  private clockProvider: (() => number) | null = null;
  private currentT = 0;

  private status = 0;
  private statusTmp = 0;
  private cmdreg = 0;
  private cmdregTmp = 0;
  private trkreg = 0;
  private secreg = 0;
  private datareg = 0;
  private drvreg = 0;
  private sidereg = 0;
  private cmdtype = 0;

  private nowSearch = false;
  private nowSeek = false;
  private sectorChanged = false;
  private noCommand = 0;
  private seekTrack = 0;
  private seekDirectionOut = false;
  private motorOn = false;
  private irqActiveValue = false;
  private drqActiveValue = false;
  private prevDrqClockT = 0;

  onIrqChanged: ((active: boolean) => void) | null = null;
  onDrqChanged: ((active: boolean) => void) | null = null;

  constructor(cpuClockHz: number) {
    this.cpuClockHz = cpuClockHz;
  }

  get irqActive(): boolean {
    return this.irqActiveValue;
  }

  get drqActive(): boolean {
    return this.drqActiveValue;
  }

  get isMotorOn(): boolean {
    return this.motorOn;
  }

  get selectedDrive(): number {
    return this.drvreg;
  }

  get selectedSide(): number {
    return this.sidereg;
  }

  setClockProvider(provider: () => number): void {
    this.clockProvider = provider;
  }

  getDisk(drive: number): FloppyDiskImage {
    return this.disks[drive];
  }

  reset(): void {
    if (this.cmdtype === CmdWrSec || this.cmdtype === CmdWrMsec) {
      if (this.sectorChanged) {
        this.disks[this.drvreg].setDataCrcError(false);
      }
    } else if (this.cmdtype === CmdWrTrk) {
      const disk = this.disks[this.drvreg];
      if (!disk.writeProtected) {
        if (this.drives[this.drvreg].idWritten && !this.drives[this.drvreg].sectorFound) {
          disk.setDataMarkMissing();
        }
        disk.syncBuffer();
      }
    }

    this.eventT.fill(-1.0);
    this.eventCmd.fill(0);
    for (const d of this.drives) {
      d.reset();
    }

    this.status = 0;
    this.statusTmp = 0;
    this.cmdreg = 0;
    this.cmdregTmp = 0;
    this.trkreg = 0;
    this.secreg = 0;
    this.datareg = 0;
    this.cmdtype = 0;
    this.nowSearch = false;
    this.nowSeek = false;
    this.sectorChanged = false;
    this.noCommand = 0;
    this.seekTrack = 0;
    this.seekDirectionOut = false;
    this.prevDrqClockT = 0;
    this.currentT = 0;
    this.setIrq(false);
    this.setDrq(false);
  }

  advanceTo(tState: number): void {
    while (true) {
      let earliest = Infinity;
      let earliestEvent = -1;
      for (let i = 0; i < EventCount; i++) {
        if (this.eventT[i] >= 0 && this.eventT[i] < earliest) {
          earliest = this.eventT[i];
          earliestEvent = i;
        }
      }

      if (earliestEvent < 0 || earliest > tState) {
        break;
      }

      this.currentT = earliest;
      this.eventT[earliestEvent] = -1.0;
      this.onEvent(earliestEvent, this.eventCmd[earliestEvent]);
    }

    this.currentT = tState;
  }

  readRegister(register: number): number {
    switch (register & 3) {
      case 0: {
        let val: number;
        if (this.nowSearch) {
          val = StBusy;
        } else {
          const disk = this.disks[this.drvreg];
          const notReady = !disk.inserted || !this.motorOn;
          if (notReady) {
            this.status |= StNotReady;
          } else {
            this.status &= ~StNotReady;
          }

          if (
            this.cmdtype === CmdType1 ||
            this.cmdtype === CmdWrSec ||
            this.cmdtype === CmdWrMsec ||
            this.cmdtype === CmdWrTrk
          ) {
            if (disk.inserted && disk.writeProtected) {
              this.status |= StWriteP;
            } else {
              this.status &= ~StWriteP;
            }
          } else {
            this.status &= ~StWriteP;
          }

          if (this.cmdtype === CmdType1) {
            if (this.drives[this.drvreg].track === 0) {
              this.status |= StTrack00;
            } else {
              this.status &= ~StTrack00;
            }

            if ((this.status & StNotReady) === 0 && this.getCurrentPosition() < disk.getBytesPerUsec(5000)) {
              this.status |= StIndex;
            } else {
              this.status &= ~StIndex;
            }
          }

          val = this.status;
          if (this.cmdtype === CmdType1 && !this.nowSeek) {
            this.status &= ~StBusy;
          }
        }

        if (this.cmdtype === 0 && (this.status & StNotReady) === 0) {
          if (++this.noCommand === 16) {
            val |= StNotReady;
          }
        } else {
          this.noCommand = 0;
        }

        if ((this.status & StDrq) === 0) {
          this.setDrq(false);
        }
        if ((this.status & StBusy) === 0) {
          this.setIrq(false);
        }

        return ~val & 0xff;
      }

      case 1:
        return ~this.trkreg & 0xff;

      case 2:
        return ~this.secreg & 0xff;

      case 3: {
        const disk = this.disks[this.drvreg];
        const drive = this.drives[this.drvreg];
        const ready = (this.status & StDrq) !== 0 && !this.nowSearch && this.motorOn;
        if (ready) {
          if (this.cmdtype === CmdRdSec || this.cmdtype === CmdRdMsec) {
            if (drive.index < disk.sectorSize) {
              this.datareg = disk.readSectorByte(drive.index);
            }
            if (drive.index + 1 >= disk.sectorSize) {
              if (disk.dataCrcError && !disk.ignoreCrc) {
                this.status |= StCrcErr;
                this.status &= ~StBusy;
                this.cmdtype = 0;
                this.setIrq(true);
              } else if (this.cmdtype === CmdRdSec) {
                this.status &= ~StBusy;
                this.cmdtype = 0;
                this.setIrq(true);
              } else {
                this.registerEvent(EventMulti1, 30);
                this.registerEvent(EventMulti2, 60);
              }
            } else {
              this.registerDrqEvent(1);
            }
            this.status &= ~StDrq;
          } else if (this.cmdtype === CmdRdAddr) {
            if (drive.index < 6) {
              this.datareg = disk.id[drive.index];
            }
            if (drive.index + 1 >= 6) {
              if (disk.addrCrcError && !disk.ignoreCrc) {
                this.status |= StCrcErr;
              }
              this.status &= ~StBusy;
              this.cmdtype = 0;
              this.setIrq(true);
            } else {
              this.registerDrqEvent(1);
            }
            this.status &= ~StDrq;
          } else if (this.cmdtype === CmdRdTrk) {
            const trackSize = disk.getTrackSize();
            if (drive.index < trackSize) {
              this.datareg = disk.track[drive.index];
            }
            if (drive.index + 1 >= trackSize) {
              this.status &= ~StBusy;
              this.status |= StLostData;
              this.cmdtype = 0;
              this.setIrq(true);
            } else {
              this.registerDrqEvent(1);
            }
            this.status &= ~StDrq;
          }

          if ((this.status & StDrq) === 0) {
            this.cancelEvent(EventLost);
            this.setDrq(false);
            drive.access = true;
          }
        }

        return ~this.datareg & 0xff;
      }

      default:
        return 0xff;
    }
  }

  writeRegister(register: number, rawValue: number): void {
    const data = ~rawValue & 0xff;
    switch (register & 3) {
      case 0:
        this.cmdregTmp = this.cmdreg;
        this.cmdreg = data;
        this.processCommand();
        this.noCommand = 0;
        break;

      case 1:
        this.trkreg = data;
        if (
          (this.status & StBusy) !== 0 &&
          this.drives[this.drvreg].index === 0 &&
          (this.cmdtype === CmdRdSec ||
            this.cmdtype === CmdRdMsec ||
            this.cmdtype === CmdWrSec ||
            this.cmdtype === CmdWrMsec)
        ) {
          this.processCommand();
        }
        break;

      case 2:
        this.secreg = data;
        if (
          (this.status & StBusy) !== 0 &&
          this.drives[this.drvreg].index === 0 &&
          (this.cmdtype === CmdRdSec ||
            this.cmdtype === CmdRdMsec ||
            this.cmdtype === CmdWrSec ||
            this.cmdtype === CmdWrMsec)
        ) {
          this.processCommand();
        }
        break;

      case 3: {
        this.datareg = data;
        const ready = (this.status & StDrq) !== 0 && !this.nowSearch && this.motorOn;
        if (ready) {
          const disk = this.disks[this.drvreg];
          const drive = this.drives[this.drvreg];
          if (this.cmdtype === CmdWrSec || this.cmdtype === CmdWrMsec) {
            if (drive.index < disk.sectorSize) {
              if (!disk.writeProtected) {
                if (disk.writeSectorByte(drive.index, this.datareg)) {
                  this.sectorChanged = true;
                }
                disk.setDeleted((this.cmdreg & 1) !== 0);
              } else {
                this.status |= StWriteFault;
                this.status &= ~StBusy;
                this.cmdtype = 0;
                this.setIrq(true);
              }
            }

            if (drive.index + 1 >= disk.sectorSize) {
              if (this.cmdtype === CmdWrSec) {
                this.status &= ~StBusy;
                this.cmdtype = 0;
                this.setIrq(true);
              } else {
                this.registerEvent(EventMulti1, 30);
                this.registerEvent(EventMulti2, 60);
              }
              this.sectorChanged = false;
            } else if ((this.status & StDrq) !== 0) {
              this.registerDrqEvent(drive.index === 0 ? drive.bytesBefore2ndDrq : 1);
            }
            this.status &= ~StDrq;
          } else if (this.cmdtype === CmdWrTrk) {
            const trackSize = disk.getTrackSize();
            if (drive.index < trackSize) {
              if (!disk.writeProtected) {
                if (drive.index === 0) {
                  disk.formatTrack(drive.track, this.sidereg);
                  drive.idWritten = false;
                  drive.side = this.sidereg;
                  drive.sideChanged = false;
                }
                if (drive.side !== this.sidereg) {
                  drive.sideChanged = true;
                }
                if (!drive.sideChanged) {
                  this.processWriteTrackByte(disk, drive, this.datareg);
                }
                disk.track[drive.index] = this.datareg;
              } else {
                this.status |= StWriteFault;
                this.status &= ~(StBusy | StDrq);
                this.cmdtype = 0;
                this.setIrq(true);
              }
            }

            if (drive.index + 1 >= trackSize) {
              if (!disk.writeProtected) {
                if (drive.idWritten && !drive.sectorFound) {
                  disk.setDataMarkMissing();
                }
                disk.syncBuffer();
              }
              this.status &= ~StBusy;
              this.cmdtype = 0;
              this.setIrq(true);
            } else if ((this.status & StDrq) !== 0) {
              this.registerDrqEvent(drive.index === 0 ? drive.bytesBefore2ndDrq : 1);
            }
            this.status &= ~StDrq;
          }

          if ((this.status & StDrq) === 0) {
            this.cancelEvent(EventLost);
            this.setDrq(false);
            drive.access = true;
          }
        }
        break;
      }
    }
  }

  private processWriteTrackByte(disk: FloppyDiskImage, drive: FdcDriveState, data: number): void {
    if (data === 0xf5 || data === 0xf6) {
      return;
    }
    if (data === 0xf7) {
      if (!drive.idWritten) {
        this.insertFormattedSector(disk, drive);
      } else if (drive.sectorFound) {
        if (drive.sectorIndex === drive.sectorLength) {
          disk.setDataCrcError(false);
        }
        drive.idWritten = false;
      } else {
        disk.setDataMarkMissing();
        this.insertFormattedSector(disk, drive);
      }
    } else if (drive.idWritten) {
      if (drive.sectorFound) {
        if (drive.sectorIndex < drive.sectorLength) {
          disk.writeSectorByte(drive.sectorIndex, data);
        }
        drive.sectorIndex++;
      } else if (data === 0xf8 || data === 0xfb) {
        disk.setDeleted(data === 0xf8);
        drive.sectorFound = true;
      }
    }
  }

  private insertFormattedSector(disk: FloppyDiskImage, drive: FdcDriveState): void {
    let c = 0;
    let h = 0;
    let r = 0;
    let n = 0;
    drive.idWritten = true;
    drive.sectorFound = false;
    if (drive.index >= 4) {
      c = disk.track[drive.index - 4];
      h = disk.track[drive.index - 3];
      r = disk.track[drive.index - 2];
      n = disk.track[drive.index - 1];
    }
    drive.sectorLength = 0x80 << (n & 3);
    drive.sectorIndex = 0;
    disk.insertSector(c, h, r, n, false, true, 0xe5, drive.sectorLength);
  }

  selectDrive(drive: number): void {
    this.drvreg = drive & (Mb8876Fdc.MaxDrive - 1);
  }

  selectSide(side: number): void {
    this.sidereg = side & 1;
  }

  setMotor(on: boolean): void {
    this.motorOn = on;
  }

  setDriveType(drive: number, type: FloppyMediaType): void {
    if (drive >= 0 && drive < Mb8876Fdc.MaxDrive) {
      this.disks[drive].driveType = type;
    }
  }

  setDriveMfm(drive: number, mfm: boolean): void {
    if (drive >= 0 && drive < Mb8876Fdc.MaxDrive) {
      this.disks[drive].driveMfm = mfm;
    }
  }

  openDisk(
    drive: number,
    data: Uint8Array,
    extension: string,
    bank = 0,
    fileName: string | null = null,
  ): boolean {
    if (drive < 0 || drive >= Mb8876Fdc.MaxDrive) {
      return false;
    }
    const opened = this.disks[drive].open(data, extension, bank, fileName);
    if (opened) {
      this.adjustDriveTypeForInsertedMedia(drive);
    }
    return opened;
  }

  closeDisk(drive: number): void {
    if (drive < 0 || drive >= Mb8876Fdc.MaxDrive) {
      return;
    }
    this.disks[drive].close();
    if (drive === this.drvreg) {
      this.cmdtype = 0;
    }
    this.drives[drive].headLoad = false;
  }

  isDiskInserted(drive: number): boolean {
    return drive >= 0 && drive < Mb8876Fdc.MaxDrive && this.disks[drive].inserted;
  }

  isDiskProtected(drive: number): boolean {
    return drive >= 0 && drive < Mb8876Fdc.MaxDrive && this.disks[drive].writeProtected;
  }

  setDiskProtected(drive: number, value: boolean): void {
    if (drive >= 0 && drive < Mb8876Fdc.MaxDrive) {
      this.disks[drive].writeProtected = value;
    }
  }

  readAccessLamp(drive: number): boolean {
    if (drive < 0 || drive >= Mb8876Fdc.MaxDrive) {
      return false;
    }
    const wasAccessed = this.drives[drive].access || (this.nowSearch && this.drvreg === drive);
    this.drives[drive].access = false;
    return wasAccessed;
  }

  private adjustDriveTypeForInsertedMedia(drive: number): void {
    const disk = this.disks[drive];
    if (disk.mediaType === FloppyMediaType.Media2DD && disk.driveType === FloppyMediaType.Media2D) {
      disk.driveType = FloppyMediaType.Media2DD;
    } else if (
      disk.mediaType === FloppyMediaType.Media2D &&
      disk.driveType === FloppyMediaType.Media2DD
    ) {
      disk.driveType = FloppyMediaType.Media2D;
    }
  }

  private processCommand(): void {
    this.setIrq(false);
    this.setDrq(false);

    switch (this.cmdreg & 0xf8) {
      case 0x00:
      case 0x08:
        this.executeRestore();
        this.drives[this.drvreg].headLoad = (this.cmdreg & 8) !== 0;
        break;
      case 0x10:
      case 0x18:
        this.executeSeek();
        this.drives[this.drvreg].headLoad = (this.cmdreg & 8) !== 0;
        break;
      case 0x20:
      case 0x28:
      case 0x30:
      case 0x38:
        this.executeStep();
        this.drives[this.drvreg].headLoad = (this.cmdreg & 8) !== 0;
        break;
      case 0x40:
      case 0x48:
      case 0x50:
      case 0x58:
        this.executeStepIn();
        this.drives[this.drvreg].headLoad = (this.cmdreg & 8) !== 0;
        break;
      case 0x60:
      case 0x68:
      case 0x70:
      case 0x78:
        this.executeStepOut();
        this.drives[this.drvreg].headLoad = (this.cmdreg & 8) !== 0;
        break;
      case 0x80:
      case 0x88:
      case 0x90:
      case 0x98:
        this.executeReadData(true);
        this.drives[this.drvreg].headLoad = true;
        break;
      case 0xa0:
      case 0xa8:
      case 0xb0:
      case 0xb8:
        this.executeWriteData(true);
        this.drives[this.drvreg].headLoad = true;
        break;
      case 0xc0:
        this.executeReadAddress();
        this.drives[this.drvreg].headLoad = true;
        break;
      case 0xe0:
        this.executeReadTrack();
        this.drives[this.drvreg].headLoad = true;
        break;
      case 0xf0:
        this.executeWriteTrack();
        this.drives[this.drvreg].headLoad = true;
        break;
      case 0xd0:
      case 0xd8:
        this.executeForceInterrupt();
        break;
    }
  }

  private executeRestore(): void {
    this.cmdtype = CmdType1;
    this.status = StHeadEng | StBusy;
    this.trkreg = 0xff;
    this.datareg = 0;
    this.seekTrack = 0;
    this.seekDirectionOut = true;
    this.registerSeekEvent(true);
  }

  private executeSeek(): void {
    this.cmdtype = CmdType1;
    this.status = StHeadEng | StBusy;
    this.seekTrack = clampInt(this.datareg, 0, this.disks[this.drvreg].getMaxTracks() - 1);
    this.seekDirectionOut = this.seekTrack <= this.drives[this.drvreg].track;

    if ((this.cmdreg & 4) !== 0 && this.trkreg !== this.drives[this.drvreg].track) {
      this.status |= StSeekErr;
      this.trkreg = this.drives[this.drvreg].track & 0xff;
    }

    this.registerSeekEvent(true);
  }

  private executeStep(): void {
    if (this.seekDirectionOut) {
      this.executeStepOut();
    } else {
      this.executeStepIn();
    }
  }

  private executeStepIn(): void {
    this.cmdtype = CmdType1;
    this.status = StHeadEng | StBusy;
    this.seekTrack = clampInt(
      this.drives[this.drvreg].track + 1,
      0,
      this.disks[this.drvreg].getMaxTracks() - 1,
    );
    this.seekDirectionOut = false;

    if ((this.cmdreg & 4) !== 0 && this.trkreg !== this.drives[this.drvreg].track) {
      this.status |= StSeekErr;
    }
    this.registerSeekEvent(true);
  }

  private executeStepOut(): void {
    this.cmdtype = CmdType1;
    this.status = StHeadEng | StBusy;
    this.seekTrack = clampInt(
      this.drives[this.drvreg].track - 1,
      0,
      this.disks[this.drvreg].getMaxTracks() - 1,
    );
    this.seekDirectionOut = true;

    if ((this.cmdreg & 4) !== 0 && this.trkreg !== this.drives[this.drvreg].track) {
      this.status |= StSeekErr;
    }
    this.registerSeekEvent(true);
  }

  private executeReadData(firstSector: boolean): void {
    this.cmdtype = (this.cmdreg & 0x10) !== 0 ? CmdRdMsec : CmdRdSec;
    this.status = StBusy;
    this.statusTmp = this.searchSector();
    this.nowSearch = true;

    const time =
      (this.statusTmp & StRecNfnd) !== 0
        ? this.getUsecToDetectIndexHole(5, firstSector && (this.cmdreg & 4) !== 0)
        : this.getUsecToStartTransfer(firstSector);
    this.registerEvent(EventSearch, time);
    this.cancelEvent(EventLost);
  }

  private executeWriteData(firstSector: boolean): void {
    this.cmdtype = (this.cmdreg & 0x10) !== 0 ? CmdWrMsec : CmdWrSec;
    this.status = StBusy;
    this.statusTmp = this.searchSector() & ~StRecType;
    this.nowSearch = true;
    this.sectorChanged = false;

    let time: number;
    if ((this.statusTmp & StRecNfnd) !== 0) {
      time = this.getUsecToDetectIndexHole(5, firstSector && (this.cmdreg & 4) !== 0);
    } else if ((this.status & StWriteFault) !== 0) {
      time = (this.cmdreg & 4) !== 0 ? this.getDelayAfterHld() : 1;
    } else {
      time = this.getUsecToStartTransfer(firstSector);
    }

    this.registerEvent(EventSearch, time);
    this.cancelEvent(EventLost);
  }

  private executeReadAddress(): void {
    this.cmdtype = CmdRdAddr;
    this.status = StBusy;
    this.statusTmp = this.searchAddress();
    this.nowSearch = true;

    const time =
      (this.statusTmp & StRecNfnd) !== 0
        ? this.getUsecToDetectIndexHole(5, (this.cmdreg & 4) !== 0)
        : this.getUsecToStartTransfer(true);
    this.registerEvent(EventSearch, time);
    this.cancelEvent(EventLost);
  }

  private executeReadTrack(): void {
    this.cmdtype = CmdRdTrk;
    this.status = StBusy;
    this.statusTmp = 0;

    this.disks[this.drvreg].makeTrack(this.drives[this.drvreg].track, this.sidereg);
    this.drives[this.drvreg].index = 0;
    this.nowSearch = true;
    this.drives[this.drvreg].nextTransPosition = 1;

    const time = this.getUsecToDetectIndexHole(1, (this.cmdreg & 4) !== 0);
    this.registerEvent(EventSearch, time);
    this.cancelEvent(EventLost);
  }

  private executeWriteTrack(): void {
    this.cmdtype = CmdWrTrk;
    this.status = StBusy;
    this.statusTmp = 0;

    const disk = this.disks[this.drvreg];
    const drive = this.drives[this.drvreg];
    drive.index = 0;
    drive.idWritten = false;
    this.nowSearch = true;

    let time: number;
    if (disk.writeProtected) {
      this.statusTmp = StWriteFault;
      time = (this.cmdreg & 4) !== 0 ? this.getDelayAfterHld() : 1;
    } else {
      const trackSize = disk.getTrackSize();
      if ((this.cmdreg & 4) !== 0) {
        const hldDelay = this.getDelayAfterHld();
        drive.nextTransPosition = (this.getCurrentPosition() + disk.getBytesPerUsec(hldDelay)) % trackSize;
        time = hldDelay;
      } else {
        drive.nextTransPosition = (this.getCurrentPosition() + 1) % trackSize;
        time = disk.getUsecPerBytes(1);
      }

      drive.bytesBefore2ndDrq = trackSize - drive.nextTransPosition;
      if (drive.bytesBefore2ndDrq < 3) {
        drive.bytesBefore2ndDrq += trackSize;
      }
    }

    this.registerEvent(EventSearch, time);
    this.cancelEvent(EventLost);
  }

  private executeForceInterrupt(): void {
    if (this.cmdtype === CmdType1) {
      if (this.nowSeek) {
        if (this.seekTrack > this.drives[this.drvreg].track) {
          this.drives[this.drvreg].track++;
        } else if (this.seekTrack < this.drives[this.drvreg].track) {
          this.drives[this.drvreg].track--;
        }
        if ((this.cmdregTmp & 0x10) !== 0 || (this.cmdregTmp & 0xf0) === 0) {
          this.trkreg = this.drives[this.drvreg].track & 0xff;
        }
      }
    } else if (this.cmdtype === CmdWrSec || this.cmdtype === CmdWrMsec) {
      if (this.sectorChanged) {
        this.disks[this.drvreg].setDataCrcError(false);
      }
    } else if (this.cmdtype === CmdWrTrk) {
      const disk = this.disks[this.drvreg];
      if (!disk.writeProtected) {
        if (this.drives[this.drvreg].idWritten && !this.drives[this.drvreg].sectorFound) {
          disk.setDataMarkMissing();
        }
        disk.syncBuffer();
      }
    }

    this.nowSearch = false;
    this.nowSeek = false;
    this.sectorChanged = false;
    if (this.cmdtype === 0 || (this.status & StBusy) === 0) {
      this.cmdtype = CmdType1;
      this.status = StHeadEng;
    }

    this.status &= ~StBusy;
    if ((this.cmdreg & 0x0f) !== 0) {
      this.setIrq(true);
    }

    for (let i = 0; i < EventCount; i++) {
      this.cancelEvent(i);
    }
  }

  private onEvent(eventId: number, commandType: number): void {
    if (commandType !== this.cmdtype) {
      if (eventId === EventSeek || eventId === EventSeekEnd) {
        this.nowSeek = false;
      } else if (eventId === EventSearch) {
        this.nowSearch = false;
      }
      return;
    }

    const disk = this.disks[this.drvreg];
    const drive = this.drives[this.drvreg];

    switch (eventId) {
      case EventSeek:
        if (this.seekTrack > drive.track) {
          drive.track++;
        } else if (this.seekTrack < drive.track) {
          drive.track--;
        }

        if ((this.cmdreg & 0x10) !== 0 || (this.cmdreg & 0xf0) === 0) {
          this.trkreg = drive.track & 0xff;
        }

        if (this.seekTrack !== drive.track) {
          this.registerSeekEvent(false);
          break;
        }

        this.statusTmp = this.status;
        if ((this.cmdreg & 4) !== 0) {
          this.statusTmp |= this.searchTrack();
          const time =
            (this.statusTmp & StSeekErr) !== 0
              ? this.getUsecToDetectIndexHole(5, true)
              : this.getUsecToNextTransPos(true);
          this.registerEvent(EventSeekEnd, time);
          break;
        }

        this.finishSeekEnd();
        break;

      case EventSeekEnd:
        this.finishSeekEnd();
        break;

      case EventSearch:
        this.nowSearch = false;
        if ((this.statusTmp & StRecNfnd) !== 0 || (this.statusTmp & StWriteFault) !== 0) {
          this.status = this.statusTmp & ~(StBusy | StDrq);
          this.cmdtype = 0;
          this.setIrq(true);
        } else {
          this.status = this.statusTmp | StBusy | StDrq;
          this.registerLostEvent(
            this.cmdtype === CmdWrSec || this.cmdtype === CmdWrMsec
              ? 8
              : this.cmdtype === CmdWrTrk
                ? 3
                : 1,
          );
          drive.curPosition = drive.nextTransPosition;
          drive.prevClockT = this.prevDrqClockT = this.getNowT();
          this.setDrq(true);
        }
        break;

      case EventDrq:
        if ((this.status & StBusy) !== 0) {
          this.status |= StDrq;
          this.registerLostEvent(1);
          const trackSize = disk.getTrackSize();
          if (
            (this.cmdtype === CmdWrSec ||
              this.cmdtype === CmdWrMsec ||
              this.cmdtype === CmdWrTrk) &&
            drive.index === 0
          ) {
            drive.curPosition = (drive.curPosition + drive.bytesBefore2ndDrq) % trackSize;
          } else {
            drive.curPosition = (drive.curPosition + 1) % trackSize;
          }

          if (
            this.cmdtype === CmdRdSec ||
            this.cmdtype === CmdRdMsec ||
            this.cmdtype === CmdWrSec ||
            this.cmdtype === CmdWrMsec ||
            this.cmdtype === CmdRdTrk ||
            this.cmdtype === CmdWrTrk ||
            this.cmdtype === CmdRdAddr
          ) {
            drive.index++;
          }

          drive.prevClockT = this.prevDrqClockT = this.getNowT();
          this.setDrq(true);
        }
        break;

      case EventMulti1:
        this.secreg = (this.secreg + 1) & 0xff;
        break;

      case EventMulti2:
        if (this.cmdtype === CmdRdMsec) {
          this.executeReadData(false);
        } else if (this.cmdtype === CmdWrMsec) {
          this.executeWriteData(false);
        }
        break;

      case EventLost:
        if ((this.status & StBusy) !== 0) {
          if (
            this.cmdtype === CmdWrSec ||
            this.cmdtype === CmdWrMsec ||
            this.cmdtype === CmdWrTrk
          ) {
            if (drive.index === 0) {
              this.status &= ~StBusy;
              this.cmdtype = 0;
              this.setIrq(true);
            } else {
              this.writeRegister(3, 0xff);
            }
          } else {
            this.readRegister(3);
          }
          this.status |= StLostData;
        }
        break;
    }
  }

  private finishSeekEnd(): void {
    this.nowSeek = false;
    this.status = this.statusTmp;
    this.setIrq(true);
  }

  private searchTrack(): number {
    const disk = this.disks[this.drvreg];
    const drive = this.drives[this.drvreg];
    if (!disk.getTrack(drive.track, this.sidereg)) {
      return StSeekErr;
    }

    if (disk.ignoreCrc) {
      for (let i = 0; i < disk.sectorCount; i++) {
        if (!disk.getSector(-1, -1, i) || disk.driveMfm !== disk.sectorMfm) {
          continue;
        }
        if (disk.id[0] === this.trkreg) {
          drive.nextTransPosition = disk.idPositions[i] + 4 + 2;
          drive.nextAm1Position = disk.am1Positions[i];
          return 0;
        }
      }
      return StSeekErr;
    }

    for (let i = 0; i < disk.sectorCount; i++) {
      if (!disk.getSector(-1, -1, i) || disk.driveMfm !== disk.sectorMfm) {
        continue;
      }
      if (disk.id[0] === this.trkreg && !disk.addrCrcError) {
        drive.nextTransPosition = disk.idPositions[i] + 4 + 2;
        drive.nextAm1Position = disk.am1Positions[i];
        return 0;
      }
    }

    for (let i = 0; i < disk.sectorCount; i++) {
      if (!disk.getSector(-1, -1, i) || disk.driveMfm !== disk.sectorMfm) {
        continue;
      }
      if (disk.id[0] === this.trkreg) {
        return StSeekErr | StCrcErr;
      }
    }

    return StSeekErr;
  }

  private searchSector(): number {
    const disk = this.disks[this.drvreg];
    const drive = this.drives[this.drvreg];
    if ((this.cmdtype === CmdWrSec || this.cmdtype === CmdWrMsec) && disk.writeProtected) {
      return StWriteFault;
    }

    if (!disk.getTrack(drive.track, this.sidereg)) {
      return StRecNfnd;
    }

    const sectorNum = disk.sectorCount;
    if (sectorNum === 0) {
      disk.sectorSize = 0;
      return StRecNfnd;
    }

    let position = this.getCurrentPosition();
    if (position > disk.am1Positions[sectorNum - 1]) {
      position -= disk.getTrackSize();
    }

    let firstSector = 0;
    for (let i = 0; i < sectorNum; i++) {
      if (position < disk.am1Positions[i]) {
        firstSector = i;
        break;
      }
    }

    for (let i = 0; i < sectorNum; i++) {
      const index = (firstSector + i) % sectorNum;
      if (!disk.getSector(-1, -1, index) || disk.driveMfm !== disk.sectorMfm) {
        continue;
      }
      if (disk.id[0] !== this.trkreg) {
        continue;
      }
      if ((this.cmdreg & 2) !== 0 && (disk.id[1] & 1) !== ((this.cmdreg >> 3) & 1)) {
        continue;
      }
      if (disk.id[2] !== this.secreg || disk.sectorSize === 0) {
        continue;
      }
      if (disk.addrCrcError && !disk.ignoreCrc) {
        disk.sectorSize = 0;
        return StRecNfnd | StCrcErr;
      }

      if (this.cmdtype === CmdWrSec || this.cmdtype === CmdWrMsec) {
        drive.nextTransPosition = disk.idPositions[index] + 4 + 2;
        drive.bytesBefore2ndDrq = disk.dataPositions[index] - drive.nextTransPosition;
      } else {
        drive.nextTransPosition = disk.dataPositions[index] + 1;
      }

      drive.nextAm1Position = disk.am1Positions[index];
      drive.index = 0;
      return disk.deleted ? StRecType : 0;
    }

    disk.sectorSize = 0;
    return StRecNfnd;
  }

  private searchAddress(): number {
    const disk = this.disks[this.drvreg];
    const drive = this.drives[this.drvreg];
    if (!disk.getTrack(drive.track, this.sidereg)) {
      return StRecNfnd;
    }

    const sectorNum = disk.sectorCount;
    if (sectorNum === 0) {
      disk.sectorSize = 0;
      return StRecNfnd;
    }

    let position = this.getCurrentPosition();
    if (position > disk.am1Positions[sectorNum - 1]) {
      position -= disk.getTrackSize();
    }

    let firstSector = 0;
    for (let i = 0; i < sectorNum; i++) {
      if (position < disk.am1Positions[i]) {
        firstSector = i;
        break;
      }
    }

    for (let i = 0; i < sectorNum; i++) {
      const index = (firstSector + i) % sectorNum;
      if (!disk.getSector(-1, -1, index) || disk.driveMfm !== disk.sectorMfm) {
        continue;
      }
      drive.nextTransPosition = disk.idPositions[index] + 1;
      drive.nextAm1Position = disk.am1Positions[index];
      drive.index = 0;
      this.secreg = disk.id[0];
      return 0;
    }

    disk.sectorSize = 0;
    return StRecNfnd;
  }

  private getNowT(): number {
    return this.clockProvider !== null ? Math.max(this.currentT, this.clockProvider()) : this.currentT;
  }

  private getPassedUsec(prevT: number): number {
    return (Math.max(0.0, this.getNowT() - prevT) * 1_000_000.0) / this.cpuClockHz;
  }

  private getCurrentPosition(): number {
    const disk = this.disks[this.drvreg];
    const drive = this.drives[this.drvreg];
    const trackSize = disk.getTrackSize();
    return (drive.curPosition + disk.getBytesPerUsec(this.getPassedUsec(drive.prevClockT))) % trackSize;
  }

  private getDelayAfterHld(): number {
    return this.disks[this.drvreg].driveType === FloppyMediaType.Media2HD ? 15000 : 30000;
  }

  private getUsecToStartTransfer(firstSector: boolean): number {
    return this.getUsecToNextTransPos(firstSector && (this.cmdreg & 4) !== 0);
  }

  private getUsecToNextTransPos(delay: boolean): number {
    const disk = this.disks[this.drvreg];
    const drive = this.drives[this.drvreg];
    const trackSize = disk.getTrackSize();
    let position = this.getCurrentPosition();

    if (disk.invalidFormat) {
      return 50000;
    }

    if (!disk.correctTiming) {
      const sectorNum = disk.sectorCount;
      if (sectorNum > 0) {
        if (position > disk.am1Positions[sectorNum - 1]) {
          position -= trackSize;
        }
        let bytes = -1;
        for (let i = 0; i < sectorNum; i++) {
          if (position < disk.am1Positions[i]) {
            bytes =
              (this.cmdtype === CmdWrSec || this.cmdtype === CmdWrMsec
                ? disk.idPositions[i] + 4 + 2
                : disk.dataPositions[i] + 1) - position;
            if (bytes < 0) {
              bytes += trackSize;
            }
            break;
          }
        }
        if (bytes > 0) {
          return disk.getUsecPerBytes(bytes);
        }
      }
      return 50000;
    }

    const hldDelay = this.getDelayAfterHld();
    if (delay) {
      position = (position + disk.getBytesPerUsec(hldDelay)) % trackSize;
    }

    let delta = drive.nextTransPosition - position;
    if (drive.nextAm1Position < position || delta < 0) {
      delta += trackSize;
    }

    let time = disk.getUsecPerBytes(delta);
    if (delay) {
      time += hldDelay;
    }
    return time;
  }

  private getUsecToDetectIndexHole(count: number, delay: boolean): number {
    const disk = this.disks[this.drvreg];
    const trackSize = disk.getTrackSize();
    let position = this.getCurrentPosition();
    const hldDelay = this.getDelayAfterHld();

    if (delay) {
      position = (position + disk.getBytesPerUsec(hldDelay)) % trackSize;
    }

    let bytes = trackSize * count - position;
    if (bytes < 0) {
      bytes += trackSize;
    }

    let time = disk.getUsecPerBytes(bytes);
    if (delay) {
      time += hldDelay;
    }
    return time;
  }

  private cancelEvent(eventId: number): void {
    this.eventT[eventId] = -1.0;
  }

  private registerEvent(eventId: number, usec: number): void {
    this.eventT[eventId] = this.getNowT() + (Math.max(0.0, usec) * this.cpuClockHz) / 1_000_000.0;
    this.eventCmd[eventId] = this.cmdtype;
  }

  private registerSeekEvent(first: boolean): void {
    if (this.drives[this.drvreg].track === this.seekTrack) {
      this.registerEvent(EventSeek, 1);
    } else if (this.disks[this.drvreg].driveType === FloppyMediaType.Media2HD) {
      this.registerEvent(EventSeek, SeekWaitHi[this.cmdreg & 3] - (first ? 250 : 0));
    } else {
      this.registerEvent(EventSeek, SeekWaitLo[this.cmdreg & 3] - (first ? 500 : 0));
    }
    this.nowSeek = true;
  }

  private registerDrqEvent(bytes: number): void {
    let usec = this.disks[this.drvreg].getUsecPerBytes(bytes) - this.getPassedUsec(this.prevDrqClockT);
    if (usec < 4) {
      usec = 4;
    }
    this.registerEvent(EventDrq, usec);
  }

  private registerLostEvent(bytes: number): void {
    this.registerEvent(EventLost, this.disks[this.drvreg].getUsecPerBytes(bytes));
  }

  private setIrq(value: boolean): void {
    if (this.irqActiveValue !== value) {
      this.irqActiveValue = value;
      this.onIrqChanged?.(value);
    }
  }

  private setDrq(value: boolean): void {
    if (this.drqActiveValue !== value) {
      this.drqActiveValue = value;
      this.onDrqChanged?.(value);
    }
  }

  exportState(): Mb8876FdcState {
    return {
      currentT: this.currentT,
      status: this.status,
      statusTmp: this.statusTmp,
      cmdreg: this.cmdreg,
      cmdregTmp: this.cmdregTmp,
      trkreg: this.trkreg,
      secreg: this.secreg,
      datareg: this.datareg,
      drvreg: this.drvreg,
      sidereg: this.sidereg,
      cmdtype: this.cmdtype,
      nowSearch: this.nowSearch,
      nowSeek: this.nowSeek,
      sectorChanged: this.sectorChanged,
      noCommand: this.noCommand,
      seekTrack: this.seekTrack,
      seekDirectionOut: this.seekDirectionOut,
      motorOn: this.motorOn,
      irqActiveValue: this.irqActiveValue,
      drqActiveValue: this.drqActiveValue,
      prevDrqClockT: this.prevDrqClockT,
      eventT: Array.from(this.eventT),
      eventCmd: Array.from(this.eventCmd),
      drives: this.drives.map((d) => ({ ...d })),
    };
  }

  importState(s: Mb8876FdcState): void {
    this.currentT = s.currentT;
    this.status = s.status;
    this.statusTmp = s.statusTmp;
    this.cmdreg = s.cmdreg;
    this.cmdregTmp = s.cmdregTmp;
    this.trkreg = s.trkreg;
    this.secreg = s.secreg;
    this.datareg = s.datareg;
    this.drvreg = s.drvreg;
    this.sidereg = s.sidereg;
    this.cmdtype = s.cmdtype;
    this.nowSearch = s.nowSearch;
    this.nowSeek = s.nowSeek;
    this.sectorChanged = s.sectorChanged;
    this.noCommand = s.noCommand;
    this.seekTrack = s.seekTrack;
    this.seekDirectionOut = s.seekDirectionOut;
    this.motorOn = s.motorOn;
    this.irqActiveValue = s.irqActiveValue;
    this.drqActiveValue = s.drqActiveValue;
    this.prevDrqClockT = s.prevDrqClockT;
    this.eventT.set(s.eventT.slice(0, EventCount));
    this.eventCmd.set(s.eventCmd.slice(0, EventCount));
    for (let i = 0; i < Mb8876Fdc.MaxDrive; i++) {
      Object.assign(this.drives[i], s.drives[i]);
    }
    this.onIrqChanged?.(this.irqActiveValue);
    this.onDrqChanged?.(this.drqActiveValue);
  }
}
