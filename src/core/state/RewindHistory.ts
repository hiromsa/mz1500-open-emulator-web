import { HardwareConstants } from '../machine/HardwareConstants';
import type { Mz1500Machine } from '../machine/Mz1500Machine';
import {
  CoreMemoryBlockSize,
  type MachineDeviceState,
  type MachineMediaSnapshot,
  captureCoreMemory,
  captureDeviceState,
  captureMediaSnapshot,
  restoreCoreMemory,
  restoreDeviceState,
  restoreMediaSnapshot,
} from './StateSnapshot';

interface HistoryEntry {
  sparseXorDelta: Uint8Array;
  devices: MachineDeviceState;
  media: MachineMediaSnapshot;
  frameCount: number;
}

/**
 * 対称スパース XOR 差分を生成する (prev ^ next)。
 * [uint32 offset, uint32 length, byte... xorBytes] のチャンク列。
 */
export function computeSparseXorDelta(prev: Uint8Array, next: Uint8Array): Uint8Array {
  const len = prev.length;
  const chunks: Array<{ offset: number; length: number }> = [];
  let totalChunkBytes = 0;

  let i = 0;
  while (i < len) {
    if (prev[i] === next[i]) {
      i++;
      continue;
    }
    const start = i;
    while (i < len) {
      if (prev[i] !== next[i]) {
        i++;
        continue;
      }
      // 8 バイト未満の同一区間はチャンク分割せず結合してオーバーヘッドを抑える
      let gap = 1;
      while (i + gap < len && gap < 8 && prev[i + gap] === next[i + gap]) {
        gap++;
      }
      if (gap < 8 && i + gap < len) {
        i += gap;
      } else {
        break;
      }
    }
    const chunkLen = i - start;
    chunks.push({ offset: start, length: chunkLen });
    totalChunkBytes += 8 + chunkLen;
  }

  const out = new Uint8Array(totalChunkBytes);
  const view = new DataView(out.buffer);
  let pos = 0;
  for (const chunk of chunks) {
    view.setUint32(pos, chunk.offset, true);
    view.setUint32(pos + 4, chunk.length, true);
    pos += 8;
    for (let k = 0; k < chunk.length; k++) {
      out[pos + k] = prev[chunk.offset + k] ^ next[chunk.offset + k];
    }
    pos += chunk.length;
  }
  return out;
}

/**
 * 対称スパース XOR 差分を target へ直接適用する (prev→next / next→prev 両用)。
 */
export function applySparseXorDeltaInPlace(target: Uint8Array, delta: Uint8Array): void {
  const view = new DataView(delta.buffer, delta.byteOffset, delta.byteLength);
  let pos = 0;
  while (pos + 8 <= delta.length) {
    const offset = view.getUint32(pos, true);
    const length = view.getUint32(pos + 4, true);
    pos += 8;
    for (let k = 0; k < length; k++) {
      target[offset + k] ^= delta[pos + k];
    }
    pos += length;
  }
}

/**
 * 実行中マシンのスナップショットをスパース XOR 差分でリング保持し、
 * 低メモリ負荷で高速な巻き戻し・早送りステップを提供する。
 */
export class RewindHistory {
  private readonly entries: HistoryEntry[] = [];
  private cursorCoreBytes: Uint8Array | null = null;
  private scratchCoreBytes: Uint8Array | null = null;
  private cursor = -1;
  private framesSinceLastCapture = 0;
  private intervalFramesValue = 5;
  private maxDurationSecondsValue = 60;
  private enabledValue = true;

  get enabled(): boolean {
    return this.enabledValue;
  }

  set enabled(value: boolean) {
    if (this.enabledValue === value) {
      return;
    }
    this.enabledValue = value;
    if (!value) {
      this.clear();
    }
  }

  get intervalFrames(): number {
    return this.intervalFramesValue;
  }

  set intervalFrames(value: number) {
    this.intervalFramesValue = Math.min(30, Math.max(1, Math.round(value)));
    this.trimToLimit();
  }

  get maxDurationSeconds(): number {
    return this.maxDurationSecondsValue;
  }

  set maxDurationSeconds(value: number) {
    this.maxDurationSecondsValue = Math.min(300, Math.max(5, Math.round(value)));
    this.trimToLimit();
  }

  get maxEntries(): number {
    return Math.max(
      2,
      Math.ceil((this.maxDurationSecondsValue * HardwareConstants.FramesPerSecond) / this.intervalFramesValue) +
        1,
    );
  }

  get count(): number {
    return this.entries.length;
  }

  get currentIndex(): number {
    return this.cursor;
  }

  get canStepBackward(): boolean {
    return this.cursor > 0;
  }

  get canStepForward(): boolean {
    return this.cursor >= 0 && this.cursor < this.entries.length - 1;
  }

  get currentFrameCount(): number {
    return this.cursor >= 0 ? this.entries[this.cursor].frameCount : 0;
  }

  get latestFrameCount(): number {
    return this.entries.length > 0 ? this.entries[this.entries.length - 1].frameCount : 0;
  }

