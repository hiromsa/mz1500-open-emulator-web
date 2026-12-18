import { FloppyDiskImage } from './FloppyDiskImage';
import { FloppyMediaType } from './FloppyMediaType';
import { QuickDiskImage } from './QuickDiskImage';

export interface BootableD88ConversionResult {
  success: boolean;
  d88Bytes: Uint8Array | null;
  message: string;
  programName?: string;
  loadAddress?: number;
  execAddress?: number;
  payloadSize?: number;
}

export interface MztEntry {
  attribute: number;
  name: string;
  size: number;
  loadAddress: number;
  execAddress: number;
  body: Uint8Array;
}

const SectorsPerTrack2D = 16;
const SectorSize2D = 256;
const Cylinders2D = 40;
const Sides2D = 2;
const StartLogicalSector = 48;
const TotalSectors2D = Cylinders2D * Sides2D * SectorsPerTrack2D;
const MaxPayloadBytes2D = (TotalSectors2D - StartLogicalSector) * SectorSize2D;

export function parseMztEntries(data: Uint8Array): MztEntry[] {
  const entries: MztEntry[] = [];
  let pos = 0;
  while (pos + 128 <= data.length) {
    const attribute = data[pos];
    let endIdx = 17;
    for (let i = 0; i < 17; i++) {
      const b = data[pos + 1 + i];
      if (b === 0x0d || b === 0x00) {
        endIdx = i;
        break;
      }
    }
    let name = '';
    for (let i = 0; i < endIdx; i++) {
      name += String.fromCharCode(data[pos + 1 + i]);
    }
    name = name.trim();

    const size = data[pos + 0x12] | (data[pos + 0x13] << 8);
    const loadAddress = data[pos + 0x14] | (data[pos + 0x15] << 8);
    const execAddress = data[pos + 0x16] | (data[pos + 0x17] << 8);

    pos += 128;
    const available = Math.min(size, Math.max(0, data.length - pos));
    const body = new Uint8Array(size);
    if (available > 0) {
      body.set(data.subarray(pos, pos + available), 0);
    }
    pos += available;
    entries.push({ attribute, name, size, loadAddress, execAddress, body });
  }
  return entries;
}

function buildBootable2dD88(entry: MztEntry, diskTitle: string): Uint8Array {
  const raw = new Uint8Array(TotalSectors2D * SectorSize2D);

  raw[0x00] = 0x03;
  const sig = 'IPLPRO';
  for (let i = 0; i < sig.length; i++) {
    raw[0x01 + i] = sig.charCodeAt(i);
  }

  let cleanName = '';
  for (let i = 0; i < entry.name.length && cleanName.length < 10; i++) {
    const code = entry.name.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      cleanName += entry.name[i];
    }
  }
  if (!cleanName) cleanName = 'PROGRAM';

  for (let i = 0; i < cleanName.length; i++) {
    raw[0x07 + i] = cleanName.charCodeAt(i);
  }
  raw[0x07 + cleanName.length] = 0x0d;

  raw[0x14] = entry.size & 0xff;
  raw[0x15] = (entry.size >> 8) & 0xff;
  raw[0x16] = entry.loadAddress & 0xff;
  raw[0x17] = (entry.loadAddress >> 8) & 0xff;
  raw[0x18] = entry.execAddress & 0xff;
  raw[0x19] = (entry.execAddress >> 8) & 0xff;
  raw[0x1d] = 0xff;
  raw[0x1e] = StartLogicalSector & 0xff;
  raw[0x1f] = (StartLogicalSector >> 8) & 0xff;

  const payloadSectors = Math.ceil(entry.body.length / SectorSize2D);
  const bitmapOffset = 15 * SectorSize2D;
  raw[bitmapOffset + 0] = 0x01;
  raw[bitmapOffset + 1] = StartLogicalSector;
  const endSector = StartLogicalSector + payloadSectors;
  raw[bitmapOffset + 2] = endSector & 0xff;
  raw[bitmapOffset + 3] = (endSector >> 8) & 0xff;
  raw[bitmapOffset + 4] = TotalSectors2D & 0xff;
  raw[bitmapOffset + 5] = (TotalSectors2D >> 8) & 0xff;
  raw[bitmapOffset + 255] = 0x00;
  for (let i = StartLogicalSector; i < StartLogicalSector + payloadSectors; i++) {
    raw[bitmapOffset + (i >> 3)] |= 1 << (i & 7);
  }

  raw[16 * SectorSize2D] = 0x80;
  raw.set(entry.body, StartLogicalSector * SectorSize2D);

  for (let i = 0; i < raw.length; i++) {
    raw[i] = ~raw[i] & 0xff;
  }

  let safeTitle = '';
  for (let i = 0; i < diskTitle.length && safeTitle.length < 16; i++) {
    const code = diskTitle.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      safeTitle += diskTitle[i];
    }
  }
  if (!safeTitle) safeTitle = 'MZ1500DISK';

  const d88 = new FloppyDiskImage(0);
  d88.driveType = FloppyMediaType.Media2D;
  d88.open(FloppyDiskImage.createBlankD88Bytes(FloppyMediaType.Media2D, safeTitle), '.d88');

  for (let c = 0; c < Cylinders2D; c++) {
    for (let h = 0; h < Sides2D; h++) {
      d88.formatTrack(c, h);
      const logicalTrack = c * 2 + (1 - h);
      for (let s = 0; s < SectorsPerTrack2D; s++) {
        d88.insertSector(c, h, s + 1, 1, false, false, 0xff, SectorSize2D);
        const baseOffset = (logicalTrack * SectorsPerTrack2D + s) * SectorSize2D;
        for (let b = 0; b < SectorSize2D; b++) {
          d88.writeSectorByte(b, raw[baseOffset + b]);
        }
      }
    }
  }

  d88.syncBuffer();
  return d88.toD88Bytes();
}

