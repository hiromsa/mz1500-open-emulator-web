import type { I8253State } from '../io/I8253';
import type { I8255State } from '../io/I8255';
import type { Z80PioState } from '../io/Z80Pio';
import type { Z80SioState } from '../io/Z80Sio';
import { Mz1500Machine } from '../machine/Mz1500Machine';
import { CmosRamBoard } from '../memory/CmosRamBoard';
import { Mz1500Memory } from '../memory/Mz1500Memory';
import { RamFileBoard } from '../memory/RamFileBoard';
import type { Sn76489State } from '../sound/DcsgChip';
import type { Pcm1BitState } from '../sound/Pcm1Bit';
import type { Ym2151State } from '../sound/Ym2151';
import type { DataRecorderState } from '../storage/DataRecorder';
import type { FloppyInterfaceState } from '../storage/FloppyDiskInterface';
import type { Mb8876FdcState } from '../storage/Mb8876Fdc';
import type { QuickDiskState } from '../storage/QuickDisk';
import type { VideoWaitState } from '../video/VideoWaitController';
import type { Z80ProcessorState } from '../z80/Z80Processor';

export const CoreMemoryBlockSize =
  Mz1500Memory.RamSize +
  Mz1500Memory.VramSize +
  Mz1500Memory.PcgRamSize +
  CmosRamBoard.Capacity +
  RamFileBoard.Capacity +
  320 * 200; // frameBuffer = 252,416 bytes fixed

export interface QuickDiskImageSnapshotData {
  buffer: Uint16Array;
  writeIndex: number;
  modified: boolean;
  damagedBlockCount: number;
  lastDamagedBlockOffset: number;
}

export interface FloppyImageSnapshotData {
  fileName: string | null;
  d88Bytes: Uint8Array;
  fileBank: number;
  writeProtected: boolean;
  changed: boolean;
  currentTrack: number;
  currentSide: number;
}

export interface TapeWaveformSnapshotData {
  fileName: string | null;
  waveform: Uint8Array;
}

export interface MachineMediaSnapshot {
  qdInserted: boolean;
  qdImage: QuickDiskImageSnapshotData | null;
  floppy: [FloppyImageSnapshotData | null, FloppyImageSnapshotData | null];
  tape: TapeWaveformSnapshotData | null;
}

export interface MachineDeviceState {
  frameCount: number;
  frameState: ReturnType<Mz1500Machine['getFrameState']>;
  cpu: Z80ProcessorState;
  memoryMeta: {
    banks: number;
    pcgBank: number;
    cmosEnabled: boolean;
    cmosAddressCounter: number;
    ramFileEnabled: boolean;
    ramFileAddressCounter: number;
  };
  am7j: {
    enabled: boolean;
    port1: number;
    port2: number;
  };
  ppi: I8255State;
  pit: I8253State;
  pio: Z80PioState;
  screen: {
    priority: number;
    palette: number[];
  };
  videoWait: VideoWaitState;
  sound: {
    psgLeft: Sn76489State;
    psgRight: Sn76489State;
    beep: Pcm1BitState;
    tapeAudio: Pcm1BitState;
    opmEnabled: boolean;
    opm: Ym2151State;
  };
  storage: {
    qdSio: Z80SioState;
    quickDisk: QuickDiskState;
    dataRecorder: DataRecorderState;
    floppyInterface: FloppyInterfaceState;
    fdc: Mb8876FdcState;
  };
}

export interface CompleteSaveState {
  version: 1;
  savedAt: number;
  frameCount: number;
  mediaSummary: string;
  coreMemory: Uint8Array;
  devices: MachineDeviceState;
  media: MachineMediaSnapshot;
}

export function captureCoreMemory(machine: Mz1500Machine, dest?: Uint8Array): Uint8Array {
  const out = dest && dest.length === CoreMemoryBlockSize ? dest : new Uint8Array(CoreMemoryBlockSize);
  let offset = 0;

  out.set(machine.memory.ram, offset);
  offset += Mz1500Memory.RamSize;

  out.set(machine.memory.vram, offset);
  offset += Mz1500Memory.VramSize;

  out.set(machine.memory.pcgRam, offset);
  offset += Mz1500Memory.PcgRamSize;

  out.set(machine.cmosRam.memory, offset);
  offset += CmosRamBoard.Capacity;

  out.set(machine.ramFile.memory, offset);
  offset += RamFileBoard.Capacity;

  out.set(machine.frameBuffer, offset);
  return out;
}

