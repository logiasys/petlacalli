import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

async function checkUrlStatus(url: string, timeoutMs = 8000): Promise<number | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headResponse = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BookmarkVault/1.0)',
      },
    });

    if (headResponse.status === 405 || headResponse.status === 501) {
      const getResponse = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; BookmarkVault/1.0)',
        },
      });
      return getResponse.status;
    }

    return headResponse.status;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  let currentIndex = 0;

  async function worker() {
    while (currentIndex < items.length) {
      const index = currentIndex++;
      results[index] = await task(items[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

// POST /api/bookmarks/check-links - Check URL health for bookmarks
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/bookmarks/check-links');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const timeoutMs = typeof body.timeoutMs === 'number' ? body.timeoutMs : 8000;
    const limit = Math.min(typeof body.limit === 'number' ? body.limit : 60, 200);

    const bookmarks = await db.resource.findMany({
      where: ids.length > 0 ? { id: { in: ids }, userId: user.id } : { isArchived: false, userId: user.id },
      select: { id: true, url: true },
      orderBy: { updatedAt: 'desc' },
      take: ids.length > 0 ? undefined : limit,
    });

    if (bookmarks.length === 0) {
      const response = respondJson(ctx, {
        success: true,
        data: { checked: 0, ok: 0, broken: 0, unknown: 0, updated: [] },
      });
      applySessionCookie(response, sessionToken);
      return response;
    }

    const now = new Date();
    const checks = await runWithConcurrency(bookmarks, 8, async (bookmark) => {
      const status = await checkUrlStatus(bookmark.url, timeoutMs);
      await db.resource.update({
        where: { id: bookmark.id },
        data: {
          httpStatus: status,
          lastChecked: now,
        },
      });
      return { id: bookmark.id, httpStatus: status, lastChecked: now };
    });

    const summary = checks.reduce(
      (acc, item) => {
        if (item.httpStatus === null) {
          acc.unknown += 1;
        } else if (item.httpStatus >= 200 && item.httpStatus < 400) {
          acc.ok += 1;
        } else {
          acc.broken += 1;
        }
        return acc;
      },
      { checked: checks.length, ok: 0, broken: 0, unknown: 0 }
    );

    const response = respondJson(ctx, {
      success: true,
      data: {
        ...summary,
        updated: checks,
      },
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'check-links.completed', summary);
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'check-links.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'check-links.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to check bookmark links' },
      { status: 500 }
    );
  }
}
