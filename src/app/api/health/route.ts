import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

type DependencyStatus = 'ok' | 'degraded';

async function checkDatabase(): Promise<{ status: DependencyStatus; latencyMs: number; error?: string }> {
  const startedAt = Date.now();
  try {
    await db.$queryRawUnsafe('SELECT 1');
    return { status: 'ok', latencyMs: Date.now() - startedAt };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown database error';
    return { status: 'degraded', latencyMs: Date.now() - startedAt, error: message.slice(0, 180) };
  }
}

export async function GET() {
  const database = await checkDatabase();
  const status = database.status === 'ok' ? 'ok' : 'degraded';

  return NextResponse.json(
    {
      status,
      service: 'petlacalli',
      checkedAt: new Date().toISOString(),
      version: process.env.npm_package_version || 'unknown',
      dependencies: {
        database,
      },
    },
    {
      status: status === 'ok' ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
