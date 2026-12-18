import { useCallback, useRef, useState, type DragEvent, type RefObject } from 'react';
import type { WebAudioOutput } from '../audio/WebAudioOutput';
import type { MediaTab } from '../components/MediaModal';
import type { MztDropTarget, PendingMztDrop } from '../components/MztDropDialog';
import type { Mz1500Machine } from '../core/machine/Mz1500Machine';
import { convertMztOrQdfToBootableD88 } from '../core/storage/BootableD88Converter';
import { FloppyDiskImage } from '../core/storage/FloppyDiskImage';
import { FloppyMediaType, type FloppyBankInfo } from '../core/storage/FloppyMediaType';
import { QuickDiskImage } from '../core/storage/QuickDiskImage';
import {
  buildMediaStatusSnapshot,
  extractFileExtension,
  stripFileExtension,
  triggerBinaryDownload,
  type MediaStatusSnapshot,
} from '../emulator/mediaUtils';
import type { RomCatalogSnapshot } from '../emulator/romStorage';

const EmptyMediaStatus: MediaStatusSnapshot = {
  qd: { inserted: false, fileName: null, writeProtected: false, modified: false, blockCount: 0 },
  fdEnabled: true,
  fd: [
    {
      inserted: false,
      fileName: null,
      writeProtected: false,
      modified: false,
      mediaType: FloppyMediaType.Media2DD,
      banks: [],
      currentBank: 0,
    },
    {
      inserted: false,
      fileName: null,
      writeProtected: false,
      modified: false,
      mediaType: FloppyMediaType.Media2DD,
      banks: [],
      currentBank: 0,
    },
  ],
  cmt: {
    inserted: false,
    fileName: null,
    isPlaying: false,
    isRemote: false,
    position: 0,
    length: 0,
    recordedFiles: 0,
    recordedBytes: 0,
  },
};

