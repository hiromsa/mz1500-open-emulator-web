import {
  type FloppyBankInfo,
  FloppyMediaType,
  toFloppyMediaType,
} from './FloppyMediaType';

interface SolidFormat {
  mediaType: FloppyMediaType;
  cylinders: number;
  sides: number;
  sectors: number;
  sectorSize: number;
  mfm: boolean;
  sectors2?: number;
  sectorSize2?: number;
  mfm2?: boolean;
}

const SolidFormats: readonly SolidFormat[] = [
  { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 2, sectors: 16, sectorSize: 256, mfm: true },
  { mediaType: FloppyMediaType.Media2DD, cylinders: 80, sides: 2, sectors: 16, sectorSize: 256, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 35, sides: 1, sectors: 16, sectorSize: 128, mfm: false },
  { mediaType: FloppyMediaType.Media2D, cylinders: 35, sides: 2, sectors: 16, sectorSize: 128, mfm: false },
  { mediaType: FloppyMediaType.Media2DD, cylinders: 77, sides: 1, sectors: 26, sectorSize: 128, mfm: false },
  { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 1, sectors: 8, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 1, sectors: 9, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 1, sectors: 10, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 35, sides: 2, sectors: 8, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 35, sides: 2, sectors: 9, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 35, sides: 2, sectors: 10, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 2, sectors: 8, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 2, sectors: 9, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 2, sectors: 10, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2DD, cylinders: 80, sides: 2, sectors: 8, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2DD, cylinders: 80, sides: 2, sectors: 9, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2DD, cylinders: 81, sides: 2, sectors: 9, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2DD, cylinders: 80, sides: 2, sectors: 10, sectorSize: 512, mfm: true },
  {
    mediaType: FloppyMediaType.Media2HD,
    cylinders: 77,
    sides: 2,
    sectors: 26,
    sectorSize: 128,
    mfm: false,
    sectors2: 26,
    sectorSize2: 256,
    mfm2: true,
  },
  { mediaType: FloppyMediaType.Media2HD, cylinders: 77, sides: 2, sectors: 26, sectorSize: 256, mfm: true },
  { mediaType: FloppyMediaType.Media2HD, cylinders: 80, sides: 2, sectors: 15, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media2HD, cylinders: 77, sides: 2, sectors: 8, sectorSize: 1024, mfm: true },
  { mediaType: FloppyMediaType.Media144, cylinders: 80, sides: 2, sectors: 18, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media144, cylinders: 80, sides: 2, sectors: 21, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media144, cylinders: 82, sides: 2, sectors: 21, sectorSize: 512, mfm: true },
  { mediaType: FloppyMediaType.Media144, cylinders: 80, sides: 2, sectors: 36, sectorSize: 512, mfm: true },
];

const CrcCcittTable = (() => {
  const table = new Uint16Array(256);
  for (let i = 0; i < 256; i++) {
    let crc = (i << 8) & 0xffff;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    table[i] = crc;
  }
  return table;
})();

function stepCrc(crc: number, data: number): number {
  return ((crc << 8) ^ CrcCcittTable[((crc >> 8) ^ data) & 0xff]) & 0xffff;
}

function readU16LE(buf: Uint8Array, offset: number): number {
  return buf[offset] | (buf[offset + 1] << 8);
}

function readU16BE(buf: Uint8Array, offset: number): number {
  return (buf[offset] << 8) | buf[offset + 1];
}

function writeU16LE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >> 8) & 0xff;
}

function readU32LE(buf: Uint8Array, offset: number): number {
  return (
    (buf[offset] |
      (buf[offset + 1] << 8) |
      (buf[offset + 2] << 16) |
      (buf[offset + 3] << 24)) >>>
    0
  );
}

function writeU32LE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >> 8) & 0xff;
  buf[offset + 2] = (value >> 16) & 0xff;
  buf[offset + 3] = (value >>> 24) & 0xff;
}

function readD88Title(raw: Uint8Array): string {
  let len = raw.indexOf(0);
  if (len < 0) len = raw.length;
  let s = '';
  for (let i = 0; i < len; i++) {
    s += String.fromCharCode(raw[i]);
  }
  return s.trimEnd();
}

function isValidTrackOffset(offset: number): boolean {
  return offset >= 0x20 && offset < FloppyDiskImage.DiskBufferSize + FloppyDiskImage.TrackBufferSize;
}

/**
 * D88 系コンテナ (.d88 / .d77 / .d8e / .1dd) およびベタセクタイメージ (.2d 等) ハンドラ。
 */
export class FloppyDiskImage {
  static readonly DiskBufferSize = 0x380000;
  static readonly TrackBufferSize = 0x080000;
  static readonly D88HeaderSize = 0x2b0;
  static readonly MaxTrackEntries = 164;

  readonly driveNumber: number;

  private bufferData: Uint8Array | null = null;
  private trackData: Uint8Array | null = null;
  private tempTrimBuffer: Uint8Array | null = null;

  private fileSize = 0;
  private fileBank = 0;
  private is1ddImage = false;
  private trimRequired = false;

  private currentTrackOffset = -1;
  private sectorOffset = -1;
  private unstableOffset = -1;

