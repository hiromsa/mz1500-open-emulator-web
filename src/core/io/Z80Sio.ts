import type { Z80InterruptSource } from '../z80/Z80Bus';
import type { IoPortDevice } from './IoDevices';

export const SioSignal = {
  Receive: 0,
  Break: 1,
  Dcd: 2,
  Cts: 3,
  ExternalSync: 4,
  ClearReceive: 5,
} as const;

export type SioSignal = (typeof SioSignal)[keyof typeof SioSignal];

const SyncBit1 = 1;
const SyncBit2 = 2;
const PortMap = [0, 2, 1, 3] as const;

class SioFifo {
  private readonly buffer: Int32Array;
  private readonly capacity: number;
  private count = 0;
  private readIndex = 0;
  private writeIndex = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.buffer = new Int32Array(capacity);
  }

  get empty(): boolean {
    return this.count === 0;
  }

  get full(): boolean {
    return this.count === this.capacity;
  }

  write(value: number): void {
    if (this.count < this.capacity) {
      this.buffer[this.writeIndex++] = value;
      if (this.writeIndex >= this.capacity) {
        this.writeIndex = 0;
      }
      this.count++;
    }
  }

  read(): number {
    if (this.count === 0) {
      return 0;
    }
    const val = this.buffer[this.readIndex++];
    if (this.readIndex >= this.capacity) {
      this.readIndex = 0;
    }
    this.count--;
    return val;
  }

  clear(): void {
    this.count = 0;
    this.readIndex = 0;
    this.writeIndex = 0;
  }

  exportState(): { buffer: number[]; count: number; readIndex: number; writeIndex: number } {
    return {
      buffer: Array.from(this.buffer),
      count: this.count,
      readIndex: this.readIndex,
      writeIndex: this.writeIndex,
    };
  }

  importState(s: { buffer: number[]; count: number; readIndex: number; writeIndex: number }): void {
    this.buffer.set(s.buffer.slice(0, this.capacity));
    this.count = s.count;
    this.readIndex = s.readIndex;
    this.writeIndex = s.writeIndex;
  }
}

export interface SioChannelState {
  pointer: number;
  wr: number[];
  vector: number;
  nextReceiveInterrupt: boolean;
  firstData: boolean;
  overFlow: boolean;
  underRun: boolean;
  abort: boolean;
  sync: boolean;
  syncBits: number;
  txClock: number;
  txIntervalT: number;
  rxClock: number;
  rxIntervalT: number;
  txDataBits: number;
  txBitsX2: number;
  rxBitsX2: number;
  send: { buffer: number[]; count: number; readIndex: number; writeIndex: number };
  recv: { buffer: number[]; count: number; readIndex: number; writeIndex: number };
  rtmp: { buffer: number[]; count: number; readIndex: number; writeIndex: number };
  shiftRegister: number;
  sendEventT: number;
  recvEventT: number;
  errorInterrupt: boolean;
  recvInterruptCount: number;
  statusInterrupt: boolean;
  sendInterrupt: boolean;
  requestInterrupt: boolean;
  affect: number;
  dcd: boolean;
  cts: boolean;
}

export interface Z80SioState {
  currentT: number;
  channels: [SioChannelState, SioChannelState];
}

class SioChannel {
  pointer = 0;
  readonly wr = new Uint8Array(8);
  vector = 0;

  nextReceiveInterrupt = false;
  firstData = false;
  overFlow = false;
  underRun = false;
  abort = false;

  sync = true;
  syncBits = 0;

  txClock = 0;
  txIntervalT = 0;
  rxClock = 0;
  rxIntervalT = 0;
  txDataBits = 5;
  txBitsX2 = 0;
  rxBitsX2 = 0;

  readonly send = new SioFifo(1);
  readonly recv = new SioFifo(4);
  readonly rtmp = new SioFifo(8);
  shiftRegister = -1;
  sendEventT = -1;
  recvEventT = -1;

  errorInterrupt = false;
  recvInterruptCount = 0;
  statusInterrupt = false;
  sendInterrupt = false;
  requestInterrupt = false;
  affect = 0;

  dcd = true;
  cts = true;

