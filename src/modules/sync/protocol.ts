'use client';

export type SyncEntityType = 'resource' | 'collection' | 'tag' | 'space' | 'space-item' | 'settings';

export interface SyncEnvelope<TPayload = unknown> {
  operationId: string;
  entityType: SyncEntityType;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  deviceId: string;
  version: number;
  updatedAt: string;
  payload: TPayload | null;
}

export interface ConflictInput<TPayload = Record<string, unknown>> {
  local: SyncEnvelope<TPayload>;
  remote: SyncEnvelope<TPayload>;
}

export interface ConflictResult<TPayload = Record<string, unknown>> {
  winner: 'local' | 'remote';
  resolved: SyncEnvelope<TPayload>;
  reason: 'higher-version' | 'newer-updated-at' | 'device-id-tie-breaker';
}

function compareIsoDate(a: string, b: string) {
  const aValue = Date.parse(a);
  const bValue = Date.parse(b);
  if (Number.isNaN(aValue) || Number.isNaN(bValue)) {
    return 0;
  }
  return aValue - bValue;
}

export function resolveConflict<TPayload = Record<string, unknown>>(
  input: ConflictInput<TPayload>
): ConflictResult<TPayload> {
  const { local, remote } = input;

  if (local.version !== remote.version) {
    return local.version > remote.version
      ? { winner: 'local', resolved: local, reason: 'higher-version' }
      : { winner: 'remote', resolved: remote, reason: 'higher-version' };
  }

  const updatedAtDiff = compareIsoDate(local.updatedAt, remote.updatedAt);
  if (updatedAtDiff !== 0) {
    return updatedAtDiff > 0
      ? { winner: 'local', resolved: local, reason: 'newer-updated-at' }
      : { winner: 'remote', resolved: remote, reason: 'newer-updated-at' };
  }

  return local.deviceId >= remote.deviceId
    ? { winner: 'local', resolved: local, reason: 'device-id-tie-breaker' }
    : { winner: 'remote', resolved: remote, reason: 'device-id-tie-breaker' };
}

export function toSyncEnvelope<TPayload = unknown>(input: {
  operationId: string;
  entityType: SyncEntityType;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  payload: TPayload | null;
  deviceId: string;
  version?: number;
  updatedAt?: string;
}): SyncEnvelope<TPayload> {
  return {
    operationId: input.operationId,
    entityType: input.entityType,
    entityId: input.entityId,
    operation: input.operation,
    payload: input.payload,
    deviceId: input.deviceId,
    version: input.version ?? 1,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
  };
}
