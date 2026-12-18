import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { KeyboardAutoTyper } from '../../input/KeyboardAutoTyper';
import { KeyboardMatrix } from '../../input/KeyboardMatrix';
import { Mz1500Machine } from '../../machine/Mz1500Machine';
import { convertMztOrQdfToBootableD88 } from '../BootableD88Converter';
import { DataRecorder } from '../DataRecorder';
import { FloppyDiskImage } from '../FloppyDiskImage';
import { FloppyMediaType } from '../FloppyMediaType';
import { QuickDiskImage } from '../QuickDiskImage';

function loadBundledRoms(): { ipl: Uint8Array; ext: Uint8Array; font: Uint8Array } {
  const romDir = path.resolve(process.cwd(), 'public', 'roms');
  return {
    ipl: new Uint8Array(fs.readFileSync(path.join(romDir, 'IPL.ROM'))),
    ext: new Uint8Array(fs.readFileSync(path.join(romDir, 'EXT.ROM'))),
    font: new Uint8Array(fs.readFileSync(path.join(romDir, 'FONT.ROM'))),
  };
}

function createBootableTestMzt(name = 'DEMO', payloadSize = 801): {
  mzt: Uint8Array;
  body: Uint8Array;
} {
  const mzt = new Uint8Array(128 + payloadSize);
  mzt[0] = 0x01; // マシン語プログラム属性
  const padded = name.toUpperCase().slice(0, 16);
  for (let i = 0; i < 16; i++) {
    mzt[1 + i] = i < padded.length ? padded.charCodeAt(i) : 0x0d;
  }
  mzt[17] = 0x0d;

  // サイズ (offset 18..19)
  mzt[18] = payloadSize & 0xff;
  mzt[19] = (payloadSize >> 8) & 0xff;
  // ロードアドレス 0x1200 (offset 20..21)
  mzt[20] = 0x00;
  mzt[21] = 0x12;
  // 実行アドレス 0x1200 (offset 22..23)
  mzt[22] = 0x00;
  mzt[23] = 0x12;

  // Z80 無限ループ (JR -2 at 0x1200) + パターンデータ
  const body = mzt.subarray(128);
  body[0] = 0x18;
  body[1] = 0xfe;
  for (let i = 2; i < body.length; i++) {
    body[i] = (i * 37 + 0x55) & 0xff;
  }

  return { mzt, body };
}

function verifyLoadedPayload(machine: Mz1500Machine, expectedBody: Uint8Array): void {
  expect(machine.cpu.registers.pc).toBeGreaterThanOrEqual(0x1200);
  expect(machine.cpu.registers.pc).toBeLessThanOrEqual(0x1202);
  for (let i = 0; i < expectedBody.length; i++) {
    expect(machine.memory.ram[0x1200 + i]).toBe(expectedBody[i]);
  }
}

describe('KeyboardAutoTyper', () => {
  it('指定キーをフレーム経過で順番に押下・解放する', () => {
    const matrix = new KeyboardMatrix();
    const typer = new KeyboardAutoTyper(matrix);

    typer.typeKeys([0x43, 0x0d], 1, 2); // 'C', CR
    expect(typer.isTyping).toBe(true);

    // delayFrames=1 -> 初回 advanceFrame ではまだ押さない
    typer.advanceFrame();
    matrix.setColumn(4);
    expect(matrix.getPortBData() & 0x20).toBe(0x20);

    // 'C' 押下開始
    typer.advanceFrame();
    matrix.setColumn(4);
    expect(matrix.getPortBData() & 0x20).toBe(0x00);

    // activePressFrames=2 経過後に解放
    typer.advanceFrame();
    typer.advanceFrame();
    expect(matrix.getPortBData() & 0x20).toBe(0x20);
  });
});

