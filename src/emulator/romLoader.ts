import type { RomSet } from '../core/machine/Mz1500Machine';

export interface LoadedRomInfo {
  roms: RomSet;
  source: 'open';
  sizes: {
    ipl: number;
    ext: number;
    font: number;
  };
}

async function fetchBinary(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`ROM 読み込みに失敗しました (${response.status}): ${url}`);
  }
  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * 同梱の Open ROM (mz1500-open-monitor) と Open Font (mz1500-open-font) を読み込む。
 * 相対パス "./roms/..." を使用することで GitHub Pages の任意サブパスに対応する。
 */
export async function loadDefaultOpenRoms(): Promise<LoadedRomInfo> {
  const [ipl, ext, font] = await Promise.all([
    fetchBinary('./roms/IPL.ROM'),
    fetchBinary('./roms/EXT.ROM'),
    fetchBinary('./roms/FONT.ROM'),
  ]);

  return {
    roms: { ipl, ext, font },
    source: 'open',
    sizes: {
      ipl: ipl.length,
      ext: ext.length,
      font: font.length,
    },
  };
}
