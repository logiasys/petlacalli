import { NextRequest } from 'next/server';
import { applySessionCookie, getOrCreateSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

type PerformanceMetricPayload = {
  metric?: unknown;
  valueMs?: unknown;
  budgetMs?: unknown;
  degraded?: unknown;
  path?: unknown;
  ts?: unknown;
};

function isFiniteNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value);
}

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/telemetry/performance');
  try {
    const { user, sessionToken } = await getOrCreateSessionUser(request);
    const body = (await request.json().catch(() => ({}))) as PerformanceMetricPayload;

    const metric = typeof body.metric === 'string' ? body.metric.trim() : '';
    const valueMs = body.valueMs;
    const budgetMs = body.budgetMs;
    const degraded = typeof body.degraded === 'boolean' ? body.degraded : false;
    const path = typeof body.path === 'string' ? body.path : '';

    if (!metric || !isFiniteNumber(valueMs) || !isFiniteNumber(budgetMs)) {
      const badResponse = respondJson(
        ctx,
        { success: false, error: 'Invalid telemetry payload' },
        { status: 400 }
      );
      applySessionCookie(badResponse, sessionToken);
      return badResponse;
    }

    const roundedValue = Math.round(valueMs * 100) / 100;
    const roundedBudget = Math.round(budgetMs * 100) / 100;

    logApiInfo(ctx, 'telemetry.performance.ingest', {
      userId: user.id,
      metric,
      valueMs: roundedValue,
      budgetMs: roundedBudget,
      deltaMs: Math.round((roundedValue - roundedBudget) * 100) / 100,
      degraded,
      path,
      clientTs: typeof body.ts === 'string' ? body.ts : null,
    });

    const response = respondJson(ctx, { success: true });
    applySessionCookie(response, sessionToken);
    return response;
  } catch (error) {
    logApiError(ctx, 'telemetry.performance.failed', error);
    return respondJson(
      ctx,
      { success: false, error: 'Failed to ingest performance telemetry' },
      { status: 500 }
    );
  }
}