  inserted = false;
  ejected = false;
  writeProtected = false;
  changed = false;
  mediaType: FloppyMediaType = FloppyMediaType.Unknown;
  twoSide = false;
  fileName: string | null = null;
  diskTitle = '';

  sectorCount = 0;
  trackMfm = false;
  invalidFormat = false;
  currentTrack = 0;
  currentSide = 0;

  readonly syncPositions = new Int32Array(512);
  readonly am1Positions = new Int32Array(512);
  readonly idPositions = new Int32Array(512);
  readonly dataPositions = new Int32Array(512);

  sectorSize = 0;
  readonly id = new Uint8Array(6);
  sectorMfm = false;
  deleted = false;
  addrCrcError = false;
  dataCrcError = false;

  driveType: FloppyMediaType = FloppyMediaType.Unknown;
  driveRpm = 0;
  driveMfm = true;
  trackSizeOverride = 0;
  correctTiming = false;
  ignoreCrc = false;

  constructor(driveNumber = 0) {
    this.driveNumber = driveNumber;
  }

  get buffer(): Uint8Array {
    if (!this.bufferData) {
      this.bufferData = new Uint8Array(
        FloppyDiskImage.DiskBufferSize + FloppyDiskImage.TrackBufferSize,
      );
    }
    return this.bufferData;
  }

  get track(): Uint8Array {
    if (!this.trackData) {
      this.trackData = new Uint8Array(FloppyDiskImage.TrackBufferSize);
    }
    return this.trackData;
  }

  get bankIndex(): number {
    return this.inserted ? this.fileBank : 0;
  }

  static getBanks(data: Uint8Array): FloppyBankInfo[] {
    const banks: FloppyBankInfo[] = [];
    let offset = 0;
    let index = 0;
    while (offset + 0x20 <= data.length) {
      const size = readU32LE(data, offset + 0x1c);
      if (size < 0x20 || offset + size > data.length) {
        break;
      }
      const name = readD88Title(data.subarray(offset, offset + 17));
      const writeProtected = data[offset + 0x1a] !== 0;
      const mediaType = toFloppyMediaType(data[offset + 0x1b]);
      banks.push({ index: index++, name, mediaType, writeProtected, offset, size });
      offset += size;
    }
    return banks;
  }

  static createBlankD88Bytes(mediaType: FloppyMediaType, title = 'BLANK'): Uint8Array {
    const header = new Uint8Array(FloppyDiskImage.D88HeaderSize);
    const len = Math.min(title.length, 16);
    for (let i = 0; i < len; i++) {
      header[i] = title.charCodeAt(i) & 0x7f;
    }
    header[0x1a] = 0;
    header[0x1b] = mediaType;
    writeU32LE(header, 0x1c, FloppyDiskImage.D88HeaderSize);
    return header;
  }

  open(data: Uint8Array, extension: string, bank = 0, fileName: string | null = null): boolean {
    if (this.inserted) {
      this.close();
    }
    if (bank < 0) {
      return false;
    }

    const buf = this.buffer;
    buf.fill(0);
    this.fileBank = 0;
    this.writeProtected = false;
    this.mediaType = FloppyMediaType.Unknown;
    this.diskTitle = '';
    this.is1ddImage = false;
    this.trimRequired = false;
    this.trackMfm = this.driveMfm;
    this.fileSize = 0;
    this.fileName = fileName;

    const ext = extension.toLowerCase();
    if (ext === '.d88' || ext === '.d8e' || ext === '.d77' || ext === '.1dd') {
      if (!this.loadD88Container(data, ext, bank)) {
        return false;
      }
    } else if (!this.loadSolidImage(data, ext)) {
      return false;
    }

    this.finalizeLoadedImage();
    return this.inserted;
  }

  close(): void {
    if (this.inserted) {
      if (this.trimRequired) {
        this.trimBuffer();
        this.trimRequired = false;
      }
      this.ejected = true;
    }

    this.inserted = false;
    this.writeProtected = false;
    this.fileSize = 0;
    this.sectorSize = 0;
    this.sectorCount = 0;
    this.currentTrackOffset = -1;
    this.sectorOffset = -1;
    this.unstableOffset = -1;
    this.diskTitle = '';
    this.fileName = null;
  }

  readSectorByte(index: number): number {
    if (this.sectorOffset < 0 || index < 0 || index >= this.sectorSize) {
      return 0;
    }
    const buf = this.buffer;
    let data = buf[this.sectorOffset + index];
    if (this.unstableOffset >= 0) {
      const mask = buf[this.unstableOffset + index];
      if (mask !== 0) {
        data = (data & ~mask) | ((Math.random() * 256) & mask);
      }
    }
    return data;
  }

  writeSectorByte(index: number, value: number): boolean {
    if (this.sectorOffset < 0 || index < 0 || index >= this.sectorSize) {
      return false;
    }
    const buf = this.buffer;
    const val = value & 0xff;
    if (buf[this.sectorOffset + index] !== val) {
      buf[this.sectorOffset + index] = val;
      return true;
    }
    return false;
  }

  getTrack(track: number, side: number): boolean {
    const adj = this.adjustTrackForDrive(track);
    if (adj === null) {
      return false;
    }
    return this.getTrackCore(adj, side);
  }