describe('QuickDiskImage', () => {
  it('MZT → QDF → MZT 往復と空白 QDF 生成が行える', () => {
    const { mzt } = createBootableTestMzt('QDSAMPLE', 256);
    const qd = new QuickDiskImage();
    qd.loadMzt(mzt);
    expect(qd.blockCount).toBe(2);

    const qdfBytes = qd.saveQdf();
    expect(qdfBytes.length).toBe(QuickDiskImage.QdfFileSize);

    const reloaded = new QuickDiskImage();
    reloaded.loadQdf(qdfBytes);
    expect(reloaded.damagedBlockCount).toBe(0);
    expect(reloaded.saveMzt()).toEqual(mzt);

    const blank = QuickDiskImage.createBlankQdfBytes();
    expect(blank.length).toBe(QuickDiskImage.QdfFileSize);
  });
});

describe('BootableD88Converter & FloppyDiskImage', () => {
  it('単一 MZT を 2D ブート可能 D88 へ変換しバンク情報を取得できる', () => {
    const { mzt } = createBootableTestMzt('FDSAMPLE', 512);
    const conv = convertMztOrQdfToBootableD88(mzt, '.mzt', 'DemoDisk');
    expect(conv.success).toBe(true);
    expect(conv.d88Bytes).not.toBeNull();

    const banks = FloppyDiskImage.getBanks(conv.d88Bytes!);
    expect(banks).toHaveLength(1);
    expect(banks[0].mediaType).toBe(FloppyMediaType.Media2D);

    const blank2dd = FloppyDiskImage.createBlankD88Bytes(FloppyMediaType.Media2DD, 'BLANK2DD');
    const blankBanks = FloppyDiskImage.getBanks(blank2dd);
    expect(blankBanks[0].mediaType).toBe(FloppyMediaType.Media2DD);
  });
});

describe('Mz1500Machine ストレージブート統合テスト (Open ROM)', () => {
  it('CMT (.mzt) を Open ROM の C キーからロードして実行開始できる', () => {
    const { mzt, body } = createBootableTestMzt('CMTTEST', 801);
    expect(DataRecorder.buildWaveform(mzt).length).toBeGreaterThan(0);

    const machine = new Mz1500Machine();
    machine.loadRoms(loadBundledRoms());
    machine.reset();
    machine.dataRecorder.openTape(mzt, 'DemoTape.mzt');

    // MZ-1E05 FD スピンアップ待ち後にメニュー表示まで進める
    for (let f = 0; f < 240; f++) {
      machine.runFrame();
    }

    machine.autoKey.typeKeys([0x43], 0, 12); // 'C'
    for (let f = 0; f < 2000; f++) {
      machine.runFrame();
      if (machine.cpu.registers.pc >= 0x1200 && machine.cpu.registers.pc <= 0x1202) {
        break;
      }
    }

    verifyLoadedPayload(machine, body);
  });

  it('Quick Disk (.mzt/.qdf) を Open ROM でロードして実行開始できる', () => {
    const { mzt, body } = createBootableTestMzt('QDTEST', 512);
    const machine = new Mz1500Machine();
    machine.loadRoms(loadBundledRoms());
    machine.quickDisk.openDisk(mzt, true, 'DemoQd.mzt');
    machine.reset();

    machine.autoKey.typeKeys([0x51], 25, 10); // 'Q' (IPL経由にも対応)
    for (let f = 0; f < 360; f++) {
      machine.runFrame();
      if (machine.cpu.registers.pc >= 0x1200 && machine.cpu.registers.pc <= 0x1202) {
        break;
      }
    }

    verifyLoadedPayload(machine, body);
  });

  it('変換した Bootable D88 を Floppy Drive 1 から起動できる', () => {
    const { mzt, body } = createBootableTestMzt('FDTEST', 512);
    const conv = convertMztOrQdfToBootableD88(mzt, '.mzt', 'DemoDisk');
    expect(conv.success).toBe(true);

    const machine = new Mz1500Machine();
    machine.loadRoms(loadBundledRoms());
    expect(
      machine.floppyController.openDisk(0, conv.d88Bytes!, '.d88', 0, 'DemoDisk.d88'),
    ).toBe(true);
    machine.reset();

    machine.autoKey.typeKeys([0x46], 25, 10); // 'F'
    for (let f = 0; f < 420; f++) {
      machine.runFrame();
      if (machine.cpu.registers.pc >= 0x1200 && machine.cpu.registers.pc <= 0x1202) {
        break;
      }
    }

    verifyLoadedPayload(machine, body);
  });
});
