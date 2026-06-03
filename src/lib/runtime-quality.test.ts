import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

function readWorkspaceFile(relativePath: string) {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf8');
}

describe('runtime quality gates', () => {
  it('keeps PWA manifest installable with valid core entries', () => {
    const manifestRaw = readWorkspaceFile('public/manifest.json');
    const manifest = JSON.parse(manifestRaw) as {
      id?: string;
      start_url?: string;
      display?: string;
      icons?: Array<{ src?: string; sizes?: string }>;
    };

    expect(manifest.id).toBe('/');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons?.some((icon) => icon.src === '/icons/icon-192x192.png')).toBe(true);
    expect(manifest.icons?.some((icon) => icon.src === '/icons/icon-512x512.png')).toBe(true);
  });

  it('keeps extension popup and side panel unified in capture surface', () => {
    const extensionManifestRaw = readWorkspaceFile('browser-extension/manifest.json');
    const extensionManifest = JSON.parse(extensionManifestRaw) as {
      permissions?: string[];
      action?: { default_popup?: string };
      side_panel?: { default_path?: string };
    };

    expect(extensionManifest.action?.default_popup).toBe('capture.html');
    expect(extensionManifest.side_panel?.default_path).toBe('capture.html');
    expect(extensionManifest.permissions || []).toContain('contextMenus');
    expect(extensionManifest.permissions || []).toContain('sidePanel');
  });

  it('keeps extension capture assets lean for better popup/sidepanel startup', () => {
    const captureJsStats = statSync(resolve(process.cwd(), 'browser-extension/capture.js'));
    const stylesStats = statSync(resolve(process.cwd(), 'browser-extension/styles.css'));

    expect(captureJsStats.size).toBeLessThan(40 * 1024);
    expect(stylesStats.size).toBeLessThan(15 * 1024);
  });

  it('keeps service worker offline fallback registered', () => {
    const swRaw = readWorkspaceFile('public/sw.js');
    expect(swRaw).toContain('/offline.html');
    expect(swRaw).toContain('SKIP_WAITING');
  });
});
