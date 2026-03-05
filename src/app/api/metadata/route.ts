import { NextRequest, NextResponse } from 'next/server';

interface MetadataResult {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  favicon: string | null;
  siteName: string | null;
}

async function fetchMetadata(url: string): Promise<MetadataResult> {
  const result: MetadataResult = {
    url,
    title: null,
    description: null,
    image: null,
    favicon: null,
    siteName: null,
  };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BookmarkVault/1.0)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return result;
    }

    const html = await response.text();

    // Extract title
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) {
      result.title = titleMatch[1].trim();
    }

    // Try og:title if no title
    if (!result.title) {
      const ogTitleMatch = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
      if (ogTitleMatch) {
        result.title = ogTitleMatch[1].trim();
      }
    }

    // Extract description
    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
    if (descMatch) {
      result.description = descMatch[1].trim();
    }

    // Try og:description if no description
    if (!result.description) {
      const ogDescMatch = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
      if (ogDescMatch) {
        result.description = ogDescMatch[1].trim();
      }
    }

    // Extract image
    const ogImageMatch = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
    if (ogImageMatch) {
      result.image = ogImageMatch[1].trim();
      // Make absolute URL if relative
      if (result.image && !result.image.startsWith('http')) {
        const urlObj = new URL(url);
        result.image = `${urlObj.origin}${result.image}`;
      }
    }

    // Try twitter:image
    if (!result.image) {
      const twitterImageMatch = html.match(/<meta[^>]*name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i);
      if (twitterImageMatch) {
        result.image = twitterImageMatch[1].trim();
        if (result.image && !result.image.startsWith('http')) {
          const urlObj = new URL(url);
          result.image = `${urlObj.origin}${result.image}`;
        }
      }
    }

    // Extract favicon
    const iconMatch = html.match(/<link[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*href=["']([^"']+)["']/i);
    if (iconMatch) {
      result.favicon = iconMatch[1].trim();
      // Make absolute URL if relative
      if (result.favicon && !result.favicon.startsWith('http')) {
        const urlObj = new URL(url);
        result.favicon = `${urlObj.origin}${result.favicon}`;
      }
    }

    // Default favicon
    if (!result.favicon) {
      const urlObj = new URL(url);
      result.favicon = `${urlObj.origin}/favicon.ico`;
    }

    // Extract site name
    const siteNameMatch = html.match(/<meta[^>]*property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i);
    if (siteNameMatch) {
      result.siteName = siteNameMatch[1].trim();
    }

    // Use domain as site name if not found
    if (!result.siteName) {
      const urlObj = new URL(url);
      result.siteName = urlObj.hostname.replace('www.', '');
    }

    return result;
  } catch (error) {
    console.error('Error fetching metadata:', error);
    return result;
  }
}

// POST /api/metadata - Fetch metadata for a URL
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url } = body;

    if (!url) {
      return NextResponse.json(
        { success: false, error: 'URL is required' },
        { status: 400 }
      );
    }

    // Validate URL
    try {
      new URL(url);
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid URL' },
        { status: 400 }
      );
    }

    const metadata = await fetchMetadata(url);

    return NextResponse.json({
      success: true,
      data: metadata,
    });
  } catch (error) {
    console.error('Error in metadata API:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch metadata' },
      { status: 500 }
    );
  }
}
