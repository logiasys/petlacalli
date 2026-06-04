import { NextRequest } from 'next/server';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

const SYNC_STATUSES = new Set(['idle', 'online', 'syncing', 'retrying', 'offline', 'conflict', 'error']);

type SyncTelemetryPayload = {
  status?: unknown;
  pendingCount?: unknown;
  failedCount?: unknown;
  conflictCount?: unknown;
  attempted?: unknown;
  accepted?: unknown;
  lastSyncAt?: unknown;
  lastError?: unknown;
  deviceId?: unknown;
  ts?: unknown;
};

function numberOrZero(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/telemetry/sync');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = (await request.json().catch(() => ({}))) as SyncTelemetryPayload;
    const status = typeof body.status === 'string' && SYNC_STATUSES.has(body.status) ? body.status : null;

    if (!status) {
      const badResponse = respondJson(ctx, { success: false, error: 'Invalid sync telemetry payload' }, { status: 400 });
      applySessionCookie(badResponse, sessionToken);
      return badResponse;
    }

    logApiInfo(ctx, 'telemetry.sync.ingest', {
      userId: user.id,
      status,
      pendingCount: numberOrZero(body.pendingCount),
      failedCount: numberOrZero(body.failedCount),
      conflictCount: numberOrZero(body.conflictCount),
      attempted: numberOrZero(body.attempted),
      accepted: numberOrZero(body.accepted),
      lastSyncAt: typeof body.lastSyncAt === 'string' ? body.lastSyncAt : null,
      lastError: typeof body.lastError === 'string' ? body.lastError.slice(0, 240) : null,
      deviceId: typeof body.deviceId === 'string' ? body.deviceId.slice(0, 80) : null,
      clientTs: typeof body.ts === 'string' ? body.ts : null,
    });

    const response = respondJson(ctx, { success: true });
    applySessionCookie(response, sessionToken);
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'telemetry.sync.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'telemetry.sync.failed', error);
    return respondJson(ctx, { success: false, error: 'Failed to ingest sync telemetry' }, { status: 500 });
  }
}