/**
 * 単一マシン語 .mzt / .qdf / .q20 をブート可能 2D .d88 イメージへ変換する。
 */
export function convertMztOrQdfToBootableD88(
  sourceBytes: Uint8Array,
  extension: string,
  diskTitle?: string,
): BootableD88ConversionResult {
  const ext = extension.toLowerCase();
  let mztBytes: Uint8Array;

  if (ext === '.qdf') {
    const qd = new QuickDiskImage();
    qd.loadQdf(sourceBytes);
    mztBytes = qd.saveMzt();
  } else if (ext === '.mzt' || ext === '.q20' || ext === '.mzf' || ext === '.m12') {
    mztBytes = sourceBytes;
  } else {
    return { success: false, d88Bytes: null, message: `未対応の拡張子です: ${extension}` };
  }

  const entries = parseMztEntries(mztBytes);
  if (entries.length === 0) {
    return {
      success: false,
      d88Bytes: null,
      message: '有効な MZ ファイルエントリが見つかりません。',
    };
  }
  if (entries.length > 1) {
    return {
      success: false,
      d88Bytes: null,
      message: `複数ファイル (${entries.length} 件) のイメージは単一ブート FD に変換できません。`,
    };
  }

  const entry = entries[0];
  if (entry.attribute !== 0x01) {
    return {
      success: false,
      d88Bytes: null,
      message: `マシン語プログラム (属性 0x01) のみ変換可能です (検出: 0x${entry.attribute.toString(16).padStart(2, '0')})。`,
    };
  }
  if (entry.size === 0 || entry.body.length === 0) {
    return { success: false, d88Bytes: null, message: 'プログラム本体が空です。' };
  }
  if (entry.body.length > MaxPayloadBytes2D) {
    return {
      success: false,
      d88Bytes: null,
      message: `プログラムサイズ (${entry.body.length}B) が 2D ディスク容量 (${MaxPayloadBytes2D}B) を超えています。`,
    };
  }
  if (
    entry.loadAddress < 0x1200 ||
    entry.loadAddress >= 0xce00 ||
    entry.loadAddress + entry.body.length > 0xce00
  ) {
    return {
      success: false,
      d88Bytes: null,
      message: `ロード範囲 ${entry.loadAddress.toString(16).padStart(4, '0')}h-${(entry.loadAddress + entry.body.length - 1).toString(16).padStart(4, '0')}h は IPL/EXT 領域と競合します。`,
    };
  }

  const title = diskTitle?.trim() ? diskTitle : entry.name;
  const d88Bytes = buildBootable2dD88(entry, title);

  return {
    success: true,
    d88Bytes,
    message: `'${entry.name}' (${entry.body.length}B) をブート可能 .d88 へ変換しました。`,
    programName: entry.name,
    loadAddress: entry.loadAddress,
    execAddress: entry.execAddress,
    payloadSize: entry.body.length,
  };
}