  reset(): void {
    this.pointer = 0;
    this.nextReceiveInterrupt = false;
    this.firstData = false;
    this.overFlow = false;
    this.underRun = false;
    this.abort = false;
    this.send.clear();
    this.recv.clear();
    this.rtmp.clear();
    this.shiftRegister = -1;
    this.sendEventT = -1;
    this.recvEventT = -1;
    this.wr.fill(0);
    this.errorInterrupt = false;
    this.recvInterruptCount = 0;
    this.statusInterrupt = false;
    this.sendInterrupt = false;
    this.requestInterrupt = false;
  }
}

/**
 * Z80 SIO デュアルチャンネルシリアルコントローラ (ポート F4h-F7h、クイックディスク用)。
 */
export class Z80Sio implements IoPortDevice {
  private readonly cpuClockHz: number;
  private readonly basePort: number;
  private readonly channels: [SioChannel, SioChannel] = [new SioChannel(), new SioChannel()];
  private currentT = 0;

  onRtsChanged: ((channel: number, isHigh: boolean) => void) | null = null;
  onDtrChanged: ((channel: number, isHigh: boolean) => void) | null = null;
  onDataSent: ((channel: number, data: number) => void) | null = null;
  onSyncOutputChanged: ((channel: number, isHigh: boolean) => void) | null = null;
  onBreakOutputChanged: ((channel: number, on: boolean) => void) | null = null;
  onTransmitIdle: ((channel: number) => void) | null = null;
  onReceiveDrained: ((channel: number) => void) | null = null;

  constructor(cpuClockHz: number, basePort = 0xf4) {
    this.cpuClockHz = cpuClockHz;
    this.basePort = basePort;
  }

  get interruptRequested(): boolean {
    return this.channels[0].requestInterrupt || this.channels[1].requestInterrupt;
  }

  get interruptVector(): number {
    return this.channels[1].vector;
  }

  setTxClock(channel: number, clockHz: number): void {
    if (this.channels[channel].txClock !== clockHz) {
      this.channels[channel].txClock = clockHz;
      this.updateTxTiming(channel);
    }
  }

  setRxClock(channel: number, clockHz: number): void {
    if (this.channels[channel].rxClock !== clockHz) {
      this.channels[channel].rxClock = clockHz;
      this.updateRxTiming(channel);
    }
  }

  reset(): void {
    this.channels[0].reset();
    this.channels[1].reset();
    this.currentT = 0;
    this.updateInterrupt();
  }

  advanceTo(tState: number): void {
    while (true) {
      let earliest = Infinity;
      let earliestChannel = -1;
      let earliestIsSend = false;

      for (let ch = 0; ch < 2; ch++) {
        const port = this.channels[ch];
        if (port.sendEventT >= 0 && port.sendEventT < earliest) {
          earliest = port.sendEventT;
          earliestChannel = ch;
          earliestIsSend = true;
        }
        if (port.recvEventT >= 0 && port.recvEventT < earliest) {
          earliest = port.recvEventT;
          earliestChannel = ch;
          earliestIsSend = false;
        }
      }

      if (earliestChannel < 0 || earliest > tState) {
        break;
      }

      this.currentT = earliest;
      if (earliestIsSend) {
        this.processSendEvent(earliestChannel);
      } else {
        this.processReceiveEvent(earliestChannel);
      }
    }

    this.currentT = tState;
  }

  handlesPort(address: number): boolean {
    const p = address & 0xff;
    return p >= this.basePort && p < this.basePort + 4;
  }

  readPort(address: number): number {
    return this.readIo(PortMap[((address & 0xff) - this.basePort) & 3]);
  }

  writePort(address: number, value: number): void {
    this.writeIo(PortMap[((address & 0xff) - this.basePort) & 3], value & 0xff);
  }

