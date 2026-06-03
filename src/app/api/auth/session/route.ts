import { NextRequest, NextResponse } from 'next/server';
import { applySessionCookie, getOrCreateSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/auth/session');
  try {
    const { user, sessionToken } = await getOrCreateSessionUser(request);
    const response = respondJson(ctx, {
      success: true,
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
      },
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'session.resolved', { userId: user.id });
    return response;
  } catch (error) {
    logApiError(ctx, 'session.failed', error);
    return respondJson(ctx, { success: false, error: 'Failed to resolve session' }, { status: 500 });
  }
}
