'use client';

import {
  listPendingSyncOperations,
  listSyncQueueStats,
  markSyncOperationDone,
  markSyncOperationFailed,
  markSyncOperationProcessing,
  resetFailedSyncOperationsForRetry,
  seedLocalSnapshot,
  seedLocalSpaceItems,
  type LocalSyncQueueDocument,
} from '@/modules/sync/rxdb';
import type { Collection, Resource, Space, SpaceItem, Tag } from '@/types';

export type SyncStatus = 'idle' | 'online' | 'syncing' | 'retrying' | 'offline' | 'conflict' | 'error';

export type SyncEvent =
  | { kind: 'resource'; id: string }
  | { kind: 'collection'; id: string }
  | { kind: 'space'; id: string }
  | { kind: 'space-item'; id: string };

export type SyncRuntimeMeta = {
  status: SyncStatus;
  lastSyncAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
  lastServerTime: string | null;
};

type SyncPullResponse = {
  protocolVersion: number;
  serverTime: string;
  updatedSince: string | null;
  data: {
    resources?: Resource[];
    collections?: Collection[];
    tags?: Tag[];
    spaces?: Space[];
    spaceItems?: SpaceItem[];
    settings?: unknown[];
  };
  counts?: Record<string, number>;
  error?: string;
};

type SyncPushResponse = {
  protocolVersion: number;
  accepted: string[];
  conflicts: Array<{ operationId: string; entityType: string; entityId: string; reason: string }>;
  processedAt: string;
  error?: string;
};

export const SYNC_QUEUE_STORAGE_KEY = 'petlacalli.sync.queue.v1';
export const SYNC_META_STORAGE_KEY = 'petlacalli.sync.meta.v1';
const SYNC_DEVICE_ID_STORAGE_KEY = 'petlacalli.sync.device-id.v1';

const DEFAULT_SYNC_META: SyncRuntimeMeta = {
  status: 'idle',
  lastSyncAt: null,
  lastAttemptAt: null,
  lastError: null,
  pendingCount: 0,
  failedCount: 0,
  conflictCount: 0,
  lastServerTime: null,
};

