import { NextRequest } from 'next/server';
import {
  applySessionCookie,
  buildSanitizedUser,
  getAuthErrorResponse,
  getSessionRuntimeConfig,
  getSessionUser,
} from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/auth/session');
  try {
    const session = await getSessionUser(request);
    if (!session) {
      logApiInfo(ctx, 'session.missing');
      return respondJson(ctx, {
        success: true,
        data: {
          authenticated: false,
          user: null,
          config: getSessionRuntimeConfig(),
        },
      });
    }

    const response = respondJson(ctx, {
      success: true,
      data: {
        authenticated: true,
        user: buildSanitizedUser(session.user),
        config: getSessionRuntimeConfig(),
      },
    });
    applySessionCookie(response, session.sessionToken);
    logApiInfo(ctx, 'session.resolved', { userId: session.user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'session.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'session.failed', error);
    return respondJson(ctx, { success: false, error: 'Failed to resolve session' }, { status: 500 });
  }
}
