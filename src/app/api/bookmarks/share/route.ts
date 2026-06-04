import { NextRequest, NextResponse } from 'next/server';

// POST /api/bookmarks/share - PWA Share Target endpoint
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const title = formData.get('title') as string | null;
    const description = formData.get('description') as string | null;
    let url = formData.get('url') as string | null;

    // Sometimes the URL comes in the text field
    if (!url) {
      const text = formData.get('text') as string | null;
      if (text) {
        const urlMatch = text.match(/https?:\/\/[^\s]+/);
        url = urlMatch ? urlMatch[0] : null;
      }
    }

    if (!url) {
      return NextResponse.redirect(new URL('/?error=no-url', request.url));
    }

    const captureForm = new FormData();
    captureForm.set('url', url);
    if (title) captureForm.set('title', title);
    if (description) captureForm.set('description', description);

    const captureResponse = await fetch(new URL('/api/capture', request.url), {
      method: 'POST',
      headers: {
        cookie: request.headers.get('cookie') || '',
      },
      body: captureForm,
    });
    const captureData = (await captureResponse.json()) as {
      success?: boolean;
      duplicate?: boolean;
      data?: { id?: string };
    };

    if (!captureData.success) {
      return NextResponse.redirect(new URL('/?error=share-failed', request.url));
    }

    if (captureData.duplicate && captureData.data?.id) {
      return NextResponse.redirect(new URL('/?highlight=' + captureData.data.id, request.url));
    }

    return NextResponse.redirect(new URL('/?shared=true', request.url));
  } catch (error) {
    console.error('Error handling share:', error);
    return NextResponse.redirect(new URL('/?error=share-failed', request.url));
  }
}