export function restoreCoreMemory(machine: Mz1500Machine, bytes: Uint8Array): void {
  if (bytes.length !== CoreMemoryBlockSize) {
    throw new Error(`Invalid core memory snapshot size: ${bytes.length}`);
  }
  let offset = 0;

  machine.memory.ram.set(bytes.subarray(offset, offset + Mz1500Memory.RamSize));
  offset += Mz1500Memory.RamSize;

  machine.memory.vram.set(bytes.subarray(offset, offset + Mz1500Memory.VramSize));
  offset += Mz1500Memory.VramSize;

  machine.memory.pcgRam.set(bytes.subarray(offset, offset + Mz1500Memory.PcgRamSize));
  offset += Mz1500Memory.PcgRamSize;

  machine.cmosRam.memory.set(bytes.subarray(offset, offset + CmosRamBoard.Capacity));
  offset += CmosRamBoard.Capacity;

  machine.ramFile.memory.set(bytes.subarray(offset, offset + RamFileBoard.Capacity));
  offset += RamFileBoard.Capacity;

  machine.frameBuffer.set(bytes.subarray(offset, offset + machine.frameBuffer.length));
}

export function captureDeviceState(machine: Mz1500Machine): MachineDeviceState {
  return {
    frameCount: machine.frameCount,
    frameState: machine.getFrameState(),
    cpu: machine.cpu.exportState(),
    memoryMeta: {
      banks: machine.memory.banks,
      pcgBank: machine.memory.pcgBank,
      cmosEnabled: machine.cmosRam.enabled,
      cmosAddressCounter: machine.cmosRam.addressCounter,
      ramFileEnabled: machine.ramFile.enabled,
      ramFileAddressCounter: machine.ramFile.addressCounter,
    },
    am7j: {
      enabled: machine.am7j.enabled,
      port1: machine.am7j.port1,
      port2: machine.am7j.port2,
    },
    ppi: machine.ppi.exportState(),
    pit: machine.pit.exportState(),
    pio: machine.pio.exportState(),
    screen: {
      priority: machine.screen.priority,
      palette: Array.from(machine.screen.palette),
    },
    videoWait: machine.videoWait.exportState(),
    sound: {
      psgLeft: machine.psgLeft.exportState(),
      psgRight: machine.psgRight.exportState(),
      beep: machine.beep.exportState(),
      tapeAudio: machine.tapeAudio.exportState(),
      opmEnabled: machine.opm.enabled,
      opm: machine.opm.exportState(),
    },
    storage: {
      qdSio: machine.qdSio.exportState(),
      quickDisk: machine.quickDisk.exportState(),
      dataRecorder: machine.dataRecorder.exportState(),
      floppyInterface: machine.floppyInterface.exportState(),
      fdc: machine.floppyController.exportState(),
    },
  };
}

export function restoreDeviceState(machine: Mz1500Machine, state: MachineDeviceState): void {
  machine.memory.banks = state.memoryMeta.banks;
  machine.memory.pcgBank = state.memoryMeta.pcgBank;
  machine.cmosRam.enabled = state.memoryMeta.cmosEnabled;
  machine.cmosRam.addressCounter = state.memoryMeta.cmosAddressCounter;
  machine.ramFile.enabled = state.memoryMeta.ramFileEnabled;
  machine.ramFile.addressCounter = state.memoryMeta.ramFileAddressCounter;

  machine.am7j.enabled = state.am7j.enabled;
  machine.am7j.port1 = state.am7j.port1;
  machine.am7j.port2 = state.am7j.port2;

  machine.cpu.importState(state.cpu);
  machine.setFrameState({
    frameCount: state.frameCount,
    ...state.frameState,
  });

  machine.ppi.importState(state.ppi);
  machine.pit.importState(state.pit);
  machine.pio.importState(state.pio);
  machine.screen.priority = state.screen.priority;
  machine.screen.palette.set(state.screen.palette.slice(0, 8));
  machine.videoWait.importState(state.videoWait);

  machine.psgLeft.importState(state.sound.psgLeft);
  machine.psgRight.importState(state.sound.psgRight);
  const tState = machine.cpu.tStatesElapsedSinceReset;
  machine.beep.importState(state.sound.beep, tState);
  machine.tapeAudio.importState(state.sound.tapeAudio, tState);
  machine.setOpmEnabled(state.sound.opmEnabled);
  machine.opm.importState(state.sound.opm);
  machine.sound.syncTimelineToTState(tState);

  machine.qdSio.importState(state.storage.qdSio);
  machine.quickDisk.importState(state.storage.quickDisk);
  machine.dataRecorder.importState(state.storage.dataRecorder);
  machine.floppyInterface.importState(state.storage.floppyInterface);
  machine.floppyController.importState(state.storage.fdc);
}

