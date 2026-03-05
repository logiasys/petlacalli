import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/tags - List all tags
export async function GET() {
  try {
    const tags = await db.tag.findMany({
      include: {
        _count: {
          select: { bookmarks: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    const transformed = tags.map((tag) => ({
      ...tag,
      bookmarkCount: tag._count.bookmarks,
      _count: undefined,
    }));

    return NextResponse.json({
      success: true,
      data: transformed,
    });
  } catch (error) {
    console.error('Error fetching tags:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch tags' },
      { status: 500 }
    );
  }
}

// POST /api/tags - Create a new tag
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, color } = body;

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Tag name is required' },
        { status: 400 }
      );
    }

    const existingTag = await db.tag.findUnique({
      where: { name },
    });

    if (existingTag) {
      return NextResponse.json(
        { success: false, error: 'Tag already exists', data: existingTag },
        { status: 400 }
      );
    }

    const tag = await db.tag.create({
      data: {
        name,
        color: color || null,
      },
    });

    return NextResponse.json({
      success: true,
      data: tag,
      message: 'Tag created successfully',
    });
  } catch (error) {
    console.error('Error creating tag:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create tag' },
      { status: 500 }
    );
  }
}

// PUT /api/tags - Update a tag
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, name, color } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Tag ID is required' },
        { status: 400 }
      );
    }

    const tag = await db.tag.update({
      where: { id },
      data: {
        name,
        color,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      data: tag,
      message: 'Tag updated successfully',
    });
  } catch (error) {
    console.error('Error updating tag:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update tag' },
      { status: 500 }
    );
  }
}

// DELETE /api/tags - Delete a tag
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Tag ID is required' },
        { status: 400 }
      );
    }

    // Remove tag from all bookmarks
    await db.bookmarkTag.deleteMany({
      where: { tagId: id },
    });

    // Delete the tag
    await db.tag.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Tag deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting tag:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete tag' },
      { status: 500 }
    );
  }
}
