import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

type LogLevel = 'info' | 'error';

export interface ApiRequestContext {
  requestId: string;
  route: string;
  method: string;
  startedAt: number;
}

export function createApiRequestContext(request: NextRequest, route: string): ApiRequestContext {
  return {
    requestId: request.headers.get('x-request-id') || crypto.randomUUID(),
    route,
    method: request.method,
    startedAt: Date.now(),
  };
}

function writeLog(level: LogLevel, ctx: ApiRequestContext, event: string, payload?: Record<string, unknown>) {
  const base = {
    ts: new Date().toISOString(),
    level,
    requestId: ctx.requestId,
    route: ctx.route,
    method: ctx.method,
    event,
    durationMs: Date.now() - ctx.startedAt,
    ...payload,
  };
  const serialized = JSON.stringify(base);
  if (level === 'error') {
    console.error(serialized);
    return;
  }
  console.log(serialized);
}

export function logApiInfo(ctx: ApiRequestContext, event: string, payload?: Record<string, unknown>) {
  writeLog('info', ctx, event, payload);
}

export function logApiError(
  ctx: ApiRequestContext,
  event: string,
  error: unknown,
  payload?: Record<string, unknown>
) {
  const message = error instanceof Error ? error.message : String(error);
  writeLog('error', ctx, event, { ...payload, error: message });
}

export function respondJson(
  ctx: ApiRequestContext,
  body: unknown,
  init?: Parameters<typeof NextResponse.json>[1]
) {
  const response = NextResponse.json(body, init);
  response.headers.set('x-request-id', ctx.requestId);
  return response;
}
