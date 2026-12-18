import { describe, expect, it } from 'vitest';
import {
  detectRomSlotFromFile,
  resolveEffectiveRomSet,
  type RomCatalogSnapshot,
} from '../romStorage';

describe('romStorage', () => {
  it('ファイル名とサイズから ROM スロットを判定する', () => {
    expect(detectRomSlotFromFile('IPL.ROM', 4096)).toBe('ipl');
    expect(detectRomSlotFromFile('1Z-009B.bin', 4096)).toBe('ipl');
    expect(detectRomSlotFromFile('EXT.ROM', 6144)).toBe('ext');
    expect(detectRomSlotFromFile('9Z-502M.ROM', 6144)).toBe('ext');
    expect(detectRomSlotFromFile('FONT.ROM', 4096)).toBe('font');
    expect(detectRomSlotFromFile('CGROM.BIN', 4096)).toBe('font');

    // サイズのみからの推定 (6KB/8KB は EXT, 10KB は IPL)
    expect(detectRomSlotFromFile('rom2.bin', 6144)).toBe('ext');
    expect(detectRomSlotFromFile('rom1.bin', 10240)).toBe('ipl');
    expect(detectRomSlotFromFile('unknown.bin', 4096)).toBeNull();
  });

  it('Open ROM とカスタム ROM の組み合わせを正しく解決する', () => {
    const openIpl = new Uint8Array([1]);
    const openExt = new Uint8Array([2]);
    const openFont = new Uint8Array([3]);
    const customFont = new Uint8Array([99]);

    const snapshot: RomCatalogSnapshot = {
      openRoms: { ipl: openIpl, ext: openExt, font: openFont },
      customRoms: {
        font: {
          slot: 'font',
          fileName: 'OFFICIAL_FONT.ROM',
          size: 4096,
          data: customFont,
          updatedAt: 1,
        },
      },
      useCustom: { ipl: true, ext: false, font: true },
    };

    const resolved = resolveEffectiveRomSet(snapshot);
    // customRoms.ipl が未登録なら useCustom.ipl=true でも Open にフォールバックする
    expect(resolved.ipl).toBe(openIpl);
    expect(resolved.ext).toBe(openExt);
    expect(resolved.font).toBe(customFont);
  });
});
