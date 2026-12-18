import {
  decodeSaveStateBinary,
  encodeSaveStateBinary,
  type CompleteSaveState,
} from '../core/state/StateSnapshot';

export type SaveSlotId = 'slot-1' | 'slot-2' | 'slot-3' | 'slot-4';

export const SaveSlotIds: readonly SaveSlotId[] = ['slot-1', 'slot-2', 'slot-3', 'slot-4'];

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  savedAt: number;
  frameCount: number;
  mediaSummary: string;
  byteLength: number;
  thumbnailDataUrl: string | null;
}

interface StoredStateRecord {
  slotId: SaveSlotId;
  savedAt: number;
  frameCount: number;
  mediaSummary: string;
  byteLength: number;
  thumbnailDataUrl: string | null;
  payload: Uint8Array;
}

const StateDbName = 'mz1500-open-emulator-web-states';
const StateDbVersion = 1;
const StateStoreName = 'slots';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openStateDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(StateDbName, StateDbVersion);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(StateStoreName)) {
        db.createObjectStore(StateStoreName, { keyPath: 'slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('ステート DB を開けませんでした'));
  });
}

export async function listSaveSlotSummaries(): Promise<Partial<Record<SaveSlotId, SaveSlotSummary>>> {
  if (!hasIndexedDb()) {
    return {};
  }
  let db: IDBDatabase | null = null;
  try {
    db = await openStateDb();
    const records = await new Promise<StoredStateRecord[]>((resolve, reject) => {
      const tx = db!.transaction(StateStoreName, 'readonly');
      const req = tx.objectStore(StateStoreName).getAll();
      req.onsuccess = () => resolve((req.result as StoredStateRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    const out: Partial<Record<SaveSlotId, SaveSlotSummary>> = {};
    for (const r of records) {
      if (r && SaveSlotIds.includes(r.slotId)) {
        out[r.slotId] = {
          slotId: r.slotId,
          savedAt: r.savedAt,
          frameCount: r.frameCount,
          mediaSummary: r.mediaSummary,
          byteLength: r.byteLength,
          thumbnailDataUrl: r.thumbnailDataUrl ?? null,
        };
      }
    }
    return out;
  } catch {
    return {};
  } finally {
    db?.close();
  }
}

export async function saveStateToSlot(
  slotId: SaveSlotId,
  snapshot: CompleteSaveState,
  thumbnailDataUrl: string | null,
): Promise<SaveSlotSummary> {
  const payload = encodeSaveStateBinary(snapshot);
  const record: StoredStateRecord = {
    slotId,
    savedAt: snapshot.savedAt,
    frameCount: snapshot.frameCount,
    mediaSummary: snapshot.mediaSummary,
    byteLength: payload.length,
    thumbnailDataUrl,
    payload,
  };
  if (hasIndexedDb()) {
    const db = await openStateDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(StateStoreName, 'readwrite');
        tx.objectStore(StateStoreName).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }
  return {
    slotId,
    savedAt: record.savedAt,
    frameCount: record.frameCount,
    mediaSummary: record.mediaSummary,
    byteLength: record.byteLength,
    thumbnailDataUrl: record.thumbnailDataUrl,
  };
}

export async function loadStateFromSlot(slotId: SaveSlotId): Promise<CompleteSaveState | null> {
  if (!hasIndexedDb()) {
    return null;
  }
  const db = await openStateDb();
  try {
    const rec = await new Promise<StoredStateRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(StateStoreName, 'readonly');
      const req = tx.objectStore(StateStoreName).get(slotId);
      req.onsuccess = () => resolve(req.result as StoredStateRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!rec?.payload) {
      return null;
    }
    const bytes = rec.payload instanceof Uint8Array ? rec.payload : new Uint8Array(rec.payload);
    return decodeSaveStateBinary(bytes);
  } finally {
    db.close();
  }
}

export async function deleteSaveSlot(slotId: SaveSlotId): Promise<void> {
  if (!hasIndexedDb()) {
    return;
  }
  const db = await openStateDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(StateStoreName, 'readwrite');
      tx.objectStore(StateStoreName).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