  makeTrack(track: number, side: number): boolean {
    const adj = this.adjustTrackForDrive(track);
    if (adj === null) {
      return false;
    }
    return this.makeTrackCore(adj, side);
  }

  getSector(track: number, side: number, index: number): boolean {
    const adj = this.adjustTrackForDrive(track);
    if (adj === null) {
      return false;
    }
    return this.getSectorCore(adj, side, index);
  }

  setDeleted(value: boolean): void {
    if (this.sectorOffset >= 0x10) {
      const buf = this.buffer;
      const hdr = this.sectorOffset - 0x10;
      buf[hdr + 7] = value ? 0x10 : 0x00;
      const hi = buf[hdr + 8] & 0xf0;
      if (hi === 0x00 || hi === 0x10) {
        buf[hdr + 8] = (buf[hdr + 8] & 0x0f) | buf[hdr + 7];
      }
    }
    this.deleted = value;
  }

  setDataCrcError(value: boolean): void {
    if (this.sectorOffset >= 0x10) {
      const buf = this.buffer;
      const hdr = this.sectorOffset - 0x10;
      buf[hdr + 8] = (buf[hdr + 8] & 0x0f) | (value ? 0xb0 : buf[hdr + 7]);
    }
    this.dataCrcError = value;
  }

  setDataMarkMissing(): void {
    if (this.sectorOffset >= 0x10) {
      const buf = this.buffer;
      const hdr = this.sectorOffset - 0x10;
      buf[hdr + 8] = (buf[hdr + 8] & 0x0f) | 0xf0;
      buf[hdr + 14] = 0;
      buf[hdr + 15] = 0;
    }
    this.dataCrcError = false;
  }

  formatTrack(track: number, side: number): boolean {
    const adj = this.adjustTrackForDrive(track);
    if (adj === null) {
      return false;
    }
    return this.formatTrackCore(adj, side);
  }

  insertSector(
    c: number,
    h: number,
    r: number,
    n: number,
    deleted: boolean,
    dataCrcError: boolean,
    fillData: number,
    length: number,
  ): void {
    const buf = this.buffer;
    let pos = FloppyDiskImage.DiskBufferSize;
    this.sectorCount++;
    for (let i = 0; i < this.sectorCount - 1; i++) {
      buf[pos + 4] = this.sectorCount & 0xff;
      buf[pos + 5] = (this.sectorCount >> 8) & 0xff;
      const dataSize = readU16LE(buf, pos + 14);
      pos += dataSize + 0x10;
    }

    if (pos + 0x10 + length > FloppyDiskImage.DiskBufferSize + FloppyDiskImage.TrackBufferSize) {
      this.sectorCount--;
      return;
    }

    buf.fill(0, pos, pos + 0x10);
    buf[pos + 0] = c & 0xff;
    buf[pos + 1] = h & 0xff;
    buf[pos + 2] = r & 0xff;
    buf[pos + 3] = n & 0xff;
    buf[pos + 4] = this.sectorCount & 0xff;
    buf[pos + 5] = (this.sectorCount >> 8) & 0xff;
    buf[pos + 6] = this.trackMfm ? 0x00 : 0x40;
    buf[pos + 7] = deleted ? 0x10 : 0x00;
    buf[pos + 8] = dataCrcError ? 0xb0 : buf[pos + 7];
    buf[pos + 14] = length & 0xff;
    buf[pos + 15] = (length >> 8) & 0xff;
    buf.fill(fillData & 0xff, pos + 16, pos + 16 + length);

    this.setSectorInfo(pos);
  }

  syncBuffer(): void {
    if (this.trimRequired) {
      this.trimBuffer();
      this.trimRequired = false;
    }
  }

  getMaxTracks(): number {
    if (this.driveType !== FloppyMediaType.Unknown) {
      return this.driveType !== FloppyMediaType.Media2D ? 84 : 42;
    }
    if (this.inserted) {
      return this.mediaType !== FloppyMediaType.Media2D ? 84 : 42;
    }
    return 84;
  }

  getRpm(): number {
    if (this.driveRpm > 0) {
      return this.driveRpm;
    }
    if (this.inserted && this.checkMediaType()) {
      return this.mediaType === FloppyMediaType.Media2HD ? 360 : 300;
    }
    return this.driveType === FloppyMediaType.Media2HD ? 360 : 300;
  }

  getTrackSize(): number {
    if (this.trackSizeOverride !== 0) {
      return this.trackSizeOverride;
    }
    if (this.inserted) {
      switch (this.mediaType) {
        case FloppyMediaType.Media144:
          return 12500;
        case FloppyMediaType.Media2HD:
          return 10410;
        default:
          return this.trackMfm ? 6250 : 3100;
      }
    }
    switch (this.driveType) {
      case FloppyMediaType.Media144:
        return 12500;
      case FloppyMediaType.Media2HD:
        return 10410;
      default:
        return this.driveMfm ? 6250 : 3100;
    }
  }

  getUsecPerBytes(bytes: number): number {
    return (1_000_000.0 / (this.getTrackSize() * (this.getRpm() / 60.0))) * bytes;
  }

  getBytesPerUsec(usec: number): number {
    return Math.trunc(usec / this.getUsecPerBytes(1) + 0.5);
  }