export function useMediaController(
  machineRef: RefObject<Mz1500Machine | null>,
  audioRef: RefObject<WebAudioOutput | null>,
  romCatalog: RomCatalogSnapshot | null,
  renderCanvas: () => void,
) {
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaModalTab, setMediaModalTab] = useState<MediaTab>('qd');
  const [mediaStatus, setMediaStatus] = useState<MediaStatusSnapshot>(EmptyMediaStatus);
  const [mediaAccessActive, setMediaAccessActive] = useState(false);
  const [mediaFeedback, setMediaFeedback] = useState<{
    kind: 'info' | 'error';
    text: string;
  } | null>(null);
  const [tapeTurbo, setTapeTurbo] = useState(true);
  const [tapeVolume, setTapeVolume] = useState(1.0);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [pendingMztDrop, setPendingMztDrop] = useState<PendingMztDrop | null>(null);

  const driveRawBuffersRef = useRef<[Uint8Array | null, Uint8Array | null]>([null, null]);
  const driveBanksRef = useRef<[readonly FloppyBankInfo[], readonly FloppyBankInfo[]]>([[], []]);
  const driveBankIdxRef = useRef<[number, number]>([0, 0]);

  const tapeTurboRef = useRef(tapeTurbo);
  tapeTurboRef.current = tapeTurbo;

  const mediaModalOpenRef = useRef(mediaModalOpen);
  mediaModalOpenRef.current = mediaModalOpen;

  const refreshMediaStatus = useCallback(() => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    setMediaStatus(
      buildMediaStatusSnapshot(machine, driveBanksRef.current, driveBankIdxRef.current),
    );
  }, [machineRef]);

  const pollMediaActivity = useCallback(() => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    const qdAccess = machine.quickDisk.readAccessLamp();
    const fd0Access = machine.floppyController.readAccessLamp(0);
    const fd1Access = machine.floppyController.readAccessLamp(1);
    const cmtAccess = machine.dataRecorder.isRemote && machine.dataRecorder.isPlaying;
    setMediaAccessActive(qdAccess || fd0Access || fd1Access || cmtAccess);
    if (mediaModalOpenRef.current) {
      setMediaStatus(
        buildMediaStatusSnapshot(machine, driveBanksRef.current, driveBankIdxRef.current),
      );
    }
  }, [machineRef]);

  const openMediaModal = (tab?: MediaTab) => {
    if (tab) {
      setMediaModalTab(tab);
    }
    setMediaFeedback(null);
    refreshMediaStatus();
    setMediaModalOpen(true);
  };

  const resetAndAutoBoot = (keys: readonly number[], delayFrames: number, pressFrames: number) => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    machine.reset();
    machine.autoKey.typeKeys(keys, delayFrames, pressFrames);
    audioRef.current?.clear();
    renderCanvas();
  };

  // --- Quick Disk ---
  const insertQuickDiskBytes = (bytes: Uint8Array, fileName: string) => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    const ext = extractFileExtension(fileName);
    machine.quickDisk.openDisk(bytes, ext !== '.qdf', fileName);
    refreshMediaStatus();
    setMediaFeedback({ kind: 'info', text: `Quick Disk に ${fileName} を挿入しました。` });
  };

  const handleInsertQuickDiskFile = async (file: File) => {
    try {
      insertQuickDiskBytes(new Uint8Array(await file.arrayBuffer()), file.name);
    } catch (err: unknown) {
      setMediaFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Quick Disk 読み込みに失敗しました。',
      });
    }
  };

  const handleCreateBlankQuickDisk = () => {
    insertQuickDiskBytes(QuickDiskImage.createBlankQdfBytes(), 'BLANK.qdf');
  };

  const handleEjectQuickDisk = () => {
    machineRef.current?.quickDisk.closeDisk();
    refreshMediaStatus();
    setMediaFeedback({ kind: 'info', text: 'Quick Disk を取り出しました。' });
  };

  const handleToggleQuickDiskProtect = (protect: boolean) => {
    machineRef.current?.quickDisk.setProtected(protect);
    refreshMediaStatus();
  };

  const handleDownloadQuickDiskQdf = () => {
    const qd = machineRef.current?.quickDisk;
    if (!qd || !qd.isInserted) {
      return;
    }
    triggerBinaryDownload(qd.exportQdfBytes(), `${stripFileExtension(qd.fileName || 'quickdisk')}.qdf`);
  };

  const handleDownloadQuickDiskMzt = () => {
    const qd = machineRef.current?.quickDisk;
    if (!qd || !qd.isInserted) {
      return;
    }
    const mzt = qd.exportMztBytes();
    if (mzt.length === 0) {
      setMediaFeedback({ kind: 'error', text: '.mzt エクスポート可能なプログラムがありません。' });
      return;
    }
    triggerBinaryDownload(mzt, `${stripFileExtension(qd.fileName || 'quickdisk')}.mzt`);
  };

  const handleBootQuickDisk = () => {
    if (!machineRef.current?.quickDisk.isInserted) {
      return;
    }
    resetAndAutoBoot([0x51], 10, 12); // 'Q'
    setMediaModalOpen(false);
  };

  // --- Floppy Disk ---
  const handleToggleFloppyEnabled = (enabled: boolean) => {
    machineRef.current?.setFloppyEnabled(enabled);
    refreshMediaStatus();
  };

  const openFloppyBuffer = (
    drive: 0 | 1,
    bytes: Uint8Array,
    extension: string,
    bank: number,
    fileName: string,
  ): boolean => {
    const machine = machineRef.current;
    if (!machine) {
      return false;
    }
    const isD88 = extension === '.d88' || extension === '.d77';
    const banks = isD88 ? FloppyDiskImage.getBanks(bytes) : [];
    const safeBank = banks.length > 0 ? Math.max(0, Math.min(bank, banks.length - 1)) : 0;
    const opened = machine.floppyController.openDisk(drive, bytes, extension, safeBank, fileName);
    if (!opened) {
      setMediaFeedback({ kind: 'error', text: `FD${drive + 1} で開けない形式です: ${fileName}` });
      return false;
    }
    driveRawBuffersRef.current[drive] = isD88 ? bytes : null;
    driveBanksRef.current[drive] = banks;
    driveBankIdxRef.current[drive] = safeBank;
    refreshMediaStatus();
    setMediaFeedback({ kind: 'info', text: `FD${drive + 1} に ${fileName} を挿入しました。` });
    return true;
  };

  const handleInsertFloppyFile = async (drive: 0 | 1, file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      openFloppyBuffer(drive, bytes, extractFileExtension(file.name) || '.d88', 0, file.name);
    } catch (err: unknown) {
      setMediaFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'フロッピー読み込みに失敗しました。',
      });
    }
  };

  const handleSelectFloppyBank = (drive: 0 | 1, bankIndex: number) => {
    const raw = driveRawBuffersRef.current[drive];
    const currentName =
      machineRef.current?.floppyController.getDisk(drive).fileName ?? `FD${drive + 1}.d88`;
    if (!raw) {
      return;
    }
    openFloppyBuffer(drive, raw, extractFileExtension(currentName) || '.d88', bankIndex, currentName);
  };

  const handleCreateBlankFloppy = (drive: 0 | 1, mediaType: FloppyMediaType) => {
    const label = mediaType === FloppyMediaType.Media2D ? 'BLANK_2D' : 'BLANK_2DD';
    openFloppyBuffer(
      drive,
      FloppyDiskImage.createBlankD88Bytes(mediaType, label),
      '.d88',
      0,
      `${label}.d88`,
    );
  };

  const handleEjectFloppy = (drive: 0 | 1) => {
    machineRef.current?.floppyController.closeDisk(drive);
    driveRawBuffersRef.current[drive] = null;
    driveBanksRef.current[drive] = [];
    driveBankIdxRef.current[drive] = 0;
    refreshMediaStatus();
    setMediaFeedback({ kind: 'info', text: `FD${drive + 1} を取り出しました。` });
  };

  const handleToggleFloppyProtect = (drive: 0 | 1, protect: boolean) => {
    machineRef.current?.floppyController.setDiskProtected(drive, protect);
    refreshMediaStatus();
  };

  const handleDownloadFloppyD88 = (drive: 0 | 1) => {
    const disk = machineRef.current?.floppyController.getDisk(drive);
    if (!disk || !disk.inserted) {
      return;
    }
    triggerBinaryDownload(disk.toD88Bytes(), `${stripFileExtension(disk.fileName || `fd${drive + 1}`)}.d88`);
  };

  const handleConvertToBootableD88 = async (drive: 0 | 1, file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ext = extractFileExtension(file.name);
      const result = convertMztOrQdfToBootableD88(bytes, ext, stripFileExtension(file.name));
      if (!result.success || !result.d88Bytes) {
        setMediaFeedback({ kind: 'error', text: result.message });
        return;
      }
      const outName = `${stripFileExtension(file.name)}.d88`;
      if (openFloppyBuffer(drive, result.d88Bytes, '.d88', 0, outName)) {
        setMediaFeedback({ kind: 'info', text: `${result.message} (FD${drive + 1} に挿入済み)` });
      }
    } catch (err: unknown) {
      setMediaFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Bootable D88 変換に失敗しました。',
      });
    }
  };

  const handleBootFloppy = () => {
    const machine = machineRef.current;
    if (!machine || !machine.floppyEnabled || !machine.floppyController.isDiskInserted(0)) {
      return;
    }
    resetAndAutoBoot([0x46], 10, 12); // 'F'
    setMediaModalOpen(false);
  };

  // --- Cassette Tape ---
  const handleInsertTapeFile = async (file: File) => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      machine.dataRecorder.openTape(bytes, file.name);
      refreshMediaStatus();
      setMediaFeedback({ kind: 'info', text: `カセットに ${file.name} をセットしました。` });
    } catch (err: unknown) {
      setMediaFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'カセットイメージ読み込みに失敗しました。',
      });
    }
  };

  const handleEjectTape = () => {
    machineRef.current?.dataRecorder.closeTape();
    refreshMediaStatus();
    setMediaFeedback({ kind: 'info', text: 'カセットを取り出しました。' });
  };

  const handleRewindTape = () => {
    machineRef.current?.dataRecorder.rewind();
    refreshMediaStatus();
    setMediaFeedback({ kind: 'info', text: 'カセットを先頭へ巻き戻しました。' });
  };

  const handleDownloadRecordedMzt = () => {
    const dr = machineRef.current?.dataRecorder;
    if (!dr || !dr.hasRecordedData) {
      return;
    }
    triggerBinaryDownload(dr.getRecordedMztBytes(), 'RECORDED.mzt');
  };

  const handleClearRecordedMzt = () => {
    machineRef.current?.dataRecorder.clearRecording();
    refreshMediaStatus();
  };

  const handleTypeBootCommand = (command: 'C' | 'L_CR' | 'Q' | 'F') => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    const keys =
      command === 'C'
        ? [0x43]
        : command === 'L_CR'
          ? [0x4c, 0x0d]
          : command === 'Q'
            ? [0x51]
            : [0x46];
    machine.autoKey.typeKeys(keys, 5);
    setMediaModalOpen(false);
  };

  // --- Drag & Drop + MZT Drop Dialog ---
  const handleStageDragOver = (e: DragEvent<HTMLElement>) => {
    if (e.dataTransfer?.types.includes('Files')) {
      e.preventDefault();
      if (!isDraggingMedia) {
        setIsDraggingMedia(true);
      }
    }
  };

  const handleStageDragLeave = (e: DragEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDraggingMedia(false);
    }
  };

  const handleStageDrop = async (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDraggingMedia(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) {
      return;
    }
    const ext = extractFileExtension(file.name);
    if (ext === '.qdf' || ext === '.q20') {
      await handleInsertQuickDiskFile(file);
      setMediaModalTab('qd');
      setMediaModalOpen(true);
    } else if (ext === '.d88' || ext === '.d77' || ext === '.2d' || ext === '.img' || ext === '.bin') {
      await handleInsertFloppyFile(0, file);
      setMediaModalTab('fd');
      setMediaModalOpen(true);
    } else if (ext === '.mzt' || ext === '.mzf' || ext === '.m12') {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setPendingMztDrop({ fileName: file.name, bytes });
    } else {
      setMediaFeedback({ kind: 'error', text: `未対応のメディア拡張子です: ${file.name}` });
      setMediaModalOpen(true);
    }
  };

  const handleConfirmMztDrop = (target: MztDropTarget, autoBoot: boolean) => {
    const machine = machineRef.current;
    const pending = pendingMztDrop;
    setPendingMztDrop(null);
    if (!machine || !pending) {
      return;
    }

    const useCustomIpl = Boolean(romCatalog?.useCustom.ipl && romCatalog?.customRoms.ipl);

    if (target === 'qd') {
      insertQuickDiskBytes(pending.bytes, pending.fileName);
      if (autoBoot) {
        resetAndAutoBoot([0x51], 10, 12);
      }
      return;
    }

    if (target === 'cmt') {
      machine.dataRecorder.openTape(pending.bytes, pending.fileName);
      refreshMediaStatus();
      setMediaFeedback({ kind: 'info', text: `カセットに ${pending.fileName} をセットしました。` });
      if (autoBoot) {
        resetAndAutoBoot(
          useCustomIpl ? [0x4c, 0x0d] : [0x43],
          useCustomIpl ? 45 : 10,
          useCustomIpl ? 6 : 12,
        );
      }
      return;
    }

    const result = convertMztOrQdfToBootableD88(
      pending.bytes,
      '.mzt',
      stripFileExtension(pending.fileName),
    );
    if (!result.success || !result.d88Bytes) {
      setMediaFeedback({ kind: 'error', text: result.message });
      setMediaModalTab('fd');
      setMediaModalOpen(true);
      return;
    }
    const outName = `${stripFileExtension(pending.fileName)}.d88`;
    if (openFloppyBuffer(0, result.d88Bytes, '.d88', 0, outName) && autoBoot) {
      resetAndAutoBoot([0x46], 10, 12);
    }
  };

  const hasAnyMediaInserted =
    mediaStatus.qd.inserted ||
    mediaStatus.fd[0].inserted ||
    mediaStatus.fd[1].inserted ||
    mediaStatus.cmt.inserted;

  return {
    mediaModalOpen,
    setMediaModalOpen,
    mediaModalTab,
    mediaStatus,
    mediaAccessActive,
    mediaFeedback,
    tapeTurbo,
    setTapeTurbo,
    tapeTurboRef,
    tapeVolume,
    setTapeVolume,
    isDraggingMedia,
    pendingMztDrop,
    setPendingMztDrop,
    hasAnyMediaInserted,
    refreshMediaStatus,
    openMediaModal,
    pollMediaActivity,
    handleInsertQuickDiskFile,
    handleCreateBlankQuickDisk,
    handleEjectQuickDisk,
    handleToggleQuickDiskProtect,
    handleDownloadQuickDiskQdf,
    handleDownloadQuickDiskMzt,
    handleBootQuickDisk,
    handleToggleFloppyEnabled,
    handleInsertFloppyFile,
    handleSelectFloppyBank,
    handleCreateBlankFloppy,
    handleEjectFloppy,
    handleToggleFloppyProtect,
    handleDownloadFloppyD88,
    handleConvertToBootableD88,
    handleBootFloppy,
    handleInsertTapeFile,
    handleEjectTape,
    handleRewindTape,
    handleDownloadRecordedMzt,
    handleClearRecordedMzt,
    handleTypeBootCommand,
    handleStageDragOver,
    handleStageDragLeave,
    handleStageDrop,
    handleConfirmMztDrop,
  };
}
