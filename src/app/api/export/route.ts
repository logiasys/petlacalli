import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// Generate HTML bookmarks file (Netscape Bookmark File Format)
function generateHtmlBookmarks(bookmarks: any[], collections: any[]): string {
  let html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
`;

  // Group bookmarks by collection
  const bookmarksByCollection = new Map<string, any[]>();
  const uncategorized: any[] = [];

  for (const bookmark of bookmarks) {
    if (bookmark.collectionId) {
      if (!bookmarksByCollection.has(bookmark.collectionId)) {
        bookmarksByCollection.set(bookmark.collectionId, []);
      }
      bookmarksByCollection.get(bookmark.collectionId)!.push(bookmark);
    } else {
      uncategorized.push(bookmark);
    }
  }

  // Add uncategorized bookmarks
  if (uncategorized.length > 0) {
    html += `    <DT><H3>Uncategorized</H3>\n`;
    html += `    <DL><p>\n`;
    for (const bookmark of uncategorized) {
      const addDate = Math.floor(new Date(bookmark.createdAt).getTime() / 1000);
      html += `        <DT><A HREF="${bookmark.url}" ADD_DATE="${addDate}">${escapeHtml(bookmark.title || bookmark.url)}</A>\n`;
    }
    html += `    </DL><p>\n`;
  }

  // Add collections with their bookmarks
  for (const collection of collections) {
    const collectionBookmarks = bookmarksByCollection.get(collection.id) || [];
    if (collectionBookmarks.length > 0) {
      html += `    <DT><H3>${escapeHtml(collection.name)}</H3>\n`;
      html += `    <DL><p>\n`;
      for (const bookmark of collectionBookmarks) {
        const addDate = Math.floor(new Date(bookmark.createdAt).getTime() / 1000);
        html += `        <DT><A HREF="${bookmark.url}" ADD_DATE="${addDate}">${escapeHtml(bookmark.title || bookmark.url)}</A>\n`;
      }
      html += `    </DL><p>\n`;
    }
  }

  html += `</DL><p>\n`;

  return html;
}

// Generate JSON bookmarks file
function generateJsonBookmarks(bookmarks: any[], includeTags: boolean, includeNotes: boolean): string {
  const data = bookmarks.map((bookmark) => ({
    url: bookmark.url,
    title: bookmark.title,
    description: bookmark.description,
    ...(includeNotes && { notes: bookmark.notes }),
    ...(includeTags && { tags: bookmark.tags?.map((t: any) => t.name) || [] }),
    collection: bookmark.collection?.name || null,
    isFavorite: bookmark.isFavorite,
    createdAt: bookmark.createdAt,
  }));

  return JSON.stringify(data, null, 2);
}

// Generate CSV bookmarks file
function generateCsvBookmarks(bookmarks: any[], includeTags: boolean, includeNotes: boolean): string {
  const headers = ['URL', 'Title', 'Description'];
  if (includeNotes) headers.push('Notes');
  if (includeTags) headers.push('Tags');
  headers.push('Collection', 'Favorite', 'Created');

  const rows = bookmarks.map((bookmark) => {
    const row = [
      `"${bookmark.url}"`,
      `"${escapeCsv(bookmark.title || '')}"`,
      `"${escapeCsv(bookmark.description || '')}"`,
    ];
    if (includeNotes) row.push(`"${escapeCsv(bookmark.notes || '')}"`);
    if (includeTags) row.push(`"${bookmark.tags?.map((t: any) => t.name).join(';') || ''}"`);
    row.push(`"${escapeCsv(bookmark.collection?.name || '')}"`);
    row.push(`"${bookmark.isFavorite ? 'Yes' : 'No'}"`);
    row.push(`"${new Date(bookmark.createdAt).toISOString()}"`);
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
  try {
    const searchParams = request.nextUrl.searchParams;
    const format = searchParams.get('format') || 'html';
    const collectionId = searchParams.get('collectionId');
    const includeTags = searchParams.get('includeTags') !== 'false';
    const includeNotes = searchParams.get('includeNotes') !== 'false';

    // Build query
    const where: any = {};
    if (collectionId) {
      where.collectionId = collectionId;
    }

    // Fetch bookmarks
    const bookmarks = await db.bookmark.findMany({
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

    // Transform tags
    const transformedBookmarks = bookmarks.map((bookmark) => ({
      ...bookmark,
      tags: bookmark.tags.map((bt) => bt.tag),
    }));

    // Fetch collections
    const collections = await db.collection.findMany();

    let content: string;
    let contentType: string;
    let fileExtension: string;

    switch (format) {
      case 'json':
        content = generateJsonBookmarks(transformedBookmarks, includeTags, includeNotes);
        contentType = 'application/json';
        fileExtension = 'json';
        break;
      case 'csv':
        content = generateCsvBookmarks(transformedBookmarks, includeTags, includeNotes);
        contentType = 'text/csv';
        fileExtension = 'csv';
        break;
      case 'html':
      default:
        content = generateHtmlBookmarks(transformedBookmarks, collections);
        contentType = 'text/html';
        fileExtension = 'html';
        break;
    }

    return new NextResponse(content, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="bookmarks.${fileExtension}"`,
      },
    });
  } catch (error) {
    console.error('Error exporting bookmarks:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to export bookmarks' },
      { status: 500 }
    );
  }
}