  checkMediaType(): boolean {
    switch (this.driveType) {
      case FloppyMediaType.Media2D:
      case FloppyMediaType.Media2DD:
        return (
          this.mediaType === FloppyMediaType.Media2D ||
          this.mediaType === FloppyMediaType.Media2DD
        );
      case FloppyMediaType.Media2HD:
        return this.mediaType === FloppyMediaType.Media2HD;
      case FloppyMediaType.Media144:
        return this.mediaType === FloppyMediaType.Media144;
      case FloppyMediaType.Unknown:
        return true;
      default:
        return false;
    }
  }

  toD88Bytes(): Uint8Array {
    if (!this.inserted) {
      return new Uint8Array(0);
    }
    if (this.trimRequired) {
      this.trimBuffer();
      this.trimRequired = false;
    }
    const buf = this.buffer;
    buf[0x1a] = this.writeProtected ? 0x10 : 0x00;
    return Uint8Array.from(buf.subarray(0, this.fileSize));
  }

  exportSnapshot(): {
    fileName: string | null;
    d88Bytes: Uint8Array;
    fileBank: number;
    writeProtected: boolean;
    changed: boolean;
    currentTrack: number;
    currentSide: number;
  } | null {
    if (!this.inserted) {
      return null;
    }
    return {
      fileName: this.fileName,
      d88Bytes: this.toD88Bytes(),
      fileBank: this.fileBank,
      writeProtected: this.writeProtected,
      changed: this.changed,
      currentTrack: this.currentTrack,
      currentSide: this.currentSide,
    };
  }

  importSnapshot(
    snap: {
      fileName: string | null;
      d88Bytes: Uint8Array;
      fileBank: number;
      writeProtected: boolean;
      changed: boolean;
      currentTrack: number;
      currentSide: number;
    } | null,
  ): void {
    if (!snap || snap.d88Bytes.length === 0) {
      this.close();
      return;
    }
    this.open(snap.d88Bytes, '.d88', 0, snap.fileName);
    this.fileBank = snap.fileBank;
    this.writeProtected = snap.writeProtected;
    this.changed = snap.changed;
    this.getTrack(snap.currentTrack, snap.currentSide);
  }

  private loadD88Container(data: Uint8Array, ext: string, bank: number): boolean {
    let offset = 0;
    for (let i = 0; i < bank; i++) {
      if (offset + 0x20 > data.length) {
        return false;
      }
      offset += readU32LE(data, offset + 0x1c);
    }

    if (offset + 0x20 > data.length) {
      return false;
    }

    const bankSize = readU32LE(data, offset + 0x1c);
    if (bankSize < 0x20 || offset + bankSize > data.length || bankSize > FloppyDiskImage.DiskBufferSize) {
      return false;
    }

    const buf = this.buffer;
    buf.set(data.subarray(offset, offset + bankSize), 0);
    this.fileSize = bankSize;
    this.fileBank = bank;

    if (ext === '.1dd') {
      this.is1ddImage = true;
      this.mediaType = FloppyMediaType.Media2DD;
    }

    this.inserted = true;
    this.changed = true;

    for (let trkSide = 0; trkSide < FloppyDiskImage.MaxTrackEntries; trkSide++) {
      const trkOffset = readU32LE(buf, 0x20 + trkSide * 4);
      if (!isValidTrackOffset(trkOffset)) {
        break;
      }

      let pos = trkOffset;
      let sectorNum = readU16LE(buf, pos + 4);
      const isBe = buf[pos + 4] === 0 && buf[pos + 5] >= 4;
      if (isBe) {
        sectorNum = readU16BE(buf, pos + 4);
        writeU16LE(buf, pos + 4, sectorNum);
      }

      for (let i = 0; i < sectorNum; i++) {
        if (isBe) {
          writeU16LE(buf, pos + 4, sectorNum);
        }
        const dataSize = readU16LE(buf, pos + 14);
        pos += dataSize + 0x10;
      }
    }

    return true;
  }

  private loadSolidImage(data: Uint8Array, ext: string): boolean {
    let dataOffset = 0;
    if (ext === '.fdi') {
      if (data.length < 4096) {
        return false;
      }
      dataOffset = 4096;
    }

    const payloadSize = data.length - dataOffset;
    let matched: SolidFormat | null = null;

    if (ext === '.2d' && payloadSize === 40 * 2 * 16 * 256) {
      matched = { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 2, sectors: 16, sectorSize: 256, mfm: true };
    } else if (ext === '.sf7' && payloadSize === 40 * 1 * 16 * 256) {
      matched = { mediaType: FloppyMediaType.Media2D, cylinders: 40, sides: 1, sectors: 16, sectorSize: 256, mfm: true };
    } else {
      for (const fmt of SolidFormats) {
        const len =
          fmt.sectors2 === undefined
            ? fmt.cylinders * fmt.sides * fmt.sectors * fmt.sectorSize
            : fmt.sectors * fmt.sectorSize +
              (fmt.cylinders * fmt.sides - 1) * fmt.sectors2 * (fmt.sectorSize2 ?? 0);
        if (payloadSize === len) {
          matched = fmt;
          break;
        }
      }
    }

    if (!matched) {
      return false;
    }

    if (!this.convertSolidToD88(data.subarray(dataOffset), matched)) {
      return false;
    }

    this.inserted = true;
    this.changed = true;
    return true;
  }

