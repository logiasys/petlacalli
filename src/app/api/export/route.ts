import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo } from '@/lib/observability';
import { parseResourceProperties } from '@/modules/resources/properties';

const EXPORT_SCHEMA_VERSION = 'petlacalli.resource-export.v1';

interface ExportResource {
  id: string;
  url: string;
  title: string | null;
  description: string | null;
  notes: string | null;
  properties: Record<string, string> | null;
  favicon: string | null;
  image: string | null;
  siteName: string | null;
  isFavorite: boolean;
  isArchived: boolean;
  readLater: boolean;
  resourceType: string | null;
  httpStatus: number | null;
  lastChecked: Date | null;
  createdAt: Date;
  updatedAt: Date;
  collectionId: string | null;
  collection: { id: string; name: string } | null;
  tags: Array<{ id: string; name: string; color: string | null }>;
}

interface ExportCollection {
  id: string;
  name: string;
}

function generateHtmlBookmarks(resources: ExportResource[], collections: ExportCollection[]): string {
  let html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
`;

  const resourcesByCollection = new Map<string, ExportResource[]>();
  const uncategorized: ExportResource[] = [];

  for (const resource of resources) {
    if (resource.collectionId) {
      if (!resourcesByCollection.has(resource.collectionId)) {
        resourcesByCollection.set(resource.collectionId, []);
      }
      resourcesByCollection.get(resource.collectionId)!.push(resource);
    } else {
      uncategorized.push(resource);
    }
  }

  if (uncategorized.length > 0) {
    html += `    <DT><H3>Uncategorized</H3>\n`;
    html += `    <DL><p>\n`;
    for (const resource of uncategorized) {
      const addDate = Math.floor(new Date(resource.createdAt).getTime() / 1000);
      html += `        <DT><A HREF="${resource.url}" ADD_DATE="${addDate}">${escapeHtml(resource.title || resource.url)}</A>\n`;
    }
    html += `    </DL><p>\n`;
  }

  for (const collection of collections) {
    const collectionResources = resourcesByCollection.get(collection.id) || [];
    if (collectionResources.length > 0) {
      html += `    <DT><H3>${escapeHtml(collection.name)}</H3>\n`;
      html += `    <DL><p>\n`;
      for (const resource of collectionResources) {
        const addDate = Math.floor(new Date(resource.createdAt).getTime() / 1000);
        html += `        <DT><A HREF="${resource.url}" ADD_DATE="${addDate}">${escapeHtml(resource.title || resource.url)}</A>\n`;
      }
      html += `    </DL><p>\n`;
    }
  }

  html += `</DL><p>\n`;

  return html;
}

function generateJsonResources(resources: ExportResource[], includeTags: boolean, includeNotes: boolean): string {
  const data = {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    resources: resources.map((resource) => ({
      id: resource.id,
      url: resource.url,
      title: resource.title,
      description: resource.description,
      ...(includeNotes && { notes: resource.notes }),
      properties: resource.properties,
      ...(includeTags && { tags: resource.tags.map((tag) => tag.name) }),
      collection: resource.collection?.name || null,
      collectionId: resource.collectionId,
      resourceType: resource.resourceType || 'link',
      siteName: resource.siteName,
      favicon: resource.favicon,
      image: resource.image,
      isFavorite: resource.isFavorite,
      isArchived: resource.isArchived,
      readLater: resource.readLater,
      httpStatus: resource.httpStatus,
      lastChecked: resource.lastChecked,
      createdAt: resource.createdAt,
      updatedAt: resource.updatedAt,
    })),
  };

  return JSON.stringify(data, null, 2);
}

function generateCsvResources(resources: ExportResource[], includeTags: boolean, includeNotes: boolean): string {
  const headers = ['URL', 'Title', 'Description', 'Resource Type', 'Site'];
  if (includeNotes) headers.push('Notes');
  if (includeTags) headers.push('Tags');
  headers.push('Collection', 'Favorite', 'Archived', 'Read Later', 'Created', 'Updated');

  const rows = resources.map((resource) => {
    const row = [
      `"${resource.url}"`,
      `"${escapeCsv(resource.title || '')}"`,
      `"${escapeCsv(resource.description || '')}"`,
      `"${escapeCsv(resource.resourceType || 'link')}"`,
      `"${escapeCsv(resource.siteName || '')}"`,
    ];
    if (includeNotes) row.push(`"${escapeCsv(resource.notes || '')}"`);
    if (includeTags) row.push(`"${resource.tags.map((tag) => tag.name).join(';') || ''}"`);
    row.push(`"${escapeCsv(resource.collection?.name || '')}"`);
    row.push(`"${resource.isFavorite ? 'Yes' : 'No'}"`);
    row.push(`"${resource.isArchived ? 'Yes' : 'No'}"`);
    row.push(`"${resource.readLater ? 'Yes' : 'No'}"`);
    row.push(`"${new Date(resource.createdAt).toISOString()}"`);
    row.push(`"${new Date(resource.updatedAt).toISOString()}"`);
    return row.join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCsv(text: string): string {
  return text.replace(/"/g, '""');
}

// GET /api/export - Export bookmarks
export async function GET(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/export');
  try {
    const { user } = await requireSessionUser(request);
    const searchParams = request.nextUrl.searchParams;
    const format = searchParams.get('format') || 'html';
    const collectionId = searchParams.get('collectionId');
    const includeTags = searchParams.get('includeTags') !== 'false';
    const includeNotes = searchParams.get('includeNotes') !== 'false';

    const where: { userId: string; collectionId?: string } = { userId: user.id };
    if (collectionId) {
      const ownedCollection = await db.collection.findFirst({
        where: { id: collectionId, userId: user.id },
        select: { id: true },
      });
      if (!ownedCollection) {
        return NextResponse.json({ success: false, error: 'Collection not found' }, { status: 404 });
      }
      where.collectionId = collectionId;
    }

    const resources = await db.resource.findMany({
      where,
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        collection: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const transformedResources: ExportResource[] = resources.map((resource) => ({
      ...resource,
      properties: parseResourceProperties(resource.properties),
      collection: resource.collection ? { id: resource.collection.id, name: resource.collection.name } : null,
      tags: resource.tags.map((resourceTag) => resourceTag.tag),
    }));

    const collections: ExportCollection[] = await db.collection.findMany({
      where: { userId: user.id },
      select: { id: true, name: true },
    });

    let content: string;
    let contentType: string;
    let fileExtension: string;
    let fileName: string;

    switch (format) {
      case 'json':
        content = generateJsonResources(transformedResources, includeTags, includeNotes);
        contentType = 'application/json';
        fileExtension = 'json';
        fileName = 'petlacalli-resources.json';
        break;
      case 'csv':
        content = generateCsvResources(transformedResources, includeTags, includeNotes);
        contentType = 'text/csv';
        fileExtension = 'csv';
        fileName = 'petlacalli-resources.csv';
        break;
      case 'html':
      default:
        content = generateHtmlBookmarks(transformedResources, collections);
        contentType = 'text/html';
        fileExtension = 'html';
        fileName = 'bookmarks.html';
        break;
    }

    logApiInfo(ctx, 'export.success', {
      userId: user.id,
      format,
      collectionId: collectionId || null,
      totalResources: transformedResources.length,
    });

    return new NextResponse(content, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'X-Petlacalli-Export-Schema': format === 'html' ? 'netscape-bookmarks' : EXPORT_SCHEMA_VERSION,
      },
    });
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'export.denied', error);
      return NextResponse.json({ success: false, error: authError.message }, { status: authError.status });
    }
    logApiError(ctx, 'export.failed', error);
    return NextResponse.json(
      { success: false, error: 'Failed to export bookmarks' },
      { status: 500 }
    );
  }
}
