import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

interface ParsedBookmark {
  url: string;
  title: string;
  description?: string;
  tags?: string[];
  folder?: string;
  addDate?: string;
  icon?: string;
}

// Parse HTML bookmarks file (Netscape Bookmark File Format)
function parseHtmlBookmarks(html: string): ParsedBookmark[] {
  const bookmarks: ParsedBookmark[] = [];
  const folderRegex = /<DT><H3[^>]*>([^<]+)<\/H3>/gi;
  const linkRegex = /<DT><A[^>]*HREF="([^"]+)"[^>]*>([^<]+)<\/A>/gi;

  let currentFolder = 'Uncategorized';
  const lines = html.split('\n');

  for (const line of lines) {
    // Check for folder
    const folderMatch = line.match(/<DT><H3[^>]*>([^<]+)<\/H3>/i);
    if (folderMatch) {
      currentFolder = folderMatch[1].trim();
      continue;
    }

    // Check for link
    const linkMatch = line.match(/<DT><A[^>]*HREF="([^"]+)"[^>]*>([^<]+)<\/A>/i);
    if (linkMatch) {
      const url = linkMatch[1];
      const title = linkMatch[2].trim();

      // Extract additional attributes
      const addDateMatch = line.match(/ADD_DATE="([^"]+)"/i);
      const iconMatch = line.match(/ICON="([^"]+)"/i);

      bookmarks.push({
        url,
        title,
        folder: currentFolder,
        addDate: addDateMatch ? addDateMatch[1] : undefined,
        icon: iconMatch ? iconMatch[1] : undefined,
      });
    }

    // Check for folder closing
    if (line.includes('</DL>')) {
      currentFolder = 'Uncategorized';
    }
  }

  return bookmarks;
}

// Parse JSON bookmarks file
function parseJsonBookmarks(json: string): ParsedBookmark[] {
  try {
    const data = JSON.parse(json);
    const bookmarks: ParsedBookmark[] = [];

    if (Array.isArray(data)) {
      for (const item of data) {
        if (item.url) {
          bookmarks.push({
            url: item.url,
            title: item.title || item.url,
            description: item.description || item.notes,
            tags: item.tags || [],
            folder: item.folder || item.collection,
          });
        }
      }
    } else if (data.roots || data.bookmarks) {
      // Chrome/Edge format
      const parseNode = (node: any, folder = 'Uncategorized') => {
        if (node.type === 'url' && node.url) {
          bookmarks.push({
            url: node.url,
            title: node.name || node.url,
            folder,
          });
        }
        if (node.children) {
          for (const child of node.children) {
            parseNode(child, node.type === 'folder' ? node.name : folder);
          }
        }
      };

      const root = data.roots || data;
      for (const key of Object.keys(root)) {
        if (root[key] && typeof root[key] === 'object') {
          parseNode(root[key]);
        }
      }
    }

    return bookmarks;
  } catch {
    return [];
  }
}

// Parse CSV bookmarks file
function parseCsvBookmarks(csv: string): ParsedBookmark[] {
  const bookmarks: ParsedBookmark[] = [];
  const lines = csv.split('\n');

  if (lines.length < 2) return bookmarks;

  // Parse header
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/"/g, ''));
  const urlIndex = header.findIndex((h) => h === 'url' || h === 'link' || h === 'href');
  const titleIndex = header.findIndex((h) => h === 'title' || h === 'name');
  const descIndex = header.findIndex((h) => h === 'description' || h === 'desc' || h === 'notes');
  const tagsIndex = header.findIndex((h) => h === 'tags' || h === 'labels');
  const folderIndex = header.findIndex((h) => h === 'folder' || h === 'collection');

  if (urlIndex === -1) return bookmarks;

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    if (values[urlIndex]) {
      bookmarks.push({
        url: values[urlIndex],
        title: titleIndex >= 0 ? values[titleIndex] : values[urlIndex],
        description: descIndex >= 0 ? values[descIndex] : undefined,
        tags: tagsIndex >= 0 ? values[tagsIndex]?.split(';').map((t) => t.trim()) : undefined,
        folder: folderIndex >= 0 ? values[folderIndex] : undefined,
      });
    }
  }

  return bookmarks;
}

// POST /api/import - Import bookmarks
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const source = formData.get('source') as string || 'unknown';
    const createCollections = formData.get('createCollections') === 'true';

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'File is required' },
        { status: 400 }
      );
    }

    const content = await file.text();
    const fileName = file.name.toLowerCase();
    let bookmarks: ParsedBookmark[] = [];

    // Parse based on file type
    if (fileName.endsWith('.html') || fileName.endsWith('.htm')) {
      bookmarks = parseHtmlBookmarks(content);
    } else if (fileName.endsWith('.json')) {
      bookmarks = parseJsonBookmarks(content);
    } else if (fileName.endsWith('.csv')) {
      bookmarks = parseCsvBookmarks(content);
    } else {
      return NextResponse.json(
        { success: false, error: 'Unsupported file format. Use HTML, JSON, or CSV.' },
        { status: 400 }
      );
    }

    if (bookmarks.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No bookmarks found in file' },
        { status: 400 }
      );
    }

    // Create collections from folders
    const collectionMap = new Map<string, string>();

    if (createCollections) {
      const folders = [...new Set(bookmarks.map((b) => b.folder).filter(Boolean))];

      for (const folder of folders) {
        if (folder && !collectionMap.has(folder)) {
          const collection = await db.collection.create({
            data: {
              name: folder,
              description: `Imported from ${source}`,
            },
          });
          collectionMap.set(folder, collection.id);
        }
      }
    }

    // Import bookmarks
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const bookmark of bookmarks) {
      try {
        // Check if URL already exists
        const existing = await db.bookmark.findFirst({
          where: { url: bookmark.url },
        });

        if (existing) {
          skipped++;
          continue;
        }

        // Create or find tags
        const tagConnections: { tagId: string }[] = [];
        if (bookmark.tags?.length) {
          for (const tagName of bookmark.tags) {
            const tag = await db.tag.upsert({
              where: { name: tagName },
              create: { name: tagName },
              update: {},
            });
            tagConnections.push({ tagId: tag.id });
          }
        }

        // Create bookmark
        await db.bookmark.create({
          data: {
            url: bookmark.url,
            title: bookmark.title || null,
            description: bookmark.description || null,
            favicon: bookmark.icon || null,
            collectionId: bookmark.folder ? collectionMap.get(bookmark.folder) : null,
            tags: {
              create: tagConnections,
            },
          },
        });

        imported++;
      } catch (error) {
        errors.push(`Failed to import: ${bookmark.url}`);
      }
    }

    // Record import history
    await db.importHistory.create({
      data: {
        fileName: file.name,
        fileType: fileName.split('.').pop() as 'html' | 'json' | 'csv',
        source,
        bookmarksCount: imported,
        status: 'completed',
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        imported,
        skipped,
        total: bookmarks.length,
        errors: errors.slice(0, 10),
      },
      message: `Successfully imported ${imported} bookmarks`,
    });
  } catch (error) {
    console.error('Error importing bookmarks:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to import bookmarks' },
      { status: 500 }
    );
  }
}
