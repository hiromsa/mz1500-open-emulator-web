const OneHighSamples = 24;
const OneLowSamples = 29;
const ZeroHighSamples = 11;
const ZeroLowSamples = 15;
const MztHeaderSize = 128;
const OneBitThresholdT = 1300.0;
const MinPreambleOnes = 15;

const RecordPhase = {
  SeekPreamble: 0,
  WaitPreambleZero: 1,
  WaitSyncOne: 2,
  ReadBytes: 3,
  SkipTrailingOnes: 4,
} as const;

type RecordPhase = (typeof RecordPhase)[keyof typeof RecordPhase];

function popCount8(value: number): number {
  let v = value & 0xff;
  let count = 0;
  while (v !== 0) {
    count += v & 1;
    v >>>= 1;
  }
  return count;
}

export interface DataRecorderState {
  position: number;
  playing: boolean;
  remote: boolean;
  earSignal: boolean;
  trigger: boolean;
  currentT: number;
  nextSampleT: number;
  fileName: string | null;
  recordedFileCount: number;
}

/**
 * カセットテープ (CMT) データレコーダ。
 * .mzt イメージを 48kHz PWM 波形へ変換して 8255 Port C (EAR) へ供給し、
 * Port C bit 1 (MIC) への書き込みを .mzt としてデコード録音する。
 */
export class DataRecorder {
  static readonly SampleRate = 48000;

  private readonly samplePeriodT: number;
  private waveform: Uint8Array = new Uint8Array(0);
  private position = 0;
  private playing = false;
  private remote = false;
  private earSignal = false;
  private trigger = false;
  private currentT = 0;
  private nextSampleT = -1;

  // 録音デコーダ
  private readonly recordedChunks: Uint8Array[] = [];
  private recordedBytesTotal = 0;
  private readonly recordBuffer: number[] = [];
  private recordPhase: RecordPhase = RecordPhase.SeekPreamble;
  private micSignal = false;
  private micRiseT = 0;
  private preambleOnes = 0;
  private byteBitPhase = 0;
  private currentByte = 0;
  private expectedBlockBytes = 0;
  private skipCopy2 = false;
  private pendingHeader: Uint8Array | null = null;

  fileName: string | null = null;
  recordedFileCount = 0;

  onRemoteChanged: ((on: boolean) => void) | null = null;
  onEarChanged: ((high: boolean) => void) | null = null;

  constructor(cpuClockHz: number) {
    this.samplePeriodT = cpuClockHz / DataRecorder.SampleRate;
  }