  writeSignal(signal: SioSignal, channel: number, data: number, mask = 0xff): void {
    const port = this.channels[channel];
    const signalLevel = (data & mask) !== 0;

    switch (signal) {
      case SioSignal.Receive:
        this.registerReceiveEvent(channel);
        if (port.rtmp.empty) {
          port.firstData = true;
        }
        port.rtmp.write(data & mask);
        break;

      case SioSignal.Break:
        if (signalLevel && !port.abort) {
          port.abort = true;
          this.setStatusInterrupt(channel);
        }
        break;

      case SioSignal.Dcd:
        if (port.dcd !== signalLevel) {
          port.dcd = signalLevel;
          if (!signalLevel && (port.wr[3] & 0x20) !== 0) {
            port.wr[3] |= 1;
          }
          this.setStatusInterrupt(channel);
        }
        break;

      case SioSignal.Cts:
        if (port.cts !== signalLevel) {
          port.cts = signalLevel;
          if (!signalLevel && (port.wr[3] & 0x20) !== 0) {
            if ((port.wr[4] & 0x0c) !== 0 && port.shiftRegister === -1 && !port.send.empty) {
              this.registerFirstSendEvent(channel);
            } else {
              this.registerSendEvent(channel);
            }
            port.wr[5] |= 8;
          }
          this.setStatusInterrupt(channel);
        }
        if (port.sync !== signalLevel) {
          port.sync = signalLevel;
          this.setStatusInterrupt(channel);
        }
        break;

      case SioSignal.ExternalSync:
        if (port.sync !== signalLevel) {
          port.sync = signalLevel;
          this.setStatusInterrupt(channel);
        }
        break;

      case SioSignal.ClearReceive:
        if (signalLevel) {
          this.cancelReceiveEvent(channel);
          port.rtmp.clear();
          port.recv.clear();
          if (port.recvInterruptCount !== 0) {
            port.recvInterruptCount = 0;
            this.updateInterrupt();
          }
        }
        break;
    }
  }

  receiveByte(channel: number, value: number): void {
    this.writeSignal(SioSignal.Receive, channel, value, 0xff);
  }

  private setStatusInterrupt(channel: number): void {
    const port = this.channels[channel];
    if (!port.statusInterrupt) {
      port.statusInterrupt = true;
      this.updateInterrupt();
    }
  }

  private writeIo(address: number, data: number): void {
    const channel = (address >> 1) & 1;
    const port = this.channels[channel];

    switch (address & 3) {
      case 0:
      case 2:
        if (port.sendInterrupt) {
          port.sendInterrupt = false;
          this.updateInterrupt();
        }

        if ((port.wr[5] & 8) !== 0) {
          this.updateMonosyncDataBits(channel, data);
          if ((port.wr[4] & 0x0c) !== 0 && port.shiftRegister === -1 && port.send.empty) {
            this.cancelSendEvent(channel);
            this.registerFirstSendEvent(channel);
          } else {
            this.registerSendEvent(channel);
          }
        } else {
          this.cancelSendEvent(channel);
        }

        port.send.clear();
        port.send.write(data);
        break;

      case 1:
      case 3:
        this.writeControl(channel, data);
        break;
    }
  }

  private updateMonosyncDataBits(channel: number, data: number): void {
    const port = this.channels[channel];
    let txDataBits = 5;
    if ((data & 0xe0) === 0x00) {
      txDataBits = 5;
    } else if ((data & 0xf0) === 0x80) {
      txDataBits = 4;
    } else if ((data & 0xf8) === 0xc0) {
      txDataBits = 3;
    } else if ((data & 0xfc) === 0xe0) {
      txDataBits = 2;
    } else if ((data & 0xfe) === 0xf0) {
      txDataBits = 1;
    }

    if (port.txDataBits !== txDataBits) {
      port.txDataBits = txDataBits;
      this.updateTxTiming(channel);
    }
  }

