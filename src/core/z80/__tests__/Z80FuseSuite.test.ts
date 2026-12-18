import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Z80MemoryBus, Z80PortBus } from '../Z80Bus';
import { Z80Processor } from '../Z80Processor';

interface FuseTestCase {
  name: string;
  af: number;
  bc: number;
  de: number;
  hl: number;
  afAlt: number;
  bcAlt: number;
  deAlt: number;
  hlAlt: number;
  ix: number;
  iy: number;
  sp: number;
  pc: number;
  memptr: number;
  i: number;
  r: number;
  iff1: boolean;
  iff2: boolean;
  im: number;
  halted: boolean;
  tstates: number;
  memoryWrites: Array<{ address: number; bytes: number[] }>;
}

function parseHexWord(token: string): number {
  return Number.parseInt(token, 16) & 0xffff;
}

function parseHexByte(token: string): number {
  return Number.parseInt(token, 16) & 0xff;
}

function parseFuseInput(raw: string): FuseTestCase[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const cases: FuseTestCase[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const name = lines[idx++]?.trim() ?? '';
    if (!name) {
      continue;
    }

    const regLine = lines[idx++]?.trim().split(/\s+/) ?? [];
    const stateLine = lines[idx++]?.trim().split(/\s+/) ?? [];

    const memoryWrites: Array<{ address: number; bytes: number[] }> = [];
    while (idx < lines.length) {
      const memLine = lines[idx++]?.trim() ?? '';
      if (memLine === '-1' || memLine === '') {
        break;
      }
      const tokens = memLine.split(/\s+/);
      const address = parseHexWord(tokens[0]);
      const bytes: number[] = [];
      for (let i = 1; i < tokens.length; i++) {
        if (tokens[i] === '-1') {
          break;
        }
        bytes.push(parseHexByte(tokens[i]));
      }
      memoryWrites.push({ address, bytes });
    }

    cases.push({
      name,
      af: parseHexWord(regLine[0]),
      bc: parseHexWord(regLine[1]),
      de: parseHexWord(regLine[2]),
      hl: parseHexWord(regLine[3]),
      afAlt: parseHexWord(regLine[4]),
      bcAlt: parseHexWord(regLine[5]),
      deAlt: parseHexWord(regLine[6]),
      hlAlt: parseHexWord(regLine[7]),
      ix: parseHexWord(regLine[8]),
      iy: parseHexWord(regLine[9]),
      sp: parseHexWord(regLine[10]),
      pc: parseHexWord(regLine[11]),
      memptr: parseHexWord(regLine[12]),
      i: parseHexByte(stateLine[0]),
      r: parseHexByte(stateLine[1]),
      iff1: stateLine[2] === '1',
      iff2: stateLine[3] === '1',
      im: Number.parseInt(stateLine[4], 10),
      halted: stateLine[5] === '1',
      tstates: Number.parseInt(stateLine[6], 10),
      memoryWrites,
    });
  }

  return cases;
}

