import { NextRequest } from 'next/server';
import { db, ensureDbReady } from '@/lib/db';
import { Prisma } from '@prisma/client';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';
import { inferResourceProperties, parseResourceProperties, serializeResourceProperties } from '@/modules/resources/properties';
import { findOrCreateUserTag } from '@/lib/user-tags';

function normalizeUrl(rawUrl: string): string {
  const trimmedUrl = rawUrl.trim();

  try {
    const parsedUrl = new URL(trimmedUrl);
    parsedUrl.protocol = parsedUrl.protocol.toLowerCase();
    parsedUrl.hostname = parsedUrl.hostname.toLowerCase();
    parsedUrl.hash = '';

    if ((parsedUrl.protocol === 'https:' && parsedUrl.port === '443') || (parsedUrl.protocol === 'http:' && parsedUrl.port === '80')) {
      parsedUrl.port = '';
    }

    if (parsedUrl.pathname.length > 1) {
      parsedUrl.pathname = parsedUrl.pathname.replace(/\/+$/, '');
    }

    parsedUrl.searchParams.sort();
    return parsedUrl.toString();
  } catch {
    return trimmedUrl;
  }
}

function shapeResource<T extends { properties: string | null }>(resource: T) {
  return {
    ...resource,
    properties: parseResourceProperties(resource.properties),
  };
}

// GET /api/bookmarks - List all bookmarks with filters
export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/bookmarks');
  try {
    await ensureDbReady();
    const { user, sessionToken } = await requireSessionUser(request);
    const searchParams = request.nextUrl.searchParams;
    const collectionId = searchParams.get('collectionId');
    const isFavorite = searchParams.get('isFavorite');
    const isArchived = searchParams.get('isArchived');
    const readLater = searchParams.get('readLater');
    const resourceType = searchParams.get('resourceType');
    const query = searchParams.get('query');
    const tag = searchParams.get('tag');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    const where: Prisma.ResourceWhereInput = { userId: user.id };

    if (collectionId) {
      where.collectionId = collectionId;
    }

    if (isFavorite !== null) {
      where.isFavorite = isFavorite === 'true';
    }

    if (isArchived !== null) {
      where.isArchived = isArchived === 'true';
    }

    if (readLater !== null) {
      where.readLater = readLater === 'true';
    }

    if (resourceType) {
      where.resourceType = resourceType;
    }

    if (query) {
      where.OR = [
        { title: { contains: query } },
        { description: { contains: query } },
        { url: { contains: query } },
        { notes: { contains: query } },
        { siteName: { contains: query } },
        {
          tags: {
            some: {
              tag: {
                name: { contains: query },
              },
            },
          },
        },
      ];
    }

    if (tag) {
      where.tags = {
        some: {
          tag: {
            OR: [{ id: tag }, { name: tag }],
          },
        },
      };
    }

    const [bookmarks, total] = await Promise.all([
      db.resource.findMany({
        where,
        include: {
          tags: {
            include: {
              tag: true,
            },
          },
          collection: true,
          highlights: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.resource.count({ where }),
    ]);

    // Transform tags to be cleaner
    const transformedBookmarks = bookmarks.map((bookmark) => ({
      ...bookmark,
      properties: parseResourceProperties(bookmark.properties),
      tags: bookmark.tags.map((bt) => bt.tag),
    }));

    const response = respondJson(ctx, {
      success: true,
      data: transformedBookmarks,
      pagination: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'bookmarks.list.success', { total });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'bookmarks.list.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'bookmarks.list.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to fetch bookmarks' },
      { status: 500 }
    );
  }
}

// POST /api/bookmarks - Create a new bookmark
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/bookmarks');
  try {
    await ensureDbReady();
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const {
      url,
      title,
      description,
      notes,
      collectionId,
      tags,
      isFavorite,
      readLater,
      isArchived,
      resourceType,
      image,
      favicon,
      siteName,
      properties,
    } = body;

    const isSecretResource = resourceType === 'secret';
    const secretSlug = (title || notes || 'secret')
      .toString()
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!url && !isSecretResource) {
      return respondJson(
        ctx,
        { success: false, error: 'URL is required' },
        { status: 400 }
      );
    }

    const normalizedUrl = normalizeUrl(url || `secret://${secretSlug || 'secret'}-${Date.now()}`);
    const normalizedProperties = serializeResourceProperties(properties)
      || serializeResourceProperties(
        inferResourceProperties(resourceType || 'link', normalizedUrl, title, description)
      );

    // Check if URL already exists
    const existing = await db.resource.findFirst({
      where: { url: normalizedUrl, userId: user.id },
    });

    if (existing) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Bookmark with this URL already exists', data: shapeResource(existing) },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    // Create or find tags
    let tagConnections: { tagId: string }[] = [];
    if (tags && Array.isArray(tags)) {
      for (const tagName of tags) {
        const tag = await findOrCreateUserTag(tagName, user.id);
        tagConnections.push({ tagId: tag.id });
      }
    }

    const bookmark = await db.resource.create({
      data: {
        url: normalizedUrl,
        title: title || null,
        description: description || null,
        notes: notes || null,
        collectionId: collectionId || null,
        isFavorite: isFavorite || false,
        readLater: readLater || false,
        isArchived: Boolean(isArchived),
        resourceType: resourceType || 'link',
        properties: normalizedProperties,
        image: image || null,
        favicon: favicon || null,
        siteName: siteName || null,
        userId: user.id,
        tags: {
          create: tagConnections,
        },
      },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        collection: true,
      },
    });

    // Transform tags
    const transformedBookmark = {
      ...bookmark,
      properties: parseResourceProperties(bookmark.properties),
      tags: bookmark.tags.map((bt) => bt.tag),
    };

    const response = respondJson(ctx, {
      success: true,
      data: transformedBookmark,
      message: 'Bookmark created successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'bookmarks.create.success', { bookmarkId: transformedBookmark.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'bookmarks.create.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'bookmarks.create.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to create bookmark' },
      { status: 500 }
    );
  }
}