  private convertSolidToD88(source: Uint8Array, format: SolidFormat): boolean {
    this.mediaType = format.mediaType;
    const buf = this.buffer;
    buf.fill(0, 0, FloppyDiskImage.D88HeaderSize);
    const title = 'SOLID';
    for (let i = 0; i < title.length; i++) {
      buf[i] = title.charCodeAt(i);
    }

    const findN = (secSize: number): number => {
      for (let i = 0; i < 8; i++) {
        if (secSize === 128 << i) return i;
      }
      return 0;
    };

    let nsec = format.sectors;
    let secSize = format.sectorSize;
    let mfm = format.mfm;
    let n = findN(secSize);

    let writePos = FloppyDiskImage.D88HeaderSize;
    let srcPos = 0;
    let trackIndex = 0;

    for (let c = 0; c < format.cylinders; c++) {
      for (let h = 0; h < format.sides; h++) {
        if (trackIndex >= FloppyDiskImage.MaxTrackEntries) {
          return false;
        }

        writeU32LE(buf, 0x20 + trackIndex * 4, writePos);
        trackIndex += format.sides === 1 ? 2 : 1;

        for (let s = 0; s < nsec; s++) {
          if (writePos + 0x10 + secSize > FloppyDiskImage.DiskBufferSize) {
            return false;
          }

          buf.fill(0, writePos, writePos + 0x10);
          buf[writePos + 0] = c;
          buf[writePos + 1] = h;
          buf[writePos + 2] = s + 1;
          buf[writePos + 3] = n;
          writeU16LE(buf, writePos + 4, nsec);
          buf[writePos + 6] = mfm ? 0x00 : 0x40;
          writeU16LE(buf, writePos + 14, secSize);

          const toCopy = Math.min(secSize, Math.max(0, source.length - srcPos));
          if (toCopy > 0) {
            buf.set(source.subarray(srcPos, srcPos + toCopy), writePos + 0x10);
          }
          if (toCopy < secSize) {
            buf.fill(0xe5, writePos + 0x10 + toCopy, writePos + 0x10 + secSize);
          }

          srcPos += secSize;
          writePos += 0x10 + secSize;
        }

        if (format.sectors2 !== undefined && format.sectorSize2 !== undefined) {
          nsec = format.sectors2;
          secSize = format.sectorSize2;
          mfm = format.mfm2 ?? false;
          n = findN(secSize);
        }
      }
    }

    buf[0x1a] = 0;
    buf[0x1b] =
      format.mediaType === FloppyMediaType.Media144
        ? FloppyMediaType.Media2HD
        : format.mediaType;
    writeU32LE(buf, 0x1c, writePos);
    this.fileSize = writePos;
    return true;
  }

  private finalizeLoadedImage(): void {
    const buf = this.buffer;
    this.diskTitle = readD88Title(buf.subarray(0, 17));

    if (this.mediaType === FloppyMediaType.Unknown) {
      this.mediaType = toFloppyMediaType(buf[0x1b]);
      if (this.mediaType === FloppyMediaType.Media2HD) {
        for (let trkSide = 0; trkSide < FloppyDiskImage.MaxTrackEntries; trkSide++) {
          const offset = readU32LE(buf, 0x20 + trkSide * 4);
          if (!isValidTrackOffset(offset)) continue;
          const secNum = readU16LE(buf, offset + 4);
          const dataSize = readU16LE(buf, offset + 14);
          if (secNum >= 18 && dataSize === 512) {
            this.mediaType = FloppyMediaType.Media144;
          }
          break;
        }
      }
    }

    let validSides = 0;
    for (let trk = 0; trk < 82; trk++) {
      for (let side = 0; side < 2; side++) {
        const offset = readU32LE(buf, 0x20 + (trk * 2 + side) * 4);
        if (isValidTrackOffset(offset)) {
          validSides |= 1 << side;
        }
      }
      if (validSides === 3) break;
    }
    this.twoSide = validSides !== 1;

    if (buf[0x1a] !== 0) {
      buf[0x1a] = 0x10;
      this.writeProtected = true;
    }
  }

  private adjustTrackForDrive(track: number): number | null {
    if (
      this.mediaType === FloppyMediaType.Media2D &&
      this.driveType === FloppyMediaType.Media2DD
    ) {
      if (track >= 0) {
        if ((track & 1) !== 0) return null;
        return track >> 1;
      }
    } else if (
      this.mediaType === FloppyMediaType.Media2DD &&
      this.driveType === FloppyMediaType.Media2D
    ) {
      if (track >= 0) {
        return track << 1;
      }
    }
    return track;
  }

