import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

type SyncEntityType = 'resource' | 'collection' | 'tag' | 'space' | 'space-item' | 'settings';
type SyncOperation = 'create' | 'update' | 'delete';

interface PushEvent {
  operationId: string;
  entityType: SyncEntityType;
  entityId: string;
  operation: SyncOperation;
  version: number;
  updatedAt: string;
  payload: Record<string, unknown> | null;
}

function isNewer(localUpdatedAt: Date, remoteUpdatedAt: string) {
  const remote = Date.parse(remoteUpdatedAt);
  if (Number.isNaN(remote)) return false;
  return remote >= localUpdatedAt.getTime();
}

async function getCurrentUpdatedAt(entityType: SyncEntityType, entityId: string): Promise<Date | null> {
  if (entityType === 'resource') return (await db.resource.findUnique({ where: { id: entityId }, select: { updatedAt: true } }))?.updatedAt || null;
  if (entityType === 'collection') return (await db.collection.findUnique({ where: { id: entityId }, select: { updatedAt: true } }))?.updatedAt || null;
  if (entityType === 'tag') return (await db.tag.findUnique({ where: { id: entityId }, select: { updatedAt: true } }))?.updatedAt || null;
  if (entityType === 'space') return (await db.space.findUnique({ where: { id: entityId }, select: { updatedAt: true } }))?.updatedAt || null;
  if (entityType === 'space-item') return (await db.spaceItem.findUnique({ where: { id: entityId }, select: { updatedAt: true } }))?.updatedAt || null;
  return (await db.settings.findUnique({ where: { id: entityId }, select: { updatedAt: true } }))?.updatedAt || null;
}

async function getOwnedCurrentUpdatedAt(entityType: SyncEntityType, entityId: string, userId: string): Promise<Date | null> {
  if (entityType === 'resource') {
    return (await db.resource.findFirst({ where: { id: entityId, userId }, select: { updatedAt: true } }))?.updatedAt || null;
  }
  if (entityType === 'collection') {
    return (await db.collection.findFirst({ where: { id: entityId, userId }, select: { updatedAt: true } }))?.updatedAt || null;
  }
  if (entityType === 'tag') {
    return (await db.tag.findFirst({ where: { id: entityId, userId }, select: { updatedAt: true } }))?.updatedAt || null;
  }
  if (entityType === 'space') {
    return (await db.space.findFirst({ where: { id: entityId, userId }, select: { updatedAt: true } }))?.updatedAt || null;
  }
  if (entityType === 'space-item') {
    return (await db.spaceItem.findFirst({
      where: {
        id: entityId,
        space: { userId },
      },
      select: { updatedAt: true },
    }))?.updatedAt || null;
  }
  return (await db.settings.findFirst({ where: { id: entityId, userId }, select: { updatedAt: true } }))?.updatedAt || null;
}

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/sync/push');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json().catch(() => null);
    const events = (body?.events || []) as PushEvent[];
    if (!Array.isArray(events)) {
      const response = respondJson(ctx, { error: 'events must be an array' }, { status: 400 });
      applySessionCookie(response, sessionToken);
      return response;
    }

    const accepted: string[] = [];
    const conflicts: Array<{ operationId: string; entityType: SyncEntityType; entityId: string; reason: string }> = [];

    for (const event of events) {
      if (!event?.operationId || !event?.entityType || !event?.entityId || !event?.updatedAt || !event?.operation) {
        continue;
      }

      const currentUpdatedAt = await getOwnedCurrentUpdatedAt(event.entityType, event.entityId, user.id);
      const globalUpdatedAt = currentUpdatedAt ? null : await getCurrentUpdatedAt(event.entityType, event.entityId);

      if (globalUpdatedAt && !currentUpdatedAt) {
        conflicts.push({
          operationId: event.operationId,
          entityType: event.entityType,
          entityId: event.entityId,
          reason: 'entity-not-owned-by-session-user',
        });
        continue;
      }

      if (currentUpdatedAt && !isNewer(currentUpdatedAt, event.updatedAt)) {
        conflicts.push({
          operationId: event.operationId,
          entityType: event.entityType,
          entityId: event.entityId,
          reason: 'stale-updated-at',
        });
        continue;
      }

      accepted.push(event.operationId);
    }

    const response = respondJson(ctx, {
      protocolVersion: 1,
      accepted,
      conflicts,
      processedAt: new Date().toISOString(),
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'sync.push.checked', {
      userId: user.id,
      total: events.length,
      accepted: accepted.length,
      conflicts: conflicts.length,
    });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'sync.push.denied', error);
      return respondJson(ctx, { error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'sync.push.failed', error);
    return respondJson(ctx, { error: 'Failed to process sync push' }, { status: 500 });
  }
}
