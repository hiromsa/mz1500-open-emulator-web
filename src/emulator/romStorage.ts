import type { RomSet } from '../core/machine/Mz1500Machine';

export type RomSlot = 'ipl' | 'ext' | 'font';

export interface StoredRomEntry {
  slot: RomSlot;
  fileName: string;
  size: number;
  data: Uint8Array;
  updatedAt: number;
}

export interface RomPreferenceState {
  useCustom: Record<RomSlot, boolean>;
}

export interface RomCatalogSnapshot {
  openRoms: RomSet;
  customRoms: Partial<Record<RomSlot, StoredRomEntry>>;
  useCustom: Record<RomSlot, boolean>;
}

const DbName = 'mz1500-open-emulator-web';
const DbVersion = 1;
const RomStoreName = 'roms';
const PrefStoreName = 'prefs';
const PrefKey = 'rom-preferences';

const DefaultPreferences: RomPreferenceState = {
  useCustom: { ipl: false, ext: false, font: false },
};

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DbName, DbVersion);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RomStoreName)) {
        db.createObjectStore(RomStoreName, { keyPath: 'slot' });
      }
      if (!db.objectStoreNames.contains(PrefStoreName)) {
        db.createObjectStore(PrefStoreName);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB を開けませんでした'));
  });
}

export async function loadCustomRomsFromStorage(): Promise<{
  customRoms: Partial<Record<RomSlot, StoredRomEntry>>;
  useCustom: Record<RomSlot, boolean>;
}> {
  if (!hasIndexedDb()) {
    return {
      customRoms: {},
      useCustom: { ...DefaultPreferences.useCustom },
    };
  }

  let db: IDBDatabase | null = null;
  try {
    db = await openDatabase();
    const tx = db.transaction([RomStoreName, PrefStoreName], 'readonly');
    const romStore = tx.objectStore(RomStoreName);
    const prefStore = tx.objectStore(PrefStoreName);

    const [entries, prefs] = await Promise.all([
      new Promise<StoredRomEntry[]>((resolve, reject) => {
        const req = romStore.getAll();
        req.onsuccess = () => resolve((req.result as StoredRomEntry[]) ?? []);
        req.onerror = () => reject(req.error);
      }),
      new Promise<RomPreferenceState | undefined>((resolve, reject) => {
        const req = prefStore.get(PrefKey);
        req.onsuccess = () => resolve(req.result as RomPreferenceState | undefined);
        req.onerror = () => reject(req.error);
      }),
    ]);

    const customRoms: Partial<Record<RomSlot, StoredRomEntry>> = {};
    for (const item of entries) {
      if (item && (item.slot === 'ipl' || item.slot === 'ext' || item.slot === 'font')) {
        customRoms[item.slot] = {
          ...item,
          data: item.data instanceof Uint8Array ? item.data : new Uint8Array(item.data),
        };
      }
    }

    const useCustom: Record<RomSlot, boolean> = {
      ipl: Boolean(prefs?.useCustom?.ipl && customRoms.ipl),
      ext: Boolean(prefs?.useCustom?.ext && customRoms.ext),
      font: Boolean(prefs?.useCustom?.font && customRoms.font),
    };

    return { customRoms, useCustom };
  } catch {
    return {
      customRoms: {},
      useCustom: { ...DefaultPreferences.useCustom },
    };
  } finally {
    db?.close();
  }
}

export async function saveCustomRomEntry(entry: StoredRomEntry): Promise<void> {
  if (!hasIndexedDb()) {
    return;
  }
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(RomStoreName, 'readwrite');
      tx.objectStore(RomStoreName).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteCustomRomEntry(slot: RomSlot): Promise<void> {
  if (!hasIndexedDb()) {
    return;
  }
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(RomStoreName, 'readwrite');
      tx.objectStore(RomStoreName).delete(slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function saveRomPreferences(useCustom: Record<RomSlot, boolean>): Promise<void> {
  if (!hasIndexedDb()) {
    return;
  }
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PrefStoreName, 'readwrite');
      const payload: RomPreferenceState = { useCustom: { ...useCustom } };
      tx.objectStore(PrefStoreName).put(payload, PrefKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/**
 * ファイル名やサイズから ROM スロット (ipl / ext / font) を推定する。
 */
export function detectRomSlotFromFile(fileName: string, size: number): RomSlot | null {
  const lower = fileName.toLowerCase();
  if (lower.includes('ipl') || lower.includes('1z009') || lower.includes('1z-009')) {
    return 'ipl';
  }
  if (lower.includes('ext') || lower.includes('9z502') || lower.includes('9z-502')) {
    return 'ext';
  }
  if (lower.includes('font') || lower.includes('cg')) {
    return 'font';
  }
  if (size === 6144 || size === 8192) {
    return 'ext';
  }
  if (size === 10240) {
    return 'ipl';
  }
  return null;
}

/**
 * Open ROM とローカル正式 ROM の選択状態から実機へロードする RomSet を組み立てる。
 */
export function resolveEffectiveRomSet(snapshot: RomCatalogSnapshot): RomSet {
  const ipl =
    snapshot.useCustom.ipl && snapshot.customRoms.ipl
      ? snapshot.customRoms.ipl.data
      : snapshot.openRoms.ipl;
  const ext =
    snapshot.useCustom.ext && snapshot.customRoms.ext
      ? snapshot.customRoms.ext.data
      : snapshot.openRoms.ext;
  const font =
    snapshot.useCustom.font && snapshot.customRoms.font
      ? snapshot.customRoms.font.data
      : snapshot.openRoms.font;

  return { ipl, ext, font };
}
