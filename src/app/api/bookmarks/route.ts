import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { Prisma } from '@prisma/client';

// GET /api/bookmarks - List all bookmarks with filters
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const collectionId = searchParams.get('collectionId');
    const isFavorite = searchParams.get('isFavorite');
    const isArchived = searchParams.get('isArchived');
    const readLater = searchParams.get('readLater');
    const query = searchParams.get('query');
    const tag = searchParams.get('tag');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    const where: Prisma.BookmarkWhereInput = {};

    if (collectionId) {
      where.collectionId = collectionId;
    }

    if (isFavorite !== null) {
      where.isFavorite = isFavorite === 'true';
    }

    if (isArchived !== null) {
      where.isArchived = isArchived === 'true';
    }

    if (readLater !== null) {
      where.readLater = readLater === 'true';
    }

    if (query) {
      where.OR = [
        { title: { contains: query } },
        { description: { contains: query } },
        { url: { contains: query } },
        { notes: { contains: query } },
      ];
    }

    if (tag) {
      where.tags = {
        some: {
          OR: [{ id: tag }, { name: tag }],
        },
      };
    }

    const [bookmarks, total] = await Promise.all([
      db.bookmark.findMany({
        where,
        include: {
          tags: {
            include: {
              tag: true,
            },
          },
          collection: true,
          highlights: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.bookmark.count({ where }),
    ]);

    // Transform tags to be cleaner
    const transformedBookmarks = bookmarks.map((bookmark) => ({
      ...bookmark,
      tags: bookmark.tags.map((bt) => bt.tag),
    }));

    return NextResponse.json({
      success: true,
      data: transformedBookmarks,
      pagination: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
    });
  } catch (error) {
    console.error('Error fetching bookmarks:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch bookmarks' },
      { status: 500 }
    );
  }
}

// POST /api/bookmarks - Create a new bookmark
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, title, description, notes, collectionId, tags, isFavorite, readLater } = body;

    if (!url) {
      return NextResponse.json(
        { success: false, error: 'URL is required' },
        { status: 400 }
      );
    }

    // Check if URL already exists
    const existing = await db.bookmark.findFirst({
      where: { url },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Bookmark with this URL already exists', data: existing },
        { status: 400 }
      );
    }

    // Create or find tags
    let tagConnections: { tagId: string }[] = [];
    if (tags && Array.isArray(tags)) {
      for (const tagName of tags) {
        const tag = await db.tag.upsert({
          where: { name: tagName },
          create: { name: tagName },
          update: {},
        });
        tagConnections.push({ tagId: tag.id });
      }
    }

    const bookmark = await db.bookmark.create({
      data: {
        url,
        title: title || null,
        description: description || null,
        notes: notes || null,
        collectionId: collectionId || null,
        isFavorite: isFavorite || false,
        readLater: readLater || false,
        tags: {
          create: tagConnections,
        },
      },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        collection: true,
      },
    });

    // Transform tags
    const transformedBookmark = {
      ...bookmark,
      tags: bookmark.tags.map((bt) => bt.tag),
    };

    return NextResponse.json({
      success: true,
      data: transformedBookmark,
      message: 'Bookmark created successfully',
    });
  } catch (error) {
    console.error('Error creating bookmark:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create bookmark' },
      { status: 500 }
    );
  }
}

// PUT /api/bookmarks - Update a bookmark
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...data } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Bookmark ID is required' },
        { status: 400 }
      );
    }

    const { tags, ...updateData } = data;

    // Update bookmark
    const bookmark = await db.bookmark.update({
      where: { id },
      data: {
        ...updateData,
        updatedAt: new Date(),
      },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        collection: true,
      },
    });

    // Update tags if provided
    if (tags !== undefined) {
      // Remove existing tags
      await db.bookmarkTag.deleteMany({
        where: { bookmarkId: id },
      });

      // Add new tags
      if (Array.isArray(tags)) {
        for (const tagName of tags) {
          const tag = await db.tag.upsert({
            where: { name: tagName },
            create: { name: tagName },
            update: {},
          });
          await db.bookmarkTag.create({
            data: {
              bookmarkId: id,
              tagId: tag.id,
            },
          });
        }
      }
    }

    // Refetch with updated tags
    const updatedBookmark = await db.bookmark.findUnique({
      where: { id },
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
        collection: true,
      },
    });

    const transformedBookmark = updatedBookmark
      ? {
          ...updatedBookmark,
          tags: updatedBookmark.tags.map((bt) => bt.tag),
        }
      : null;

    return NextResponse.json({
      success: true,
      data: transformedBookmark,
      message: 'Bookmark updated successfully',
    });
  } catch (error) {
    console.error('Error updating bookmark:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update bookmark' },
      { status: 500 }
    );
  }
}

// DELETE /api/bookmarks - Delete a bookmark
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Bookmark ID is required' },
        { status: 400 }
      );
    }

    // Delete related data first
    await db.highlight.deleteMany({
      where: { bookmarkId: id },
    });

    await db.bookmarkTag.deleteMany({
      where: { bookmarkId: id },
    });

    await db.bookmark.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Bookmark deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting bookmark:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete bookmark' },
      { status: 500 }
    );
  }
}