  private writeControl(channel: number, data: number): void {
    const port = this.channels[channel];
    let updateInterruptRequired = false;
    let updateTxTimingRequired = false;
    let updateRxTimingRequired = false;

    switch (port.pointer) {
      case 0:
        updateInterruptRequired = this.writeWr0Command(channel, data);
        break;

      case 1:
      case 2:
        if (port.wr[port.pointer] !== data) {
          updateInterruptRequired = true;
        }
        break;

      case 3:
        if ((data & 0x11) === 0x11) {
          if (this.isMonoSync(channel)) {
            port.syncBits = SyncBit1;
          } else if (this.isBiSync(channel)) {
            port.syncBits = SyncBit1 | SyncBit2;
          }
          port.sync = false;
          this.onSyncOutputChanged?.(channel, true);
        }
        if ((port.wr[3] & 0xc0) !== (data & 0xc0)) {
          updateRxTimingRequired = true;
        }
        break;

      case 4:
        if ((port.wr[4] & 0xcd) !== (data & 0xcd)) {
          updateTxTimingRequired = true;
          updateRxTimingRequired = true;
        }
        break;

      case 5:
        if ((port.wr[5] & 2) !== (data & 2)) {
          this.onRtsChanged?.(channel, (data & 2) === 0);
        }
        if ((port.wr[5] & 0x80) !== (data & 0x80)) {
          this.onDtrChanged?.(channel, (data & 0x80) === 0);
        }
        if ((data & 8) !== 0) {
          if ((port.wr[4] & 0x0c) !== 0 && port.shiftRegister === -1 && !port.send.empty) {
            this.registerFirstSendEvent(channel);
          } else {
            this.registerSendEvent(channel);
          }
        } else {
          this.cancelSendEvent(channel);
        }
        if ((data & 0x10) !== 0) {
          this.onBreakOutputChanged?.(channel, true);
        }
        if ((port.wr[5] & 0x60) !== (data & 0x60)) {
          updateTxTimingRequired = true;
        }
        break;
    }

    port.wr[port.pointer] = data & 0xff;
    if (updateInterruptRequired) {
      this.updateInterrupt();
    }
    if (updateTxTimingRequired) {
      this.updateTxTiming(channel);
    }
    if (updateRxTimingRequired) {
      this.updateRxTiming(channel);
    }

    port.pointer = port.pointer === 0 ? data & 7 : 0;
  }

  private writeWr0Command(channel: number, data: number): boolean {
    const port = this.channels[channel];
    let updateInterruptRequired = false;

    switch (data & 0x38) {
      case 0x10:
        if (port.statusInterrupt) {
          port.statusInterrupt = false;
          updateInterruptRequired = true;
        }
        break;

      case 0x18:
        this.cancelSendEvent(channel);
        this.cancelReceiveEvent(channel);
        port.nextReceiveInterrupt = false;
        port.firstData = false;
        port.overFlow = false;
        port.send.clear();
        port.recv.clear();
        port.rtmp.clear();
        port.shiftRegister = -1;
        port.wr.fill(0);
        if (port.errorInterrupt) {
          port.errorInterrupt = false;
          updateInterruptRequired = true;
        }
        if (port.recvInterruptCount !== 0) {
          port.recvInterruptCount = 0;
          updateInterruptRequired = true;
        }
        if (port.statusInterrupt) {
          port.statusInterrupt = false;
          updateInterruptRequired = true;
        }
        if (port.sendInterrupt) {
          port.sendInterrupt = false;
          updateInterruptRequired = true;
        }
        port.requestInterrupt = false;
        break;

      case 0x20:
        port.nextReceiveInterrupt = true;
        break;

      case 0x28:
        if (port.sendInterrupt) {
          port.sendInterrupt = false;
          updateInterruptRequired = true;
        }
        break;

      case 0x30:
        port.overFlow = false;
        if (port.errorInterrupt) {
          port.errorInterrupt = false;
          updateInterruptRequired = true;
        }
        break;

      case 0x38:
        break;
    }

    if ((data & 0xc0) === 0xc0) {
      if (port.underRun) {
        port.underRun = false;
        if (port.statusInterrupt) {
          port.statusInterrupt = false;
          updateInterruptRequired = true;
        }
      }
    }

    return updateInterruptRequired;
  }

  private readIo(address: number): number {
    const channel = (address >> 1) & 1;
    const port = this.channels[channel];

    switch (address & 3) {
      case 0:
      case 2:
        if (port.recvInterruptCount !== 0) {
          if (--port.recvInterruptCount === 0) {
            this.updateInterrupt();
          }
        }
        if (!this.isSyncMode(channel) && port.recv.empty) {
          port.recv.write(port.rtmp.read());
        }
        return port.recv.read() & 0xff;

      case 1:
      case 3: {
        let value = 0;
        if (port.pointer === 0) {
          if (!port.recv.empty) value |= 1;
          if (channel === 0 && (this.channels[0].requestInterrupt || this.channels[1].requestInterrupt)) {
            value |= 2;
          }
          if (!port.send.full) value |= 4;
          if (!port.dcd) value |= 8;
          if (!port.sync) value |= 0x10;
          if (!port.cts) value |= 0x20;
          if (port.underRun) value |= 0x40;
          if (port.abort) value |= 0x80;
        } else if (port.pointer === 1) {
          value = 0x8e;
          if (port.send.empty) value |= 1;
          if (port.overFlow) value |= 0x20;
        } else if (port.pointer === 2) {
          value = port.vector;
        }
        port.pointer = 0;
        return value & 0xff;
      }
    }

    return 0xff;
  }

