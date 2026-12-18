import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Mz1500Machine, type RomSet } from '../../machine/Mz1500Machine';
import { QuickDiskImage } from '../../storage/QuickDiskImage';
import { RewindHistory, applySparseXorDeltaInPlace, computeSparseXorDelta } from '../RewindHistory';
import {
  captureCompleteSaveState,
  decodeSaveStateBinary,
  encodeSaveStateBinary,
  restoreCompleteSaveState,
} from '../StateSnapshot';

function loadRomsFromPublic(): RomSet {
  const romDir = path.resolve(__dirname, '../../../../public/roms');
  return {
    ipl: new Uint8Array(fs.readFileSync(path.join(romDir, 'IPL.ROM'))),
    ext: new Uint8Array(fs.readFileSync(path.join(romDir, 'EXT.ROM'))),
    font: new Uint8Array(fs.readFileSync(path.join(romDir, 'FONT.ROM'))),
  };
}

describe('StateSnapshot / RewindHistory', () => {
  it('バイナリ直列化と復元で CPU・メモリ・拡張ボード・メディア状態が完全一致する', () => {
    const roms = loadRomsFromPublic();
    const machine = new Mz1500Machine();
    machine.loadRoms(roms);
    machine.reset();

    // サンプルの QD を挿入して数フレーム進める
    machine.quickDisk.openDisk(QuickDiskImage.createBlankQdfBytes(true), false, 'sample_qd.qdf');
    for (let i = 0; i < 6; i++) {
      machine.runFrame();
    }
    machine.memory.ram[0x2345] = 0xa7;
    machine.cmosRam.memory[0x0100] = 0x55;
    machine.ramFile.memory[0x0200] = 0x33;

    const saved = captureCompleteSaveState(machine);
    const savedPc = machine.cpu.registers.pc;
    const savedFrame = machine.frameCount;
    const binary = encodeSaveStateBinary(saved);

    // 状態を壊してから復元する
    machine.memory.ram[0x2345] = 0x00;
    machine.cmosRam.memory[0x0100] = 0x00;
    machine.ramFile.memory[0x0200] = 0x00;
    machine.quickDisk.closeDisk();
    for (let i = 0; i < 10; i++) {
      machine.runFrame();
    }

    const decoded = decodeSaveStateBinary(binary);
    restoreCompleteSaveState(machine, decoded);

    expect(machine.frameCount).toBe(savedFrame);
    expect(machine.cpu.registers.pc).toBe(savedPc);
    expect(machine.memory.ram[0x2345]).toBe(0xa7);
    expect(machine.cmosRam.memory[0x0100]).toBe(0x55);
    expect(machine.ramFile.memory[0x0200]).toBe(0x33);
    expect(machine.quickDisk.isInserted).toBe(true);
    expect(machine.quickDisk.fileName).toBe('sample_qd.qdf');
  });

  it('スパース XOR 差分は対称可逆であり、RewindHistory で巻き戻しと早送りが正確に行える', () => {
    const a = new Uint8Array([1, 2, 3, 4, 0, 0, 0, 0, 99, 100]);
    const b = new Uint8Array([1, 9, 3, 4, 0, 0, 0, 0, 99, 200]);
    const delta = computeSparseXorDelta(a, b);
    const work = Uint8Array.from(b);
    applySparseXorDeltaInPlace(work, delta);
    expect(work).toEqual(a);
    applySparseXorDeltaInPlace(work, delta);
    expect(work).toEqual(b);

    const roms = loadRomsFromPublic();
    const machine = new Mz1500Machine();
    machine.loadRoms(roms);
    machine.reset();

    const history = new RewindHistory();
    history.intervalFrames = 2;
    history.resetToCurrent(machine);

    // 合計 10 フレーム進める (frame 0, 2, 4, 6, 8, 10 -> 6 エントリ)
    for (let f = 1; f <= 10; f++) {
      machine.memory.ram[0x3000 + f] = f * 10;
      machine.runFrame();
      history.onFrameExecuted(machine);
    }

    expect(history.count).toBe(6);
    expect(history.currentFrameCount).toBe(10);
    expect(history.canStepBackward).toBe(true);
    expect(history.canStepForward).toBe(false);

    // 1 回戻る -> frame 8
    expect(history.stepBackward(machine)).toBe(true);
    expect(machine.frameCount).toBe(8);
    expect(machine.memory.ram[0x3008]).toBe(80);
    expect(machine.memory.ram[0x300a]).toBe(0);
    expect(history.canStepForward).toBe(true);

    // 早送り -> frame 10
    expect(history.stepForward(machine)).toBe(true);
    expect(machine.frameCount).toBe(10);
    expect(machine.memory.ram[0x300a]).toBe(100);

    // 2 回戻って (frame 6) 新しいフレームを実行すると未来側が破棄される
    expect(history.stepBackward(machine)).toBe(true);
    expect(history.stepBackward(machine)).toBe(true);
    expect(machine.frameCount).toBe(6);
    machine.runFrame();
    history.onFrameExecuted(machine);
    expect(history.canStepForward).toBe(false);
    expect(history.count).toBe(4);
  });
});
