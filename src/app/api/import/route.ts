import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { applySessionCookie, getAuthErrorResponse, requireSessionUser } from '@/lib/session-auth';
import { createApiRequestContext, logApiError, logApiInfo, respondJson } from '@/lib/observability';
import { serializeResourceProperties } from '@/modules/resources/properties';
import { findOrCreateUserTag } from '@/lib/user-tags';

interface ParsedBookmark {
  url: string;
  title: string;
  description?: string;
  notes?: string;
  tags?: string[];
  folder?: string;
  addDate?: string;
  icon?: string;
  siteName?: string;
  image?: string;
  resourceType?: string;
  properties?: Record<string, string>;
  isFavorite?: boolean;
  isArchived?: boolean;
  readLater?: boolean;
}

const ROOT_FOLDER_NAMES = new Set([
  'root',
  'roots',
  'bookmark_bar',
  'other',
  'synced',
  'toolbar',
  'menu',
  'mobile',
  'bookmarks menu',
  'other bookmarks',
  'mobile bookmarks',
]);

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#x2F;/gi, '/')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

function stripHtml(text: string): string {
  return decodeHtmlEntities(text.replace(/<[^>]+>/g, '').trim());
}

function extractAttribute(token: string, attrName: string): string | null {
  const regex = new RegExp(`${attrName}="([^"]*)"`, 'i');
  const match = token.match(regex);
  return match ? decodeHtmlEntities(match[1].trim()) : null;
}

function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const url = new URL(trimmed);
    url.hash = '';

    if ((url.protocol === 'http:' && url.port === '80') || (url.protocol === 'https:' && url.port === '443')) {
      url.port = '';
    }

    if (url.pathname.length > 1) {
      url.pathname = url.pathname.replace(/\/+$/, '');
      if (!url.pathname) {
        url.pathname = '/';
      }
    }

    return url.toString();
  } catch {
    return trimmed;
  }
}

function parseHtmlBookmarks(html: string): ParsedBookmark[] {
  const bookmarks: ParsedBookmark[] = [];
  const tokenRegex =
    /<DT><H3[^>]*>[\s\S]*?<\/H3>|<DL[^>]*>|<\/DL>|<DT><A[^>]*>[\s\S]*?<\/A>|<DD>[\s\S]*?(?=<DT>|<\/DL>|<DL|$)/gi;

  const folderStack: string[] = [];
  let pendingFolder: string | null = null;
  let lastBookmark: ParsedBookmark | null = null;

  for (const tokenMatch of html.matchAll(tokenRegex)) {
    const token = tokenMatch[0];
    const lowerToken = token.toLowerCase();

    if (lowerToken.startsWith('<dt><h3')) {
      const folderMatch = token.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
      pendingFolder = folderMatch ? stripHtml(folderMatch[1]) : null;
      continue;
    }

    if (lowerToken.startsWith('<dl')) {
      if (pendingFolder) {
        folderStack.push(pendingFolder);
        pendingFolder = null;
      }
      continue;
    }

    if (lowerToken.startsWith('</dl')) {
      if (pendingFolder) {
        pendingFolder = null;
      } else if (folderStack.length > 0) {
        folderStack.pop();
      }
      continue;
    }

    if (lowerToken.startsWith('<dt><a')) {
      const href = extractAttribute(token, 'href');
      if (!href) {
        continue;
      }

      const titleMatch = token.match(/<a[^>]*>([\s\S]*?)<\/a>/i);
      const tagsAttr = extractAttribute(token, 'tags');
      const bookmark: ParsedBookmark = {
        url: href,
        title: stripHtml(titleMatch?.[1] || href),
        folder: folderStack.length > 0 ? folderStack.join('/') : undefined,
        addDate: extractAttribute(token, 'add_date') || undefined,
        icon: extractAttribute(token, 'icon') || undefined,
        tags: tagsAttr
          ? tagsAttr
              .split(',')
              .map((tag) => tag.trim().toLowerCase())
              .filter(Boolean)
          : undefined,
      };
      bookmarks.push(bookmark);
      lastBookmark = bookmark;
      continue;
    }

    if (lowerToken.startsWith('<dd>') && lastBookmark) {
      lastBookmark.description = stripHtml(token.replace(/^<dd>/i, ''));
    }
  }

  return bookmarks.filter((bookmark) => bookmark.url);
}

