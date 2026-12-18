import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ColorProfileMode } from '../../video/ScreenColorPalette';
import { HardwareConstants } from '../HardwareConstants';
import { Mz1500Machine } from '../Mz1500Machine';

function toAscii(code: number): string {
  if (code === 0x00) return ' ';
  if (code >= 0x01 && code <= 0x1a) return String.fromCharCode(0x41 + code - 1);
  if (code >= 0x20 && code <= 0x29) return String.fromCharCode(0x30 + code - 0x20);
  if (code === 0x4f) return ':';
  if (code === 0x61) return '!';
  return ' ';
}

function readScreenText(machine: Mz1500Machine): string {
  const lines: string[] = [];
  for (let row = 0; row < HardwareConstants.TextRows; row++) {
    let line = '';
    for (let col = 0; col < HardwareConstants.TextColumns; col++) {
      line += toAscii(machine.memory.vram[row * HardwareConstants.TextColumns + col]);
    }
    lines.push(line);
  }
  return lines.join('\n');
}

function loadBundledRoms(): { ipl: Uint8Array; ext: Uint8Array; font: Uint8Array } {
  const romDir = path.resolve(process.cwd(), 'public', 'roms');
  return {
    ipl: new Uint8Array(fs.readFileSync(path.join(romDir, 'IPL.ROM'))),
    ext: new Uint8Array(fs.readFileSync(path.join(romDir, 'EXT.ROM'))),
    font: new Uint8Array(fs.readFileSync(path.join(romDir, 'FONT.ROM'))),
  };
}

describe('Mz1500Machine (Step 1 Open ROM / Open Font)', () => {
  it('1 フレーム実行で 59736 T-state 前後進み初期背景を描画する', () => {
    const machine = new Mz1500Machine();
    machine.loadRoms(loadBundledRoms());
    machine.reset();

    machine.runFrame();

    expect(machine.frameCount).toBe(1);
    expect(machine.cpu.tStatesElapsedSinceReset).toBeGreaterThanOrEqual(
      HardwareConstants.TStatesPerFrame,
    );
    expect(machine.cpu.tStatesElapsedSinceReset).toBeLessThanOrEqual(
      HardwareConstants.TStatesPerFrame + 23,
    );
    for (let i = 0; i < machine.frameBuffer.length; i++) {
      expect(machine.frameBuffer[i]).toBe(1);
    }
  });

  it('Open ROM + Open Font でブートメニュー画面まで起動する', () => {
    const machine = new Mz1500Machine();
    machine.loadRoms(loadBundledRoms());
    machine.reset();

    // MZ-1E05 FD スピンアップ待ち後にメニュー画面が表示される (約 4 秒 = 240 フレーム)
    for (let frame = 0; frame < 240; frame++) {
      machine.runFrame();
    }

    const screenText = readScreenText(machine);
    expect(screenText).toContain('MZ 1500 OPEN MONITOR');
    expect(screenText).toContain('FLOPPY DISK');
    expect(screenText).toContain('QUICK DISK');
    expect(screenText).toContain('CASSETTE TAPE');
    expect(screenText).toContain('MONITOR');
    expect(screenText).toContain('STATUS : NO BOOT MEDIA');

    // 文字描画により前景(白=7)と背景(青=1)の両方が FrameBuffer に含まれる
    const hasForeground = machine.frameBuffer.some((c) => c === 7);
    const hasBackground = machine.frameBuffer.some((c) => c === 1);
    expect(hasForeground).toBe(true);
    expect(hasBackground).toBe(true);

    // RGBA 変換出力も正常に生成される
    const rgba = new Uint32Array(HardwareConstants.ScreenWidth * HardwareConstants.ScreenHeight);
    machine.writeRgbaPixels(rgba, ColorProfileMode.RawDigital);
    expect(rgba.some((px) => px === 0xffffffff)).toBe(true);
    expect(rgba.some((px) => px === 0xffff0000)).toBe(true);
  });

  it('M キー入力でサブモニタ (* プロンプト) へ遷移する', () => {
    const machine = new Mz1500Machine();
    machine.loadRoms(loadBundledRoms());
    machine.reset();

    for (let frame = 0; frame < 240; frame++) {
      machine.runFrame();
    }

    machine.keyboard.setKey(0x4d, true); // 'M'
    for (let frame = 0; frame < 10; frame++) {
      machine.runFrame();
    }
    machine.keyboard.setKey(0x4d, false);
    for (let frame = 0; frame < 15; frame++) {
      machine.runFrame();
    }

    const screenText = readScreenText(machine);
    expect(screenText).not.toContain('FLOPPY DISK');
    expect(screenText).toContain('MONITOR');
  });
});
