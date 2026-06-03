import type { ResourceKind } from '@/types';

export interface ResourceHeuristic {
  resourceType: ResourceKind;
  siteName: string | null;
  suggestedTags: string[];
}

function unique(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim().toLowerCase()).filter(Boolean)));
}

function isSecretContent(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return (
    /^ssh-(rsa|ed25519|dss|ecdsa)\s+/i.test(trimmed) ||
    /^-----BEGIN [A-Z0-9 ]+-----/i.test(trimmed) ||
    /^(ghp_|github_pat_|gho_|ghu_|ghs_|ghr_)/i.test(trimmed) ||
    /^(xox[pbars]-|sk-[a-z0-9]{16,}|rk_[a-z0-9]{16,}|pk_[a-z0-9]{16,})/i.test(trimmed) ||
    /(^|[\s_-])(api[\s_-]?key|secret|token|password|passphrase|ssh key)([\s_-]|$)/i.test(trimmed)
  );
}

function inferSecretLabel(text: string) {
  const trimmed = text.trim();
  if (/^ssh-(rsa|ed25519|dss|ecdsa)\s+/i.test(trimmed) || /ssh key/i.test(trimmed)) return 'SSH Key';
  if (/github_pat_|ghp_|gho_|ghu_|ghs_|ghr_/i.test(trimmed)) return 'GitHub PAT';
  if (/^xox[pbars]-/i.test(trimmed) || /slack/i.test(trimmed)) return 'Slack Token';
  if (/^sk-[a-z0-9]{16,}/i.test(trimmed)) return 'API Key';
  if (/password/i.test(trimmed)) return 'Password';
  return 'Secret';
}

export function inferResourceHeuristic(url: string, title?: string | null, description?: string | null): ResourceHeuristic {
  const fallback: ResourceHeuristic = { resourceType: 'link', siteName: null, suggestedTags: [] };
  try {
    const text = `${title || ''} ${description || ''}`.toLowerCase();
    if (url.startsWith('secret://') || url.startsWith('vault://') || isSecretContent(`${title || ''} ${description || ''}`)) {
      return {
        resourceType: 'secret',
        siteName: 'vault',
        suggestedTags: unique(['secret', inferSecretLabel(text)]),
      };
    }

    const parsed = new URL(url);
    const hostname = parsed.hostname.replace('www.', '').toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    const tags: string[] = [];

    if (['youtube.com', 'youtu.be', 'vimeo.com', 'twitch.tv', 'dailymotion.com', 'tiktok.com'].some((d) => hostname.includes(d))) {
      tags.push('video');
      return { resourceType: 'video', siteName: hostname, suggestedTags: unique(tags) };
    }

    if (['github.com', 'gitlab.com', 'bitbucket.org'].some((d) => hostname.includes(d))) {
      tags.push('code', 'repo');
      return { resourceType: 'repo', siteName: hostname, suggestedTags: unique(tags) };
    }

    if (pathname.match(/\.(pdf|doc|docx|ppt|pptx|xls|xlsx|odt|ods|odp)$/)) {
      tags.push('documento');
      return { resourceType: 'document', siteName: hostname, suggestedTags: unique(tags) };
    }

    if (pathname.match(/\.(jpg|jpeg|png|gif|svg|webp|bmp)$/)) {
      tags.push('imagen');
      return { resourceType: 'image', siteName: hostname, suggestedTags: unique(tags) };
    }

    if (pathname.match(/\.(mp3|wav|ogg|flac)$/) || ['spotify.com', 'soundcloud.com', 'podcasts.apple.com'].some((d) => hostname.includes(d))) {
      tags.push('audio');
      return { resourceType: 'audio', siteName: hostname, suggestedTags: unique(tags) };
    }

    if (['figma.com', 'notion.so', 'miro.com', 'canva.com', 'airtable.com', 'trello.com'].some((d) => hostname.includes(d))) {
      tags.push('tool');
      return { resourceType: 'tool', siteName: hostname, suggestedTags: unique(tags) };
    }

    if (['medium.com', 'dev.to', 'hashnode.dev', 'substack.com'].some((d) => hostname.includes(d)) || pathname.match(/\/(blog|article|post|news|story)\//i)) {
      tags.push('article');
      return { resourceType: 'article', siteName: hostname, suggestedTags: unique(tags) };
    }

    if (text.includes('dataset') || text.includes('csv') || text.includes('kaggle')) {
      tags.push('dataset');
      return { resourceType: 'dataset', siteName: hostname, suggestedTags: unique(tags) };
    }

    return { ...fallback, siteName: hostname };
  } catch {
    return fallback;
  }
}
