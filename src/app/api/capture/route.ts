import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { inferResourceHeuristic } from '@/modules/resources/enrichment';
import { inferResourceProperties, parseResourceProperties, serializeResourceProperties } from '@/modules/resources/properties';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';

function normalizeUrl(rawUrl: string): string {
  const trimmedUrl = rawUrl.trim();

  try {
    const parsedUrl = new URL(trimmedUrl);
    parsedUrl.protocol = parsedUrl.protocol.toLowerCase();
    parsedUrl.hostname = parsedUrl.hostname.toLowerCase();
    parsedUrl.hash = '';
    if (
      (parsedUrl.protocol === 'https:' && parsedUrl.port === '443') ||
      (parsedUrl.protocol === 'http:' && parsedUrl.port === '80')
    ) {
      parsedUrl.port = '';
    }
    if (parsedUrl.pathname.length > 1) {
      parsedUrl.pathname = parsedUrl.pathname.replace(/\/+$/, '');
    }
    parsedUrl.searchParams.sort();
    return parsedUrl.toString();
  } catch {
    return trimmedUrl;
  }
}

function extractUrlFromText(text: string | null | undefined): string | null {
  if (!text) return null;
  const match = text.match(/https?:\/\/[^\s]+/);
  return match ? match[0] : null;
}

export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/capture');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const contentType = request.headers.get('content-type') || '';
    let url: string | null = null;
    let title: string | null = null;
    let description: string | null = null;
    let image: string | null = null;
    let resourceType: string | null = null;
    let properties: unknown = null;
    let source = 'unknown';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      title = (formData.get('title') as string | null) || null;
      description = (formData.get('description') as string | null) || null;
      url = (formData.get('url') as string | null) || extractUrlFromText(description);
      source = 'share-target';
    } else {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (body) {
        url = typeof body.url === 'string' ? body.url : null;
        title = typeof body.title === 'string' ? body.title : null;
        description = typeof body.description === 'string' ? body.description : null;
        image = typeof body.image === 'string' ? body.image : null;
        resourceType = typeof body.resourceType === 'string' ? body.resourceType : null;
        properties = body.properties ?? null;
        source = typeof body.source === 'string' ? body.source : 'quick-add';
      }
    }

    if (!url) {
      return respondJson(ctx, { success: false, error: 'URL is required' }, { status: 400 });
    }

    const normalizedUrl = normalizeUrl(url);
    const heuristic = inferResourceHeuristic(normalizedUrl, title, description);
    const normalizedProperties = serializeResourceProperties(properties as Record<string, string> | null | undefined)
      || serializeResourceProperties(
        inferResourceProperties(resourceType || heuristic.resourceType, normalizedUrl, title, description)
      );
    const existing = await db.resource.findFirst({
      where: { url: normalizedUrl, userId: user.id },
      include: {
        tags: { include: { tag: true } },
        collection: true,
      },
    });

    if (existing) {
      const response = respondJson(ctx, {
        success: true,
        duplicate: true,
        source,
        data: { ...existing, properties: parseResourceProperties(existing.properties), tags: existing.tags.map((entry) => entry.tag) },
      });
      applySessionCookie(response, sessionToken);
      logApiInfo(ctx, 'capture.duplicate', { resourceId: existing.id, source });
      return response;
    }

    const created = await db.resource.create({
      data: {
        url: normalizedUrl,
        title: title || normalizedUrl,
        description: description || null,
        image: image || null,
        resourceType: resourceType || heuristic.resourceType,
        properties: normalizedProperties,
        siteName: heuristic.siteName,
        userId: user.id,
      },
      include: {
        tags: { include: { tag: true } },
        collection: true,
      },
    });

    const response = respondJson(ctx, {
      success: true,
      duplicate: false,
      source,
      data: { ...created, properties: parseResourceProperties(created.properties), tags: created.tags.map((entry) => entry.tag) },
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'capture.created', { resourceId: created.id, source });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'capture.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'capture.failed', error);
    return respondJson(ctx, { success: false, error: 'Failed to capture resource' }, { status: 500 });
  }
}