  private getTrackCore(track: number, side: number): boolean {
    this.sectorSize = 0;
    this.sectorCount = 0;
    this.invalidFormat = false;

    if (!(this.inserted && this.checkMediaType())) {
      return false;
    }

    const trkSide = this.is1ddImage ? track : track * 2 + (side & 1);
    if (trkSide < 0 || trkSide >= FloppyDiskImage.MaxTrackEntries) {
      return false;
    }

    this.currentTrack = track;
    this.currentSide = side;

    const buf = this.buffer;
    const offset = readU32LE(buf, 0x20 + trkSide * 4);
    if (!isValidTrackOffset(offset)) {
      return false;
    }

    this.currentTrackOffset = offset;
    this.sectorOffset = -1;
    this.sectorCount = readU16LE(buf, offset + 4);
    let dataSize = readU16LE(buf, offset + 14);

    this.trackMfm = false;
    if (this.sectorCount === 0) {
      this.trackMfm = this.driveMfm;
    } else {
      let pos = offset;
      for (let i = 0; i < this.sectorCount; i++) {
        dataSize = readU16LE(buf, pos + 14);
        if (buf[pos + 6] === 0x00) {
          this.trackMfm = true;
          break;
        }
        pos += dataSize + 0x10;
      }
    }

    const syncSize = this.trackMfm ? 12 : 6;
    const amSize = this.trackMfm ? 3 : 0;
    let gap0Size = this.trackMfm ? 80 : 40;
    let gap1Size = this.trackMfm ? 50 : 26;
    const gap2Size = this.trackMfm ? 22 : 11;
    let gap3Size = 0;

    if (
      this.mediaType === FloppyMediaType.Media144 ||
      this.mediaType === FloppyMediaType.Media2HD
    ) {
      if (this.trackMfm) {
        if (dataSize === 256 && this.sectorCount === 26) gap3Size = 54;
        if (dataSize === 512 && this.sectorCount === 15) gap3Size = 84;
        if (dataSize === 1024 && this.sectorCount === 8) gap3Size = 116;
      } else {
        if (dataSize === 128 && this.sectorCount === 26) gap3Size = 27;
        if (dataSize === 256 && this.sectorCount === 15) gap3Size = 42;
        if (dataSize === 512 && this.sectorCount === 8) gap3Size = 58;
      }
    } else {
      if (this.trackMfm) {
        if (dataSize === 256 && this.sectorCount === 16) gap3Size = 51;
        if (dataSize === 512 && this.sectorCount === 9) gap3Size = 80;
        if (dataSize === 1024 && this.sectorCount === 5) gap3Size = 116;
      } else {
        if (dataSize === 128 && this.sectorCount === 16) gap3Size = 27;
        if (dataSize === 256 && this.sectorCount === 9) gap3Size = 42;
        if (dataSize === 512 && this.sectorCount === 5) gap3Size = 58;
      }
    }

    let scanPos = offset;
    let total = 0;
    let validSectors = 0;
    for (let i = 0; i < this.sectorCount; i++) {
      dataSize = readU16LE(buf, scanPos + 14);
      this.syncPositions[i] = total;
      total += syncSize + (amSize + 1) + (4 + 2) + gap2Size;
      if (dataSize > 0) {
        total += syncSize + (amSize + 1) + dataSize + 2;
        validSectors++;
      }
      scanPos += dataSize + 0x10;
    }

    total += syncSize + (amSize + 1);

    const trackSize = this.getTrackSize();
    if (gap3Size === 0) {
      gap3Size = Math.trunc((trackSize - total - gap0Size - gap1Size) / (validSectors + 1));
    }

    let gap4Size = trackSize - total - gap0Size - gap1Size - gap3Size * validSectors;
    if (gap3Size < 8 || gap4Size < 8) {
      gap0Size = gap1Size = gap3Size = Math.trunc((trackSize - total) / (2 + validSectors + 1));
      gap4Size = trackSize - total - gap0Size - gap1Size - gap3Size * validSectors;
    }

    if (gap3Size < 8 || gap4Size < 8) {
      gap0Size = gap1Size = gap3Size = gap4Size = 8;
      this.invalidFormat = true;
    }

    const preambleSize = gap0Size + syncSize + (amSize + 1) + gap1Size;
    if (this.invalidFormat) {
      total -= syncSize + (amSize + 1);
      for (let i = 0; i < this.sectorCount; i++) {
        this.syncPositions[i] =
          total > 0
            ? Math.trunc((this.syncPositions[i] * (trackSize - preambleSize - gap4Size)) / total)
            : 0;
      }
    }

    scanPos = offset;
    total = preambleSize;
    this.syncPositions[this.syncPositions.length - 1] = gap0Size;

    for (let i = 0; i < this.sectorCount; i++) {
      dataSize = readU16LE(buf, scanPos + 14);
      if (this.invalidFormat) {
        total = preambleSize + this.syncPositions[i];
      }

      this.syncPositions[i] = total;
      total += syncSize;
      this.am1Positions[i] = total;
      total += amSize + 1;
      this.idPositions[i] = total;
      total += 4 + 2 + gap2Size;
      if (dataSize > 0) {
        total += syncSize + (amSize + 1);
        this.dataPositions[i] = total;
        total += dataSize + 2 + gap3Size;
      } else {
        this.dataPositions[i] = total;
      }

      scanPos += dataSize + 0x10;
    }

    return true;
  }