export function captureMediaSnapshot(machine: Mz1500Machine): MachineMediaSnapshot {
  return {
    qdInserted: machine.quickDisk.isInserted,
    qdImage: machine.quickDisk.isInserted ? machine.quickDisk.image.exportSnapshot() : null,
    floppy: [
      machine.floppyController.getDisk(0).exportSnapshot(),
      machine.floppyController.getDisk(1).exportSnapshot(),
    ],
    tape: machine.dataRecorder.exportWaveformSnapshot(),
  };
}

export function restoreMediaSnapshot(machine: Mz1500Machine, media: MachineMediaSnapshot): void {
  if (media.qdInserted && media.qdImage) {
    machine.quickDisk.image.importSnapshot(media.qdImage);
  } else {
    machine.quickDisk.image.clear();
  }
  machine.floppyController.getDisk(0).importSnapshot(media.floppy[0]);
  machine.floppyController.getDisk(1).importSnapshot(media.floppy[1]);
  machine.dataRecorder.importWaveformSnapshot(media.tape);
}

export function buildSaveMediaSummary(machine: Mz1500Machine): string {
  const parts: string[] = [];
  if (machine.quickDisk.isInserted && machine.quickDisk.fileName) {
    parts.push(`QD: ${machine.quickDisk.fileName}`);
  }
  for (let d = 0; d < 2; d++) {
    const disk = machine.floppyController.getDisk(d);
    if (disk.inserted && disk.fileName) {
      parts.push(`FD${d + 1}: ${disk.fileName}`);
    }
  }
  if (machine.dataRecorder.fileName && machine.dataRecorder.tapeLength > 0) {
    parts.push(`CMT: ${machine.dataRecorder.fileName}`);
  }
  return parts.length > 0 ? parts.join(' / ') : 'メディアなし';
}

export function captureCompleteSaveState(machine: Mz1500Machine): CompleteSaveState {
  return {
    version: 1,
    savedAt: Date.now(),
    frameCount: machine.frameCount,
    mediaSummary: buildSaveMediaSummary(machine),
    coreMemory: captureCoreMemory(machine),
    devices: captureDeviceState(machine),
    media: captureMediaSnapshot(machine),
  };
}

export function restoreCompleteSaveState(
  machine: Mz1500Machine,
  snapshot: CompleteSaveState,
): void {
  restoreMediaSnapshot(machine, snapshot.media);
  restoreCoreMemory(machine, snapshot.coreMemory);
  restoreDeviceState(machine, snapshot.devices);
}

const BinaryMagic = [0x4d, 0x5a, 0x31, 0x35, 0x53, 0x54, 0x57, 0x31] as const; // "MZ15STW1"

/**
 * CompleteSaveState をダウンロード / ファイル保存可能な単一バイナリ (.mzstate) に直列化する。
 */
export function encodeSaveStateBinary(snapshot: CompleteSaveState): Uint8Array {
  const jsonPayload = {
    version: snapshot.version,
    savedAt: snapshot.savedAt,
    frameCount: snapshot.frameCount,
    mediaSummary: snapshot.mediaSummary,
    devices: snapshot.devices,
    qdMeta: snapshot.media.qdImage
      ? {
          writeIndex: snapshot.media.qdImage.writeIndex,
          modified: snapshot.media.qdImage.modified,
          damagedBlockCount: snapshot.media.qdImage.damagedBlockCount,
          lastDamagedBlockOffset: snapshot.media.qdImage.lastDamagedBlockOffset,
        }
      : null,
    fdMeta: snapshot.media.floppy.map((f) =>
      f
        ? {
            fileName: f.fileName,
            fileBank: f.fileBank,
            writeProtected: f.writeProtected,
            changed: f.changed,
            currentTrack: f.currentTrack,
            currentSide: f.currentSide,
            byteLength: f.d88Bytes.length,
          }
        : null,
    ),
    tapeMeta: snapshot.media.tape
      ? {
          fileName: snapshot.media.tape.fileName,
          byteLength: snapshot.media.tape.waveform.length,
        }
      : null,
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(jsonPayload));
  const qdBytes = snapshot.media.qdImage
    ? new Uint8Array(
        snapshot.media.qdImage.buffer.buffer,
        snapshot.media.qdImage.buffer.byteOffset,
        snapshot.media.qdImage.buffer.byteLength,
      )
    : new Uint8Array(0);
  const fd0Bytes = snapshot.media.floppy[0]?.d88Bytes ?? new Uint8Array(0);
  const fd1Bytes = snapshot.media.floppy[1]?.d88Bytes ?? new Uint8Array(0);
  const tapeBytes = snapshot.media.tape?.waveform ?? new Uint8Array(0);

  const totalSize =
    BinaryMagic.length +
    4 + // jsonBytes.length
    4 + // qdBytes.length
    jsonBytes.length +
    snapshot.coreMemory.length +
    qdBytes.length +
    fd0Bytes.length +
    fd1Bytes.length +
    tapeBytes.length;

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  out.set(BinaryMagic, 0);
  view.setUint32(8, jsonBytes.length, true);
  view.setUint32(12, qdBytes.length, true);

  let offset = 16;
  out.set(jsonBytes, offset);
  offset += jsonBytes.length;
  out.set(snapshot.coreMemory, offset);
  offset += snapshot.coreMemory.length;
  out.set(qdBytes, offset);
  offset += qdBytes.length;
  out.set(fd0Bytes, offset);
  offset += fd0Bytes.length;
  out.set(fd1Bytes, offset);
  offset += fd1Bytes.length;
  out.set(tapeBytes, offset);

  return out;
}