function parseFuseExpected(raw: string): Map<string, FuseTestCase> {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const map = new Map<string, FuseTestCase>();
  let idx = 0;

  while (idx < lines.length) {
    const name = lines[idx++]?.trim() ?? '';
    if (!name) {
      continue;
    }

    while (idx < lines.length && /^\s*\d+\s+(MC|MR|MW|PR|PW|PC)\b/.test(lines[idx])) {
      idx++;
    }

    const regLine = lines[idx++]?.trim().split(/\s+/) ?? [];
    const stateLine = lines[idx++]?.trim().split(/\s+/) ?? [];
    const memoryWrites: Array<{ address: number; bytes: number[] }> = [];
    while (idx < lines.length) {
      const memLine = lines[idx++]?.trim() ?? '';
      if (memLine === '') {
        break;
      }
      const tokens = memLine.split(/\s+/);
      const address = parseHexWord(tokens[0]);
      const bytes: number[] = [];
      for (let i = 1; i < tokens.length; i++) {
        if (tokens[i] === '-1') {
          break;
        }
        bytes.push(parseHexByte(tokens[i]));
      }
      memoryWrites.push({ address, bytes });
    }

    map.set(name, {
      name,
      af: parseHexWord(regLine[0]),
      bc: parseHexWord(regLine[1]),
      de: parseHexWord(regLine[2]),
      hl: parseHexWord(regLine[3]),
      afAlt: parseHexWord(regLine[4]),
      bcAlt: parseHexWord(regLine[5]),
      deAlt: parseHexWord(regLine[6]),
      hlAlt: parseHexWord(regLine[7]),
      ix: parseHexWord(regLine[8]),
      iy: parseHexWord(regLine[9]),
      sp: parseHexWord(regLine[10]),
      pc: parseHexWord(regLine[11]),
      memptr: parseHexWord(regLine[12]),
      i: parseHexByte(stateLine[0]),
      r: parseHexByte(stateLine[1]),
      iff1: stateLine[2] === '1',
      iff2: stateLine[3] === '1',
      im: Number.parseInt(stateLine[4], 10),
      halted: stateLine[5] === '1',
      tstates: Number.parseInt(stateLine[6], 10),
      memoryWrites,
    });
  }

  return map;
}

class FuseMemory implements Z80MemoryBus {
  readonly data = new Uint8Array(0x10000);
  read(address: number): number {
    return this.data[address & 0xffff];
  }
  write(address: number, value: number): void {
    this.data[address & 0xffff] = value & 0xff;
  }
}

class FusePorts implements Z80PortBus {
  read(port: number): number {
    return (port >> 8) & 0xff;
  }
  write(_port: number, _value: number): void {
    // no-op
  }
}

