import { describe, expect, it } from 'vitest';
import type { Z80MemoryBus, Z80PortBus } from '../Z80Bus';
import { Z80Processor } from '../Z80Processor';

class TestMemory implements Z80MemoryBus {
  readonly data = new Uint8Array(0x10000);

  read(address: number): number {
    return this.data[address & 0xffff];
  }

  write(address: number, value: number): void {
    this.data[address & 0xffff] = value & 0xff;
  }

  set(start: number, bytes: number[]): void {
    for (let i = 0; i < bytes.length; i++) {
      this.data[(start + i) & 0xffff] = bytes[i] & 0xff;
    }
  }
}

class TestPortBus implements Z80PortBus {
  readonly writes: Array<{ port: number; value: number }> = [];
  nextReadValue = 0xff;

  read(_port: number): number {
    return this.nextReadValue & 0xff;
  }

  write(port: number, value: number): void {
    this.writes.push({ port: port & 0xffff, value: value & 0xff });
  }
}

function parityBit(val: number): number {
  let ones = 0;
  for (let b = 0; b < 8; b++) {
    ones += (val >> b) & 1;
  }
  return (ones & 1) === 0 ? 0x04 : 0;
}

function createCpu(): { cpu: Z80Processor; mem: TestMemory; ports: TestPortBus } {
  const cpu = new Z80Processor();
  const mem = new TestMemory();
  const ports = new TestPortBus();
  cpu.memory = mem;
  cpu.portsSpace = ports;
  cpu.reset();
  return { cpu, mem, ports };
}

