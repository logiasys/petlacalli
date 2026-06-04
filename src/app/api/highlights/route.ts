import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

async function getOwnedResourceForHighlight(bookmarkId: string, userId: string) {
  return db.resource.findFirst({
    where: {
      id: bookmarkId,
      userId,
    },
    select: { id: true },
  });
}

// GET /api/highlights - Get highlights for an owned resource
export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/highlights');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const bookmarkId = request.nextUrl.searchParams.get('bookmarkId');

    if (!bookmarkId) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Bookmark ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const ownedResource = await getOwnedResourceForHighlight(bookmarkId, user.id);
    if (!ownedResource) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Resource not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const highlights = await db.highlight.findMany({
      where: { bookmarkId },
      orderBy: { createdAt: 'desc' },
    });

    const response = respondJson(ctx, {
      success: true,
      data: highlights,
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'highlights.list.success', { total: highlights.length, bookmarkId, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'highlights.list.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'highlights.list.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to fetch highlights' },
      { status: 500 }
    );
  }
}

// POST /api/highlights - Create a highlight on an owned resource
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/highlights');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { text, color, note, position, bookmarkId } = body as {
      text?: string;
      color?: string;
      note?: string;
      position?: string;
      bookmarkId?: string;
    };

    if (!text || !bookmarkId) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Text and bookmarkId are required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const ownedResource = await getOwnedResourceForHighlight(bookmarkId, user.id);
    if (!ownedResource) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Resource not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const highlight = await db.highlight.create({
      data: {
        text,
        color: color || '#FFEB3B',
        note: note || null,
        position: position || null,
        bookmarkId,
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: highlight,
      message: 'Highlight created successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'highlights.create.success', { highlightId: highlight.id, bookmarkId, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'highlights.create.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'highlights.create.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to create highlight' },
      { status: 500 }
    );
  }
}

// PUT /api/highlights - Update an owned highlight
export async function PUT(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/highlights');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { id, ...data } = body as { id?: string; [key: string]: unknown };

    if (!id) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Highlight ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const existing = await db.highlight.findFirst({
      where: {
        id,
        resource: {
          userId: user.id,
        },
      },
      select: { id: true },
    });

    if (!existing) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Highlight not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const highlight = await db.highlight.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date(),
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: highlight,
      message: 'Highlight updated successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'highlights.update.success', { highlightId: id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'highlights.update.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'highlights.update.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to update highlight' },
      { status: 500 }
    );
  }
}

// DELETE /api/highlights - Delete an owned highlight
export async function DELETE(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/highlights');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const id = request.nextUrl.searchParams.get('id');

    if (!id) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Highlight ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const existing = await db.highlight.findFirst({
      where: {
        id,
        resource: {
          userId: user.id,
        },
      },
      select: { id: true },
    });

    if (!existing) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Highlight not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    await db.highlight.delete({
      where: { id },
    });

    const response = respondJson(ctx, {
      success: true,
      message: 'Highlight deleted successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'highlights.delete.success', { highlightId: id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'highlights.delete.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'highlights.delete.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to delete highlight' },
      { status: 500 }
    );
  }
}