function parseJsonBookmarks(json: string): ParsedBookmark[] {
  try {
    const data = JSON.parse(json);
    const bookmarks: ParsedBookmark[] = [];

    const parseNode = (node: any, path: string[] = []) => {
      if (!node) return;

      if (Array.isArray(node)) {
        node.forEach((child) => parseNode(child, path));
        return;
      }

      if (typeof node !== 'object') {
        return;
      }

      const rawUrl = typeof node.url === 'string' ? node.url : typeof node.uri === 'string' ? node.uri : null;
      const isRealUrl = rawUrl && !rawUrl.startsWith('place:') && !rawUrl.startsWith('javascript:');

      if (isRealUrl) {
        const rawTags = Array.isArray(node.tags)
          ? node.tags
          : typeof node.tags === 'string'
            ? node.tags.split(/[;,]/)
            : [];

        bookmarks.push({
          url: rawUrl,
          title: node.title || node.name || rawUrl,
          description: node.description || node.note || node.notes || undefined,
          notes: node.notes || node.note || undefined,
          tags: rawTags
            .map((tag: string) => String(tag).trim().toLowerCase())
            .filter(Boolean),
          folder: path.length > 0 ? path.join('/') : undefined,
          icon: node.icon || node.favicon || undefined,
          siteName: node.siteName || undefined,
          image: node.image || node.previewImage || undefined,
          resourceType: typeof node.resourceType === 'string' ? node.resourceType : undefined,
          properties: node.properties && typeof node.properties === 'object' ? node.properties : undefined,
          isFavorite: Boolean(node.isFavorite),
          isArchived: Boolean(node.isArchived),
          readLater: Boolean(node.readLater),
        });
      }

      const children =
        (Array.isArray(node.children) && node.children) ||
        (Array.isArray(node.items) && node.items) ||
        (Array.isArray(node.bookmarks) && node.bookmarks) ||
        (Array.isArray(node.nodes) && node.nodes) ||
        null;

      if (!children) {
        return;
      }

      const folderName = String(node.name || node.title || '').trim();
      const shouldIncludeFolder =
        !!folderName &&
        !ROOT_FOLDER_NAMES.has(folderName.toLowerCase()) &&
        !(isRealUrl && children.length > 0);

      const nextPath = shouldIncludeFolder ? [...path, folderName] : path;
      children.forEach((child) => parseNode(child, nextPath));
    };

    if (Array.isArray(data)) {
      parseNode(data, []);
    } else if (Array.isArray(data.items)) {
      parseNode(data.items, []);
    } else if (data.roots && typeof data.roots === 'object') {
      Object.values(data.roots).forEach((root) => parseNode(root, []));
    } else {
      parseNode(data, []);
    }

    return bookmarks;
  } catch {
    return [];
  }
}

function parseCsvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const pushCell = () => {
    row.push(cell.trim());
    cell = '';
  };

  const pushRow = () => {
    if (row.length > 1 || row[0]) {
      rows.push(row.map((value) => value.replace(/^"|"$/g, '').replace(/""/g, '"').trim()));
    }
    row = [];
  };

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    const next = csv[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      pushCell();
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') {
        i++;
      }
      pushCell();
      pushRow();
      continue;
    }

    cell += char;
  }

  if (cell || row.length > 0) {
    pushCell();
    pushRow();
  }

  return rows;
}