  private makeTrackCore(track: number, side: number): boolean {
    const trackSize = this.getTrackSize();
    const trk = this.track;

    if (!this.getTrackCore(track, side)) {
      for (let i = 0; i < trackSize; i++) {
        trk[i] = Math.trunc(Math.random() * 256);
      }
      return false;
    }

    const syncSize = this.trackMfm ? 12 : 6;
    const amSize = this.trackMfm ? 3 : 0;
    const gap2Size = this.trackMfm ? 22 : 11;
    const gapData = this.trackMfm ? 0x4e : 0xff;

    trk.fill(gapData, 0, trackSize);
    let q = this.syncPositions[this.syncPositions.length - 1];
    for (let i = 0; i < syncSize; i++) trk[q++] = 0x00;
    for (let i = 0; i < amSize; i++) trk[q++] = 0xc2;
    trk[q++] = 0xfc;

    const buf = this.buffer;
    let secPos = this.currentTrackOffset;
    for (let i = 0; i < this.sectorCount; i++) {
      const dataSize = readU16LE(buf, secPos + 14);
      let p = this.syncPositions[i];

      for (let j = 0; j < syncSize; j++) {
        if (p < trackSize) trk[p++] = 0x00;
      }

      let crc = 0xffff;
      for (let j = 0; j < amSize; j++) {
        if (p < trackSize) trk[p++] = 0xa1;
        crc = stepCrc(crc, 0xa1);
      }

      if (p < trackSize) trk[p++] = 0xfe;
      crc = stepCrc(crc, 0xfe);

      for (let k = 0; k < 4; k++) {
        const b = buf[secPos + k];
        if (p < trackSize) trk[p++] = b;
        crc = stepCrc(crc, b);
      }

      if (p < trackSize) trk[p++] = (crc >> 8) & 0xff;
      if (p < trackSize) trk[p++] = crc & 0xff;

      for (let j = 0; j < gap2Size; j++) {
        if (p < trackSize) trk[p++] = gapData;
      }

      if (dataSize > 0) {
        for (let j = 0; j < syncSize; j++) {
          if (p < trackSize) trk[p++] = 0x00;
        }

        crc = 0xffff;
        for (let j = 0; j < amSize; j++) {
          if (p < trackSize) trk[p++] = 0xa1;
          crc = stepCrc(crc, 0xa1);
        }

        const am2 = buf[secPos + 7] !== 0 ? 0xf8 : 0xfb;
        if (p < trackSize) trk[p++] = am2;
        crc = stepCrc(crc, am2);

        const unstablePos = this.getUnstableSectorOffset(this.currentTrackOffset, i);
        for (let j = 0; j < dataSize; j++) {
          const val = buf[secPos + 0x10 + j];
          if (p < trackSize) {
            const mask = unstablePos >= 0 ? buf[unstablePos + j] : 0;
            trk[p++] = (val & ~mask) | (Math.trunc(Math.random() * 256) & mask);
          }
          crc = stepCrc(crc, val);
        }

        if (p < trackSize) trk[p++] = (crc >> 8) & 0xff;
        if (p < trackSize) trk[p++] = crc & 0xff;
      }

      secPos += dataSize + 0x10;
    }

    return true;
  }

  private getSectorCore(track: number, side: number, index: number): boolean {
    this.sectorSize = 0;
    this.sectorCount = 0;
    this.sectorOffset = -1;
    this.unstableOffset = -1;

    if (!(this.inserted && this.checkMediaType())) {
      return false;
    }

    if (track === -1 && side === -1) {
      track = this.currentTrack;
      side = this.currentSide;
    }

    const trkSide = this.is1ddImage ? track : track * 2 + (side & 1);
    if (trkSide < 0 || trkSide >= FloppyDiskImage.MaxTrackEntries) {
      return false;
    }

    const buf = this.buffer;
    const offset = readU32LE(buf, 0x20 + trkSide * 4);
    if (!isValidTrackOffset(offset)) {
      return false;
    }

    this.sectorCount = readU16LE(buf, offset + 4);
    if (index < 0 || index >= this.sectorCount) {
      return false;
    }

    this.unstableOffset = this.getUnstableSectorOffset(offset, index);
    let pos = offset;
    for (let i = 0; i < index; i++) {
      const dataSize = readU16LE(buf, pos + 14);
      pos += dataSize + 0x10;
    }

    this.setSectorInfo(pos);
    return true;
  }

  private setSectorInfo(pos: number): void {
    const buf = this.buffer;
    const amSize = this.trackMfm ? 3 : 0;
    let crc = 0xffff;
    for (let i = 0; i < amSize; i++) {
      crc = stepCrc(crc, 0xa1);
    }
    crc = stepCrc(crc, 0xfe);
    for (let i = 0; i < 4; i++) {
      this.id[i] = buf[pos + i];
      crc = stepCrc(crc, buf[pos + i]);
    }
    this.id[4] = (crc >> 8) & 0xff;
    this.id[5] = crc & 0xff;

    this.sectorMfm = buf[pos + 6] === 0;
    this.deleted = buf[pos + 7] !== 0;
    this.addrCrcError = (buf[pos + 8] & 0xf0) === 0xa0;
    this.dataCrcError = (buf[pos + 8] & 0xf0) === 0xb0;
    this.sectorOffset = pos + 0x10;
    this.sectorSize = readU16LE(buf, pos + 14);
  }

