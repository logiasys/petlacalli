import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

function toDateOrNull(value: string | null) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/sync/pull');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const { searchParams } = new URL(request.url);
    const updatedSinceRaw = searchParams.get('updatedSince');
    const updatedSince = toDateOrNull(updatedSinceRaw);

    if (updatedSinceRaw && !updatedSince) {
      const response = respondJson(
        ctx,
        { error: 'Invalid updatedSince. Use ISO-8601 format.' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const whereUpdated = updatedSince ? { gte: updatedSince } : undefined;

    const [resources, collections, tags, spaces, spaceItems, settings] = await Promise.all([
      db.resource.findMany({
        where: {
          userId: user.id,
          ...(whereUpdated ? { updatedAt: whereUpdated } : {}),
        },
        include: { tags: { include: { tag: true } }, collection: true },
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      }),
      db.collection.findMany({
        where: {
          userId: user.id,
          ...(whereUpdated ? { updatedAt: whereUpdated } : {}),
        },
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      }),
      db.tag.findMany({
        where: {
          userId: user.id,
          ...(whereUpdated ? { updatedAt: whereUpdated } : {}),
        },
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      }),
      db.space.findMany({
        where: {
          userId: user.id,
          ...(whereUpdated ? { updatedAt: whereUpdated } : {}),
        },
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      }),
      db.spaceItem.findMany({
        where: {
          space: { userId: user.id },
          ...(whereUpdated ? { updatedAt: whereUpdated } : {}),
        },
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      }),
      db.settings.findMany({
        where: {
          userId: user.id,
          ...(whereUpdated ? { updatedAt: whereUpdated } : {}),
        },
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      }),
    ]);

    const response = respondJson(ctx, {
      protocolVersion: 1,
      serverTime: new Date().toISOString(),
      updatedSince: updatedSince?.toISOString() ?? null,
      data: {
        resources,
        collections,
        tags,
        spaces,
        spaceItems,
        settings,
      },
      counts: {
        resources: resources.length,
        collections: collections.length,
        tags: tags.length,
        spaces: spaces.length,
        spaceItems: spaceItems.length,
        settings: settings.length,
      },
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'sync.pull.success', { userId: user.id, updatedSince: updatedSince?.toISOString() ?? null });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'sync.pull.denied', error);
      return respondJson(ctx, { error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'sync.pull.failed', error);
    return respondJson(ctx, { error: 'Failed to pull sync data' }, { status: 500 });
  }
}