export function decodeSaveStateBinary(bytes: Uint8Array): CompleteSaveState {
  if (bytes.length < 16) {
    throw new Error('不正なステートファイルです (サイズ不足)。');
  }
  for (let i = 0; i < BinaryMagic.length; i++) {
    if (bytes[i] !== BinaryMagic[i]) {
      throw new Error('MZ-1500 Web ステートファイル (.mzstate) ではありません。');
    }
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLen = view.getUint32(8, true);
  const qdLen = view.getUint32(12, true);
  let offset = 16;

  if (offset + jsonLen + CoreMemoryBlockSize + qdLen > bytes.length) {
    throw new Error('ステートファイルが破損しています。');
  }

  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(offset, offset + jsonLen))) as {
    version: 1;
    savedAt: number;
    frameCount: number;
    mediaSummary: string;
    devices: MachineDeviceState;
    qdMeta: {
      writeIndex: number;
      modified: boolean;
      damagedBlockCount: number;
      lastDamagedBlockOffset: number;
    } | null;
    fdMeta: Array<{
      fileName: string | null;
      fileBank: number;
      writeProtected: boolean;
      changed: boolean;
      currentTrack: number;
      currentSide: number;
      byteLength: number;
    } | null>;
    tapeMeta: { fileName: string | null; byteLength: number } | null;
  };
  offset += jsonLen;

  const coreMemory = Uint8Array.from(bytes.subarray(offset, offset + CoreMemoryBlockSize));
  offset += CoreMemoryBlockSize;

  let qdImage: QuickDiskImageSnapshotData | null = null;
  if (qdLen > 0 && meta.qdMeta) {
    const qdRaw = bytes.subarray(offset, offset + qdLen);
    const buffer = new Uint16Array(qdLen / 2);
    new Uint8Array(buffer.buffer).set(qdRaw);
    qdImage = {
      buffer,
      writeIndex: meta.qdMeta.writeIndex,
      modified: meta.qdMeta.modified,
      damagedBlockCount: meta.qdMeta.damagedBlockCount,
      lastDamagedBlockOffset: meta.qdMeta.lastDamagedBlockOffset,
    };
  }
  offset += qdLen;

  const floppy: [FloppyImageSnapshotData | null, FloppyImageSnapshotData | null] = [null, null];
  for (let d = 0; d < 2; d++) {
    const fMeta = meta.fdMeta[d];
    if (fMeta && fMeta.byteLength > 0) {
      floppy[d] = {
        fileName: fMeta.fileName,
        d88Bytes: Uint8Array.from(bytes.subarray(offset, offset + fMeta.byteLength)),
        fileBank: fMeta.fileBank,
        writeProtected: fMeta.writeProtected,
        changed: fMeta.changed,
        currentTrack: fMeta.currentTrack,
        currentSide: fMeta.currentSide,
      };
      offset += fMeta.byteLength;
    }
  }

  let tape: TapeWaveformSnapshotData | null = null;
  if (meta.tapeMeta && meta.tapeMeta.byteLength > 0) {
    tape = {
      fileName: meta.tapeMeta.fileName,
      waveform: Uint8Array.from(bytes.subarray(offset, offset + meta.tapeMeta.byteLength)),
    };
  }

  return {
    version: 1,
    savedAt: meta.savedAt,
    frameCount: meta.frameCount,
    mediaSummary: meta.mediaSummary,
    coreMemory,
    devices: meta.devices,
    media: {
      qdInserted: Boolean(qdImage),
      qdImage,
      floppy,
      tape,
    },
  };
}
