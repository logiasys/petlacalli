import { NextRequest, NextResponse } from 'next/server';
import { applySessionCookie, createSessionForUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/auth/login');
  try {
    const body = (await request.json().catch(() => ({}))) as { email?: string; name?: string };
    if (!body.email || !body.email.trim()) {
      return respondJson(ctx, { success: false, error: 'Email is required' }, { status: 400 });
    }

    const { user, sessionToken } = await createSessionForUser(body.email, body.name || null);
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
    logApiInfo(ctx, 'login.success', { userId: user.id });
    return response;
  } catch (error) {
    logApiError(ctx, 'login.failed', error);
    return respondJson(ctx, { success: false, error: 'Failed to login' }, { status: 500 });
  }
}