function parseCsvBookmarks(csv: string): ParsedBookmark[] {
  const rows = parseCsvRows(csv);
  if (rows.length < 2) {
    return [];
  }

  const header = rows[0].map((column) => column.toLowerCase().trim());
  const urlIndex = header.findIndex((value) => ['url', 'link', 'href'].includes(value));
  const titleIndex = header.findIndex((value) => ['title', 'name'].includes(value));
  const descIndex = header.findIndex((value) => ['description', 'desc', 'notes', 'note'].includes(value));
  const tagsIndex = header.findIndex((value) => ['tags', 'labels'].includes(value));
  const folderIndex = header.findIndex((value) => ['folder', 'collection', 'group'].includes(value));
  const resourceTypeIndex = header.findIndex((value) => ['resource type', 'resource_type', 'type'].includes(value));
  const siteIndex = header.findIndex((value) => ['site', 'site name', 'site_name', 'domain'].includes(value));
  const favoriteIndex = header.findIndex((value) => ['favorite', 'isfavorite', 'is favorite'].includes(value));
  const archivedIndex = header.findIndex((value) => ['archived', 'isarchived', 'is archived'].includes(value));
  const readLaterIndex = header.findIndex((value) => ['read later', 'read_later', 'readlater'].includes(value));

  if (urlIndex === -1) {
    return [];
  }

  const bookmarks: ParsedBookmark[] = [];
  for (const row of rows.slice(1)) {
    const rawUrl = row[urlIndex];
    if (!rawUrl) {
      continue;
    }

    const tags = tagsIndex >= 0
      ? (row[tagsIndex] || '')
          .split(/[;,]/)
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean)
      : undefined;

    bookmarks.push({
      url: rawUrl,
      title: (titleIndex >= 0 ? row[titleIndex] : '') || rawUrl,
      description: descIndex >= 0 ? row[descIndex] || undefined : undefined,
      notes: descIndex >= 0 && header[descIndex] !== 'description' && header[descIndex] !== 'desc' ? row[descIndex] || undefined : undefined,
      tags,
      folder: folderIndex >= 0 ? row[folderIndex] || undefined : undefined,
      resourceType: resourceTypeIndex >= 0 ? row[resourceTypeIndex] || undefined : undefined,
      siteName: siteIndex >= 0 ? row[siteIndex] || undefined : undefined,
      isFavorite: favoriteIndex >= 0 ? /^yes|true|1$/i.test(row[favoriteIndex] || '') : undefined,
      isArchived: archivedIndex >= 0 ? /^yes|true|1$/i.test(row[archivedIndex] || '') : undefined,
      readLater: readLaterIndex >= 0 ? /^yes|true|1$/i.test(row[readLaterIndex] || '') : undefined,
    });
  }

  return bookmarks;
}

async function ensureCollectionPath(
  folderPath: string,
  source: string,
  cache: Map<string, string>,
  userId: string
): Promise<string | null> {
  const segments = folderPath
    .split('/')
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length === 0) {
    return null;
  }

  let parentId: string | null = null;
  let currentPath = '';

  for (const segment of segments) {
    currentPath = currentPath ? `${currentPath}/${segment}` : segment;

    if (cache.has(currentPath)) {
      parentId = cache.get(currentPath)!;
      continue;
    }

    const existing = await db.collection.findFirst({
      where: { name: segment, parentId, userId },
    });

    const collection =
      existing ||
      (await db.collection.create({
        data: {
          name: segment,
          description: `Imported from ${source}`,
          parentId,
          userId,
        },
      }));

    cache.set(currentPath, collection.id);
    parentId = collection.id;
  }

  return parentId;
}

