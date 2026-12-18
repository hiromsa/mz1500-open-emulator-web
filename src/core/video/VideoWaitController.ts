import { MemoryBankFlags } from '../memory/MemoryBankFlags';
import type { Mz1500Memory } from '../memory/Mz1500Memory';
import type { Z80Processor } from '../z80/Z80Processor';

export interface VideoWaitState {
  vramReleaseTStates: number;
  pcgReleaseTStates: number;
}

/**
 * ビデオメモリバス調停による CPU ウェイトエミュレーション。
 * 表示期間中のテキスト VRAM / PCG RAM アクセスは H-BLANK までウェイトを課し、
 * モニタ ROM (0000h-0FFFh) アクセスは 1 クロックのウェイトを課す。
 */
export class VideoWaitController {
  static readonly VramReleaseClock = 160;
  static readonly PcgReleaseClock = VideoWaitController.VramReleaseClock + 5;

  private readonly memory: Mz1500Memory;
  private cpu: Z80Processor | null = null;
  private vramReleaseTStates = 0;
  private pcgReleaseTStates = 0;

  constructor(memory: Mz1500Memory) {
    this.memory = memory;
  }

  attachCpu(cpu: Z80Processor): void {
    this.cpu = cpu;
  }

  beginScanline(lineStartTStates: number): void {
    this.vramReleaseTStates = lineStartTStates + VideoWaitController.VramReleaseClock;
    this.pcgReleaseTStates = lineStartTStates + VideoWaitController.PcgReleaseClock;
  }

  onMemoryAccess = (address: number): void => {
    if (this.cpu === null) {
      return;
    }

    const banks = this.memory.banks;
    if ((banks & MemoryBankFlags.Pcg) !== 0) {
      if (address >= 0xd000 && address <= 0xefff) {
        this.stallUntil(this.pcgReleaseTStates);
      }
    } else if ((banks & MemoryBankFlags.MonitorHigh) !== 0 && address >= 0xd000 && address <= 0xdfff) {
      this.stallUntil(this.vramReleaseTStates);
    }

    if (address < 0x1000 && (banks & MemoryBankFlags.MonitorLow) !== 0) {
      this.cpu.addTStates(1);
    }
  };

  exportState(): VideoWaitState {
    return {
      vramReleaseTStates: this.vramReleaseTStates,
      pcgReleaseTStates: this.pcgReleaseTStates,
    };
  }

  importState(s: VideoWaitState): void {
    this.vramReleaseTStates = s.vramReleaseTStates;
    this.pcgReleaseTStates = s.pcgReleaseTStates;
  }

  private stallUntil(target: number): void {
    if (this.cpu === null) {
      return;
    }
    const elapsed = this.cpu.tStatesElapsedSinceReset;
    if (elapsed < target) {
      this.cpu.addTStates(target - elapsed);
    }
  }
}
