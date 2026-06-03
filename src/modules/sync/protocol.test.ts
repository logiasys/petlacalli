import { describe, expect, test } from 'bun:test';
import { resolveConflict, toSyncEnvelope } from '@/modules/sync/protocol';

describe('sync protocol conflict resolution', () => {
  test('prefers higher version first', () => {
    const local = toSyncEnvelope({
      operationId: 'op-local',
      entityType: 'resource',
      entityId: 'resource-1',
      operation: 'update',
      deviceId: 'device-a',
      version: 3,
      updatedAt: '2026-05-20T10:00:00.000Z',
      payload: { title: 'Local' },
    });
    const remote = toSyncEnvelope({
      operationId: 'op-remote',
      entityType: 'resource',
      entityId: 'resource-1',
      operation: 'update',
      deviceId: 'device-b',
      version: 2,
      updatedAt: '2026-05-20T11:00:00.000Z',
      payload: { title: 'Remote' },
    });

    const result = resolveConflict({ local, remote });

    expect(result.winner).toBe('local');
    expect(result.reason).toBe('higher-version');
    expect(result.resolved.operationId).toBe('op-local');
  });

  test('prefers newer timestamp when version matches', () => {
    const local = toSyncEnvelope({
      operationId: 'op-local',
      entityType: 'space',
      entityId: 'space-1',
      operation: 'update',
      deviceId: 'device-a',
      version: 4,
      updatedAt: '2026-05-20T08:00:00.000Z',
      payload: { name: 'Before' },
    });
    const remote = toSyncEnvelope({
      operationId: 'op-remote',
      entityType: 'space',
      entityId: 'space-1',
      operation: 'update',
      deviceId: 'device-b',
      version: 4,
      updatedAt: '2026-05-20T09:00:00.000Z',
      payload: { name: 'After' },
    });

    const result = resolveConflict({ local, remote });

    expect(result.winner).toBe('remote');
    expect(result.reason).toBe('newer-updated-at');
    expect(result.resolved.operationId).toBe('op-remote');
  });

  test('uses device id as stable tie breaker', () => {
    const local = toSyncEnvelope({
      operationId: 'op-local',
      entityType: 'tag',
      entityId: 'tag-1',
      operation: 'update',
      deviceId: 'device-z',
      version: 1,
      updatedAt: '2026-05-20T09:00:00.000Z',
      payload: { name: 'Local Tag' },
    });
    const remote = toSyncEnvelope({
      operationId: 'op-remote',
      entityType: 'tag',
      entityId: 'tag-1',
      operation: 'update',
      deviceId: 'device-a',
      version: 1,
      updatedAt: '2026-05-20T09:00:00.000Z',
      payload: { name: 'Remote Tag' },
    });

    const result = resolveConflict({ local, remote });

    expect(result.winner).toBe('local');
    expect(result.reason).toBe('device-id-tie-breaker');
    expect(result.resolved.operationId).toBe('op-local');
  });
});