// PUT /api/bookmarks - Update a bookmark
export async function PUT(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/bookmarks');
  try {
    await ensureDbReady();
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { id, ...data } = body;

    if (!id) {
      return respondJson(
        ctx,
        { success: false, error: 'Bookmark ID is required' },
        { status: 400 }
      );
    }

    const { tags, properties, ...updateData } = data;

    const existingOwnedBookmark = await db.resource.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });

    if (!existingOwnedBookmark) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Bookmark not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    if (typeof updateData.url === 'string' && updateData.url.trim()) {
      updateData.url = normalizeUrl(updateData.url);

      const existing = await db.resource.findFirst({
        where: {
          url: updateData.url,
          userId: user.id,
          id: { not: id },
        },
      });

      if (existing) {
        const response = respondJson(
          ctx,
          { success: false, error: 'Bookmark with this URL already exists', data: existing },
          { status: 400 }
        );
        applySessionCookie(response, sessionToken);
        return response;
      }
    }

    if (properties !== undefined) {
      updateData.properties = serializeResourceProperties(properties);
    }

    // Update bookmark
    const bookmark = await db.resource.update({
      where: { id },
      data: {
        ...updateData,
        updatedAt: new Date(),
      },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        collection: true,
      },
    });

    // Update tags if provided
    if (tags !== undefined) {
      // Remove existing tags
      await db.resourceTag.deleteMany({
        where: { bookmarkId: id },
      });

      // Add new tags
      if (Array.isArray(tags)) {
        for (const tagName of tags) {
          const tag = await findOrCreateUserTag(tagName, user.id);
          await db.resourceTag.create({
            data: {
              bookmarkId: id,
              tagId: tag.id,
            },
          });
        }
      }
    }

    // Refetch with updated tags
    const updatedBookmark = await db.resource.findUnique({
      where: { id },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        collection: true,
      },
    });

    const transformedBookmark = updatedBookmark
      ? {
          ...updatedBookmark,
          properties: parseResourceProperties(updatedBookmark.properties),
          tags: updatedBookmark.tags.map((bt) => bt.tag),
        }
      : null;

    const response = respondJson(ctx, {
      success: true,
      data: transformedBookmark,
      message: 'Bookmark updated successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'bookmarks.update.success', { bookmarkId: id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'bookmarks.update.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'bookmarks.update.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to update bookmark' },
      { status: 500 }
    );
  }
}

// DELETE /api/bookmarks - Delete a bookmark
export async function DELETE(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/bookmarks');
  try {
    await ensureDbReady();
    const { user, sessionToken } = await requireSessionUser(request);
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Bookmark ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const owned = await db.resource.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });

    if (!owned) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Bookmark not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    // Delete related data first
    await db.highlight.deleteMany({
      where: { bookmarkId: id },
    });

    await db.resourceTag.deleteMany({
      where: { bookmarkId: id },
    });

    await db.resource.delete({
      where: { id },
    });

    const response = respondJson(ctx, {
      success: true,
      message: 'Bookmark deleted successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'bookmarks.delete.success', { bookmarkId: id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'bookmarks.delete.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'bookmarks.delete.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to delete bookmark' },
      { status: 500 }
    );
  }
}