  private formatTrackCore(track: number, side: number): boolean {
    if (!(this.inserted && this.checkMediaType())) {
      return false;
    }

    const trkSide = this.is1ddImage ? track : track * 2 + (side & 1);
    if (trkSide < 0 || trkSide >= FloppyDiskImage.MaxTrackEntries) {
      return false;
    }

    if (this.trimRequired) {
      this.trimBuffer();
      this.trimRequired = false;
    }

    const buf = this.buffer;
    buf.fill(0, FloppyDiskImage.DiskBufferSize, FloppyDiskImage.DiskBufferSize + FloppyDiskImage.TrackBufferSize);
    writeU32LE(buf, 0x20 + trkSide * 4, FloppyDiskImage.DiskBufferSize);

    this.trimRequired = true;
    this.sectorSize = 0;
    this.sectorCount = 0;
    this.sectorOffset = -1;
    this.unstableOffset = -1;
    this.trackMfm = this.driveMfm;
    return true;
  }

  private trimBuffer(): void {
    const buf = this.buffer;
    if (!this.tempTrimBuffer) {
      this.tempTrimBuffer = new Uint8Array(FloppyDiskImage.DiskBufferSize);
    }
    const tmp = this.tempTrimBuffer;
    tmp.fill(0);
    tmp.set(buf.subarray(0, 0x20), 0);

    let maxTracks = FloppyDiskImage.MaxTrackEntries;
    const trackLimit =
      this.mediaType === FloppyMediaType.Media2D ? 84 : FloppyDiskImage.MaxTrackEntries;

    for (let trkSide = 0; trkSide < FloppyDiskImage.MaxTrackEntries; trkSide++) {
      const srcOffset = readU32LE(buf, 0x20 + trkSide * 4);
      if (srcOffset !== 0) {
        if (srcOffset < FloppyDiskImage.D88HeaderSize) {
          maxTracks = Math.min((srcOffset - 0x20) >> 2, trackLimit);
        }
        break;
      }
    }

    let destOffset = FloppyDiskImage.D88HeaderSize;
    for (let trkSide = 0; trkSide < maxTracks; trkSide++) {
      const srcOffset = readU32LE(buf, 0x20 + trkSide * 4);
      let destTrkOffset = 0;

      if (isValidTrackOffset(srcOffset)) {
        let pos = srcOffset;
        let secNum = readU16LE(buf, pos + 4);
        if (secNum !== 0) {
          destTrkOffset = destOffset;
          for (let i = 0; i < secNum; i++) {
            const dataSize = readU16LE(buf, pos + 14);
            tmp.set(buf.subarray(pos, pos + dataSize + 0x10), destOffset);
            destOffset += dataSize + 0x10;
            pos += dataSize + 0x10;
          }

          if (trkSide === this.getTrackNum(pos)) {
            secNum = readU16LE(buf, pos + 4);
            for (let i = 0; i < secNum; i++) {
              const dataSize = readU16LE(buf, pos + 14);
              tmp.set(buf.subarray(pos, pos + dataSize + 0x10), destOffset);
              destOffset += dataSize + 0x10;
              pos += dataSize + 0x10;
            }
          }
        }
      }

      writeU32LE(tmp, 0x20 + trkSide * 4, destTrkOffset);
    }

    this.fileSize = destOffset;
    writeU32LE(tmp, 0x1c, this.fileSize);

    buf.fill(0);
    buf.set(tmp.subarray(0, Math.min(buf.length, this.fileSize)), 0);
    this.currentTrackOffset = -1;
    this.sectorOffset = -1;
    this.unstableOffset = -1;
  }

  private getTrackNum(position: number): number {
    const buf = this.buffer;
    let result = -1;
    const totalSize = readU32LE(buf, 0x1c);
    if (position < totalSize) {
      let maxTracks = FloppyDiskImage.MaxTrackEntries;
      for (let trk = 0; trk < FloppyDiskImage.MaxTrackEntries; trk++) {
        const offset = readU32LE(buf, 0x20 + trk * 4);
        if (offset !== 0) {
          if (offset < FloppyDiskImage.D88HeaderSize) {
            maxTracks = Math.min((offset - 0x20) >> 2, FloppyDiskImage.MaxTrackEntries);
          }
          break;
        }
      }

      for (let trk = 0; trk < maxTracks; trk++) {
        const offset = readU32LE(buf, 0x20 + trk * 4);
        if (offset !== 0 && position >= offset) {
          if (position === offset) return trk;
          result = Math.max(trk, result);
        }
      }
    }
    return result;
  }

  private getUnstableSectorOffset(trackOffset: number, index: number): number {
    const buf = this.buffer;
    const track = this.getTrackNum(trackOffset);
    if (track < 0) return -1;

    let pos = readU32LE(buf, 0x20 + track * 4);
    let num = readU16LE(buf, pos + 4);
    for (let i = 0; i < num; i++) {
      const dataSize = readU16LE(buf, pos + 14);
      pos += dataSize + 0x10;
    }

    if (track === this.getTrackNum(pos)) {
      num = readU16LE(buf, pos + 4);
      for (let i = 0; i < num; i++) {
        const idx = readU16LE(buf, pos + 9);
        if (idx === index) {
          return pos + 0x10;
        }
        const dataSize = readU16LE(buf, pos + 14);
        pos += dataSize + 0x10;
      }
    }
    return -1;
  }
}
