import { NextRequest } from 'next/server';
import { clearSessionCookie } from '@/lib/session-auth';
import { createApiRequestContext, logApiInfo, respondJson } from '@/lib/observability';

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/auth/logout');
  const response = respondJson(ctx, { success: true });
  clearSessionCookie(response);
  logApiInfo(ctx, 'logout.success');
  return response;
}
