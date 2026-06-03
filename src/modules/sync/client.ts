export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

export type SyncEvent =
  | { kind: 'resource'; id: string }
  | { kind: 'collection'; id: string }
  | { kind: 'space'; id: string }
  | { kind: 'space-item'; id: string };

export const SYNC_QUEUE_STORAGE_KEY = 'petlacalli.sync.queue.v1';

export function loadSyncQueue(): SyncEvent[] {
  try {
    const rawValue = window.localStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
    return rawValue ? (JSON.parse(rawValue) as SyncEvent[]) : [];
  } catch {
    return [];
  }
}

export function saveSyncQueue(queue: SyncEvent[]) {
  window.localStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(queue));
}

export function clearLegacySyncQueue() {
  window.localStorage.removeItem(SYNC_QUEUE_STORAGE_KEY);
}
