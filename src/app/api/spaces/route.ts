import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import {
  applySessionCookie,
  getAuthErrorResponse,
  requireSessionUser,
} from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

// GET /api/spaces - List all context spaces for current session user
export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/spaces');
  try {
    const { user, sessionToken } = await requireSessionUser(request);

    const spaces = await db.space.findMany({
      where: { userId: user.id },
      include: {
        _count: {
          select: { items: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const response = respondJson(ctx, {
      success: true,
      data: spaces.map((space) => ({
        ...space,
        itemCount: space._count.items,
        _count: undefined,
      })),
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'spaces.list.success', { total: spaces.length, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'spaces.list.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'spaces.list.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to fetch spaces' },
      { status: 500 }
    );
  }
}

// POST /api/spaces - Create a new context space for current user
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/spaces');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { name, description, graph, color } = body;

    if (!name?.trim()) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space name is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const maxSortOrder = await db.space.aggregate({
      where: { userId: user.id },
      _max: { sortOrder: true },
    });

    const space = await db.space.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        graph: typeof graph === 'string' ? graph : JSON.stringify({ edges: [] }),
        color: color || null,
        sortOrder: (maxSortOrder._max.sortOrder || 0) + 1,
        userId: user.id,
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: space,
      message: 'Space created successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'spaces.create.success', { spaceId: space.id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'spaces.create.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'spaces.create.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to create space' },
      { status: 500 }
    );
  }
}

// PUT /api/spaces - Update a space owned by current user
export async function PUT(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/spaces');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const body = await request.json();
    const { id, ...data } = body;

    if (!id) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const owned = await db.space.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!owned) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const updatedSpace = await db.space.update({
      where: { id },
      data: {
        ...data,
        name: typeof data.name === 'string' ? data.name.trim() : undefined,
        description:
          typeof data.description === 'string' ? data.description.trim() || null : data.description,
        graph: typeof data.graph === 'string' ? data.graph : data.graph,
        updatedAt: new Date(),
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: updatedSpace,
      message: 'Space updated successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'spaces.update.success', { spaceId: id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'spaces.update.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'spaces.update.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to update space' },
      { status: 500 }
    );
  }
}

// DELETE /api/spaces - Delete a space owned by current user
export async function DELETE(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/spaces');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const id = request.nextUrl.searchParams.get('id');

    if (!id) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space ID is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const owned = await db.space.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!owned) {
      const response = respondJson(
        ctx,
        { success: false, error: 'Space not found' },
        { status: 404 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    await db.space.delete({
      where: { id },
    });

    const response = respondJson(ctx, {
      success: true,
      message: 'Space deleted successfully',
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'spaces.delete.success', { spaceId: id, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'spaces.delete.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'spaces.delete.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to delete space' },
      { status: 500 }
    );
  }
}
