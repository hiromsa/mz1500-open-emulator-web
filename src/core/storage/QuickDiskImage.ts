const QdfSignature = '-QD format-';
const QdfDataOffset = 2700;
const QdfFirstGapSize = 2032 + 2793;
const QdfBlockFileGapSize = 2793;
const QdfBlockGapSize = 254;

/**
 * クイックディスクカートリッジのブロック構造イメージ。
 */
export class QuickDiskImage {
  static readonly BufferSize = 0x10000;
  static readonly MztHeaderSize = 128;
  static readonly InfoBlockSize = 64;
  static readonly QdfFileSize = 0x14010;

  static readonly DataSync = 0x16;
  static readonly DataMark = 0xa5;
  static readonly DataCrc = 0xff;
  static readonly DataBreak = 0x100;
  static readonly DataEmpty = 0x101;

  static readonly HeaderBlockId = 0;
  static readonly DataBlockId = 5;
  static readonly BsdHeaderBlockId = 2;
  static readonly BsdDataBlockId = 3;
  static readonly BsdDataBlockIdLast = 7;
  static readonly BsdDataBlockSize = 1026;
  static readonly BsdAttributeId = 3;

  readonly buffer = new Uint16Array(QuickDiskImage.BufferSize);
  private writeIndex = 0;

  modified = false;
  damagedBlockCount = 0;
  lastDamagedBlockOffset = -1;

  get blockCount(): number {
    return this.buffer[4];
  }

  clear(): void {
    this.buffer.fill(QuickDiskImage.DataEmpty);
    this.writeIndex = 0;
    this.modified = false;
    this.damagedBlockCount = 0;
    this.lastDamagedBlockOffset = -1;
  }

  writeEntry(position: number, value: number): number {
    if (position < QuickDiskImage.BufferSize) {
      const val = value & 0xffff;
      if (this.buffer[position] !== val) {
        this.buffer[position] = val;
        this.modified = true;
      }
      return position + 1;
    }
    return position;
  }

