import { useCallback, useRef, useState, type RefObject } from 'react';
import type { WebAudioOutput } from '../audio/WebAudioOutput';
import { Am7jButtons, type Am7jButtonFlags } from '../core/input/Am7jAdapter';
import type { Mz1500Machine } from '../core/machine/Mz1500Machine';
import { RewindHistory } from '../core/state/RewindHistory';
import {
  captureCompleteSaveState,
  decodeSaveStateBinary,
  encodeSaveStateBinary,
  restoreCompleteSaveState,
} from '../core/state/StateSnapshot';
import {
  clearCmosRamInStorage,
  loadCmosRamFromStorage,
  loadHardwarePreferences,
  saveCmosRamToStorage,
  saveHardwarePreferences,
  type HardwarePreferences,
} from '../emulator/machineStorage';
import { triggerBinaryDownload } from '../emulator/mediaUtils';
import {
  deleteSaveSlot,
  listSaveSlotSummaries,
  loadStateFromSlot,
  saveStateToSlot,
  type SaveSlotId,
  type SaveSlotSummary,
} from '../emulator/stateStorage';
import type { GamepadMapping } from '../input/gamepadConfig';
import {
  loadPhysicalGamepadSettings,
  savePhysicalGamepadSettings,
  type HostControlAction,
  type PhysicalGamepadSettings,
} from '../input/physicalGamepadConfig';
import { PhysicalGamepadPoller } from '../input/webGamepad';

export interface RewindUiSnapshot {
  enabled: boolean;
  count: number;
  cursorIndex: number;
  canStepBackward: boolean;
  canStepForward: boolean;
  currentFrame: number;
  memoryBytes: number;
}

