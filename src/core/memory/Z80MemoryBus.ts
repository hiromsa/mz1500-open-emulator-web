import type { IoPortDevice, MemoryMappedDevice } from '../io/IoDevices';
import type { Z80MemoryBus } from '../z80/Z80Bus';
import { MemoryBankFlags } from './MemoryBankFlags';
import type { Mz1500Memory } from './Mz1500Memory';

const MmioBaseAddress = 0xe000;
const MmioLastAddress = 0xe00f;

/**
 * Z80 CPU と MZ-1500 メモリシステムを接続するバス。
 * VRAM/I/O バンク有効時は E000h-E00Fh を MMIO デバイスへルーティングし、
 * すべてのアクセスで VideoWaitController へ通知する。
 */
export class Mz1500MemoryBus implements Z80MemoryBus {
  memoryAccessHook: ((address: number) => void) | null = null;

  private readonly memory: Mz1500Memory;
  private readonly mmioDevices: MemoryMappedDevice[];

  constructor(memory: Mz1500Memory, ...mmioDevices: MemoryMappedDevice[]) {
    this.memory = memory;
    this.mmioDevices = mmioDevices;
  }

  read(address: number): number {
    const addr = address & 0xffff;
    this.memoryAccessHook?.(addr);
    if (this.isMmioEnabled() && addr >= MmioBaseAddress && addr <= MmioLastAddress) {
      return this.dispatchRead(addr);
    }
    return this.memory.read(addr);
  }

  write(address: number, value: number): void {
    const addr = address & 0xffff;
    const val = value & 0xff;
    this.memoryAccessHook?.(addr);
    if (this.isMmioEnabled() && addr >= MmioBaseAddress && addr <= MmioLastAddress) {
      this.dispatchWrite(addr, val);
      return;
    }
    this.memory.write(addr, val);
  }

  private isMmioEnabled(): boolean {
    return (
      (this.memory.banks & MemoryBankFlags.MonitorHigh) !== 0 &&
      (this.memory.banks & MemoryBankFlags.Pcg) === 0
    );
  }

  private dispatchRead(address: number): number {
    for (let i = 0; i < this.mmioDevices.length; i++) {
      const dev = this.mmioDevices[i];
      if (dev.handlesAddress(address)) {
        return dev.read(address);
      }
    }
    return 0xff;
  }

  private dispatchWrite(address: number, value: number): void {
    for (let i = 0; i < this.mmioDevices.length; i++) {
      const dev = this.mmioDevices[i];
      if (dev.handlesAddress(address)) {
        dev.write(address, value);
        return;
      }
    }
  }
}

/**
 * バンク制御ポート (E0h-E6h) への I/O ポートアダプタ。
 */
export class MemoryBankPorts implements IoPortDevice {
  private readonly memory: Mz1500Memory;

  constructor(memory: Mz1500Memory) {
    this.memory = memory;
  }

  handlesPort(address: number): boolean {
    const p = address & 0xff;
    return p >= 0xe0 && p <= 0xe6;
  }

  readPort(_address: number): number {
    return 0xff;
  }

  writePort(address: number, value: number): void {
    this.memory.writeControlPort(address, value);
  }
}
