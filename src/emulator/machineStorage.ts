export type PhysicalGamepadTarget = 'keyboard' | 'am7j' | 'both';

export interface HardwarePreferences {
  cmosRamEnabled: boolean;
  ramFileEnabled: boolean;
  am7jEnabled: boolean;
  am7jTouchPad: boolean;
  physicalGamepadEnabled: boolean;
  physicalGamepadTarget: PhysicalGamepadTarget;
  physicalGamepadDeadzone: number;
}

export const DefaultHardwarePreferences: HardwarePreferences = {
  cmosRamEnabled: true,
  ramFileEnabled: true,
  am7jEnabled: false,
  am7jTouchPad: false,
  physicalGamepadEnabled: true,
  physicalGamepadTarget: 'keyboard',
  physicalGamepadDeadzone: 0.3,
};

const HwPrefStorageKey = 'mz1500.hardware.prefs.v1';
const HwDbName = 'mz1500-open-emulator-web-hw';
const HwDbVersion = 1;
const CmosStoreName = 'cmos';
const CmosKey = 'mz1r12-sram';

export function loadHardwarePreferences(): HardwarePreferences {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DefaultHardwarePreferences };
  }
  try {
    const raw = window.localStorage.getItem(HwPrefStorageKey);
    if (!raw) {
      return { ...DefaultHardwarePreferences };
    }
    const parsed = JSON.parse(raw) as Partial<HardwarePreferences>;
    const deadzone =
      typeof parsed.physicalGamepadDeadzone === 'number' &&
      Number.isFinite(parsed.physicalGamepadDeadzone)
        ? Math.min(0.7, Math.max(0.1, parsed.physicalGamepadDeadzone))
        : DefaultHardwarePreferences.physicalGamepadDeadzone;
    const target: PhysicalGamepadTarget =
      parsed.physicalGamepadTarget === 'am7j' ||
      parsed.physicalGamepadTarget === 'both' ||
      parsed.physicalGamepadTarget === 'keyboard'
        ? parsed.physicalGamepadTarget
        : DefaultHardwarePreferences.physicalGamepadTarget;
    return {
      cmosRamEnabled:
        typeof parsed.cmosRamEnabled === 'boolean'
          ? parsed.cmosRamEnabled
          : DefaultHardwarePreferences.cmosRamEnabled,
      ramFileEnabled:
        typeof parsed.ramFileEnabled === 'boolean'
          ? parsed.ramFileEnabled
          : DefaultHardwarePreferences.ramFileEnabled,
      am7jEnabled:
        typeof parsed.am7jEnabled === 'boolean'
          ? parsed.am7jEnabled
          : DefaultHardwarePreferences.am7jEnabled,
      am7jTouchPad:
        typeof parsed.am7jTouchPad === 'boolean'
          ? parsed.am7jTouchPad
          : DefaultHardwarePreferences.am7jTouchPad,
      physicalGamepadEnabled:
        typeof parsed.physicalGamepadEnabled === 'boolean'
          ? parsed.physicalGamepadEnabled
          : DefaultHardwarePreferences.physicalGamepadEnabled,
      physicalGamepadTarget: target,
      physicalGamepadDeadzone: deadzone,
    };
  } catch {
    return { ...DefaultHardwarePreferences };
  }
}

export function saveHardwarePreferences(prefs: HardwarePreferences): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(HwPrefStorageKey, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

function openHwDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(HwDbName, HwDbVersion);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CmosStoreName)) {
        db.createObjectStore(CmosStoreName);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Hardware DB open error'));
  });
}

export async function loadCmosRamFromStorage(): Promise<Uint8Array | null> {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  let db: IDBDatabase | null = null;
  try {
    db = await openHwDatabase();
    return await new Promise<Uint8Array | null>((resolve, reject) => {
      const tx = db!.transaction(CmosStoreName, 'readonly');
      const req = tx.objectStore(CmosStoreName).get(CmosKey);
      req.onsuccess = () => {
        const res = req.result;
        if (!res) {
          resolve(null);
          return;
        }
        resolve(res instanceof Uint8Array ? res : new Uint8Array(res as ArrayBuffer));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function saveCmosRamToStorage(data: Uint8Array): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return;
  }
  const db = await openHwDatabase();
  try {
    const copy = new Uint8Array(data);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CmosStoreName, 'readwrite');
      tx.objectStore(CmosStoreName).put(copy, CmosKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function clearCmosRamInStorage(): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return;
  }
  const db = await openHwDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CmosStoreName, 'readwrite');
      tx.objectStore(CmosStoreName).delete(CmosKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