  loadQdf(image: Uint8Array): void {
    this.clear();

    let pos = QdfDataOffset;
    const readByte = (): number => (pos < image.length ? image[pos++] : -1);

    let blockFilePending = true;
    this.writeIndex = 0;
    this.buffer[this.writeIndex++] = QuickDiskImage.DataBreak;

    let data: number;
    while ((data = readByte()) !== -1) {
      do {
        data = readByte();
      } while (data === QuickDiskImage.DataSync);

      if (data === 0) {
        continue;
      }
      if (data === -1) {
        break;
      }

      if (data !== QuickDiskImage.DataMark) {
        const result = this.parseAbnormalBlock(readByte, () => pos, data);
        if (result === 'eof') {
          break;
        }
      } else {
        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataSync);

        if (blockFilePending) {
          let cur = data;
          for (let i = 0; i < 4; i++) {
            this.append(cur);
            cur = readByte();
          }
          blockFilePending = false;
        } else {
          this.append(data);
          this.append(readByte());
          let dataSize = readByte();
          this.append(dataSize);
          const sizeHi = readByte();
          dataSize |= sizeHi << 8;
          this.append(sizeHi);
          for (let i = 0; i < dataSize; i++) {
            this.append(readByte());
          }
          this.append(readByte());
          this.append(readByte());
        }

        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataBreak);

        do {
          data = readByte();
        } while (data === QuickDiskImage.DataSync);

        if (this.writeIndex < QuickDiskImage.BufferSize) {
          this.buffer[this.writeIndex] = QuickDiskImage.DataEmpty;
        }
      }
    }
  }

  private parseAbnormalBlock(
    readByte: () => number,
    getPos: () => number,
    firstByte: number,
  ): 'ok' | 'eof' {
    this.damagedBlockCount++;
    this.lastDamagedBlockOffset = getPos() - 1;

    const temp = new Uint16Array(QuickDiskImage.BufferSize - 1);
    let tempIndex = 0;
    let syncTopIndex = 0;
    let syncRun = 0;
    let syncRunPrevious = 0;
    temp[tempIndex++] = firstByte & 0xffff;

    let data: number;
    while ((data = readByte()) !== -1) {
      if (data === QuickDiskImage.DataSync) {
        if (syncRun === 0) {
          syncTopIndex = tempIndex;
        }
        syncRun++;
      } else {
        syncRunPrevious = syncRun;
        syncRun = 0;
      }

      if (syncRunPrevious >= 4 && syncRun === 0 && data === 0x00) {
        let dataSize = syncTopIndex;
        tempIndex = syncTopIndex;
        if (dataSize >= 2) {
          const storedCrc = temp[tempIndex - 2] + (temp[tempIndex - 1] << 8);
          const calculatedCrc = QuickDiskImage.calculateCrc(temp.subarray(0, dataSize - 2));
          if (calculatedCrc !== storedCrc) {
            temp[tempIndex++] = QuickDiskImage.DataSync;
            dataSize++;
          }
        }

        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataSync);
        for (let i = 0; i < dataSize; i++) {
          this.append(temp[i]);
        }
        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataBreak);
        return 'ok';
      }

      temp[tempIndex++] = data & 0xffff;
      if (tempIndex > QuickDiskImage.BufferSize - 2) {
        break;
      }
    }

    return 'eof';
  }

  loadMzt(image: Uint8Array): void {
    this.clear();

    this.append(QuickDiskImage.DataBreak);
    this.append(QuickDiskImage.DataSync);
    this.append(QuickDiskImage.DataSync);
    this.append(QuickDiskImage.DataMark);
    const blockCountIndex = this.writeIndex;
    this.append(0);
    this.append(QuickDiskImage.DataCrc);
    this.append(QuickDiskImage.DataCrc);
    this.append(QuickDiskImage.DataSync);
    this.append(QuickDiskImage.DataSync);
    this.append(QuickDiskImage.DataBreak);

    let position = 0;
    let remaining = image.length;
    let numBlocks = 0;

    while (remaining >= QuickDiskImage.MztHeaderSize) {
      const header = image.subarray(position, position + QuickDiskImage.MztHeaderSize);
      position += QuickDiskImage.MztHeaderSize;
      remaining -= QuickDiskImage.MztHeaderSize;

      const size = header[0x12] | (header[0x13] << 8);
      const bodyLen = Math.min(size, Math.max(0, remaining));
      const body = image.subarray(position, position + bodyLen);
      position += size;
      remaining -= size;

      this.buffer[blockCountIndex] = ++numBlocks;
      this.append(QuickDiskImage.DataSync);
      this.append(QuickDiskImage.DataSync);
      this.append(QuickDiskImage.DataMark);
      this.append(
        header[0] !== QuickDiskImage.BsdAttributeId
          ? QuickDiskImage.HeaderBlockId
          : QuickDiskImage.BsdHeaderBlockId,
      );
      this.append(QuickDiskImage.InfoBlockSize);
      this.append(0);
      this.append(header[0]);
      for (let i = 0; i < 17; i++) {
        this.append(header[1 + i]);
      }
      this.append(header[0x3e]);
      this.append(header[0x3f]);
      this.append(header[0x12]);
      this.append(header[0x13]);
      this.append(header[0x14]);
      this.append(header[0x15]);
      this.append(header[0x16]);
      this.append(header[0x17]);
      for (let i = 26; i < QuickDiskImage.InfoBlockSize; i++) {
        this.append(0);
      }
      this.append(QuickDiskImage.DataCrc);
      this.append(QuickDiskImage.DataCrc);
      this.append(QuickDiskImage.DataSync);
      this.append(QuickDiskImage.DataSync);
      this.append(QuickDiskImage.DataBreak);

      if (header[0] !== QuickDiskImage.BsdAttributeId) {
        this.buffer[blockCountIndex] = ++numBlocks;
        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataMark);
        this.append(QuickDiskImage.DataBlockId);
        this.append(size & 0xff);
        this.append(size >> 8);
        for (let i = 0; i < size; i++) {
          this.append(i < body.length ? body[i] : 0);
        }
        this.append(QuickDiskImage.DataCrc);
        this.append(QuickDiskImage.DataCrc);
        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataSync);
        this.append(QuickDiskImage.DataBreak);
      } else {
        let chunkStart = 0;
        let flagIndex = 0;
        do {
          this.buffer[blockCountIndex] = ++numBlocks;
          this.append(QuickDiskImage.DataSync);
          this.append(QuickDiskImage.DataSync);
          this.append(QuickDiskImage.DataMark);
          flagIndex = this.writeIndex;
          this.append(QuickDiskImage.BsdDataBlockId);
          this.append(QuickDiskImage.BsdDataBlockSize & 0xff);
          this.append(QuickDiskImage.BsdDataBlockSize >> 8);
          for (let i = 0; i < QuickDiskImage.BsdDataBlockSize; i++) {
            const idx = chunkStart + i;
            this.append(idx < body.length ? body[idx] : 0);
          }
          this.append(QuickDiskImage.DataCrc);
          this.append(QuickDiskImage.DataCrc);
          this.append(QuickDiskImage.DataSync);
          this.append(QuickDiskImage.DataSync);
          this.append(QuickDiskImage.DataBreak);
          chunkStart += QuickDiskImage.BsdDataBlockSize;
        } while (chunkStart < size);
        this.buffer[flagIndex] = QuickDiskImage.BsdDataBlockIdLast;
      }
    }
  }

  saveMzt(): Uint8Array {
    const parts: Uint8Array[] = [];
    const blockCount = this.buffer[4];
    let position = 10;
    const header = new Uint8Array(QuickDiskImage.MztHeaderSize);
    const bsdBuffer = new Uint8Array(0x10000);
    let bsdTotal = 0;
    let lastBsd = false;

    for (let i = 0; i < blockCount; i++) {
      if (position >= QuickDiskImage.BufferSize || this.buffer[position] === QuickDiskImage.DataEmpty) {
        break;
      }

      const bsdId = this.buffer[position + 3] & 7;
      const id = this.buffer[position + 3] & 1;
      const size = this.buffer[position + 4] | (this.buffer[position + 5] << 8);
      position += 6;

      if (id === QuickDiskImage.HeaderBlockId) {
        if (lastBsd) {
          header[0x13] = (bsdTotal >> 8) & 0xff;
          header[0x12] = bsdTotal & 0xff;
          parts.push(Uint8Array.from(header));
          parts.push(Uint8Array.from(bsdBuffer.subarray(0, bsdTotal)));
          lastBsd = false;
        }

        header.fill(0);
        header[0x00] = this.buffer[position + 0] & 0xff;
        for (let n = 1; n <= 17; n++) {
          header[n] = this.buffer[position + n] & 0xff;
        }
        header[0x3e] = this.buffer[position + 18] & 0xff;
        header[0x3f] = this.buffer[position + 19] & 0xff;
        header[0x12] = this.buffer[position + 20] & 0xff;
        header[0x13] = this.buffer[position + 21] & 0xff;
        header[0x14] = this.buffer[position + 22] & 0xff;
        header[0x15] = this.buffer[position + 23] & 0xff;
        header[0x16] = this.buffer[position + 24] & 0xff;
        header[0x17] = this.buffer[position + 25] & 0xff;

        if (bsdId !== QuickDiskImage.BsdHeaderBlockId) {
          parts.push(Uint8Array.from(header));
        } else {
          bsdTotal = 0;
        }
      } else {
        if (bsdId === QuickDiskImage.BsdDataBlockId || bsdId === QuickDiskImage.BsdDataBlockIdLast) {
          const copyLength = Math.min(size, bsdBuffer.length - bsdTotal);
          for (let n = 0; n < copyLength; n++) {
            bsdBuffer[bsdTotal + n] = this.buffer[position + n] & 0xff;
          }
          bsdTotal += size;
          if (bsdId === QuickDiskImage.BsdDataBlockIdLast) {
            lastBsd = true;
          }
        } else {
          const block = new Uint8Array(size);
          for (let n = 0; n < size; n++) {
            block[n] = this.buffer[position + n] & 0xff;
          }
          parts.push(block);
        }
      }

      position += size + 5;
    }

    if (lastBsd) {
      header[0x13] = (bsdTotal >> 8) & 0xff;
      header[0x12] = bsdTotal & 0xff;
      parts.push(Uint8Array.from(header));
      parts.push(Uint8Array.from(bsdBuffer.subarray(0, bsdTotal)));
    }

    const total = parts.reduce((acc, p) => acc + p.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
      out.set(p, offset);
      offset += p.length;
    }
    return out;
  }

  saveQdf(): Uint8Array {
    const out = new Uint8Array(QuickDiskImage.QdfFileSize);
    const chunks: number[] = [];
    let blockFile = true;

    for (let i = 0; i < QdfSignature.length; i++) {
      chunks.push(QdfSignature.charCodeAt(i));
    }
    for (let i = 0; i < 5; i++) {
      chunks.push(0xff);
    }
    for (let i = 0; i < QdfFirstGapSize; i++) {
      chunks.push(0);
    }

    const temp = new Uint16Array(QuickDiskImage.BufferSize - 1);
    let position = 0;
    while (true) {
      position++;
      if (position >= QuickDiskImage.BufferSize) {
        break;
      }
      if (
        this.buffer[position] === QuickDiskImage.DataEmpty &&
        chunks.length <= QuickDiskImage.QdfFileSize
      ) {
        break;
      }

      let tempSize = 0;
      while (
        position < QuickDiskImage.BufferSize &&
        this.buffer[position] !== QuickDiskImage.DataBreak
      ) {
        temp[tempSize++] = this.buffer[position++];
      }
      if (position >= QuickDiskImage.BufferSize) {
        break;
      }
      if ((temp[0] !== QuickDiskImage.DataSync && temp[1] !== QuickDiskImage.DataSync) || tempSize < 5) {
        continue;
      }

      const crc = tempSize >= 6 ? QuickDiskImage.calculateCrc(temp.subarray(2, tempSize - 6)) : 0;
      temp[tempSize - 4] = crc & 0xff;
      temp[tempSize - 3] = (crc >> 8) & 0xff;

      for (let i = 0; i < 8; i++) chunks.push(QuickDiskImage.DataSync);
      for (let i = 0; i < tempSize; i++) chunks.push(temp[i] & 0xff);
      for (let i = 0; i < 4; i++) chunks.push(QuickDiskImage.DataSync);

      const gapSize = blockFile ? QdfBlockFileGapSize : QdfBlockGapSize;
      blockFile = false;
      for (let i = 0; i < gapSize; i++) chunks.push(0);
    }

    const copyLen = Math.min(chunks.length, QuickDiskImage.QdfFileSize);
    for (let i = 0; i < copyLen; i++) {
      out[i] = chunks[i];
    }
    return out;
  }

  static createBlankQdfBytes(formatted = true): Uint8Array {
    const image = new QuickDiskImage();
    image.clear();
    if (!formatted) {
      const raw = new Uint8Array(QuickDiskImage.QdfFileSize);
      for (let i = 0; i < QdfSignature.length; i++) {
        raw[i] = QdfSignature.charCodeAt(i);
      }
      raw.fill(0xff, QdfSignature.length, 16);
      return raw;
    }

    image.append(QuickDiskImage.DataBreak);
    image.append(QuickDiskImage.DataSync);
    image.append(QuickDiskImage.DataSync);
    image.append(QuickDiskImage.DataMark);
    image.append(0);
    image.append(0);
    image.append(0);
    image.append(QuickDiskImage.DataSync);
    image.append(QuickDiskImage.DataSync);
    image.append(QuickDiskImage.DataBreak);
    return image.saveQdf();
  }

  static calculateCrc(entries: Uint16Array): number {
    let crc = 0;
    for (let i = 0; i < entries.length; i++) {
      crc ^= entries[i];
      for (let bit = 0; bit < 8; bit++) {
        crc = (crc & 1) !== 0 ? ((crc >>> 1) ^ 0xa001) & 0xffff : (crc >>> 1) & 0xffff;
      }
    }
    return crc;
  }

  private append(value: number): void {
    if (this.writeIndex < QuickDiskImage.BufferSize) {
      this.buffer[this.writeIndex++] = value & 0xffff;
    }
  }

  exportSnapshot(): {
    buffer: Uint16Array;
    writeIndex: number;
    modified: boolean;
    damagedBlockCount: number;
    lastDamagedBlockOffset: number;
  } {
    return {
      buffer: Uint16Array.from(this.buffer),
      writeIndex: this.writeIndex,
      modified: this.modified,
      damagedBlockCount: this.damagedBlockCount,
      lastDamagedBlockOffset: this.lastDamagedBlockOffset,
    };
  }

  importSnapshot(snap: {
    buffer: Uint16Array;
    writeIndex: number;
    modified: boolean;
    damagedBlockCount: number;
    lastDamagedBlockOffset: number;
  }): void {
    this.buffer.set(snap.buffer.subarray(0, QuickDiskImage.BufferSize));
    this.writeIndex = snap.writeIndex;
    this.modified = snap.modified;
    this.damagedBlockCount = snap.damagedBlockCount;
    this.lastDamagedBlockOffset = snap.lastDamagedBlockOffset;
  }
}
