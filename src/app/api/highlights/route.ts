import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/highlights - Get highlights for a bookmark
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const bookmarkId = searchParams.get('bookmarkId');

    if (!bookmarkId) {
      return NextResponse.json(
        { success: false, error: 'Bookmark ID is required' },
        { status: 400 }
      );
    }

    const highlights = await db.highlight.findMany({
      where: { bookmarkId },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      data: highlights,
    });
  } catch (error) {
    console.error('Error fetching highlights:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch highlights' },
      { status: 500 }
    );
  }
}

// POST /api/highlights - Create a highlight
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, color, note, position, bookmarkId } = body;

    if (!text || !bookmarkId) {
      return NextResponse.json(
        { success: false, error: 'Text and bookmarkId are required' },
        { status: 400 }
      );
    }

    const highlight = await db.highlight.create({
      data: {
        text,
        color: color || '#FFEB3B',
        note: note || null,
        position: position || null,
        bookmarkId,
      },
    });

    return NextResponse.json({
      success: true,
      data: highlight,
      message: 'Highlight created successfully',
    });
  } catch (error) {
    console.error('Error creating highlight:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create highlight' },
      { status: 500 }
    );
  }
}

// PUT /api/highlights - Update a highlight
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...data } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Highlight ID is required' },
        { status: 400 }
      );
    }

    const highlight = await db.highlight.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      data: highlight,
      message: 'Highlight updated successfully',
    });
  } catch (error) {
    console.error('Error updating highlight:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update highlight' },
      { status: 500 }
    );
  }
}

// DELETE /api/highlights - Delete a highlight
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Highlight ID is required' },
        { status: 400 }
      );
    }

    await db.highlight.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Highlight deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting highlight:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete highlight' },
      { status: 500 }
    );
  }
}