  private processSendEvent(channel: number): void {
    const port = this.channels[channel];
    port.sendEventT = -1;

    let underRun = true;
    if (port.shiftRegister !== -1) {
      this.onDataSent?.(channel, port.shiftRegister);
      port.shiftRegister = -1;
      underRun = false;
    }

    if (!port.send.empty) {
      port.shiftRegister = port.send.read();
      underRun = false;
    }

    if (underRun && !port.underRun) {
      port.underRun = true;
      this.setStatusInterrupt(channel);
    }

    if (port.send.empty) {
      if (!port.sendInterrupt) {
        port.sendInterrupt = true;
        this.updateInterrupt();
      }
      this.onTransmitIdle?.(channel);
    }

    this.registerSendEvent(channel);
  }

  private processReceiveEvent(channel: number): void {
    const port = this.channels[channel];
    port.recvEventT = -1;

    if ((port.wr[3] & 1) === 0) {
      this.registerReceiveEvent(channel);
      return;
    }

    let updateInterruptRequired = false;
    if (port.recv.full) {
      if (!port.overFlow) {
        port.overFlow = true;
        if (!port.errorInterrupt) {
          port.errorInterrupt = true;
          updateInterruptRequired = true;
        }
      }
    } else {
      const data = port.rtmp.read();
      const hunt = this.processSyncHunt(channel, data);
      if (hunt.updateInterrupt) {
        updateInterruptRequired = true;
      }

      if (!hunt.requestNextData) {
        port.recv.write(data);

        if (port.abort) {
          port.abort = false;
          if (!port.statusInterrupt) {
            port.statusInterrupt = true;
            updateInterruptRequired = true;
          }
        }

        let request = false;
        if ((port.wr[1] & 0x18) === 8 && (port.firstData || port.nextReceiveInterrupt)) {
          request = true;
        } else if ((port.wr[1] & 0x10) !== 0) {
          request = true;
        }

        if (request && port.recvInterruptCount++ === 0) {
          updateInterruptRequired = true;
        }

        port.firstData = false;
        port.nextReceiveInterrupt = false;
      }
    }

    const firstData = port.firstData;
    if (port.rtmp.empty) {
      this.onReceiveDrained?.(channel);
    }

    if (port.rtmp.empty) {
      port.recvEventT = -1;
    } else {
      this.registerReceiveEvent(channel);
      port.firstData = firstData;
    }

    if (updateInterruptRequired) {
      this.updateInterrupt();
    }
  }

  private processSyncHunt(
    channel: number,
    data: number,
  ): { requestNextData: boolean; updateInterrupt: boolean } {
    const port = this.channels[channel];
    if (!this.isSyncMode(channel) || port.syncBits === 0) {
      return { requestNextData: false, updateInterrupt: false };
    }

    let updateInterrupt = false;
    if ((port.syncBits & SyncBit1) !== 0) {
      if (data !== port.wr[6]) {
        return { requestNextData: true, updateInterrupt: false };
      }
      port.syncBits &= ~SyncBit1;
    } else if ((port.syncBits & SyncBit2) !== 0) {
      if (data !== port.wr[7]) {
        port.syncBits |= SyncBit1;
        return { requestNextData: true, updateInterrupt: false };
      }
      port.syncBits &= ~SyncBit2;
    }

    if (port.syncBits === 0) {
      if (!port.statusInterrupt) {
        port.statusInterrupt = true;
        updateInterrupt = true;
      }
      port.sync = true;
      this.onSyncOutputChanged?.(channel, false);
    }

    return {
      requestNextData: (port.wr[3] & 2) !== 0,
      updateInterrupt,
    };
  }

