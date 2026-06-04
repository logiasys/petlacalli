import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

// GET /api/collections - List all collections
export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/collections');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const searchParams = request.nextUrl.searchParams;
    const includeBookmarks = searchParams.get('includeBookmarks') === 'true';

    const collections = await db.collection.findMany({
      where: { userId: user.id },
      include: {
        children: true,
        _count: {
          select: { resources: true },
        },
        ...(includeBookmarks && {
          resources: {
            include: {
              tags: {
                include: {
                  tag: true,
                },
              },
            },
          },
        }),
      },
      orderBy: { sortOrder: 'asc' },
    });

    // Transform to include bookmark count
    const transformed = collections.map((collection: any) => ({
      ...collection,
      bookmarkCount: collection._count.resources,
      _count: undefined,
      ...(includeBookmarks && {
        bookmarks: collection.resources?.map((bookmark: any) => ({
          ...bookmark,
          tags: bookmark.tags.map((bt: any) => bt.tag),
        })),
      }),
    }));

    const response = respondJson(ctx, {
      success: true,
      data: transformed,
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'collections.list.success', { total: transformed.length });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'collections.list.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'collections.list.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to fetch collections' },
      { status: 500 }
    );
  }
}

// POST /api/collections - Create a new collection
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/collections');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { name, description, icon, color, parentId, isPublic } = body;

    if (!name) {
      return respondJson(
        ctx,
        { success: false, error: 'Collection name is required' },
        { status: 400 }
      );
    }

    // Get the max sort order for siblings
    const maxSortOrder = await db.collection.aggregate({
      where: { parentId: parentId || null, userId: user.id },
      _max: { sortOrder: true },
    });

    const collection = await db.collection.create({
      data: {
        name,
        description: description || null,
        icon: icon || null,
        color: color || null,
        parentId: parentId || null,
        isPublic: isPublic || false,
        sortOrder: (maxSortOrder._max.sortOrder || 0) + 1,
        userId: user.id,
      },
      include: {
        parent: true,
        children: true,
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: collection,
      message: 'Collection created successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'collections.create.success', { collectionId: collection.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'collections.create.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'collections.create.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to create collection' },
      { status: 500 }
    );
  }
}

// PUT /api/collections - Update a collection
export async function PUT(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/collections');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { id, ...data } = body;

    if (!id) {
      return respondJson(
        ctx,
        { success: false, error: 'Collection ID is required' },
        { status: 400 }
      );
    }

    const owned = await db.collection.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!owned) {
      return respondJson(ctx, { success: false, error: 'Collection not found' }, { status: 404 });
    }

    const collection = await db.collection.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date(),
      },
      include: {
        parent: true,
        children: true,
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: collection,
      message: 'Collection updated successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'collections.update.success', { collectionId: id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'collections.update.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'collections.update.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to update collection' },
      { status: 500 }
    );
  }
}

// DELETE /api/collections - Delete a collection
export async function DELETE(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/collections');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');
    const deleteBookmarks = searchParams.get('deleteBookmarks') === 'true';

    if (!id) {
      return respondJson(
        ctx,
        { success: false, error: 'Collection ID is required' },
        { status: 400 }
      );
    }

    const owned = await db.collection.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!owned) {
      return respondJson(ctx, { success: false, error: 'Collection not found' }, { status: 404 });
    }

    if (deleteBookmarks) {
      // Delete all bookmarks in the collection
      const bookmarks = await db.resource.findMany({
        where: { collectionId: id, userId: user.id },
        select: { id: true },
      });

      for (const bookmark of bookmarks) {
        await db.highlight.deleteMany({
          where: { bookmarkId: bookmark.id },
        });
        await db.resourceTag.deleteMany({
          where: { bookmarkId: bookmark.id },
        });
      }

      await db.resource.deleteMany({
        where: { collectionId: id, userId: user.id },
      });
    } else {
      // Move bookmarks to uncategorized (set collectionId to null)
      await db.resource.updateMany({
        where: { collectionId: id, userId: user.id },
        data: { collectionId: null },
      });
    }

    // Delete child collections
    await db.collection.deleteMany({
      where: { parentId: id, userId: user.id },
    });

    // Delete the collection
    await db.collection.delete({
      where: { id },
    });

    const response = respondJson(ctx, {
      success: true,
      message: 'Collection deleted successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'collections.delete.success', { collectionId: id, deleteBookmarks });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'collections.delete.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'collections.delete.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to delete collection' },
      { status: 500 }
    );
  }
}
