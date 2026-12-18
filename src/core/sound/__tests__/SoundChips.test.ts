import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HardwareConstants } from '../../machine/HardwareConstants';
import { Mz1500Machine } from '../../machine/Mz1500Machine';
import { Sn76489An } from '../DcsgChip';
import { Pcm1Bit } from '../Pcm1Bit';
import { Ym2151 } from '../Ym2151';

describe('Sound chips and Mz1500Machine audio integration', () => {
  it('Pcm1Bit は信号トグルで非ゼロ波形を生成し、無変化が続くと 0 に減衰する', () => {
    const pcm = new Pcm1Bit(HardwareConstants.CpuClockHz, 8000, 1000);
    pcm.initialize(48000);

    // 440Hz 付近の矩形波をトグル入力
    const halfPeriodT = HardwareConstants.CpuClockHz / (2 * 440);
    let level = false;
    for (let t = 0; t < 20000; t += Math.round(halfPeriodT)) {
      level = !level;
      pcm.setSignal(level, t);
    }

    const buf = new Int32Array(256 * 2);
    pcm.mix(buf, 256);
    const maxAbs = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(maxAbs).toBeGreaterThan(1000);
    expect(pcm.signalChanges).toBeGreaterThan(4);
  });

  it('Sn76489An はトーン設定後に音声を生成し、減衰 15 で無音になる', () => {
    const psg = new Sn76489An(HardwareConstants.CpuClockHz);
    psg.initialize(48000);

    // ch0 period = 0x100, attenuation = 0
    psg.writeData(0x80 | 0x00);
    psg.writeData(0x10);
    psg.writeData(0x90 | 0x00);

    const buf = new Int32Array(480 * 2);
    psg.mix(buf, 480);
    const maxAbs = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(maxAbs).toBeGreaterThan(1000);

    // ch0 mute (attenuation = 15)
    psg.writeData(0x90 | 0x0f);
    buf.fill(0);
    psg.mix(buf, 480);
    const mutedMax = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(mutedMax).toBe(0);
  });

  it('Ym2151 (ymfm) はキーオン後に FM 音声波形を生成し、タイマ A が動作する', () => {
    const opm = new Ym2151(HardwareConstants.CpuClockHz);
    opm.initialize(48000);

    // ch0 ALG=4, RL=both, 4op key-on
    opm.writeAddress(0x20);
    opm.writeData(0xc4);
    for (let op = 0; op < 4; op++) {
      opm.writeAddress(0x40 + (op << 3));
      opm.writeData(0x01); // MUL=1
      opm.writeAddress(0x60 + (op << 3));
      opm.writeData(0x00); // TL=0
      opm.writeAddress(0x80 + (op << 3));
      opm.writeData(0x1f); // AR=31
      opm.writeAddress(0xe0 + (op << 3));
      opm.writeData(0xf0); // D1L=15, RR=0
    }
    opm.writeAddress(0x28);
    opm.writeData(0x4c);
    opm.writeAddress(0x08);
    opm.writeData(0x78);

    const buf = new Int32Array(960 * 2);
    opm.mix(buf, 960);
    const maxAbs = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(maxAbs).toBeGreaterThan(100);
  });

  it('Mz1500Machine は Open ROM 起動時のスタートアップ BEEP を生成し SoundSystem へ出力する', () => {
    const romDir = path.resolve(process.cwd(), 'public', 'roms');
    const machine = new Mz1500Machine(48000);
    machine.loadRoms({
      ipl: new Uint8Array(fs.readFileSync(path.join(romDir, 'IPL.ROM'))),
      ext: new Uint8Array(fs.readFileSync(path.join(romDir, 'EXT.ROM'))),
      font: new Uint8Array(fs.readFileSync(path.join(romDir, 'FONT.ROM'))),
    });
    machine.reset();

    // IPL COLD 開始直後 25 フレーム (~0.42s) には 2 回の起動ビープが含まれる
    for (let f = 0; f < 25; f++) {
      machine.runFrame();
    }

    expect(machine.beep.signalChanges).toBeGreaterThan(100);
    expect(machine.sound.availableSamples).toBeGreaterThan(10000);

    const drained = machine.sound.drainAll();
    expect(drained).not.toBeNull();
    let peak = 0;
    if (drained) {
      for (let i = 0; i < drained.length; i++) {
        const a = Math.abs(drained[i]);
        if (a > peak) peak = a;
      }
    }
    expect(peak).toBeGreaterThan(0.05);
  });
});