  private updateTxTiming(channel: number): void {
    const port = this.channels[channel];
    let bitsX2 = (port.wr[4] & 1) * 2;
    switch (port.wr[5] & 0x60) {
      case 0x20:
        bitsX2 += 14;
        break;
      case 0x40:
        bitsX2 += 12;
        break;
      case 0x60:
        bitsX2 += 16;
        break;
      default:
        bitsX2 += 2 * port.txDataBits;
        break;
    }
    switch (port.wr[4] & 0x0c) {
      case 0x04:
        bitsX2 += 4;
        break;
      case 0x08:
        bitsX2 += 5;
        break;
      case 0x0c:
        bitsX2 += 6;
        break;
    }
    switch (port.wr[4] & 0xc0) {
      case 0x40:
        bitsX2 *= 16;
        break;
      case 0x80:
        bitsX2 *= 32;
        break;
      case 0xc0:
        bitsX2 *= 64;
        break;
    }
    port.txBitsX2 = bitsX2;
    if (port.txClock !== 0) {
      port.txIntervalT = (bitsX2 / 2.0 / port.txClock) * this.cpuClockHz;
    }
  }

  private updateRxTiming(channel: number): void {
    const port = this.channels[channel];
    let bitsX2 = (port.wr[4] & 1) * 2;
    switch (port.wr[3] & 0xc0) {
      case 0x40:
        bitsX2 += 14;
        break;
      case 0x80:
        bitsX2 += 12;
        break;
      case 0xc0:
        bitsX2 += 16;
        break;
      default:
        bitsX2 += 10;
        break;
    }
    switch (port.wr[4] & 0x0c) {
      case 0x04:
        bitsX2 += 4;
        break;
      case 0x08:
        bitsX2 += 5;
        break;
      case 0x0c:
        bitsX2 += 6;
        break;
    }
    switch (port.wr[4] & 0xc0) {
      case 0x40:
        bitsX2 *= 16;
        break;
      case 0x80:
        bitsX2 *= 32;
        break;
      case 0xc0:
        bitsX2 *= 64;
        break;
    }
    port.rxBitsX2 = bitsX2;
    if (port.rxClock !== 0) {
      port.rxIntervalT = (bitsX2 / 2.0 / port.rxClock) * this.cpuClockHz;
    }
  }

  private updateInterrupt(): void {
    for (let channel = 0; channel < 2; channel++) {
      const port = this.channels[channel];
      const channelBit = channel !== 0 ? 0 : 4;
      if (port.errorInterrupt) {
        port.requestInterrupt = true;
        port.affect = channelBit | 3;
      } else if (port.recvInterruptCount !== 0 && (port.wr[1] & 0x18) !== 0) {
        port.requestInterrupt = true;
        port.affect = channelBit | 2;
      } else if (port.statusInterrupt && (port.wr[1] & 1) !== 0) {
        port.requestInterrupt = true;
        port.affect = channelBit | 1;
      } else if (port.sendInterrupt && (port.wr[1] & 2) !== 0) {
        port.requestInterrupt = true;
        port.affect = channelBit | 0;
      } else {
        port.requestInterrupt = false;
      }
    }

    if ((this.channels[1].wr[1] & 4) !== 0) {
      let affect = 3;
      for (let ch = 0; ch < 2; ch++) {
        if (this.channels[ch].requestInterrupt) {
          affect = this.channels[ch].affect;
          break;
        }
      }
      this.channels[1].vector = ((this.channels[1].wr[2] & 0xf1) | (affect << 1)) & 0xff;
    } else {
      this.channels[1].vector = this.channels[1].wr[2];
    }
  }

  private isMonoSync(channel: number): boolean {
    return (this.channels[channel].wr[4] & 0x3c) === 0x00;
  }

  private isBiSync(channel: number): boolean {
    return (this.channels[channel].wr[4] & 0x3c) === 0x10;
  }

  private isSyncMode(channel: number): boolean {
    const mode = this.channels[channel].wr[4] & 0x3c;
    return mode === 0x00 || mode === 0x10;
  }

  private registerSendEvent(channel: number): void {
    const port = this.channels[channel];
    if (port.txClock !== 0 && port.sendEventT < 0) {
      port.sendEventT = this.currentT + port.txIntervalT;
    }
  }

  private registerFirstSendEvent(channel: number): void {
    const port = this.channels[channel];
    if (port.txClock !== 0 && port.sendEventT < 0) {
      port.sendEventT = this.currentT + (0.5 / port.txClock) * this.cpuClockHz;
    }
  }