function canUseBrowserStorage() {
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

function createDeviceId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `device-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function queuePayloadToSyncPayload(operation: LocalSyncQueueDocument) {
  if (!operation.payload) return null;
  try {
    return JSON.parse(operation.payload) as Record<string, unknown>;
  } catch {
    return { raw: operation.payload };
  }
}

function normalizeError(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Unknown sync error';
}

export function getSyncDeviceId() {
  if (!canUseBrowserStorage()) return 'server-render-device';

  const existing = window.localStorage.getItem(SYNC_DEVICE_ID_STORAGE_KEY);
  if (existing) return existing;

  const next = createDeviceId();
  window.localStorage.setItem(SYNC_DEVICE_ID_STORAGE_KEY, next);
  return next;
}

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

export function loadSyncMeta(): SyncRuntimeMeta {
  if (!canUseBrowserStorage()) return DEFAULT_SYNC_META;

  try {
    const rawValue = window.localStorage.getItem(SYNC_META_STORAGE_KEY);
    if (!rawValue) return DEFAULT_SYNC_META;
    return { ...DEFAULT_SYNC_META, ...(JSON.parse(rawValue) as Partial<SyncRuntimeMeta>) };
  } catch {
    return DEFAULT_SYNC_META;
  }
}

export function saveSyncMeta(meta: SyncRuntimeMeta) {
  if (!canUseBrowserStorage()) return meta;
  window.localStorage.setItem(SYNC_META_STORAGE_KEY, JSON.stringify(meta));
  return meta;
}

export async function getLocalSyncMeta(status: SyncStatus = loadSyncMeta().status): Promise<SyncRuntimeMeta> {
  const stats = await listSyncQueueStats();
  const previous = loadSyncMeta();
  return saveSyncMeta({
    ...previous,
    status,
    pendingCount: stats.pending,
    failedCount: stats.failed,
  });
}

async function pullRemoteSnapshot(updatedSince: string | null) {
  const query = updatedSince ? `?updatedSince=${encodeURIComponent(updatedSince)}` : '';
  const response = await fetch(`/api/sync/pull${query}`, { cache: 'no-store' });
  const payload = (await response.json().catch(() => ({}))) as SyncPullResponse;

  if (!response.ok || payload.error) {
    throw new Error(payload.error || `Sync pull failed with HTTP ${response.status}`);
  }

  const data = payload.data || {};

  await seedLocalSnapshot({
    resources: data.resources || [],
    collections: data.collections || [],
    tags: data.tags || [],
    spaces: data.spaces || [],
  });
  await seedLocalSpaceItems(data.spaceItems || []);

  return payload;
}

async function pushPendingOperations() {
  await resetFailedSyncOperationsForRetry();
  const operations = await listPendingSyncOperations(100);
  if (!operations.length) {
    return { accepted: 0, conflicts: 0, attempted: 0 };
  }

  for (const operation of operations) {
    await markSyncOperationProcessing(operation.id);
  }

  const response = await fetch('/api/sync/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceId: getSyncDeviceId(),
      events: operations.map((operation) => ({
        operationId: operation.id,
        entityType: operation.entityType,
        entityId: operation.entityId,
        operation: operation.operation,
        version: operation.version,
        updatedAt: operation.updatedAt,
        payload: queuePayloadToSyncPayload(operation),
      })),
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as SyncPushResponse;

  if (!response.ok || payload.error) {
    const message = payload.error || `Sync push failed with HTTP ${response.status}`;
    await Promise.all(operations.map((operation) => markSyncOperationFailed(operation.id, message)));
    throw new Error(message);
  }

  const accepted = new Set(payload.accepted || []);
  const conflicts = new Map((payload.conflicts || []).map((conflict) => [conflict.operationId, conflict.reason]));

  await Promise.all(
    operations.map((operation) => {
      if (accepted.has(operation.id)) return markSyncOperationDone(operation.id);
      return markSyncOperationFailed(operation.id, conflicts.get(operation.id) || 'not-accepted-by-server');
    })
  );

  return {
    accepted: accepted.size,
    conflicts: conflicts.size,
    attempted: operations.length,
  };
}

async function sendSyncTelemetry(meta: SyncRuntimeMeta, extra: { attempted: number; accepted: number }) {
  await fetch('/api/telemetry/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...meta,
      attempted: extra.attempted,
      accepted: extra.accepted,
      deviceId: getSyncDeviceId(),
      ts: new Date().toISOString(),
    }),
  }).catch(() => undefined);
}

export async function runSyncCycle(options: { forceFullPull?: boolean } = {}): Promise<SyncRuntimeMeta> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return saveSyncMeta({ ...loadSyncMeta(), status: 'offline', lastAttemptAt: new Date().toISOString() });
  }

  const startedAt = new Date().toISOString();
  const previous = loadSyncMeta();
  const queueBefore = await listSyncQueueStats();
  const status: SyncStatus = queueBefore.pending > 0 || queueBefore.failed > 0 ? 'retrying' : 'syncing';
  saveSyncMeta({
    ...previous,
    status,
    lastAttemptAt: startedAt,
    pendingCount: queueBefore.pending,
    failedCount: queueBefore.failed,
    lastError: null,
  });

  try {
    const pushed = await pushPendingOperations();
    const pulled = await pullRemoteSnapshot(options.forceFullPull ? null : previous.lastSyncAt);
    const queueAfter = await listSyncQueueStats();
    const nextMeta = saveSyncMeta({
      status: pushed.conflicts > 0 ? 'conflict' : 'online',
      lastSyncAt: pulled.serverTime || new Date().toISOString(),
      lastAttemptAt: startedAt,
      lastError: null,
      pendingCount: queueAfter.pending,
      failedCount: queueAfter.failed,
      conflictCount: pushed.conflicts,
      lastServerTime: pulled.serverTime || null,
    });

    void sendSyncTelemetry(nextMeta, { attempted: pushed.attempted, accepted: pushed.accepted });
    return nextMeta;
  } catch (error) {
    const queueAfter = await listSyncQueueStats().catch(() => ({ pending: 0, processing: 0, failed: 0, total: 0 }));
    const nextMeta = saveSyncMeta({
      ...previous,
      status: 'error',
      lastAttemptAt: startedAt,
      lastError: normalizeError(error),
      pendingCount: queueAfter.pending,
      failedCount: queueAfter.failed,
      conflictCount: previous.conflictCount,
    });
    void sendSyncTelemetry(nextMeta, { attempted: queueBefore.pending, accepted: 0 });
    return nextMeta;
  }
}
