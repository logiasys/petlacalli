import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';
import { findOrCreateUserTag, findUserTagByName, normalizeUserTagName } from '@/lib/user-tags';

// GET /api/tags - List all tags
export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/tags');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const tags = await db.tag.findMany({
      where: {
        userId: user.id,
      },
      include: {
        _count: {
          select: { bookmarks: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    const transformed = tags.map((tag) => ({
      ...tag,
      bookmarkCount: tag._count.bookmarks,
      _count: undefined,
    }));

    const response = respondJson(ctx, {
      success: true,
      data: transformed,
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'tags.list.success', { total: transformed.length, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'tags.list.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'tags.list.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to fetch tags' },
      { status: 500 }
    );
  }
}

// POST /api/tags - Create a new tag
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/tags');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { name, color } = body;

    if (!name || !String(name).trim()) {
      return respondJson(
        ctx,
        { success: false, error: 'Tag name is required' },
        { status: 400 }
      );
    }

    const normalizedName = normalizeUserTagName(String(name));
    const existingTag = await findUserTagByName(normalizedName, user.id);

    if (existingTag) {
      return respondJson(
        ctx,
        { success: false, error: 'Tag already exists', data: existingTag },
        { status: 400 }
      );
    }

    const tag = await findOrCreateUserTag(normalizedName, user.id, color || null);

    const response = respondJson(ctx, {
      success: true,
      data: tag,
      message: 'Tag created successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'tags.create.success', { tagId: tag.id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'tags.create.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'tags.create.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to create tag' },
      { status: 500 }
    );
  }
}

// PUT /api/tags - Update a tag
export async function PUT(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/tags');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { id, name, color } = body;

    if (!id) {
      return respondJson(
        ctx,
        { success: false, error: 'Tag ID is required' },
        { status: 400 }
      );
    }

    const existingOwnedTag = await db.tag.findFirst({
      where: {
        id,
        userId: user.id,
      },
      select: { id: true },
    });

    if (!existingOwnedTag) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Tag not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const normalizedName = typeof name === 'string' ? normalizeUserTagName(name) : undefined;
    if (normalizedName) {
      const duplicateName = await db.tag.findFirst({
        where: {
          id: { not: id },
          userId: user.id,
          name: normalizedName,
        },
        select: { id: true },
      });
      if (duplicateName) {
        const response = respondJson(
          ctx,
          { success: false, error: 'Tag already exists' },
          { status: 400 }
        );
        applySessionCookie(response, sessionToken);
        return response;
      }
    }

    const tag = await db.tag.update({
      where: { id },
      data: {
        name: normalizedName,
        color,
        updatedAt: new Date(),
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: tag,
      message: 'Tag updated successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'tags.update.success', { tagId: id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'tags.update.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'tags.update.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to update tag' },
      { status: 500 }
    );
  }
}

// DELETE /api/tags - Delete a tag
export async function DELETE(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/tags');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return respondJson(
        ctx,
        { success: false, error: 'Tag ID is required' },
        { status: 400 }
      );
    }

    const existingOwnedTag = await db.tag.findFirst({
      where: {
        id,
        userId: user.id,
      },
      select: { id: true },
    });

    if (!existingOwnedTag) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Tag not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    await db.resourceTag.deleteMany({
      where: { tagId: id },
    });

    // Delete the tag
    await db.tag.delete({
      where: { id },
    });

    const response = respondJson(ctx, {
      success: true,
      message: 'Tag deleted successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'tags.delete.success', { tagId: id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'tags.delete.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'tags.delete.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to delete tag' },
      { status: 500 }
    );
  }
}
