import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { inferResourceHeuristic } from '@/modules/resources/enrichment';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';
import { findOrCreateUserTag } from '@/lib/user-tags';

function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const url = new URL(trimmed);
    url.hash = '';
    if ((url.protocol === 'http:' && url.port === '80') || (url.protocol === 'https:' && url.port === '443')) {
      url.port = '';
    }
    if (url.pathname.length > 1) {
      url.pathname = url.pathname.replace(/\/+$/, '');
      if (!url.pathname) url.pathname = '/';
    }
    url.searchParams.sort();
    return url.toString();
  } catch {
    return trimmed;
  }
}

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/bookmarks/automation');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = (await request.json().catch(() => ({}))) as { ids?: string[]; apply?: boolean };
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const apply = Boolean(body.apply);

    const resources = await db.resource.findMany({
      where: ids.length > 0 ? { id: { in: ids }, userId: user.id } : { isArchived: false, userId: user.id },
      include: { tags: { include: { tag: true } } },
      orderBy: { updatedAt: 'desc' },
      take: ids.length > 0 ? undefined : 250,
    });

    const byNormalizedUrl = new Map<string, string[]>();
    for (const resource of resources) {
      const normalized = normalizeUrl(resource.url);
      const current = byNormalizedUrl.get(normalized) || [];
      current.push(resource.id);
      byNormalizedUrl.set(normalized, current);
    }

    const duplicateGroups = Array.from(byNormalizedUrl.values()).filter((group) => group.length > 1);

    let classified = 0;
    let tagsSuggested = 0;
    let tagsApplied = 0;
    const suggestions: Array<{ id: string; from: string | null; to: string; tags: string[] }> = [];

    for (const resource of resources) {
      const heuristic = inferResourceHeuristic(resource.url, resource.title, resource.description);
      const currentType = resource.resourceType || 'link';
      const shouldUpdateType = currentType === 'link' && heuristic.resourceType !== 'link';
      const hasSiteName = Boolean(resource.siteName);
      const suggestedTags = heuristic.suggestedTags.filter((tag) => !resource.tags.some((entry) => entry.tag.name === tag));
      const shouldUpdateSite = !hasSiteName && Boolean(heuristic.siteName);

      if (!shouldUpdateType && suggestedTags.length === 0 && !shouldUpdateSite) {
        continue;
      }

      suggestions.push({
        id: resource.id,
        from: resource.resourceType,
        to: heuristic.resourceType,
        tags: suggestedTags,
      });

      if (shouldUpdateType || shouldUpdateSite) {
        classified += 1;
      }
      tagsSuggested += suggestedTags.length;

      if (apply) {
        await db.resource.update({
          where: { id: resource.id },
          data: {
            resourceType: shouldUpdateType ? heuristic.resourceType : resource.resourceType,
            siteName: shouldUpdateSite ? heuristic.siteName : resource.siteName,
            updatedAt: new Date(),
          },
        });

        for (const tagName of suggestedTags) {
          const tag = await findOrCreateUserTag(tagName, user.id);
          await db.resourceTag.upsert({
            where: { bookmarkId_tagId: { bookmarkId: resource.id, tagId: tag.id } },
            create: { bookmarkId: resource.id, tagId: tag.id },
            update: {},
          });
          tagsApplied += 1;
        }
      }
    }

    const response = respondJson(ctx, {
      success: true,
      data: {
        scanned: resources.length,
        duplicateGroups: duplicateGroups.length,
        duplicateResources: duplicateGroups.reduce((acc, group) => acc + group.length, 0),
        classified,
        tagsSuggested,
        tagsApplied,
        applied: apply,
        suggestions: suggestions.slice(0, 50),
      },
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'automation.completed', {
      scanned: resources.length,
      duplicateGroups: duplicateGroups.length,
      classified,
      applied: apply,
    });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'automation.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'automation.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to run automation' },
      { status: 500 }
    );
  }
}
