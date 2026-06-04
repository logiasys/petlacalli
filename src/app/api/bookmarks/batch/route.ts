import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';
import { findOrCreateUserTag, normalizeUserTagName } from '@/lib/user-tags';

// POST /api/bookmarks/batch - Batch operations on multiple bookmarks
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/bookmarks/batch');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { ids, action, value } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return respondJson(
        ctx,
        { success: false, error: 'Bookmark IDs array is required' },
        { status: 400 }
      );
    }

    if (!action) {
      return respondJson(
        ctx,
        { success: false, error: 'Action is required' },
        { status: 400 }
      );
    }

    const validActions = [
      'delete',
      'archive',
      'unarchive',
      'favorite',
      'unfavorite',
      'moveToCollection',
      'addTags',
      'removeTags',
      'markRead',
      'markUnread',
    ];

    if (!validActions.includes(action)) {
      return respondJson(
        ctx,
        { success: false, error: `Invalid action. Valid: ${validActions.join(', ')}` },
        { status: 400 }
      );
    }

    let affected = 0;

    switch (action) {
      case 'delete': {
        const ownedIds = (await db.resource.findMany({
          where: { id: { in: ids }, userId: user.id },
          select: { id: true },
        })).map((entry) => entry.id);
        await db.highlight.deleteMany({ where: { bookmarkId: { in: ownedIds } } });
        await db.resourceTag.deleteMany({ where: { bookmarkId: { in: ownedIds } } });
        await db.spaceItem.deleteMany({ where: { bookmarkId: { in: ownedIds } } });
        const result = await db.resource.deleteMany({ where: { id: { in: ownedIds }, userId: user.id } });
        affected = result.count;
        break;
      }

      case 'archive': {
        const result = await db.resource.updateMany({
          where: { id: { in: ids }, userId: user.id },
          data: { isArchived: true, updatedAt: new Date() },
        });
        affected = result.count;
        break;
      }

      case 'unarchive': {
        const result = await db.resource.updateMany({
          where: { id: { in: ids }, userId: user.id },
          data: { isArchived: false, updatedAt: new Date() },
        });
        affected = result.count;
        break;
      }

      case 'favorite': {
        const result = await db.resource.updateMany({
          where: { id: { in: ids }, userId: user.id },
          data: { isFavorite: true, updatedAt: new Date() },
        });
        affected = result.count;
        break;
      }

      case 'unfavorite': {
        const result = await db.resource.updateMany({
          where: { id: { in: ids }, userId: user.id },
          data: { isFavorite: false, updatedAt: new Date() },
        });
        affected = result.count;
        break;
      }

      case 'moveToCollection': {
        const result = await db.resource.updateMany({
          where: { id: { in: ids }, userId: user.id },
          data: { collectionId: value || null, updatedAt: new Date() },
        });
        affected = result.count;
        break;
      }

      case 'addTags': {
        if (!value || !Array.isArray(value)) break;
        const ownedIds = new Set(
          (
            await db.resource.findMany({
              where: { id: { in: ids }, userId: user.id },
              select: { id: true },
            })
          ).map((entry) => entry.id)
        );
        for (const tagName of value) {
          const tag = await findOrCreateUserTag(tagName, user.id);
          for (const bookmarkId of ids) {
            if (!ownedIds.has(bookmarkId)) continue;
            await db.resourceTag.upsert({
              where: { bookmarkId_tagId: { bookmarkId, tagId: tag.id } },
              create: { bookmarkId, tagId: tag.id },
              update: {},
            });
          }
        }
        affected = ids.length;
        break;
      }

      case 'removeTags': {
        if (!value || !Array.isArray(value)) break;
        const ownedIds = (
          await db.resource.findMany({
            where: { id: { in: ids }, userId: user.id },
            select: { id: true },
          })
        ).map((entry) => entry.id);
        const tagsToRemove = await db.tag.findMany({
          where: {
            userId: user.id,
            name: { in: value.map((tagName: string) => normalizeUserTagName(tagName)) },
          },
        });
        const tagIds = tagsToRemove.map((t) => t.id);
        const result = await db.resourceTag.deleteMany({
          where: { bookmarkId: { in: ownedIds }, tagId: { in: tagIds } },
        });
        affected = result.count;
        break;
      }

      case 'markRead': {
        const result = await db.resource.updateMany({
          where: { id: { in: ids }, userId: user.id },
          data: { readLater: false, updatedAt: new Date() },
        });
        affected = result.count;
        break;
      }

      case 'markUnread': {
        const result = await db.resource.updateMany({
          where: { id: { in: ids }, userId: user.id },
          data: { readLater: true, updatedAt: new Date() },
        });
        affected = result.count;
        break;
      }
    }

    const response = respondJson(ctx, {
      success: true,
      data: { action, affected, ids },
      message: `Batch ${action} completed on ${affected} bookmarks`,
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'batch.completed', { action, affected, totalIds: ids.length });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'batch.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'batch.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to perform batch operation' },
      { status: 500 }
    );
  }
}