  private cancelSendEvent(channel: number): void {
    this.channels[channel].sendEventT = -1;
  }

  private registerReceiveEvent(channel: number): void {
    const port = this.channels[channel];
    if (port.rxClock !== 0 && port.recvEventT < 0) {
      port.recvEventT = this.currentT + port.rxIntervalT;
    }
  }

  private cancelReceiveEvent(channel: number): void {
    this.channels[channel].recvEventT = -1;
  }

  exportState(): Z80SioState {
    return {
      currentT: this.currentT,
      channels: [
        this.exportChannelState(this.channels[0]),
        this.exportChannelState(this.channels[1]),
      ],
    };
  }

  importState(s: Z80SioState): void {
    this.currentT = s.currentT;
    this.importChannelState(this.channels[0], s.channels[0]);
    this.importChannelState(this.channels[1], s.channels[1]);
  }

  private exportChannelState(ch: SioChannel): SioChannelState {
    return {
      pointer: ch.pointer,
      wr: Array.from(ch.wr),
      vector: ch.vector,
      nextReceiveInterrupt: ch.nextReceiveInterrupt,
      firstData: ch.firstData,
      overFlow: ch.overFlow,
      underRun: ch.underRun,
      abort: ch.abort,
      sync: ch.sync,
      syncBits: ch.syncBits,
      txClock: ch.txClock,
      txIntervalT: ch.txIntervalT,
      rxClock: ch.rxClock,
      rxIntervalT: ch.rxIntervalT,
      txDataBits: ch.txDataBits,
      txBitsX2: ch.txBitsX2,
      rxBitsX2: ch.rxBitsX2,
      send: ch.send.exportState(),
      recv: ch.recv.exportState(),
      rtmp: ch.rtmp.exportState(),
      shiftRegister: ch.shiftRegister,
      sendEventT: ch.sendEventT,
      recvEventT: ch.recvEventT,
      errorInterrupt: ch.errorInterrupt,
      recvInterruptCount: ch.recvInterruptCount,
      statusInterrupt: ch.statusInterrupt,
      sendInterrupt: ch.sendInterrupt,
      requestInterrupt: ch.requestInterrupt,
      affect: ch.affect,
      dcd: ch.dcd,
      cts: ch.cts,
    };
  }

  private importChannelState(ch: SioChannel, s: SioChannelState): void {
    ch.pointer = s.pointer;
    ch.wr.set(s.wr.slice(0, 8));
    ch.vector = s.vector;
    ch.nextReceiveInterrupt = s.nextReceiveInterrupt;
    ch.firstData = s.firstData;
    ch.overFlow = s.overFlow;
    ch.underRun = s.underRun;
    ch.abort = s.abort;
    ch.sync = s.sync;
    ch.syncBits = s.syncBits;
    ch.txClock = s.txClock;
    ch.txIntervalT = s.txIntervalT;
    ch.rxClock = s.rxClock;
    ch.rxIntervalT = s.rxIntervalT;
    ch.txDataBits = s.txDataBits;
    ch.txBitsX2 = s.txBitsX2;
    ch.rxBitsX2 = s.rxBitsX2;
    ch.send.importState(s.send);
    ch.recv.importState(s.recv);
    ch.rtmp.importState(s.rtmp);
    ch.shiftRegister = s.shiftRegister;
    ch.sendEventT = s.sendEventT;
    ch.recvEventT = s.recvEventT;
    ch.errorInterrupt = s.errorInterrupt;
    ch.recvInterruptCount = s.recvInterruptCount;
    ch.statusInterrupt = s.statusInterrupt;
    ch.sendInterrupt = s.sendInterrupt;
    ch.requestInterrupt = s.requestInterrupt;
    ch.affect = s.affect;
    ch.dcd = s.dcd;
    ch.cts = s.cts;
  }
}

export class SioInterruptSource implements Z80InterruptSource {
  private readonly sio: Z80Sio;

  constructor(sio: Z80Sio) {
    this.sio = sio;
  }

  get intLineIsActive(): boolean {
    return this.sio.interruptRequested;
  }

  acknowledgeInterrupt(): number | null {
    return this.sio.interruptVector;
  }
}
