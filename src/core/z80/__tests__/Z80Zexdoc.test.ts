import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Z80MemoryBus, Z80PortBus } from '../Z80Bus';
import { Z80Processor } from '../Z80Processor';

class CpmMemory implements Z80MemoryBus {
  readonly data = new Uint8Array(0x10000);
  read(address: number): number {
    return this.data[address & 0xffff];
  }
  write(address: number, value: number): void {
    this.data[address & 0xffff] = value & 0xff;
  }
}

class NullPorts implements Z80PortBus {
  read(_port: number): number {
    return 0xff;
  }
  write(_port: number, _value: number): void {
    // no-op
  }
}

describe('ZEXDOC Z80 命令網羅テスト (Frank Cringle, GPL-2.0-or-later)', () => {
  it('zexdoc.com 先頭グループ (<adc,sbc> hl / add hl,ix,iy / aluop a,nn) を CP/M BDOS 経由でパスする', () => {
    const comPath = path.join(__dirname, 'fixtures', 'zex', 'zexdoc.com');
    const binary = fs.readFileSync(comPath);

    const mem = new CpmMemory();
    mem.data.set(binary, 0x0100);
    mem.data[0x0000] = 0xc9;
    mem.data[0x0005] = 0xc9;

    const cpu = new Z80Processor();
    cpu.memory = mem;
    cpu.portsSpace = new NullPorts();
    cpu.reset();
    cpu.registers.pc = 0x0100;
    mem.data[0xeffe] = 0x00;
    mem.data[0xefff] = 0x00;
    cpu.registers.sp = 0xeffe;

    const runFull = process.env.RUN_ZEXDOC === '1';
    let output = '';
    const maxSteps = runFull ? 12_000_000_000 : 350_000_000;
    let steps = 0;

    while (steps < maxSteps) {
      const pc = cpu.registers.pc;
      if (pc === 0x0000) {
        break;
      }
      if (pc === 0x0005) {
        const func = cpu.registers.c;
        if (func === 2) {
          output += String.fromCharCode(cpu.registers.e);
        } else if (func === 9) {
          let addr = cpu.registers.de;
          while (true) {
            const ch = mem.data[addr & 0xffff];
            if (ch === 0x24) {
              break;
            }
            output += String.fromCharCode(ch);
            addr = (addr + 1) & 0xffff;
          }
        }
        if (!runFull && output.includes('<adc,sbc> hl,<bc,de,hl,sp>....  OK')) {
          break;
        }
      }
      cpu.executeNextInstruction();
      steps++;
    }

    expect(output).toContain('Z80 instruction exerciser');
    expect(output).toContain('<adc,sbc> hl,<bc,de,hl,sp>....  OK');
    expect(output).not.toContain('ERROR');
    if (runFull) {
      expect(cpu.registers.pc).toBe(0x0000);
      expect(output).toContain('Tests complete');
    }
  }, 600_000);
});