function captureCanvasThumbnail(canvas: HTMLCanvasElement | null): string | null {
  if (!canvas) {
    return null;
  }
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function useHardwareAndState(
  machineRef: RefObject<Mz1500Machine | null>,
  audioRef: RefObject<WebAudioOutput | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  renderCanvas: () => void,
  refreshMediaStatus: () => void,
) {
  const [hwPrefs, setHwPrefs] = useState<HardwarePreferences>(loadHardwarePreferences);
  const hwPrefsRef = useRef(hwPrefs);
  hwPrefsRef.current = hwPrefs;

  const [hardwareModalOpen, setHardwareModalOpen] = useState(false);
  const [physicalGamepadModalOpen, setPhysicalGamepadModalOpen] = useState(false);
  const [stateModalOpen, setStateModalOpen] = useState(false);
  const [physicalGamepadSettings, setPhysicalGamepadSettings] = useState<PhysicalGamepadSettings>(
    loadPhysicalGamepadSettings,
  );
  const physicalGamepadSettingsRef = useRef(physicalGamepadSettings);
  physicalGamepadSettingsRef.current = physicalGamepadSettings;
  const [saveSlots, setSaveSlots] = useState<Partial<Record<SaveSlotId, SaveSlotSummary>>>({});
  const [stateFeedback, setStateFeedback] = useState<{
    kind: 'info' | 'error';
    text: string;
  } | null>(null);

  const rewindRef = useRef(new RewindHistory());
  const [rewindUi, setRewindUi] = useState<RewindUiSnapshot>({
    enabled: true,
    count: 0,
    cursorIndex: -1,
    canStepBackward: false,
    canStepForward: false,
    currentFrame: 0,
    memoryBytes: 0,
  });

  const gamepadPollerRef = useRef(new PhysicalGamepadPoller());
  const touchAm7jPort1Ref = useRef<Am7jButtonFlags>(Am7jButtons.None);
  const lastSavedCmosChecksumRef = useRef<number | null>(null);

  const syncRewindUi = useCallback(() => {
    const rw = rewindRef.current;
    setRewindUi({
      enabled: rw.enabled,
      count: rw.count,
      cursorIndex: rw.currentIndex,
      canStepBackward: rw.canStepBackward,
      canStepForward: rw.canStepForward,
      currentFrame: rw.currentFrameCount,
      memoryBytes: rw.estimatedMemoryBytes,
    });
  }, []);

  const applyPrefsToMachine = useCallback(
    (machine: Mz1500Machine, prefs: HardwarePreferences) => {
      machine.setCmosRamEnabled(prefs.cmosRamEnabled);
      machine.setRamFileEnabled(prefs.ramFileEnabled);
      machine.setAm7jEnabled(prefs.am7jEnabled);
    },
    [],
  );

  const initializeHardwareAndState = useCallback(
    async (machine: Mz1500Machine) => {
      applyPrefsToMachine(machine, hwPrefsRef.current);
      const savedCmos = await loadCmosRamFromStorage();
      if (savedCmos && savedCmos.length > 0) {
        machine.cmosRam.loadBytes(savedCmos);
      }
      let sum = 0;
      for (let i = 0; i < machine.cmosRam.memory.length; i++) {
        sum = (sum + machine.cmosRam.memory[i] * ((i & 255) + 1)) | 0;
      }
      lastSavedCmosChecksumRef.current = sum;
      rewindRef.current.resetToCurrent(machine);
      syncRewindUi();
      const slots = await listSaveSlotSummaries();
      setSaveSlots(slots);
    },
    [applyPrefsToMachine, syncRewindUi],
  );

  const updateHwPrefs = useCallback(
    (patch: Partial<HardwarePreferences>) => {
      setHwPrefs((prev) => {
        const next: HardwarePreferences = { ...prev, ...patch };
        saveHardwarePreferences(next);
        const machine = machineRef.current;
        if (machine) {
          applyPrefsToMachine(machine, next);
          if (!next.physicalGamepadEnabled) {
            gamepadPollerRef.current.clear(machine.keyboard);
          }
          if (!next.am7jEnabled) {
            touchAm7jPort1Ref.current = Am7jButtons.None;
            machine.am7j.reset();
          }
        }
        return next;
      });
    },
    [applyPrefsToMachine, machineRef],
  );

  const updatePhysicalGamepadSettings = useCallback(
    (next: PhysicalGamepadSettings) => {
      setPhysicalGamepadSettings(next);
      savePhysicalGamepadSettings(next);
      const machine = machineRef.current;
      if (machine && !next.enabled) {
        gamepadPollerRef.current.clear(machine.keyboard);
      }
    },
    [machineRef],
  );

  const pollPhysicalGamepadFrame = useCallback(
    (
      machine: Mz1500Machine,
      mapping: GamepadMapping,
      modalOpen: boolean,
      onHostAction?: (action: HostControlAction) => void,
    ) => {
      const prefs = hwPrefsRef.current;
      if (modalOpen) {
        gamepadPollerRef.current.clear(machine.keyboard);
        machine.am7j.port1 = Am7jButtons.None;
        machine.am7j.port2 = Am7jButtons.None;
        return;
      }

      const polled = gamepadPollerRef.current.pollSettings({
        settings: physicalGamepadSettingsRef.current,
        virtualPadMapping: mapping,
        am7jEnabled: prefs.am7jEnabled,
        matrix: machine.keyboard,
      });

      if (prefs.am7jEnabled) {
        machine.am7j.port1 = polled.am7jPort1 | touchAm7jPort1Ref.current;
        machine.am7j.port2 = polled.am7jPort2;
      }

      for (const action of polled.hostActions) {
        onHostAction?.(action);
      }
    },
    [],
  );

  const maybePersistCmosRam = useCallback((machine: Mz1500Machine) => {
    if (!machine.cmosRam.enabled) {
      return;
    }
    const mem = machine.cmosRam.memory;
    let sum = 0;
    for (let i = 0; i < mem.length; i++) {
      sum = (sum + mem[i] * ((i & 255) + 1)) | 0;
    }
    if (lastSavedCmosChecksumRef.current !== sum) {
      lastSavedCmosChecksumRef.current = sum;
      void saveCmosRamToStorage(mem);
    }
  }, []);

  const recordRewindFrame = useCallback((machine: Mz1500Machine) => {
    rewindRef.current.onFrameExecuted(machine);
  }, []);

  const resetRewindHistory = useCallback(
    (machine: Mz1500Machine) => {
      rewindRef.current.resetToCurrent(machine);
      syncRewindUi();
    },
    [syncRewindUi],
  );

  const stepRewind = useCallback(
    (direction: 'backward' | 'forward', steps = 1) => {
      const machine = machineRef.current;
      if (!machine) {
        return false;
      }
      let moved = false;
      for (let i = 0; i < steps; i++) {
        const ok =
          direction === 'backward'
            ? rewindRef.current.stepBackward(machine)
            : rewindRef.current.stepForward(machine);
        if (!ok) {
          break;
        }
        moved = true;
      }
      if (moved) {
        audioRef.current?.clear();
        machine.sound.clearOutputBuffer();
        renderCanvas();
        refreshMediaStatus();
        syncRewindUi();
      }
      return moved;
    },
    [audioRef, machineRef, refreshMediaStatus, renderCanvas, syncRewindUi],
  );

  const toggleRewindEnabled = useCallback(
    (enabled: boolean) => {
      const rw = rewindRef.current;
      rw.enabled = enabled;
      if (enabled && machineRef.current) {
        rw.resetToCurrent(machineRef.current);
      }
      syncRewindUi();
    },
    [machineRef, syncRewindUi],
  );

  const openStateModal = useCallback(() => {
    setStateFeedback(null);
    syncRewindUi();
    setStateModalOpen(true);
    void listSaveSlotSummaries().then(setSaveSlots);
  }, [syncRewindUi]);

  const handleSaveSlot = useCallback(
    async (slotId: SaveSlotId) => {
      const machine = machineRef.current;
      if (!machine) {
        return;
      }
      try {
        const snap = captureCompleteSaveState(machine);
        const thumb = captureCanvasThumbnail(canvasRef.current);
        const summary = await saveStateToSlot(slotId, snap, thumb);
        setSaveSlots((prev) => ({ ...prev, [slotId]: summary }));
        setStateFeedback({ kind: 'info', text: `スロットに保存しました (Frame ${snap.frameCount})` });
      } catch (err) {
        setStateFeedback({
          kind: 'error',
          text: `保存エラー: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    },
    [canvasRef, machineRef],
  );

  const handleLoadSlot = useCallback(
    async (slotId: SaveSlotId) => {
      const machine = machineRef.current;
      if (!machine) {
        return;
      }
      try {
        const loaded = await loadStateFromSlot(slotId);
        if (!loaded) {
          setStateFeedback({ kind: 'error', text: '指定されたスロットにデータがありません。' });
          return;
        }
        restoreCompleteSaveState(machine, loaded);
        audioRef.current?.clear();
        machine.sound.clearOutputBuffer();
        renderCanvas();
        refreshMediaStatus();
        rewindRef.current.resetToCurrent(machine);
        syncRewindUi();
        setStateFeedback({
          kind: 'info',
          text: `ステートを復元しました (Frame ${loaded.frameCount})`,
        });
      } catch (err) {
        setStateFeedback({
          kind: 'error',
          text: `復元エラー: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    },
    [audioRef, machineRef, refreshMediaStatus, renderCanvas, syncRewindUi],
  );

  const handleDeleteSlot = useCallback(async (slotId: SaveSlotId) => {
    await deleteSaveSlot(slotId);
    setSaveSlots((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  }, []);

  const handleExportStateFile = useCallback(() => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    const snap = captureCompleteSaveState(machine);
    const binary = encodeSaveStateBinary(snap);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    triggerBinaryDownload(binary, `mz1500-state-${stamp}.mzstate`);
    setStateFeedback({ kind: 'info', text: 'ステートファイル (.mzstate) を書き出しました。' });
  }, [machineRef]);

  const handleImportStateFile = useCallback(
    async (file: File) => {
      const machine = machineRef.current;
      if (!machine) {
        return;
      }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const loaded = decodeSaveStateBinary(bytes);
        restoreCompleteSaveState(machine, loaded);
        audioRef.current?.clear();
        machine.sound.clearOutputBuffer();
        renderCanvas();
        refreshMediaStatus();
        rewindRef.current.resetToCurrent(machine);
        syncRewindUi();
        setStateFeedback({
          kind: 'info',
          text: `${file.name} を読み込みました (Frame ${loaded.frameCount})`,
        });
      } catch (err) {
        setStateFeedback({
          kind: 'error',
          text: `読込エラー: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    },
    [audioRef, machineRef, refreshMediaStatus, renderCanvas, syncRewindUi],
  );

  const handleClearCmosRam = useCallback(() => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    machine.cmosRam.clear();
    lastSavedCmosChecksumRef.current = null;
    void clearCmosRamInStorage();
  }, [machineRef]);

  const handleDownloadCmosRam = useCallback(() => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    triggerBinaryDownload(machine.cmosRam.memory, 'mz1r12-cmos.bin');
  }, [machineRef]);

  const handleUploadCmosRam = useCallback(
    async (file: File) => {
      const machine = machineRef.current;
      if (!machine) {
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      machine.cmosRam.loadBytes(bytes);
      await saveCmosRamToStorage(machine.cmosRam.memory);
      lastSavedCmosChecksumRef.current = null;
    },
    [machineRef],
  );

  const handleClearRamFile = useCallback(() => {
    machineRef.current?.ramFile.clear();
  }, [machineRef]);

  return {
    hwPrefs,
    hwPrefsRef,
    hardwareModalOpen,
    setHardwareModalOpen,
    physicalGamepadModalOpen,
    setPhysicalGamepadModalOpen,
    physicalGamepadSettings,
    updatePhysicalGamepadSettings,
    stateModalOpen,
    setStateModalOpen,
    saveSlots,
    rewindUi,
    stateFeedback,
    touchAm7jPort1Ref,
    initializeHardwareAndState,
    updateHwPrefs,
    pollPhysicalGamepadFrame,
    maybePersistCmosRam,
    recordRewindFrame,
    resetRewindHistory,
    stepRewind,
    toggleRewindEnabled,
    syncRewindUi,
    openStateModal,
    handleSaveSlot,
    handleLoadSlot,
    handleDeleteSlot,
    handleExportStateFile,
    handleImportStateFile,
    handleClearCmosRam,
    handleDownloadCmosRam,
    handleUploadCmosRam,
    handleClearRamFile,
  };
}
