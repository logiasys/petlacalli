import { NextRequest } from 'next/server';
import {
  applySessionCookie,
  buildSanitizedUser,
  createSessionForUser,
  getAuthErrorResponse,
} from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';
import { checkRateLimit } from '@/lib/rate-limit';
import { isTrustedOrigin, resolveClientIp } from '@/lib/request-security';

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/auth/login');
  try {
    if (!isTrustedOrigin(request)) {
      logApiError(ctx, 'login.untrusted_origin', new Error('Untrusted origin'));
      return respondJson(ctx, { success: false, error: 'Untrusted origin' }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as { email?: string; name?: string; accessCode?: string };
    if (!body.email || !body.email.trim()) {
      return respondJson(ctx, { success: false, error: 'Email is required' }, { status: 400 });
    }

    const normalizedEmail = body.email.trim().toLowerCase();
    const rateLimit = checkRateLimit(
      `auth-login:${resolveClientIp(request)}:${normalizedEmail}`,
      8,
      10 * 60 * 1000
    );

    if (!rateLimit.allowed) {
      logApiError(ctx, 'login.rate_limited', new Error('Rate limit exceeded'), {
        email: normalizedEmail,
      });
      return respondJson(
        ctx,
        { success: false, error: 'Too many login attempts. Try again in a few minutes.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfterSeconds),
          },
        }
      );
    }

    const { user, sessionToken } = await createSessionForUser(
      request,
      normalizedEmail,
      body.name || null,
      body.accessCode || null
    );
    const response = respondJson(ctx, {
      success: true,
      data: {
        authenticated: true,
        user: buildSanitizedUser(user),
      },
    });
    response.headers.set('x-rate-limit-remaining', String(rateLimit.remaining));
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'login.success', { userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'login.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'login.failed', error);
    return respondJson(ctx, { success: false, error: 'Failed to login' }, { status: 500 });
  }
}
