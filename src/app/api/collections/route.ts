import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { Prisma } from '@prisma/client';

// GET /api/collections - List all collections
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const includeBookmarks = searchParams.get('includeBookmarks') === 'true';

    const collections = await db.collection.findMany({
      include: {
        children: true,
        _count: {
          select: { bookmarks: true },
        },
        ...(includeBookmarks && {
          bookmarks: {
            include: {
              tags: {
                include: {
                  tag: true,
                },
              },
            },
          },
        }),
      },
      orderBy: { sortOrder: 'asc' },
    });

    // Transform to include bookmark count
    const transformed = collections.map((collection) => ({
      ...collection,
      bookmarkCount: collection._count.bookmarks,
      _count: undefined,
      ...(includeBookmarks && {
        bookmarks: collection.bookmarks?.map((bookmark) => ({
          ...bookmark,
          tags: bookmark.tags.map((bt) => bt.tag),
        })),
      }),
    }));

    return NextResponse.json({
      success: true,
      data: transformed,
    });
  } catch (error) {
    console.error('Error fetching collections:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch collections' },
      { status: 500 }
    );
  }
}

// POST /api/collections - Create a new collection
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, icon, color, parentId, isPublic } = body;

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Collection name is required' },
        { status: 400 }
      );
    }

    // Get the max sort order for siblings
    const maxSortOrder = await db.collection.aggregate({
      where: { parentId: parentId || null },
      _max: { sortOrder: true },
    });

    const collection = await db.collection.create({
      data: {
        name,
        description: description || null,
        icon: icon || null,
        color: color || null,
        parentId: parentId || null,
        isPublic: isPublic || false,
        sortOrder: (maxSortOrder._max.sortOrder || 0) + 1,
      },
      include: {
        parent: true,
        children: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: collection,
      message: 'Collection created successfully',
    });
  } catch (error) {
    console.error('Error creating collection:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create collection' },
      { status: 500 }
    );
  }
}

// PUT /api/collections - Update a collection
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...data } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Collection ID is required' },
        { status: 400 }
      );
    }

    const collection = await db.collection.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date(),
      },
      include: {
        parent: true,
        children: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: collection,
      message: 'Collection updated successfully',
    });
  } catch (error) {
    console.error('Error updating collection:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update collection' },
      { status: 500 }
    );
  }
}

// DELETE /api/collections - Delete a collection
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');
    const deleteBookmarks = searchParams.get('deleteBookmarks') === 'true';

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Collection ID is required' },
        { status: 400 }
      );
    }

    if (deleteBookmarks) {
      // Delete all bookmarks in the collection
      const bookmarks = await db.bookmark.findMany({
        where: { collectionId: id },
        select: { id: true },
      });

      for (const bookmark of bookmarks) {
        await db.highlight.deleteMany({
          where: { bookmarkId: bookmark.id },
        });
        await db.bookmarkTag.deleteMany({
          where: { bookmarkId: bookmark.id },
        });
      }

      await db.bookmark.deleteMany({
        where: { collectionId: id },
      });
    } else {
      // Move bookmarks to uncategorized (set collectionId to null)
      await db.bookmark.updateMany({
        where: { collectionId: id },
        data: { collectionId: null },
      });
    }

    // Delete child collections
    await db.collection.deleteMany({
      where: { parentId: id },
    });

    // Delete the collection
    await db.collection.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Collection deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting collection:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete collection' },
      { status: 500 }
    );
  }
}
