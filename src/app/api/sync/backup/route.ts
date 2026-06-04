import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/sync/backup');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const [resources, collections, tags, spaces, spaceItems, settings] = await Promise.all([
      db.resource.findMany({
        where: { userId: user.id },
        include: { tags: { include: { tag: true } }, collection: true },
      }),
      db.collection.findMany({ where: { userId: user.id } }),
      db.tag.findMany({ where: { userId: user.id } }),
      db.space.findMany({ where: { userId: user.id } }),
      db.spaceItem.findMany({ where: { space: { userId: user.id } } }),
      db.settings.findMany({ where: { userId: user.id } }),
    ]);

    const response = respondJson(ctx, {
      version: 1,
      exportedAt: new Date().toISOString(),
      resources,
      collections,
      tags,
      spaces,
      spaceItems,
      settings,
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'sync.backup.export.success', { userId: user.id, resources: resources.length });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'sync.backup.export.denied', error);
      return respondJson(ctx, { error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'sync.backup.export.failed', error);
    return respondJson(ctx, { error: 'Failed to export backup' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/sync/backup');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      const response = respondJson(ctx, { error: 'Invalid backup payload' }, { status: 400 });
      applySessionCookie(response, sessionToken);
      return response;
    }

    const payload = body as {
      resources?: unknown[];
      collections?: unknown[];
      tags?: unknown[];
      spaces?: unknown[];
      spaceItems?: unknown[];
    };

    if (
      !Array.isArray(payload.resources) ||
      !Array.isArray(payload.collections) ||
      !Array.isArray(payload.tags) ||
      !Array.isArray(payload.spaces) ||
      !Array.isArray(payload.spaceItems)
    ) {
      const response = respondJson(ctx, { error: 'Backup payload is missing required arrays' }, { status: 400 });
      applySessionCookie(response, sessionToken);
      return response;
    }

    const response = respondJson(ctx, {
      ok: true,
      acceptedAt: new Date().toISOString(),
      counts: {
        resources: payload.resources.length,
        collections: payload.collections.length,
        tags: payload.tags.length,
        spaces: payload.spaces.length,
        spaceItems: payload.spaceItems.length,
      },
      note: 'Safe restore dry-run accepted. Write restore will be enabled after conflict policy finalization.',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'sync.backup.restoreDryRun.accepted', { userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'sync.backup.restoreDryRun.denied', error);
      return respondJson(ctx, { error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'sync.backup.restoreDryRun.failed', error);
    return respondJson(ctx, { error: 'Failed to validate backup payload' }, { status: 500 });
  }
}
