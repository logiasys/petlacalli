import { NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import {
  applySessionCookie,
  getAuthErrorResponse,
  requireSessionUser,
} from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

type SpaceItemWithRelations = Prisma.SpaceItemGetPayload<{
  include: {
    resource: {
      include: {
        tags: {
          include: { tag: true };
        };
        collection: true;
      };
    };
  };
}>;

function transformItem(item: SpaceItemWithRelations) {
  if (!item) return null;
  return {
    ...item,
    bookmark: item.resource
      ? {
          ...item.resource,
          tags: item.resource.tags.map((entry) => entry.tag),
        }
      : null,
  };
}

async function getOwnedSpace(spaceId: string, userId: string) {
  return db.space.findFirst({
    where: { id: spaceId, userId },
    select: { id: true },
  });
}

// GET /api/space-items?spaceId=... - Get all items in an owned space
export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/space-items');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const spaceId = request.nextUrl.searchParams.get('spaceId');

    if (!spaceId) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const ownedSpace = await getOwnedSpace(spaceId, user.id);
    if (!ownedSpace) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const items = await db.spaceItem.findMany({
      where: { spaceId },
      include: {
        resource: {
          include: {
            tags: {
              include: { tag: true },
            },
            collection: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const response = respondJson(ctx, {
      success: true,
      data: items.map((item) => transformItem(item)),
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'spaceItems.list.success', { total: items.length, spaceId, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'spaceItems.list.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'spaceItems.list.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to fetch space items' },
      { status: 500 }
    );
  }
}

// POST /api/space-items - Add bookmark(s), note item, or sketch/text item to owned space
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/space-items');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const {
      spaceId,
      bookmarkId,
      bookmarkIds,
      kind,
      content,
      color,
      x,
      y,
      width,
      height,
    } = body as {
      spaceId?: string;
      bookmarkId?: string;
      bookmarkIds?: string[];
      kind?: string;
      content?: string;
      color?: string;
      x?: number;
      y?: number;
      width?: number;
      height?: number;
    };

    if (!spaceId) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const ownedSpace = await getOwnedSpace(spaceId, user.id);
    if (!ownedSpace) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    // Bulk add resources to space
    if (Array.isArray(bookmarkIds) && bookmarkIds.length > 0) {
      const ownedResources = await db.resource.findMany({
        where: {
          id: { in: bookmarkIds },
          userId: user.id,
        },
        select: { id: true },
      });
      const ownedResourceIds = ownedResources.map((resource) => resource.id);

      const existingItems = await db.spaceItem.findMany({
        where: {
          spaceId,
          bookmarkId: { in: ownedResourceIds },
        },
        select: { bookmarkId: true },
      });
      const existingBookmarkIds = new Set(existingItems.map((item) => item.bookmarkId));

      const totalItems = await db.spaceItem.count({ where: { spaceId } });
      const idsToCreate = ownedResourceIds.filter((id) => !existingBookmarkIds.has(id));
      const createdItems: Array<ReturnType<typeof transformItem>> = [];

      for (let index = 0; index < idsToCreate.length; index += 1) {
        const resourceId = idsToCreate[index];
        const absoluteIndex = totalItems + index;
        const created = await db.spaceItem.create({
          data: {
            spaceId,
            bookmarkId: resourceId,
            kind: 'bookmark',
            x: (absoluteIndex % 4) * 320 + 80,
            y: Math.floor(absoluteIndex / 4) * 240 + 60,
          },
          include: {
            resource: {
              include: {
                tags: {
                  include: { tag: true },
                },
                collection: true,
              },
            },
          },
        });
        createdItems.push(transformItem(created));
      }

      const response = respondJson(ctx, {
        success: true,
        data: createdItems,
        message: `${createdItems.length} resources imported to the space`,
      });
      applySessionCookie(response, sessionToken);
      logApiInfo(ctx, 'spaceItems.bulkAdd.success', {
        requested: bookmarkIds.length,
        accepted: ownedResourceIds.length,
        created: createdItems.length,
        spaceId,
        userId: user.id,
      });
      return response;
    }

    // Single bookmark item
    if (bookmarkId) {
      const ownedResource = await db.resource.findFirst({
        where: { id: bookmarkId, userId: user.id },
        select: { id: true },
      });
      if (!ownedResource) {
        const response = respondJson(
          ctx,
          { success: false, error: 'Resource not found' },
          { status: 404 }
        );
        applySessionCookie(response, sessionToken);
        return response;
      }

      const existingItem = await db.spaceItem.findFirst({
        where: { spaceId, bookmarkId },
        include: {
          resource: {
            include: {
              tags: {
                include: { tag: true },
              },
              collection: true,
            },
          },
        },
      });

      if (existingItem) {
        const response = respondJson(ctx, {
          success: true,
          data: transformItem(existingItem),
          message: 'Bookmark already exists in this space',
        });
        applySessionCookie(response, sessionToken);
        return response;
      }

      const created = await db.spaceItem.create({
        data: {
          spaceId,
          bookmarkId,
          kind: 'bookmark',
          x: typeof x === 'number' ? x : 100,
          y: typeof y === 'number' ? y : 100,
        },
        include: {
          resource: {
            include: {
              tags: {
                include: { tag: true },
              },
              collection: true,
            },
          },
        },
      });

      const response = respondJson(ctx, {
        success: true,
        data: transformItem(created),
        message: 'Bookmark added to space',
      });
      applySessionCookie(response, sessionToken);
      logApiInfo(ctx, 'spaceItems.add.success', { spaceId, bookmarkId, userId: user.id });
      return response;
    }

    const normalizedKind = kind || 'note';
    if (normalizedKind !== 'note' && normalizedKind !== 'sketch' && normalizedKind !== 'text') {
      const response = respondJson(
        ctx,
        { success: false, error: 'Only note, sketch, or text items can be created without bookmarkId' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const created = await db.spaceItem.create({
      data: {
        spaceId,
        kind: normalizedKind,
        content:
          content ||
          (normalizedKind === 'sketch'
            ? '[]'
            : normalizedKind === 'text'
              ? 'Nuevo texto'
              : 'Nueva nota'),
        color:
          color ||
          (normalizedKind === 'sketch'
            ? '#1e293b'
            : normalizedKind === 'text'
              ? '#e2e8f0'
              : '#fde68a'),
        x: typeof x === 'number' ? x : 120,
        y: typeof y === 'number' ? y : 120,
        width:
          typeof width === 'number'
            ? width
            : normalizedKind === 'sketch'
              ? 520
              : normalizedKind === 'text'
                ? 320
                : 260,
        height:
          typeof height === 'number'
            ? height
            : normalizedKind === 'sketch'
              ? 360
              : normalizedKind === 'text'
                ? 140
                : 180,
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: created,
      message:
        normalizedKind === 'sketch'
          ? 'Sketch created in space'
          : normalizedKind === 'text'
            ? 'Text created in space'
            : 'Note created in space',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'spaceItems.createCanvas.success', { kind: normalizedKind, spaceId, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'spaceItems.create.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'spaceItems.create.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to create space item' },
      { status: 500 }
    );
  }
}

// PUT /api/space-items - Update an owned item
export async function PUT(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/space-items');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { id, ...data } = body as { id?: string; bookmarkId?: string; spaceId?: string; [key: string]: unknown };

    if (!id) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Item ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const existingItem = await db.spaceItem.findFirst({
      where: {
        id,
        space: {
          userId: user.id,
        },
      },
      include: {
        resource: {
          select: { id: true, userId: true },
        },
      },
    });

    if (!existingItem) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space item not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const nextData: Record<string, unknown> = { ...data };
    delete nextData.spaceId;

    if (typeof nextData.bookmarkId === 'string' && nextData.bookmarkId) {
      const ownedResource = await db.resource.findFirst({
        where: { id: nextData.bookmarkId, userId: user.id },
        select: { id: true },
      });
      if (!ownedResource) {
        const response = respondJson(
          ctx,
          { success: false, error: 'Resource not found' },
          { status: 404 }
        );
        applySessionCookie(response, sessionToken);
        return response;
      }
    }

    const updated = await db.spaceItem.update({
      where: { id },
      data: {
        ...nextData,
        updatedAt: new Date(),
      },
      include: {
        resource: {
          include: {
            tags: {
              include: { tag: true },
            },
            collection: true,
          },
        },
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: transformItem(updated),
      message: 'Space item updated',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'spaceItems.update.success', { itemId: id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'spaceItems.update.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'spaceItems.update.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to update space item' },
      { status: 500 }
    );
  }
}

// DELETE /api/space-items?id=... - Remove an item from owned space
export async function DELETE(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/space-items');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const id = request.nextUrl.searchParams.get('id');

    if (!id) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Item ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const existingItem = await db.spaceItem.findFirst({
      where: {
        id,
        space: { userId: user.id },
      },
      select: { id: true },
    });
    if (!existingItem) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space item not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    await db.spaceItem.delete({
      where: { id },
    });

    const response = respondJson(ctx, {
      success: true,
      message: 'Space item removed',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'spaceItems.delete.success', { itemId: id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'spaceItems.delete.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'spaceItems.delete.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to delete space item' },
      { status: 500 }
    );
  }
}