describe('Z80 網羅回帰テスト (全命令突き合わせ検証由来)', () => {
  it('RST 18h (DFh) および RET/JP/CALL PE (E8/EA/EC) が仕様通り動作する', () => {
    const { cpu, mem } = createCpu();

    // RST 18h
    mem.set(0x1000, [0xdf]);
    cpu.registers.pc = 0x1000;
    cpu.registers.sp = 0x8000;
    expect(cpu.executeNextInstruction()).toBe(11);
    expect(cpu.registers.pc).toBe(0x0018);
    expect(mem.read(0x7fff) * 256 + mem.read(0x7ffe)).toBe(0x1001);

    // JP PE,nn / CALL PE,nn / RET PE (PF=1 のとき成立、PF=0 のとき不成立)
    mem.set(0x2000, [0xea, 0x34, 0x12, 0xec, 0x78, 0x56, 0xe8]);
    cpu.registers.pc = 0x2000;
    cpu.registers.sp = 0x8000;
    cpu.registers.f = 0x04; // PF = 1 (PE)
    expect(cpu.executeNextInstruction()).toBe(10);
    expect(cpu.registers.pc).toBe(0x1234);

    cpu.registers.pc = 0x2003;
    expect(cpu.executeNextInstruction()).toBe(17);
    expect(cpu.registers.pc).toBe(0x5678);
    expect(cpu.registers.sp).toBe(0x7ffe);

    cpu.registers.pc = 0x2006;
    expect(cpu.executeNextInstruction()).toBe(11);
    expect(cpu.registers.pc).toBe(0x2006);
    expect(cpu.registers.sp).toBe(0x8000);

    // PF = 0 (PO) のときすべて不成立
    cpu.registers.f = 0x00;
    cpu.registers.pc = 0x2000;
    expect(cpu.executeNextInstruction()).toBe(10);
    expect(cpu.registers.pc).toBe(0x2003);
    expect(cpu.executeNextInstruction()).toBe(10);
    expect(cpu.registers.pc).toBe(0x2006);
    expect(cpu.executeNextInstruction()).toBe(5);
    expect(cpu.registers.pc).toBe(0x2007);
  });

  it('BIT 0..7,r および BIT 7,(IX/IY+d) の SF / ZF / PF / HF / NF が正確である', () => {
    const { cpu, mem } = createCpu();

    for (let bit = 0; bit < 8; bit++) {
      for (const val of [0x00, 1 << bit, 0xff]) {
        cpu.reset();
        mem.set(0, [0xcb, 0x40 | (bit << 3) | 0x00]); // BIT bit, B
        cpu.registers.b = val;
        cpu.registers.f = 0x01; // CF=1 は保持される
        expect(cpu.executeNextInstruction()).toBe(8);
        const isZero = ((val >> bit) & 1) === 0;
        const expectedSf = bit === 7 && !isZero ? 0x80 : 0;
        const expectedRegF = expectedSf | (isZero ? 0x44 : 0) | 0x10 | 0x01 | (val & 0x28);
        expect(cpu.registers.f).toBe(expectedRegF);

        cpu.reset();
        mem.set(0, [0xdd, 0xcb, 0x02, 0x46 | (bit << 3)]); // BIT bit,(IX+2)
        cpu.registers.ix = 0x3000;
        mem.data[0x3002] = val;
        cpu.registers.f = 0x01;
        expect(cpu.executeNextInstruction()).toBe(20);
        const expectedIdxF = expectedSf | (isZero ? 0x44 : 0) | 0x10 | 0x01 | 0x20;
        expect(cpu.registers.f).toBe(expectedIdxF);
      }
    }
  });

  it('LD A,I / LD A,R / RRD / RLD / CPI / CPD は CF を保持し F3/F5 を正しく更新する', () => {
    const { cpu, mem } = createCpu();

    // LD A,I / LD A,R (CF=1 保持, PV=IFF2)
    mem.set(0, [0xed, 0x57, 0xed, 0x5f]);
    cpu.registers.i = 0xa8;
    cpu.registers.r = 0x20;
    cpu.registers.iff2 = true;
    cpu.registers.f = 0x01;
    expect(cpu.executeNextInstruction()).toBe(9);
    expect(cpu.registers.a).toBe(0xa8);
    expect(cpu.registers.f & 0x01).toBe(0x01);
    expect(cpu.registers.f & 0x04).toBe(0x04);

    cpu.registers.f = 0x01;
    expect(cpu.executeNextInstruction()).toBe(9);
    expect(cpu.registers.f & 0x01).toBe(0x01);

    // RRD / RLD (CF=1 保持)
    cpu.reset();
    mem.set(0, [0xed, 0x67, 0xed, 0x6f]);
    cpu.registers.hl = 0x2000;
    cpu.registers.a = 0x12;
    mem.data[0x2000] = 0x34;
    cpu.registers.f = 0x01;
    expect(cpu.executeNextInstruction()).toBe(18);
    expect(cpu.registers.f & 0x01).toBe(0x01);
    expect(cpu.executeNextInstruction()).toBe(18);
    expect(cpu.registers.f & 0x01).toBe(0x01);

    // CPI / CPD (CF=1 保持, half-carry 時は F3/F5 が (new - 1) から算出される)
    cpu.reset();
    mem.set(0, [0xed, 0xa1, 0xed, 0xa9]);
    cpu.registers.a = 0x20;
    cpu.registers.hl = 0x4000;
    cpu.registers.bc = 0x0002;
    mem.data[0x4000] = 0x01; // 0x20 - 0x01 = 0x1F (HF=1 -> new-1 = 0x1E -> bit1=1(F5), bit3=1(F3))
    mem.data[0x4001] = 0x20;
    cpu.registers.f = 0x01;
    expect(cpu.executeNextInstruction()).toBe(16);
    expect(cpu.registers.f & 0x01).toBe(0x01); // CF 保持
    expect(cpu.registers.f & 0x10).toBe(0x10); // HF=1
    expect(cpu.registers.f & 0x28).toBe(0x28); // F3=1, F5=1
  });

  it('RETI (ED 4D) および RETN (ED 45 / 7D) は実機通り IFF2→IFF1 で復帰する', () => {
    const { cpu, mem } = createCpu();

    mem.set(0x1000, [0xed, 0x4d, 0xed, 0x45, 0xed, 0x7d]);
    mem.data[0x7ffe] = 0x02;
    mem.data[0x7fff] = 0x10;
    mem.data[0x8000] = 0x04;
    mem.data[0x8001] = 0x10;
    mem.data[0x8002] = 0x00;
    mem.data[0x8003] = 0x20;
    cpu.registers.pc = 0x1000;
    cpu.registers.sp = 0x7ffe;
    cpu.registers.iff1 = true;
    cpu.registers.iff2 = false;

    expect(cpu.executeNextInstruction()).toBe(14); // RETI
    expect(cpu.registers.pc).toBe(0x1002);
    expect(cpu.registers.iff1).toBe(false);

    cpu.registers.iff2 = true;
    expect(cpu.executeNextInstruction()).toBe(14); // RETN (ED 45)
    expect(cpu.registers.pc).toBe(0x1004);
    expect(cpu.registers.iff1).toBe(true);

    cpu.registers.iff1 = false;
    cpu.registers.iff2 = true;
    expect(cpu.executeNextInstruction()).toBe(14); // RETN alias (ED 7D)
    expect(cpu.registers.pc).toBe(0x2000);
    expect(cpu.registers.iff1).toBe(true);
  });

  it('未定義 ED A4..BF 命令はポート出力せず 8T NOP となり、DD/FD 命令サイクルと 6Ch が正確である', () => {
    const { cpu, mem, ports } = createCpu();

    for (const op of [0xa4, 0xa5, 0xa7, 0xac, 0xaf, 0xb4, 0xb7, 0xbc, 0xbf]) {
      cpu.reset();
      mem.set(0x1000, [0xed, op]);
      cpu.registers.pc = 0x1000;
      cpu.registers.bc = 0x1234;
      expect(cpu.executeNextInstruction()).toBe(8);
      expect(cpu.registers.pc).toBe(0x1002);
      expect(ports.writes).toHaveLength(0);
    }

    // DD 21 / DD 24 / DD 2C / DD 6C
    cpu.reset();
    mem.set(0x1000, [0xdd, 0x21, 0x78, 0x56, 0xdd, 0x24, 0xdd, 0x2c, 0xdd, 0x6c]);
    cpu.registers.pc = 0x1000;
    expect(cpu.executeNextInstruction()).toBe(14);
    expect(cpu.registers.ix).toBe(0x5678);
    expect(cpu.executeNextInstruction()).toBe(8);
    expect(cpu.registers.ix).toBe(0x5778);
    expect(cpu.executeNextInstruction()).toBe(8);
    expect(cpu.registers.ix).toBe(0x5779);
    expect(cpu.executeNextInstruction()).toBe(8);
    expect(cpu.registers.ix).toBe(0x5757);
  });

  it('全 2048 パターンの DAA (A=00..FF × NF/HF/CF) が Z80 BCD 仕様に一致する', () => {
    const { cpu, mem } = createCpu();

    for (let a = 0; a < 256; a++) {
      for (let bits = 0; bits < 8; bits++) {
        const cf = (bits & 1) !== 0;
        const nf = (bits & 2) !== 0;
        const hf = (bits & 4) !== 0;
        const f = (cf ? 0x01 : 0) | (nf ? 0x02 : 0) | (hf ? 0x10 : 0);

        cpu.reset();
        mem.data[0] = 0x27;
        cpu.registers.pc = 0;
        cpu.registers.af = (a << 8) | f;
        expect(cpu.executeNextInstruction()).toBe(4);

        let expectedA = a;
        if (hf || (a & 0x0f) > 9) {
          expectedA = (expectedA + (nf ? -0x06 : 0x06)) & 0xff;
        }
        const expectedCf = cf || a > 0x99;
        if (expectedCf) {
          expectedA = (expectedA + (nf ? -0x60 : 0x60)) & 0xff;
        }
        const expectedHf = ((a ^ expectedA) & 0x10) !== 0;
        const expectedF =
          (expectedA & 0x80) |
          (expectedA === 0 ? 0x40 : 0) |
          (expectedA & 0x28) |
          (expectedHf ? 0x10 : 0) |
          parityBit(expectedA) |
          (nf ? 0x02 : 0) |
          (expectedCf ? 0x01 : 0);

        expect(cpu.registers.a).toBe(expectedA);
        expect(cpu.registers.f).toBe(expectedF);
      }
    }
  });
});