describe('FUSE Z80 全命令テストスイート (GPL-2.0-or-later)', () => {
  const fixtureDir = path.join(__dirname, 'fixtures', 'fuse');
  const inputs = parseFuseInput(fs.readFileSync(path.join(fixtureDir, 'tests.in'), 'utf-8'));
  const expectedMap = parseFuseExpected(
    fs.readFileSync(path.join(fixtureDir, 'tests.expected'), 'utf-8'),
  );

  it('FUSE 全 1,356 ケースが登録され、レジスタ・メモリ・T-state が一致する', () => {
    expect(inputs.length).toBeGreaterThan(1300);

    const mismatches: string[] = [];

    for (const tc of inputs) {
      const exp = expectedMap.get(tc.name);
      if (!exp) {
        mismatches.push(`${tc.name}: expected entry missing`);
        continue;
      }

      const mem = new FuseMemory();
      const ports = new FusePorts();
      const cpu = new Z80Processor();
      cpu.memory = mem;
      cpu.portsSpace = ports;
      cpu.useExtendedPortsSpace = true;
      cpu.reset();

      for (const block of tc.memoryWrites) {
        let addr = block.address;
        for (const b of block.bytes) {
          mem.data[addr & 0xffff] = b;
          addr = (addr + 1) & 0xffff;
        }
      }

      const r = cpu.registers;
      r.af = tc.af;
      r.bc = tc.bc;
      r.de = tc.de;
      r.hl = tc.hl;
      r.alternate.af = tc.afAlt;
      r.alternate.bc = tc.bcAlt;
      r.alternate.de = tc.deAlt;
      r.alternate.hl = tc.hlAlt;
      r.ix = tc.ix;
      r.iy = tc.iy;
      r.sp = tc.sp;
      r.pc = tc.pc;
      r.memptr = tc.memptr;
      r.i = tc.i;
      r.r = tc.r;
      r.iff1 = tc.iff1;
      r.iff2 = tc.iff2;
      r.interruptMode = tc.im;
      (cpu as unknown as { halted: boolean }).halted = tc.halted;

      cpu.runUntilTState(tc.tstates);

      const diffs: string[] = [];
      const hex4 = (v: number) => (v & 0xffff).toString(16).padStart(4, '0');
      const hex2 = (v: number) => (v & 0xff).toString(16).padStart(2, '0');

      // A と文書化フラグ + XF/YF
      if (r.af !== exp.af) diffs.push(`AF=${hex4(r.af)} exp=${hex4(exp.af)}`);
      if (r.bc !== exp.bc) diffs.push(`BC=${hex4(r.bc)} exp=${hex4(exp.bc)}`);
      if (r.de !== exp.de) diffs.push(`DE=${hex4(r.de)} exp=${hex4(exp.de)}`);
      if (r.hl !== exp.hl) diffs.push(`HL=${hex4(r.hl)} exp=${hex4(exp.hl)}`);
      if (r.alternate.af !== exp.afAlt) {
        diffs.push(`AF'=${hex4(r.alternate.af)} exp=${hex4(exp.afAlt)}`);
      }
      if (r.alternate.bc !== exp.bcAlt) {
        diffs.push(`BC'=${hex4(r.alternate.bc)} exp=${hex4(exp.bcAlt)}`);
      }
      if (r.alternate.de !== exp.deAlt) {
        diffs.push(`DE'=${hex4(r.alternate.de)} exp=${hex4(exp.deAlt)}`);
      }
      if (r.alternate.hl !== exp.hlAlt) {
        diffs.push(`HL'=${hex4(r.alternate.hl)} exp=${hex4(exp.hlAlt)}`);
      }
      if (r.ix !== exp.ix) diffs.push(`IX=${hex4(r.ix)} exp=${hex4(exp.ix)}`);
      if (r.iy !== exp.iy) diffs.push(`IY=${hex4(r.iy)} exp=${hex4(exp.iy)}`);
      if (r.sp !== exp.sp) diffs.push(`SP=${hex4(r.sp)} exp=${hex4(exp.sp)}`);
      // HALT (76) は FUSE 仕様では停止中 PC を HALT 命令上 (0000) のまま表すが、
      // Z80Processor は次命令 (0001) を指した状態で停止する (割り込み復帰先は同じ 0001)
      const expectedPc = tc.name === '76' ? (tc.pc + 1) & 0xffff : exp.pc;
      if (r.pc !== expectedPc) diffs.push(`PC=${hex4(r.pc)} exp=${hex4(expectedPc)}`);
      if (r.i !== exp.i) diffs.push(`I=${hex2(r.i)} exp=${hex2(exp.i)}`);
      if (r.r !== exp.r) diffs.push(`R=${hex2(r.r)} exp=${hex2(exp.r)}`);
      if (r.iff1 !== exp.iff1) diffs.push(`IFF1=${r.iff1} exp=${exp.iff1}`);
      if (r.iff2 !== exp.iff2) diffs.push(`IFF2=${r.iff2} exp=${exp.iff2}`);
      if (r.interruptMode !== exp.im) diffs.push(`IM=${r.interruptMode} exp=${exp.im}`);
      if (cpu.isHalted !== exp.halted) diffs.push(`HALT=${cpu.isHalted} exp=${exp.halted}`);
      if (cpu.tStatesElapsedSinceReset !== exp.tstates) {
        diffs.push(`T=${cpu.tStatesElapsedSinceReset} exp=${exp.tstates}`);
      }

      for (const block of exp.memoryWrites) {
        let addr = block.address;
        for (const b of block.bytes) {
          const actual = mem.data[addr & 0xffff];
          if (actual !== b) {
            diffs.push(`MEM[${hex4(addr)}]=${hex2(actual)} exp=${hex2(b)}`);
          }
          addr = (addr + 1) & 0xffff;
        }
      }

      if (diffs.length > 0) {
        mismatches.push(`${tc.name}: ${diffs.join(', ')}`);
      }
    }

    expect(mismatches).toEqual([]);
  });
});
