import { MemoryBankFlags } from './MemoryBankFlags';

/**
 * MZ-1500 のメモリシステム: メイン RAM (64KB)、IPL/EXT/FONT ROM、
 * テキスト VRAM (4KB)、PCG RAM (24KB)、およびポート E0h-E6h バンク切替。
 */
export class Mz1500Memory {
  static readonly RamSize = 0x10000;
  static readonly IplRomSize = 0x1000;
  static readonly ExtRomSize = 0x2000;
  static readonly FontRomSize = 0x1000;
  static readonly VramSize = 0x1000;
  static readonly PcgPlaneSize = 0x2000;
  static readonly PcgRamSize = 0x6000;

  readonly ram = new Uint8Array(Mz1500Memory.RamSize);
  readonly iplRom = new Uint8Array(Mz1500Memory.IplRomSize);
  readonly extRom = new Uint8Array(Mz1500Memory.ExtRomSize);
  readonly fontRom = new Uint8Array(Mz1500Memory.FontRomSize);
  readonly vram = new Uint8Array(Mz1500Memory.VramSize);
  readonly pcgRam = new Uint8Array(Mz1500Memory.PcgRamSize);

  banks: number = MemoryBankFlags.MonitorLow | MemoryBankFlags.MonitorHigh;
  pcgBank = 0;

  constructor() {
    this.iplRom.fill(0xff);
    this.extRom.fill(0xff);
    this.fontRom.fill(0x00);
    this.reset();
  }

  /**
   * メモリ状態をリセットする。リセット直後は E2h + E3h 相当のマップ状態。
   */
  reset(): void {
    this.banks = MemoryBankFlags.MonitorLow | MemoryBankFlags.MonitorHigh;
    this.pcgBank = 0;
    this.ram.fill(0);
    this.vram.fill(0);
    this.pcgRam.fill(0);

    // テキスト画面の初期属性 (青地に白文字)
    this.vram.fill(0x71, 0x800, 0xc00);
  }

  loadIplRom(data: Uint8Array): void {
    this.loadImage(this.iplRom, data, 0xff);
  }

  loadFontRom(data: Uint8Array): void {
    this.loadImage(this.fontRom, data, 0x00);
  }

  /**
   * EXT ROM をロードする。6KB (0x1800) の場合は E800h (オフセット 0x800)、
   * 8KB の場合は E000h から配置する。
   */
  loadExtRom(data: Uint8Array): void {
    this.extRom.fill(0xff);
    if (data.length === 0x1800) {
      this.extRom.set(data, 0x800);
    } else if (data.length > 0) {
      const len = Math.min(data.length, Mz1500Memory.ExtRomSize);
      this.extRom.set(data.subarray(0, len), 0);
    }
  }

  private loadImage(dest: Uint8Array, data: Uint8Array, fillValue: number): void {
    dest.fill(fillValue);
    if (data.length > 0) {
      const len = Math.min(data.length, dest.length);
      dest.set(data.subarray(0, len), 0);
    }
  }

  read(address: number): number {
    const addr = address & 0xffff;
    if (addr < 0x1000) {
      return (this.banks & MemoryBankFlags.MonitorLow) !== 0
        ? this.iplRom[addr]
        : this.ram[addr];
    }
    if (addr < 0xd000) {
      return this.ram[addr];
    }
    if (addr < 0xf000) {
      return this.readHighArea(addr);
    }
    if ((this.banks & MemoryBankFlags.Pcg) !== 0) {
      return 0xff;
    }
    if ((this.banks & MemoryBankFlags.MonitorHigh) !== 0) {
      return this.extRom[addr - 0xe000];
    }
    return this.ram[addr];
  }

  write(address: number, value: number): void {
    const addr = address & 0xffff;
    const val = value & 0xff;
    if (addr < 0x1000) {
      if ((this.banks & MemoryBankFlags.MonitorLow) === 0) {
        this.ram[addr] = val;
      }
      return;
    }
    if (addr < 0xd000) {
      this.ram[addr] = val;
      return;
    }
    if (addr < 0xf000) {
      this.writeHighArea(addr, val);
      return;
    }
    if (
      (this.banks & MemoryBankFlags.Pcg) === 0 &&
      (this.banks & MemoryBankFlags.MonitorHigh) === 0
    ) {
      this.ram[addr] = val;
    }
  }

  private readHighArea(address: number): number {
    if ((this.banks & MemoryBankFlags.Pcg) !== 0) {
      if (this.pcgBank !== 0) {
        const plane = (this.pcgBank & 3) - 1;
        return this.pcgRam[plane * Mz1500Memory.PcgPlaneSize + (address - 0xd000)];
      }
      return this.fontRom[address & 0xfff];
    }

    if ((this.banks & MemoryBankFlags.MonitorHigh) !== 0) {
      if (address < 0xe000) {
        return this.vram[address - 0xd000];
      }
      return this.extRom[address - 0xe000];
    }

    return this.ram[address];
  }

  private writeHighArea(address: number, value: number): void {
    if ((this.banks & MemoryBankFlags.Pcg) !== 0) {
      if (this.pcgBank !== 0) {
        const plane = (this.pcgBank & 3) - 1;
        this.pcgRam[plane * Mz1500Memory.PcgPlaneSize + (address - 0xd000)] = value;
      }
      return;
    }

    if ((this.banks & MemoryBankFlags.MonitorHigh) !== 0) {
      if (address < 0xe000) {
        this.vram[address - 0xd000] = value;
      }
      return;
    }

    this.ram[address] = value;
  }

  /**
   * ポート E0h-E6h への OUT 命令を処理する。
   */
  writeControlPort(port: number, value: number): void {
    switch (port & 0xff) {
      case 0xe0:
        this.banks &= ~MemoryBankFlags.MonitorLow;
        break;
      case 0xe1:
        this.banks &= ~MemoryBankFlags.MonitorHigh;
        break;
      case 0xe2:
        this.banks |= MemoryBankFlags.MonitorLow;
        break;
      case 0xe3:
        this.banks |= MemoryBankFlags.MonitorHigh;
        break;
      case 0xe4:
        this.banks |= MemoryBankFlags.MonitorLow | MemoryBankFlags.MonitorHigh;
        this.banks &= ~MemoryBankFlags.Pcg;
        break;
      case 0xe5:
        this.banks |= MemoryBankFlags.Pcg;
        this.pcgBank = value & 0xff;
        break;
      case 0xe6:
        this.banks &= ~MemoryBankFlags.Pcg;
        break;
    }
  }
}
