import { describe, expect, it } from 'vitest';
import { Am7jAdapter, Am7jButtons } from '../../input/Am7jAdapter';
import { VideoStatusPort } from '../../io/VideoStatusPort';
import { Mz1500Machine } from '../../machine/Mz1500Machine';
import { CmosRamBoard } from '../CmosRamBoard';
import { RamFileBoard } from '../RamFileBoard';

describe('MZ-1R12 (CMOS RAM) / MZ-1R18 (RAM File)', () => {
  it('MZ-1R12 は 0xFF 初期化・F8h/F9h/FAh 自動インクリメント・ソフトリセット保持を行う', () => {
    const cmos = new CmosRamBoard();
    expect(cmos.memory[0]).toBe(0xff);
    expect(cmos.memory[CmosRamBoard.Capacity - 1]).toBe(0xff);

    // F8h (A14..A8 = 0x7f), F9h (A7..A0 = 0xfe) -> 0x7ffe
    cmos.writePort(0xf8, 0x7f);
    cmos.writePort(0xf9, 0xfe);
    expect(cmos.addressCounter).toBe(0x7ffe);

    cmos.writePort(0xfa, 0x12);
    cmos.writePort(0xfa, 0x34);
    cmos.writePort(0xfa, 0x56); // wrap to 0x0000
    expect(cmos.addressCounter).toBe(0x0001);

    // F8h read resets address counter and returns 00h
    expect(cmos.readPort(0xf8)).toBe(0x00);
    expect(cmos.addressCounter).toBe(0);
    expect(cmos.readPort(0xf9)).toBe(0x56);

    cmos.writePort(0xf8, 0x7f);
    cmos.writePort(0xf9, 0xfe);
    expect(cmos.readPort(0xf9)).toBe(0x12);
    expect(cmos.readPort(0xf9)).toBe(0x34);

    cmos.enabled = false;
    expect(cmos.handlesPort(0xf8)).toBe(false);
    expect(cmos.readPort(0xf9)).toBe(0xff);
  });

  it('MZ-1R18 は EBh で (B<<8)|data を設定し、EAh で 64KB 全体を読み書きできる', () => {
    let bReg = 0xab;
    const ramFile = new RamFileBoard(() => bReg);

    ramFile.writePort(0xeb, 0xfe);
    expect(ramFile.addressCounter).toBe(0xabfe);

    ramFile.writePort(0xea, 0xa1);
    ramFile.writePort(0xea, 0xb2);
    expect(ramFile.addressCounter).toBe(0xac00);

    bReg = 0xab;
    ramFile.writePort(0xeb, 0xfe);
    expect(ramFile.readPort(0xea)).toBe(0xa1);
    expect(ramFile.readPort(0xea)).toBe(0xb2);

    // Wrap 0xffff -> 0x0000
    bReg = 0xff;
    ramFile.writePort(0xeb, 0xff);
    ramFile.writePort(0xea, 0x77);
    expect(ramFile.addressCounter).toBe(0x0000);

    ramFile.enabled = false;
    expect(ramFile.handlesPort(0xea)).toBe(false);
    expect(ramFile.readPort(0xea)).toBe(0xff);
  });

  it('Mz1500Machine 上で MZ-1R18 / MZ-1R12 が実ポート経由で動作しリセット後も内容保持する', () => {
    const machine = new Mz1500Machine();
    machine.cpu.registers.b = 0x12;
    machine.cpu.portsSpace.write(0xeb, 0x34);
    machine.cpu.portsSpace.write(0xea, 0x9c);

    machine.cpu.portsSpace.write(0xf8, 0x05);
    machine.cpu.portsSpace.write(0xf9, 0x10);
    machine.cpu.portsSpace.write(0xfa, 0x6d);

    machine.reset();
    expect(machine.ramFile.memory[0x1234]).toBe(0x9c);
    expect(machine.cmosRam.memory[0x0510]).toBe(0x6d);
    expect(machine.ramFile.addressCounter).toBe(0);
    expect(machine.cmosRam.addressCounter).toBe(0);
  });
});

describe('AM7J ATARI ジョイスティックアダプタ', () => {
  it('無効時は E008h のジョイスティックビットが 0x7E 固定、有効時は 4 相シリアル出力を行う', () => {
    const adapter = new Am7jAdapter();
    const status = new VideoStatusPort();
    let tState = 0;
    status.setJoystickAdapter(adapter, () => tState);

    expect(adapter.readPortBits(0)).toBe(0x7e);
    expect(status.read(0xe008) & 0x7e).toBe(0x7e);

    adapter.enabled = true;
    // P1: Up + TriggerA, P2: Right + TriggerB
    adapter.port1 = Am7jButtons.Up | Am7jButtons.TriggerA;
    adapter.port2 = Am7jButtons.Right | Am7jButtons.TriggerB;

    // Phase 0 (clk=10 < 38):
    //   P1: JA2=0 (sync), JA1=0 (TriggerA pressed) -> p1Raw=0x00 -> p1Raw>>2 = 0x00 (bits1-2 = 00)
    //   P2: JB2=0 (sync), JB1=1 (TriggerA not pressed) -> p2Raw=0x08 (bit3=1, bit4=0)
    tState = 10;
    expect(adapter.readPortBits(tState)).toBe(0x60 | 0x08 | 0x00);

    // Phase 1 (clk=50, 38..67):
    //   P1: Up -> y1=false -> JA2=0, TriggerB=off -> JA1=1 -> p1Raw=0x08 -> >>2 = 0x02
    //   P2: Center -> y1=true -> JB2=1, TriggerB=on -> JB1=0 -> p2Raw=0x10
    tState = 50;
    expect(adapter.readPortBits(tState)).toBe(0x60 | 0x10 | 0x02);

    // Phase 2 (clk=80, 68..97):
    //   P1: Up -> y0=false -> JA2=0, Right=off -> JA1=1 -> p1Raw=0x08 -> >>2 = 0x02
    //   P2: Center -> y0=true -> JB2=1, Right=on -> JB1=0 -> p2Raw=0x10
    tState = 80;
    expect(adapter.readPortBits(tState)).toBe(0x60 | 0x10 | 0x02);
  });
});
