import { NextRequest } from 'next/server';
import {
  clearSessionCookie,
  getAuthErrorResponse,
  getSessionUser,
  invalidateUserSessions,
} from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';
import { isTrustedOrigin } from '@/lib/request-security';

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/auth/logout');
  try {
    if (!isTrustedOrigin(request)) {
      logApiError(ctx, 'logout.untrusted_origin', new Error('Untrusted origin'));
      return respondJson(ctx, { success: false, error: 'Untrusted origin' }, { status: 403 });
    }

    const session = await getSessionUser(request);
    if (session) {
      await invalidateUserSessions(session.user.id);
    }

    const response = respondJson(ctx, {
      success: true,
      data: {
        loggedOut: true,
      },
    });
    clearSessionCookie(response);
    logApiInfo(ctx, 'logout.success');
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'logout.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'logout.failed', error);
    return respondJson(ctx, { success: false, error: 'Failed to logout' }, { status: 500 });
  }
}