  get isRemote(): boolean {
    return this.remote;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get tapePosition(): number {
    return this.position;
  }

  get tapeLength(): number {
    return this.waveform.length;
  }

  get hasRecordedData(): boolean {
    return this.recordedBytesTotal > 0;
  }

  get recordedBytesCount(): number {
    return this.recordedBytesTotal;
  }

  openTape(mztImage: Uint8Array, fileName: string | null = null): void {
    this.fileName = fileName;
    this.waveform = DataRecorder.buildWaveform(mztImage);
    this.position = 0;
    this.setEarSignal(false);
    this.playing = this.waveform.length > 0;
    this.updateEvent();
  }

  closeTape(): void {
    this.fileName = null;
    this.waveform = new Uint8Array(0);
    this.position = 0;
    this.playing = false;
    this.setEarSignal(false);
    this.updateEvent();
  }

  rewind(): void {
    this.position = 0;
    this.playing = this.waveform.length > 0;
    this.setEarSignal(false);
    this.resetRecorderDecoder();
    this.setRemote(false);
  }

  reset(): void {
    this.trigger = false;
    this.rewind();
  }

  resetClock(): void {
    this.currentT = 0;
    this.nextSampleT = -1;
    this.micRiseT = 0;
    this.updateEvent();
  }

  getRecordedMztBytes(): Uint8Array {
    const out = new Uint8Array(this.recordedBytesTotal);
    let offset = 0;
    for (const chunk of this.recordedChunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }

  clearRecording(): void {
    this.recordedChunks.length = 0;
    this.recordedBytesTotal = 0;
    this.recordedFileCount = 0;
    this.pendingHeader = null;
    this.resetRecorderDecoder();
  }

  writePortC(value: number): void {
    const signal = (value & 0x08) !== 0;
    if (signal && !this.trigger) {
      this.setRemote(!this.remote);
    }
    this.trigger = signal;

    const mic = (value & 0x02) !== 0;
    if (mic !== this.micSignal) {
      if (mic) {
        this.micRiseT = this.currentT;
      } else if (this.remote && this.currentT > this.micRiseT) {
        this.processRecordedBit(this.currentT - this.micRiseT >= OneBitThresholdT);
      }
      this.micSignal = mic;
    }
  }

  setRemote(value: boolean): void {
    this.remote = value;
    this.onRemoteChanged?.(value);
    this.updateEvent();
  }

  advanceTo(tState: number): void {
    if (tState <= this.currentT) {
      return;
    }

    while (this.nextSampleT >= 0 && this.nextSampleT <= tState) {
      this.currentT = this.nextSampleT;
      const signal = (this.waveform[this.position] & 0x80) !== 0;
      this.position++;
      this.setEarSignal(signal);

      if (this.position >= this.waveform.length) {
        this.playing = false;
        this.setEarSignal(false);
        this.setRemote(false);
        break;
      }

      this.nextSampleT = this.currentT + this.samplePeriodT;
    }

    this.currentT = tState;
  }

  private setEarSignal(signal: boolean): void {
    if (signal !== this.earSignal) {
      this.earSignal = signal;
      this.onEarChanged?.(signal);
    }
  }

  private updateEvent(): void {
    if (this.remote && this.playing && this.position < this.waveform.length) {
      if (this.nextSampleT < 0) {
        this.nextSampleT = this.currentT + this.samplePeriodT;
      }
    } else {
      this.nextSampleT = -1;
    }
  }

  private resetRecorderDecoder(): void {
    this.micSignal = false;
    this.micRiseT = this.currentT;
    this.recordPhase = RecordPhase.SeekPreamble;
    this.preambleOnes = 0;
    this.byteBitPhase = 0;
    this.currentByte = 0;
    this.expectedBlockBytes = 0;
    this.skipCopy2 = false;
    this.recordBuffer.length = 0;
  }

  private processRecordedBit(bit: boolean): void {
    switch (this.recordPhase) {
      case RecordPhase.SeekPreamble:
        if (bit) {
          this.preambleOnes++;
        } else if (this.preambleOnes >= MinPreambleOnes) {
          this.recordPhase = RecordPhase.WaitPreambleZero;
          this.preambleOnes = 0;
        } else {
          this.preambleOnes = 0;
        }
        break;

      case RecordPhase.WaitPreambleZero:
        if (bit) {
          const payload =
            this.pendingHeader === null
              ? MztHeaderSize
              : Math.max(1, this.pendingHeader[0x12] | (this.pendingHeader[0x13] << 8));
          this.beginBlockDecode(payload);
        }
        break;

      case RecordPhase.SkipTrailingOnes:
        if (!bit) {
          this.beginBlockDecode(MztHeaderSize);
          this.skipCopy2 = true;
        }
        break;

      case RecordPhase.ReadBytes:
        if (this.byteBitPhase === 0) {
          if (bit) {
            this.byteBitPhase = 1;
            this.currentByte = 0;
          }
          break;
        }

        this.currentByte = (this.currentByte << 1) | (bit ? 1 : 0);
        if (this.byteBitPhase < 8) {
          this.byteBitPhase++;
          break;
        }

        this.byteBitPhase = 0;
        this.recordBuffer.push(this.currentByte & 0xff);
        if (this.recordBuffer.length >= this.expectedBlockBytes + 2) {
          this.completeRecordedBlock();
        }
        break;
    }
  }

  private beginBlockDecode(payloadBytes: number): void {
    this.expectedBlockBytes = payloadBytes;
    this.recordBuffer.length = 0;
    this.byteBitPhase = 0;
    this.currentByte = 0;
    this.recordPhase = RecordPhase.ReadBytes;
  }

  private completeRecordedBlock(): void {
    const payloadLen = this.expectedBlockBytes;
    let sum = 0;
    for (let i = 0; i < payloadLen; i++) {
      sum += popCount8(this.recordBuffer[i]);
    }

    const recordedSum = (this.recordBuffer[payloadLen] << 8) | this.recordBuffer[payloadLen + 1];
    const valid = sum === recordedSum;

    if (this.pendingHeader === null) {
      if (valid && payloadLen === MztHeaderSize && !this.skipCopy2) {
        this.pendingHeader = Uint8Array.from(this.recordBuffer.slice(0, MztHeaderSize));
      }

      if (!this.skipCopy2) {
        this.recordPhase = RecordPhase.SkipTrailingOnes;
        return;
      }

      if (this.pendingHeader === null && valid && payloadLen === MztHeaderSize) {
        this.pendingHeader = Uint8Array.from(this.recordBuffer.slice(0, MztHeaderSize));
      }

      this.skipCopy2 = false;
      this.recordPhase = RecordPhase.SeekPreamble;
      this.preambleOnes = 0;
      return;
    }

    if (this.skipCopy2) {
      this.skipCopy2 = false;
      this.recordPhase = RecordPhase.SeekPreamble;
      this.preambleOnes = 0;
      return;
    }

    if (valid) {
      const fileChunk = new Uint8Array(MztHeaderSize + payloadLen);
      fileChunk.set(this.pendingHeader, 0);
      for (let i = 0; i < payloadLen; i++) {
        fileChunk[MztHeaderSize + i] = this.recordBuffer[i];
      }
      this.recordedChunks.push(fileChunk);
      this.recordedBytesTotal += fileChunk.length;
      this.recordedFileCount++;
    }

    this.pendingHeader = null;
    this.recordPhase = RecordPhase.SeekPreamble;
    this.preambleOnes = 0;
  }

  static buildWaveform(mztImage: Uint8Array): Uint8Array {
    // 必要容量の見積り (最初は 1MB チャンク配列で追記し最後に結合)
    const chunks: Uint8Array[] = [];
    let currentChunk = new Uint8Array(1 << 18);
    let chunkPos = 0;

    const writeByte = (b: number) => {
      if (chunkPos >= currentChunk.length) {
        chunks.push(currentChunk);
        currentChunk = new Uint8Array(1 << 18);
        chunkPos = 0;
      }
      currentChunk[chunkPos++] = b;
    };

    const putSignal = (high: boolean, length: number) => {
      const val = high ? 0xff : 0x00;
      for (let i = 0; i < length; i++) {
        writeByte(val);
      }
    };

    const putBit = (bit: boolean) => {
      if (bit) {
        putSignal(true, OneHighSamples);
        putSignal(false, OneLowSamples);
      } else {
        putSignal(true, ZeroHighSamples);
        putSignal(false, ZeroLowSamples);
      }
    };

    const putBits = (bit: boolean, count: number) => {
      for (let i = 0; i < count; i++) {
        putBit(bit);
      }
    };

    const putByte = (value: number) => {
      putBit(true);
      for (let i = 0; i < 8; i++) {
        putBit((value & (0x80 >> i)) !== 0);
      }
    };

    const putBlock = (data: Uint8Array) => {
      let oneBitCount = 0;
      for (let i = 0; i < data.length; i++) {
        const value = data[i];
        putByte(value);
        oneBitCount += popCount8(value);
      }
      putByte((oneBitCount >> 8) & 0xff);
      putByte(oneBitCount & 0xff);
    };

    let pos = 0;
    let remaining = mztImage.length;
    while (remaining > MztHeaderSize) {
      const header = mztImage.subarray(pos, pos + MztHeaderSize);
      pos += MztHeaderSize;
      remaining -= MztHeaderSize;

      const size = header[0x12] | (header[0x13] << 8);
      const bodyLen = Math.min(size, Math.max(0, remaining));
      const body = mztImage.subarray(pos, pos + bodyLen);
      pos += size;
      remaining -= size;

      // header part
      putSignal(false, DataRecorder.SampleRate);
      putBits(false, 10000);
      putBits(true, 40);
      putBits(false, 40);
      putBit(true);
      putBlock(header);
      putBit(true);
      putBits(false, 256);
      putBlock(header);
      putBit(true);

      // data part
      putSignal(false, DataRecorder.SampleRate);
      putBits(false, 10000);
      putBits(true, 20);
      putBits(false, 20);
      putBit(true);
      putBlock(body);
      putBit(true);
    }

    chunks.push(currentChunk.subarray(0, chunkPos));
    const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
    const out = new Uint8Array(totalLength);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  }

  exportState(): DataRecorderState {
    return {
      position: this.position,
      playing: this.playing,
      remote: this.remote,
      earSignal: this.earSignal,
      trigger: this.trigger,
      currentT: this.currentT,
      nextSampleT: this.nextSampleT,
      fileName: this.fileName,
      recordedFileCount: this.recordedFileCount,
    };
  }

  importState(s: DataRecorderState): void {
    this.position = Math.min(s.position, this.waveform.length);
    this.playing = s.playing && this.waveform.length > 0;
    this.remote = s.remote;
    this.earSignal = s.earSignal;
    this.trigger = s.trigger;
    this.currentT = s.currentT;
    this.nextSampleT = s.nextSampleT;
    this.fileName = s.fileName;
    this.recordedFileCount = s.recordedFileCount;
    this.resetRecorderDecoder();
  }

  exportWaveformSnapshot(): { fileName: string | null; waveform: Uint8Array } | null {
    if (this.waveform.length === 0) {
      return null;
    }
    return {
      fileName: this.fileName,
      waveform: Uint8Array.from(this.waveform),
    };
  }

  importWaveformSnapshot(snap: { fileName: string | null; waveform: Uint8Array } | null): void {
    if (!snap || snap.waveform.length === 0) {
      this.closeTape();
      return;
    }
    this.fileName = snap.fileName;
    this.waveform = Uint8Array.from(snap.waveform);
  }
}