  get estimatedMemoryBytes(): number {
    let total = (this.cursorCoreBytes?.length ?? 0) + (this.scratchCoreBytes?.length ?? 0);
    for (const entry of this.entries) {
      total += entry.sparseXorDelta.length;
    }
    return total;
  }

  clear(): void {
    this.entries.length = 0;
    this.cursor = -1;
    this.framesSinceLastCapture = 0;
    this.cursorCoreBytes = null;
    this.scratchCoreBytes = null;
  }

  resetToCurrent(machine: Mz1500Machine): void {
    this.clear();
    if (this.enabledValue) {
      this.captureSnapshot(machine);
    }
  }

  onFrameExecuted(machine: Mz1500Machine): void {
    if (!this.enabledValue) {
      return;
    }

    // 巻き戻し地点から通常再生を再開したら未来側の分岐を破棄する
    if (this.cursor >= 0 && this.cursor < this.entries.length - 1) {
      this.entries.splice(this.cursor + 1);
      this.framesSinceLastCapture = 0;
    }

    if (this.entries.length === 0) {
      this.captureSnapshot(machine);
      this.framesSinceLastCapture = 0;
      return;
    }

    this.framesSinceLastCapture++;
    if (this.framesSinceLastCapture >= this.intervalFramesValue) {
      this.framesSinceLastCapture = 0;
      this.captureSnapshot(machine);
    }
  }

  stepBackward(machine: Mz1500Machine): boolean {
    if (!this.canStepBackward || !this.cursorCoreBytes) {
      return false;
    }
    const currentDelta = this.entries[this.cursor].sparseXorDelta;
    applySparseXorDeltaInPlace(this.cursorCoreBytes, currentDelta);
    this.cursor--;
    this.restoreCursorEntry(machine);
    this.framesSinceLastCapture = 0;
    return true;
  }

  stepForward(machine: Mz1500Machine): boolean {
    if (!this.canStepForward || !this.cursorCoreBytes) {
      return false;
    }
    const nextDelta = this.entries[this.cursor + 1].sparseXorDelta;
    applySparseXorDeltaInPlace(this.cursorCoreBytes, nextDelta);
    this.cursor++;
    this.restoreCursorEntry(machine);
    this.framesSinceLastCapture = 0;
    return true;
  }

  private captureSnapshot(machine: Mz1500Machine): void {
    if (!this.scratchCoreBytes) {
      this.scratchCoreBytes = new Uint8Array(CoreMemoryBlockSize);
    }
    captureCoreMemory(machine, this.scratchCoreBytes);

    const delta =
      this.cursorCoreBytes !== null
        ? computeSparseXorDelta(this.cursorCoreBytes, this.scratchCoreBytes)
        : new Uint8Array(0);

    if (!this.cursorCoreBytes) {
      this.cursorCoreBytes = new Uint8Array(CoreMemoryBlockSize);
    }
    this.cursorCoreBytes.set(this.scratchCoreBytes);

    this.entries.push({
      sparseXorDelta: delta,
      devices: captureDeviceState(machine),
      media: this.captureOrReuseMedia(machine),
      frameCount: machine.frameCount,
    });
    this.cursor = this.entries.length - 1;
    this.trimToLimit();
  }

  private captureOrReuseMedia(machine: Mz1500Machine): MachineMediaSnapshot {
    const prev = this.cursor >= 0 ? this.entries[this.cursor].media : null;
    if (prev && !this.hasMediaChangedSince(machine, prev)) {
      return prev;
    }
    return captureMediaSnapshot(machine);
  }

  private hasMediaChangedSince(machine: Mz1500Machine, prev: MachineMediaSnapshot): boolean {
    if (machine.quickDisk.isInserted !== prev.qdInserted) {
      return true;
    }
    if (machine.quickDisk.isInserted && machine.quickDisk.image.modified) {
      return true;
    }
    if ((machine.dataRecorder.tapeLength > 0) !== Boolean(prev.tape)) {
      return true;
    }
    if (prev.tape && machine.dataRecorder.fileName !== prev.tape.fileName) {
      return true;
    }
    for (let d = 0; d < 2; d++) {
      const disk = machine.floppyController.getDisk(d);
      const prevDisk = prev.floppy[d];
      if (disk.inserted !== Boolean(prevDisk)) {
        return true;
      }
      if (prevDisk && (disk.fileName !== prevDisk.fileName || disk.changed || disk.writeProtected !== prevDisk.writeProtected)) {
        return true;
      }
    }
    return false;
  }

  private restoreCursorEntry(machine: Mz1500Machine): void {
    if (!this.cursorCoreBytes) {
      return;
    }
    const entry = this.entries[this.cursor];
    restoreMediaSnapshot(machine, entry.media);
    restoreCoreMemory(machine, this.cursorCoreBytes);
    restoreDeviceState(machine, entry.devices);
  }

  private trimToLimit(): void {
    const limit = this.maxEntries;
    if (this.entries.length <= limit) {
      return;
    }
    const excess = this.entries.length - limit;
    this.entries.splice(0, excess);
    this.cursor = Math.max(0, this.cursor - excess);
    if (this.entries.length > 0) {
      this.entries[0].sparseXorDelta = new Uint8Array(0);
    }
  }
}
