import { NextRequest, NextResponse } from 'next/server';
import type { ResourceKind, ResourceProperties } from '@/types';
import { inferResourceHeuristic } from '@/modules/resources/enrichment';
import { inferResourceProperties } from '@/modules/resources/properties';

interface MetadataResult {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  favicon: string | null;
  siteName: string | null;
  resourceType: ResourceKind;
  keywords: string[];
  properties: ResourceProperties | null;
}

function detectResourceType(url: string): ResourceKind {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace('www.', '');
    const pathname = parsedUrl.pathname.toLowerCase();

    if (parsedUrl.protocol === 'secret:' || parsedUrl.protocol === 'vault:' || hostname.includes('vault')) return 'secret';

    if (['youtube.com', 'youtu.be', 'vimeo.com', 'twitch.tv', 'dailymotion.com', 'tiktok.com'].some(d => hostname.includes(d))) return 'video';
    if (['twitter.com', 'x.com', 'facebook.com', 'instagram.com', 'linkedin.com', 'reddit.com', 'threads.net'].some(d => hostname.includes(d))) return 'social';
    if (['github.com', 'gitlab.com', 'bitbucket.org'].some(d => hostname.includes(d))) return 'repo';
    if (['codepen.io', 'codesandbox.io', 'stackblitz.com', 'replit.com', 'npmjs.com'].some(d => hostname.includes(d))) return 'code';
    if (pathname.match(/\.(pdf|doc|docx|ppt|pptx|xls|xlsx|odt|ods|odp)$/)) return 'document';
    if (pathname.match(/\.(jpg|jpeg|png|gif|svg|webp|bmp)$/)) return 'image';
    if (['spotify.com', 'soundcloud.com', 'podcasts.apple.com', 'music.apple.com'].some(d => hostname.includes(d)) || pathname.match(/\.(mp3|wav|ogg|flac)$/)) return 'audio';
    if (['medium.com', 'dev.to', 'hashnode.dev', 'substack.com', 'wordpress.com', 'blogger.com'].some(d => hostname.includes(d))) return 'article';
    if (['figma.com', 'notion.so', 'miro.com', 'canva.com', 'airtable.com', 'trello.com'].some(d => hostname.includes(d))) return 'tool';
    if (pathname.match(/\/(blog|article|post|news|story)\//i)) return 'article';

    return 'link';
  } catch {
    return 'link';
  }
}

async function fetchMetadata(url: string): Promise<MetadataResult> {
  const result: MetadataResult = {
    url,
    title: null,
    description: null,
    image: null,
    favicon: null,
    siteName: null,
    resourceType: detectResourceType(url),
    keywords: [],
    properties: null,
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

    // Extract og:type to refine resourceType
    const ogTypeMatch = html.match(/<meta[^>]*property=["']og:type["'][^>]*content=["']([^"']+)["']/i);
    if (ogTypeMatch && result.resourceType === 'link') {
      const ogType = ogTypeMatch[1].toLowerCase();
      if (ogType.includes('article') || ogType.includes('blog')) result.resourceType = 'article';
      else if (ogType.includes('video')) result.resourceType = 'video';
      else if (ogType.includes('music') || ogType.includes('audio')) result.resourceType = 'audio';
      else if (ogType.includes('product')) result.resourceType = 'tool';
    }

    // Extract keywords
    const keywordsMatch = html.match(/<meta[^>]*name=["']keywords["'][^>]*content=["']([^"']+)["']/i);
    if (keywordsMatch) {
      result.keywords = keywordsMatch[1].split(',').map(k => k.trim().toLowerCase()).filter(k => k.length > 1).slice(0, 20);
    }

    const heuristic = inferResourceHeuristic(url, result.title, result.description);
    if (result.resourceType === 'link') {
      result.resourceType = heuristic.resourceType;
    }
    if (!result.siteName) {
      result.siteName = heuristic.siteName;
    }
    if (heuristic.suggestedTags.length > 0) {
      result.keywords = Array.from(new Set([...result.keywords, ...heuristic.suggestedTags])).slice(0, 20);
    }

    result.properties = inferResourceProperties(result.resourceType, url, result.title, result.description);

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

export async function GET(request: NextRequest) {
  try {
    const url = request.nextUrl.searchParams.get('url');

    if (!url) {
      return NextResponse.json(
        { success: false, error: 'URL is required' },
        { status: 400 }
      );
    }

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
    console.error('Error in metadata GET API:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch metadata' },
      { status: 500 }
    );
  }
}
