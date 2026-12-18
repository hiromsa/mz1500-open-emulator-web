import { useCallback, useState, type RefObject } from 'react';
import type { WebAudioOutput } from '../audio/WebAudioOutput';
import type { Mz1500Machine } from '../core/machine/Mz1500Machine';
import {
  deleteCustomRomEntry,
  resolveEffectiveRomSet,
  saveCustomRomEntry,
  saveRomPreferences,
  type RomCatalogSnapshot,
  type RomSlot,
} from '../emulator/romStorage';
import type { HostKeyboardSession } from '../input/keyMap';

export function summarizeRomSource(catalog: RomCatalogSnapshot | null): {
  label: string;
  isCustomAny: boolean;
} {
  if (!catalog) {
    return { label: 'ROM 読み込み中...', isCustomAny: false };
  }
  const slots: RomSlot[] = ['ipl', 'ext', 'font'];
  const customCount = slots.filter(
    (s) => Boolean(catalog.useCustom[s] && catalog.customRoms[s]),
  ).length;
  if (customCount === 0) {
    return { label: 'Open ROM + Open Font', isCustomAny: false };
  }
  if (customCount === 3) {
    return { label: 'ローカル ROM (IPL/EXT/FONT)', isCustomAny: true };
  }
  const names = slots
    .filter((s) => Boolean(catalog.useCustom[s] && catalog.customRoms[s]))
    .map((s) => s.toUpperCase());
  return { label: `カスタム (${names.join('+')}) + Open`, isCustomAny: true };
}

export function useRomCatalog(
  machineRef: RefObject<Mz1500Machine | null>,
  audioRef: RefObject<WebAudioOutput | null>,
  keyboardSessionRef: RefObject<HostKeyboardSession>,
  renderCanvas: () => void,
) {
  const [romCatalog, setRomCatalog] = useState<RomCatalogSnapshot | null>(null);
  const [romModalOpen, setRomModalOpen] = useState(false);

  const applyCatalogToMachine = useCallback(
    (nextCatalog: RomCatalogSnapshot) => {
      const machine = machineRef.current;
      if (!machine) {
        return;
      }
      machine.loadRoms(resolveEffectiveRomSet(nextCatalog));
      machine.reset();
      audioRef.current?.clear();
      keyboardSessionRef.current.clearAll(machine.keyboard);
      renderCanvas();
    },
    [audioRef, keyboardSessionRef, machineRef, renderCanvas],
  );

  const handleUploadRomFiles = async (items: Array<{ slot?: RomSlot; file: File }>) => {
    if (!romCatalog) {
      return;
    }
    const nextCustom = { ...romCatalog.customRoms };
    const nextUseCustom = { ...romCatalog.useCustom };

    for (const item of items) {
      if (!item.slot) {
        continue;
      }
      const bytes = new Uint8Array(await item.file.arrayBuffer());
      const entry = {
        slot: item.slot,
        fileName: item.file.name,
        size: bytes.length,
        data: bytes,
        updatedAt: Date.now(),
      };
      await saveCustomRomEntry(entry);
      nextCustom[item.slot] = entry;
      nextUseCustom[item.slot] = true;
    }

    await saveRomPreferences(nextUseCustom);
    const nextCatalog: RomCatalogSnapshot = {
      ...romCatalog,
      customRoms: nextCustom,
      useCustom: nextUseCustom,
    };
    setRomCatalog(nextCatalog);
    applyCatalogToMachine(nextCatalog);
  };

  const handleToggleSlotCustom = async (slot: RomSlot, useCustom: boolean) => {
    if (!romCatalog) {
      return;
    }
    const canUseCustom = useCustom && Boolean(romCatalog.customRoms[slot]);
    const nextUseCustom = { ...romCatalog.useCustom, [slot]: canUseCustom };
    await saveRomPreferences(nextUseCustom);
    const nextCatalog: RomCatalogSnapshot = {
      ...romCatalog,
      useCustom: nextUseCustom,
    };
    setRomCatalog(nextCatalog);
    applyCatalogToMachine(nextCatalog);
  };

  const handleDeleteCustomSlot = async (slot: RomSlot) => {
    if (!romCatalog) {
      return;
    }
    await deleteCustomRomEntry(slot);
    const nextCustom = { ...romCatalog.customRoms };
    delete nextCustom[slot];
    const nextUseCustom = { ...romCatalog.useCustom, [slot]: false };
    await saveRomPreferences(nextUseCustom);
    const nextCatalog: RomCatalogSnapshot = {
      ...romCatalog,
      customRoms: nextCustom,
      useCustom: nextUseCustom,
    };
    setRomCatalog(nextCatalog);
    applyCatalogToMachine(nextCatalog);
  };

  const handleResetAllToOpen = async () => {
    if (!romCatalog) {
      return;
    }
    const nextUseCustom: Record<RomSlot, boolean> = { ipl: false, ext: false, font: false };
    await saveRomPreferences(nextUseCustom);
    const nextCatalog: RomCatalogSnapshot = {
      ...romCatalog,
      useCustom: nextUseCustom,
    };
    setRomCatalog(nextCatalog);
    applyCatalogToMachine(nextCatalog);
  };

  return {
    romCatalog,
    setRomCatalog,
    romModalOpen,
    setRomModalOpen,
    romSummary: summarizeRomSource(romCatalog),
    handleUploadRomFiles,
    handleToggleSlotCustom,
    handleDeleteCustomSlot,
    handleResetAllToOpen,
  };
}
