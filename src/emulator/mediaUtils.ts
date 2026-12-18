import {
  FloppyMediaType,
  type FloppyBankInfo,
} from '../core/storage/FloppyMediaType';
import type { Mz1500Machine } from '../core/machine/Mz1500Machine';

export interface FloppyDriveSnapshot {
  inserted: boolean;
  fileName: string | null;
  writeProtected: boolean;
  modified: boolean;
  mediaType: FloppyMediaType;
  banks: readonly FloppyBankInfo[];
  currentBank: number;
}

export interface MediaStatusSnapshot {
  qd: {
    inserted: boolean;
    fileName: string | null;
    writeProtected: boolean;
    modified: boolean;
    blockCount: number;
  };
  fdEnabled: boolean;
  fd: [FloppyDriveSnapshot, FloppyDriveSnapshot];
  cmt: {
    inserted: boolean;
    fileName: string | null;
    isPlaying: boolean;
    isRemote: boolean;
    position: number;
    length: number;
    recordedFiles: number;
    recordedBytes: number;
  };
}

export function extractFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot).toLowerCase() : '';
}

export function stripFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

export function formatMediaTypeLabel(mediaType: FloppyMediaType): string {
  switch (mediaType) {
    case FloppyMediaType.Media2D:
      return '2D';
    case FloppyMediaType.Media2DD:
      return '2DD';
    case FloppyMediaType.Media2HD:
      return '2HD';
    case FloppyMediaType.Media144:
      return '1.44MB';
    default:
      return '不明';
  }
}

export function triggerBinaryDownload(bytes: Uint8Array, fileName: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildMediaStatusSnapshot(
  machine: Mz1500Machine,
  driveBanks: readonly [readonly FloppyBankInfo[], readonly FloppyBankInfo[]],
  driveBankIndex: readonly [number, number],
): MediaStatusSnapshot {
  const makeDrive = (drive: 0 | 1): FloppyDriveSnapshot => {
    const disk = machine.floppyController.getDisk(drive);
    return {
      inserted: disk.inserted,
      fileName: disk.fileName,
      writeProtected: disk.writeProtected,
      modified: disk.changed,
      mediaType: disk.mediaType,
      banks: driveBanks[drive],
      currentBank: driveBankIndex[drive],
    };
  };

  return {
    qd: {
      inserted: machine.quickDisk.isInserted,
      fileName: machine.quickDisk.fileName,
      writeProtected: machine.quickDisk.isProtected,
      modified: machine.quickDisk.image.modified,
      blockCount: machine.quickDisk.image.blockCount,
    },
    fdEnabled: machine.floppyEnabled,
    fd: [makeDrive(0), makeDrive(1)],
    cmt: {
      inserted: machine.dataRecorder.tapeLength > 0,
      fileName: machine.dataRecorder.fileName,
      isPlaying: machine.dataRecorder.isPlaying,
      isRemote: machine.dataRecorder.isRemote,
      position: machine.dataRecorder.tapePosition,
      length: machine.dataRecorder.tapeLength,
      recordedFiles: machine.dataRecorder.recordedFileCount,
      recordedBytes: machine.dataRecorder.recordedBytesCount,
    },
  };
}