// POST /api/import - Import bookmarks
export async function POST(request: NextRequest) {
  const ctx = createApiRequestContext(request, '/api/import');
  try {
    const { user, sessionToken } = await requireSessionUser(request);
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const source = (formData.get('source') as string) || 'unknown';
    const createCollections = formData.get('createCollections') === 'true';

    if (!file) {
      const response = respondJson(
        ctx,
        { success: false, error: 'File is required' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const content = await file.text();
    const fileName = file.name.toLowerCase();
    let parsedBookmarks: ParsedBookmark[] = [];

    if (fileName.endsWith('.html') || fileName.endsWith('.htm')) {
      parsedBookmarks = parseHtmlBookmarks(content);
    } else if (fileName.endsWith('.json')) {
      parsedBookmarks = parseJsonBookmarks(content);
    } else if (fileName.endsWith('.csv')) {
      parsedBookmarks = parseCsvBookmarks(content);
    } else {
      const response = respondJson(
        ctx,
        { success: false, error: 'Unsupported file format. Use HTML, JSON, or CSV.' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const normalizedParsed = parsedBookmarks
      .map((bookmark) => ({
        ...bookmark,
        url: normalizeUrl(bookmark.url),
        title: bookmark.title?.trim() || bookmark.url,
        description: bookmark.description?.trim() || undefined,
        notes: bookmark.notes?.trim() || undefined,
        folder: bookmark.folder?.trim() || undefined,
        siteName: bookmark.siteName?.trim() || undefined,
        image: bookmark.image?.trim() || undefined,
        resourceType: bookmark.resourceType?.trim() || undefined,
        properties: bookmark.properties || undefined,
      }))
      .filter((bookmark) => bookmark.url);

    if (normalizedParsed.length === 0) {
      await db.importHistory.create({
        data: {
          fileName: file.name,
          fileType: fileName.split('.').pop() as 'html' | 'json' | 'csv',
          source,
          bookmarksCount: 0,
          status: 'failed',
          error: 'No bookmarks found in file',
        },
      });

      const response = respondJson(
        ctx,
        { success: false, error: 'No bookmarks found in file' },
        { status: 400 }
      );
      applySessionCookie(response, sessionToken);
      return response;
    }

    const existingUrls = await db.resource.findMany({
      where: { userId: user.id },
      select: { url: true },
    });
    const existingNormalizedSet = new Set(existingUrls.map((bookmark) => normalizeUrl(bookmark.url)));

    const collectionCache = new Map<string, string>();
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const bookmark of normalizedParsed) {
      try {
        if (existingNormalizedSet.has(bookmark.url)) {
          skipped++;
          continue;
        }

        let collectionId: string | null = null;
        if (createCollections && bookmark.folder) {
          collectionId = await ensureCollectionPath(bookmark.folder, source, collectionCache, user.id);
        }

        const tagConnections: { tagId: string }[] = [];
        if (bookmark.tags?.length) {
          for (const tagName of bookmark.tags) {
            const tag = await findOrCreateUserTag(tagName, user.id);
            tagConnections.push({ tagId: tag.id });
          }
        }

        await db.resource.create({
          data: {
            url: bookmark.url,
            title: bookmark.title || null,
            description: bookmark.description || null,
            notes: bookmark.notes || null,
            favicon: bookmark.icon || null,
            siteName: bookmark.siteName || null,
            image: bookmark.image || null,
            resourceType: bookmark.resourceType || 'link',
            properties: serializeResourceProperties(bookmark.properties),
            isFavorite: bookmark.isFavorite || false,
            isArchived: bookmark.isArchived || false,
            readLater: bookmark.readLater || false,
            collectionId,
            userId: user.id,
            tags: {
              create: tagConnections,
            },
          },
        });

        existingNormalizedSet.add(bookmark.url);
        imported++;
      } catch {
        errors.push(`Failed to import: ${bookmark.url}`);
      }
    }

    await db.importHistory.create({
      data: {
        fileName: file.name,
        fileType: fileName.split('.').pop() as 'html' | 'json' | 'csv',
        source,
        bookmarksCount: imported,
        status: errors.length > 0 && imported === 0 ? 'failed' : 'completed',
        error: errors.length > 0 ? errors.slice(0, 5).join('; ') : null,
      },
    });

    const response = respondJson(ctx, {
      success: true,
      data: {
        imported,
        skipped,
        total: normalizedParsed.length,
        errors: errors.slice(0, 10),
      },
      message: `Successfully imported ${imported} bookmarks`,
    });
    applySessionCookie(response, sessionToken);
    logApiInfo(ctx, 'import.success', { imported, skipped, total: normalizedParsed.length, userId: user.id });
    return response;
  } catch (error) {
    const authError = getAuthErrorResponse(error);
    if (authError) {
      logApiError(ctx, 'import.denied', error);
      return respondJson(ctx, { success: false, error: authError.message }, { status: authError.status });
    }

    logApiError(ctx, 'import.failed', error);
    return respondJson(ctx, { success: false, error: 'Failed to import bookmarks' }, { status: 500 });
  }
}
